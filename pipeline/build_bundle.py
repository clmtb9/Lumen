#!/usr/bin/env python3
"""Orchestrateur CLI du pipeline local-first Lumen (v1).

Usage :
  python3 pipeline/build_bundle.py \
    --inbox pipeline/inbox \
    --base schema/examples/sample_bundle.json \
    --output-feed public/feeds/pipeline_feed.json \
    --offline
"""

from __future__ import annotations

import argparse
import copy
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

from pipeline.collect import load_inbox_directory, load_rss_or_atom  # noqa: E402
from pipeline.corroborate import (  # noqa: E402
    build_source_conflict,
    build_update_event,
    clean_source_ref,
    compute_corroboration_status,
)
from pipeline.verify_highlights import detect_annotations_for_record  # noqa: E402
from validate_model import validate_bundle  # noqa: E402


def _upsert_by_id(existing: list[dict[str, Any]], incoming: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_id = {entry["id"]: entry for entry in existing}
    order = [entry["id"] for entry in existing]
    for entry in incoming:
        eid = entry["id"]
        if eid not in by_id:
            order.append(eid)
        by_id[eid] = entry
    return [by_id[eid] for eid in order]


def build_editorial_feed(
    records: list[dict[str, Any]],
    base_bundle: dict[str, Any],
    *,
    generated_at: str | None = None,
) -> dict[str, Any]:
    """Transforme les enregistrements normalisés en un EditorialFeed validable."""
    now_iso = generated_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    new_sources: list[dict[str, Any]] = []
    new_conflicts: list[dict[str, Any]] = []
    new_flashes: list[dict[str, Any]] = []
    new_dossiers: list[dict[str, Any]] = []
    new_lessons: list[dict[str, Any]] = []
    new_annotations: list[dict[str, Any]] = []
    new_updates: list[dict[str, Any]] = []

    known_source_ids = {s["id"] for s in base_bundle.get("sources", [])}
    report_items: list[dict[str, Any]] = []
    rejected_total = 0

    for record in records:
        item_id = record["id"]
        drawer = record["drawer"]
        raw_sources = record.get("sources", [])
        for src in raw_sources:
            cleaned = clean_source_ref(src)
            new_sources.append(cleaned)
            known_source_ids.add(cleaned["id"])

        # Garde-fou anti faux recoupement (par origin_group indépendant).
        corroboration_status = compute_corroboration_status(raw_sources)
        check_status = record["textual_check_status"]
        unchecked_reason = record["unchecked_reason"]
        correction_status = record.get("correction_status", "aucun")

        verification_state = {
            "corroboration_status": corroboration_status,
            "textual_check_status": check_status,
            "unchecked_reason": unchecked_reason,
            "last_verified_at": now_iso if check_status == "effectue" else None,
            "correction_status": correction_status,
        }

        conflict_ids: list[str] = []
        for conf in record.get("conflicts", []):
            built_conf = build_source_conflict(
                conf["id"],
                conf["claim_in_dispute"],
                conf["positions"],
            )
            new_conflicts.append(built_conf)
            conflict_ids.append(built_conf["id"])

        source_ids = [s["id"] for s in raw_sources] or list(record.get("source_ids", []))

        common_item = {
            "id": item_id,
            "drawer": drawer,
            "title": record["title"],
            "topic_ids": record["topic_ids"],
            "estimated_minutes": record["estimated_minutes"],
            "is_preprint_or_controversy": bool(record.get("is_preprint_or_controversy", False)),
            "document_nature": record["document_nature"],
            "verification_state": verification_state,
            "limits_box": record["limits_box"],
            "source_ids": source_ids,
            "conflict_ids": conflict_ids,
        }

        if drawer == "digest_flash":
            new_flashes.append(
                {
                    **common_item,
                    "temporal_maturity": record["temporal_maturity"],
                    "paragraphs": record["paragraphs"],
                }
            )
        elif drawer == "dossier_long":
            new_dossiers.append(
                {
                    **common_item,
                    "scope": record["scope"],
                    "temporal_maturity": record["temporal_maturity"],
                    "chapters": record["chapters"],
                }
            )
        elif drawer == "parcours_cours":
            # Invariant strict : jamais de temporal_maturity sur CourseLesson
            new_lessons.append(
                {
                    "id": item_id,
                    "drawer": "parcours_cours",
                    "course_id": record["course_id"],
                    "sequence_order": record["sequence_order"],
                    "title": record["title"],
                    "estimated_minutes": record["estimated_minutes"],
                    "recommended_prerequisite_ids": record.get("recommended_prerequisite_ids", []),
                    "chapter_framing_note": record.get("chapter_framing_note"),
                    "synthesis_mode": "ai_grounded",
                    "source_refs": list(record.get("source_refs") or source_ids),
                    "is_preprint_or_controversy": bool(record.get("is_preprint_or_controversy", False)),
                    "document_nature": record["document_nature"],
                    "verification_state": verification_state,
                    "limits_box": record["limits_box"],
                    "paragraphs": record["paragraphs"],
                    "source_ids": source_ids,
                    "conflict_ids": conflict_ids,
                }
            )

        accepted, rejected = detect_annotations_for_record(record, known_source_ids)
        new_annotations.extend(accepted)
        rejected_total += len(rejected)

        for upd in record.get("update_events", []):
            ev = build_update_event(
                event_id=upd["id"],
                target_drawer=drawer,
                target_id=item_id,
                correction_status=upd.get("correction_status", correction_status),
                summary=upd["summary"],
                occurred_at=upd.get("occurred_at", now_iso),
                source_ids=upd.get("source_ids", source_ids),
                course_id=record.get("course_id") if drawer == "parcours_cours" else None,
                is_course_evolution=bool(upd.get("is_course_evolution", False)),
            )
            new_updates.append(ev)

        report_items.append(
            {
                "id": item_id,
                "drawer": drawer,
                "corroboration_status": corroboration_status,
                "textual_check_status": check_status,
                "unchecked_reason": unchecked_reason,
                "annotations_accepted": len(accepted),
                "annotations_rejected": len(rejected),
            }
        )

    editorial = {
        "schema_version": "1.1.0",
        "generated_at": now_iso,
        "topics": [],
        "sources": _upsert_by_id([], new_sources),
        "source_conflicts": _upsert_by_id([], new_conflicts),
        "digest_flashes": _upsert_by_id([], new_flashes),
        "long_dossiers": _upsert_by_id([], new_dossiers),
        "courses": [],
        "course_lessons": _upsert_by_id([], new_lessons),
        "system_annotations": _upsert_by_id([], new_annotations),
        "update_events": _upsert_by_id([], new_updates),
    }

    return {
        "feed_version": "1.0.0",
        "generated_at": now_iso,
        "pipeline_report": {
            "items_processed": len(records),
            "annotations_accepted": len(new_annotations),
            "annotations_rejected": rejected_total,
            "critical_updates": sum(1 for e in new_updates if e["channel"] == "updates_tab"),
            "minor_updates": sum(1 for e in new_updates if e["channel"] == "item_history"),
            "course_evolutions": sum(1 for e in new_updates if e["channel"] == "course_card"),
            "items": report_items,
        },
        "editorial": editorial,
    }


def merge_feed_for_validation(
    base_bundle: dict[str, Any],
    feed: dict[str, Any],
) -> dict[str, Any]:
    """Fusionne en mémoire le flux éditorial sur un bundle de base pour validation stricte."""
    merged = copy.deepcopy(base_bundle)
    ed = feed["editorial"]
    for key in (
        "topics",
        "sources",
        "source_conflicts",
        "digest_flashes",
        "long_dossiers",
        "courses",
        "course_lessons",
        "system_annotations",
        "update_events",
    ):
        merged[key] = _upsert_by_id(merged.get(key, []), ed.get(key, []))
    return merged


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Exécute le pipeline local-first Lumen et génère un flux éditorial validé."
    )
    parser.add_argument("--inbox", type=Path, default=ROOT / "pipeline" / "inbox")
    parser.add_argument("--rss", type=str, default=None, help="Chemin ou URL d'un flux RSS optionnel.")
    parser.add_argument("--base", type=Path, default=ROOT / "schema" / "examples" / "sample_bundle.json")
    parser.add_argument("--output-feed", type=Path, default=ROOT / "public" / "feeds" / "pipeline_feed.json")
    parser.add_argument("--offline", action="store_true", help="Interdit tout appel réseau.")
    args = parser.parse_args()

    base_bundle = json.loads(args.base.read_text(encoding="utf-8"))
    records = load_inbox_directory(args.inbox)
    if args.rss:
        records.extend(load_rss_or_atom(args.rss, offline=args.offline))

    feed = build_editorial_feed(records, base_bundle)
    merged = merge_feed_for_validation(base_bundle, feed)
    errors = validate_bundle(merged)
    if errors:
        print("ÉCHEC validation du flux généré par le pipeline :", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    args.output_feed.parent.mkdir(parents=True, exist_ok=True)
    args.output_feed.write_text(
        json.dumps(feed, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    rep = feed["pipeline_report"]
    print(f"[OK] Flux éditorial validé et écrit : {args.output_feed}")
    print(
        f"     Fiches traitées : {rep['items_processed']} | "
        f"Surlignages retenus : {rep['annotations_accepted']} "
        f"(rejetés : {rep['annotations_rejected']})"
    )
    print(
        f"     Mises à jour : {rep['critical_updates']} critique(s), "
        f"{rep['minor_updates']} mineure(s), {rep['course_evolutions']} évolution(s) de cours"
    )
    for item in rep["items"]:
        print(
            f"       - {item['id']} ({item['drawer']}) -> "
            f"{item['corroboration_status']} | contrôle={item['textual_check_status']} "
            f"({item['annotations_accepted']} annotation(s))"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
