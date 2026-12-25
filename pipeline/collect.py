"""Collecte et normalisation de documents bruts vers la structure adressable Lumen v1.

Garde-fous :
- Texte absent -> textual_check_status = "non_effectue", unchecked_reason = "texte_absent".
- Texte tronqué (flag is_truncated ou ellipse courte de flux RSS) -> "texte_tronque".
- Python 3.12 stdlib uniquement (aucune dépendance externe).
"""

from __future__ import annotations

import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

TRUNCATION_SUFFIX_RE = re.compile(r"(\.\.\.|…|\[…\]|\[\.\.\.\])\s*$")


def split_paragraphs(raw_text: str, item_id: str) -> list[dict[str, str]]:
    """Découpe un texte brut en paragraphes adressables avec IDs stables."""
    cleaned = raw_text.replace("\r\n", "\n").strip()
    if not cleaned:
        return []
    blocks = [b.strip() for b in re.split(r"\n\s*\n+", cleaned) if b.strip()]
    return [
        {"id": f"p-{item_id}-{idx:02d}", "text": block}
        for idx, block in enumerate(blocks, start=1)
    ]


def assess_textual_check(
    paragraphs: list[dict[str, str]],
    *,
    is_truncated: bool = False,
    format_unreadable: bool = False,
) -> tuple[str, str | None]:
    """Détermine textual_check_status et unchecked_reason de manière transparente."""
    if format_unreadable:
        return "non_effectue", "format_non_analysable"

    joined = " ".join(p["text"].strip() for p in paragraphs).strip()
    if not joined:
        return "non_effectue", "texte_absent"

    if is_truncated:
        return "non_effectue", "texte_tronque"

    if len(joined) < 120 and TRUNCATION_SUFFIX_RE.search(joined):
        return "non_effectue", "texte_tronque"

    return "effectue", None


def normalize_inbox_record(record: dict[str, Any]) -> dict[str, Any]:
    """Normalise un enregistrement brut issu d'un fichier inbox JSON."""
    item_id = record["id"]
    drawer = record.get("drawer", "digest_flash")

    if drawer == "dossier_long":
        chapters = record.get("chapters", [])
        all_paragraphs: list[dict[str, str]] = []
        norm_chapters: list[dict[str, Any]] = []
        for idx, ch in enumerate(chapters, start=1):
            ch_id = ch.get("id", f"ch-{item_id}-{idx:02d}")
            ch_paras = ch.get("paragraphs")
            if ch_paras is None:
                ch_paras = split_paragraphs(ch.get("raw_text", ""), ch_id)
            all_paragraphs.extend(ch_paras)
            norm_chapters.append(
                {
                    "id": ch_id,
                    "order": ch.get("order", idx),
                    "title": ch["title"],
                    "paragraphs": ch_paras,
                }
            )
        check_status, unchecked_reason = assess_textual_check(
            all_paragraphs,
            is_truncated=bool(record.get("is_truncated", False)),
            format_unreadable=bool(record.get("format_unreadable", False)),
        )
        return {
            **record,
            "drawer": drawer,
            "chapters": norm_chapters,
            "all_paragraphs": all_paragraphs,
            "textual_check_status": check_status,
            "unchecked_reason": unchecked_reason,
        }

    paragraphs = record.get("paragraphs")
    if paragraphs is None:
        paragraphs = split_paragraphs(record.get("raw_text", ""), item_id)

    check_status, unchecked_reason = assess_textual_check(
        paragraphs,
        is_truncated=bool(record.get("is_truncated", False)),
        format_unreadable=bool(record.get("format_unreadable", False)),
    )
    return {
        **record,
        "drawer": drawer,
        "paragraphs": paragraphs,
        "all_paragraphs": paragraphs,
        "textual_check_status": check_status,
        "unchecked_reason": unchecked_reason,
    }


def load_inbox_directory(inbox_dir: Path) -> list[dict[str, Any]]:
    """Charge et normalise tous les fichiers JSON d'un dossier inbox."""
    if not inbox_dir.exists():
        return []
    records: list[dict[str, Any]] = []
    for path in sorted(inbox_dir.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            for entry in raw:
                records.append(normalize_inbox_record(entry))
        elif isinstance(raw, dict):
            records.append(normalize_inbox_record(raw))
    return records


def _strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", " ", text or "").strip()


def load_rss_or_atom(source: str, *, offline: bool = True) -> list[dict[str, Any]]:
    """Lit un flux RSS ou Atom local (ou distant si offline=False)."""
    if source.startswith(("http://", "https://")):
        if offline:
            raise RuntimeError(
                f"Mode hors-ligne actif : lecture réseau refusée pour {source}."
            )
        with urllib.request.urlopen(source, timeout=10) as resp:  # noqa: S310
            xml_bytes = resp.read()
    else:
        xml_bytes = Path(source).read_bytes()

    root = ET.fromstring(xml_bytes)
    records: list[dict[str, Any]] = []

    # RSS 2.0
    for idx, entry in enumerate(root.findall(".//item"), start=1):
        title = (entry.findtext("title") or f"Entrée RSS {idx}").strip()
        link = (entry.findtext("link") or "").strip()
        desc = _strip_html(entry.findtext("description") or "")
        pub_date = (entry.findtext("pubDate") or "")[:10]
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32] or f"rss-{idx}"
        item_id = f"df-rss-{slug}"
        records.append(
            normalize_inbox_record(
                {
                    "id": item_id,
                    "drawer": "digest_flash",
                    "title": title,
                    "topic_ids": ["topic-ecologie"],
                    "estimated_minutes": 3,
                    "temporal_maturity": "a_chaud",
                    "is_preprint_or_controversy": False,
                    "document_nature": {
                        "nature": "presse_recoupee",
                        "document_family": "presse_recoupee",
                    },
                    "raw_text": desc,
                    "is_truncated": desc.endswith(("...", "…")),
                    "limits_box": {
                        "compact_summary": "Entrée collectée depuis un flux RSS sans vérification complète du texte intégral.",
                        "items": [
                            {
                                "kind": "zone_grise",
                                "summary": "Seule la description du flux syndiqué a été importée.",
                                "source_ids": [],
                            }
                        ],
                    },
                    "sources": [
                        {
                            "id": f"src-{item_id}",
                            "doi_or_id": f"RSS-{idx}",
                            "title": title,
                            "source_name": "Flux RSS local",
                            "origin_group": "rss-local",
                            "document_family": "presse_recoupee",
                            "document_nature": "presse_recoupee",
                            "url": link or "https://example.org/rss",
                            "published_at": pub_date if re.match(r"^\d{4}-\d{2}-\d{2}$", pub_date) else "2026-12-25",
                            "accessed_at": "2026-12-25T15:00:00Z",
                            "corroborates_claim": False,
                        }
                    ],
                }
            )
        )
    return records


def lookup_crossref_doi(doi: str, *, offline: bool = True) -> dict[str, Any] | None:
    """Interrogation optionnelle CrossRef (strictement désactivée en mode --offline)."""
    if offline:
        return None
    url = f"https://api.crossref.org/works/{urllib.request.quote(doi)}"
    req = urllib.request.Request(url, headers={"User-Agent": "LumenLocalPipeline/1.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
        payload = json.loads(resp.read().decode("utf-8"))
    msg = payload.get("message", {})
    titles = msg.get("title") or []
    return {
        "doi_or_id": doi,
        "title": titles[0] if titles else doi,
        "source_name": (msg.get("container-title") or ["CrossRef"])[0],
        "url": msg.get("URL") or f"https://doi.org/{doi}",
    }
