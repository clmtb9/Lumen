"""Détecteur déterministe et filtre contractuel strict des 3 surlignages Lumen (v1).

Catégories autorisées uniquement :
- fait_conteste (avec supporting_source_ids non vide)
- cadre_manquant (avec missing_dimensions non vide)
- cadrage_rhetorique (avec rhetorical_pattern descriptif, sans jugement d'intention)

Réutilise les fonctions de scripts/validate_model.py pour garantir 0 écart avec le contrat.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

from validate_model import (  # noqa: E402
    ANNOTATION_CATEGORIES,
    MISSING_DIMENSIONS,
    find_forbidden_terms,
)

# Expressions multi-mots observables et auditables (aucun mot isolé, aucun jugement d'intention).
RHETORICAL_PATTERNS: list[tuple[re.Pattern[str], str, str]] = [
    (
        re.compile(r"tournant historique et irr[ée]versible", re.IGNORECASE),
        "superlatif_prospectif",
        "Formulation superlative et prospective présentant une tendance comme acquise.",
    ),
    (
        re.compile(r"r[ée]volution sans pr[ée]c[ée]dent", re.IGNORECASE),
        "superlatif_absolutiste",
        "Locution hyperbolique qualifiant une évolution mesurée sans référentiel comparatif.",
    ),
    (
        re.compile(r"effondrement total et d[ée]finitif", re.IGNORECASE),
        "amplification_dramatisante",
        "Formulation absolutiste dépassant le constat factuel vérifiable dans l'extrait.",
    ),
    (
        re.compile(r"catastrophe in[ée]vitable", re.IGNORECASE),
        "certitude_prospective",
        "Présentation d'un scénario futur comme certain sans intervalle de probabilité.",
    ),
    (
        re.compile(r"perc[ée]e spectaculaire et d[ée]finitive", re.IGNORECASE),
        "superlatif_absolutiste",
        "Qualificatifs amplifiants sur un résultat qui demande une confirmation indépendante.",
    ),
]

# Syntagme chiffré multi-mots (ex. "réduction de 22 %", "baisse de 14 %", "hausse de 35 %").
QUANTITATIVE_CLAIM_RE = re.compile(
    r"(?:r[ée]duction|baisse|hausse|augmentation|recul|progression|chute|gain)\s+(?:moyenne\s+)?de\s+\d+(?:[,.]\d+)?\s*%",
    re.IGNORECASE,
)

DIMENSION_CUES: dict[str, re.Pattern[str]] = {
    "echantillon": re.compile(
        r"\b([ée]chantillon|\d+\s+(?:sites?|communes?|h[ôo]pitaux|entreprises|foyers|personnes|patients|villes)|panel|cohorte)\b",
        re.IGNORECASE,
    ),
    "periode": re.compile(
        r"\b(en\s+20\d{2}|sur\s+(?:\d+\s+)?(?:mois|ans?|semaines?|trimestres?|semestres?)|entre\s+20\d{2}\s+et\s+20\d{2}|p[ée]riode|s[12]\s+20\d{2}|trimestre|semestre|ann[ée]e\s+20\d{2})\b",
        re.IGNORECASE,
    ),
    "perimetre": re.compile(
        r"\b(p[ée]rim[èe]tre|en\s+france|en\s+europe|national[es]?|r[ée]gional[es]?|urbain[es]?|rural[es]?|mondial[es]?|europ[ée]en(?:ne)?s?)\b",
        re.IGNORECASE,
    ),
    "methode": re.compile(
        r"\b(m[ée]thode|protocole|randomis[ée]|enqu[êe]te|m[ée]ta-analyse|s[ée]rie\s+corrig[ée]e|correction\s+climatique|r[ée]trospecti(?:f|ve)|prospecti(?:f|ve)|observationnel(?:le)?)\b",
        re.IGNORECASE,
    ),
}


def enforce_highlight_contract(
    candidate: dict[str, Any],
    paragraph_text: str,
    known_source_ids: set[str],
) -> tuple[bool, str | None]:
    """Valide un candidat SystemAnnotation selon le contrat verrouillé."""
    cat = candidate.get("category")
    if cat not in ANNOTATION_CATEGORIES:
        return False, f"Catégorie interdite : {cat!r}"

    anchor = candidate.get("anchor") or {}
    quote = anchor.get("exact_quote", "")
    start = anchor.get("start_offset")
    end = anchor.get("end_offset")

    if not isinstance(start, int) or not isinstance(end, int):
        return False, "Offsets non entiers."
    if not (0 <= start < end <= len(paragraph_text)):
        return False, f"Offsets hors bornes [{start}:{end}]."
    if paragraph_text[start:end] != quote:
        return False, "exact_quote ne correspond pas exactement aux offsets Unicode."

    words = [w for w in quote.strip().split() if w]
    if len(words) < 2:
        if not candidate.get("is_isolated_word_exception"):
            return False, f"Mot isolé interdit sans exception factuelle : {quote!r}"
        if not (candidate.get("exception_rationale") or "").strip():
            return False, "exception_rationale obligatoire pour un mot isolé."

    justif = candidate.get("short_justification", "")
    if not isinstance(justif, str) or not justif.strip():
        return False, "short_justification vide."
    if len(justif) > 280:
        return False, f"short_justification > 280 caractères ({len(justif)})."

    for field in ("short_justification", "rhetorical_pattern", "exception_rationale"):
        val = candidate.get(field)
        if isinstance(val, str):
            bad = find_forbidden_terms(val)
            if bad:
                return False, f"Terme fourre-tout interdit dans {field} : {', '.join(bad)}"

    if cat == "fait_conteste":
        sup = candidate.get("supporting_source_ids") or []
        if not sup:
            return False, "fait_conteste exige supporting_source_ids non vide."
        for sid in sup:
            if sid not in known_source_ids:
                return False, f"Source contradictoire inconnue : {sid}"
    elif cat == "cadre_manquant":
        dims = candidate.get("missing_dimensions") or []
        if not dims or not set(dims).issubset(MISSING_DIMENSIONS):
            return False, "cadre_manquant exige missing_dimensions valide et non vide."
    elif cat == "cadrage_rhetorique":
        if not (candidate.get("rhetorical_pattern") or "").strip():
            return False, "cadrage_rhetorique exige rhetorical_pattern non vide."

    return True, None


def detect_annotations_for_record(
    record: dict[str, Any],
    known_source_ids: set[str],
    *,
    id_prefix: str | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    """Détecte les candidats conformes pour un enregistrement normalisé.

    Retourne (annotations_retenues, candidats_rejetes).
    Si textual_check_status == 'non_effectue', retourne immédiatement ([], []).
    """
    if record.get("textual_check_status") != "effectue":
        return [], []

    item_id = record["id"]
    drawer = record["drawer"]
    prefix = id_prefix or f"sys-{item_id}"
    paragraphs: list[dict[str, str]] = record.get("all_paragraphs", [])
    paragraphs_by_id = {p["id"]: p["text"] for p in paragraphs}

    candidates: list[dict[str, Any]] = []
    counter = 0

    def next_id() -> str:
        nonlocal counter
        counter += 1
        return f"{prefix}-{counter:02d}"

    # 1. Fait contesté explicite (exige quote exacte + supporting_source_ids non vide).
    for claim in record.get("disputed_claims", []):
        quote = claim.get("quote", "")
        target_pid = claim.get("paragraph_id")
        matched_pid = None
        matched_start = -1

        if target_pid and target_pid in paragraphs_by_id:
            pos = paragraphs_by_id[target_pid].find(quote)
            if pos != -1:
                matched_pid = target_pid
                matched_start = pos
        else:
            for p in paragraphs:
                pos = p["text"].find(quote)
                if pos != -1:
                    matched_pid = p["id"]
                    matched_start = pos
                    break

        if matched_pid is not None and matched_start >= 0:
            candidates.append(
                {
                    "id": next_id(),
                    "target_drawer": drawer,
                    "target_id": item_id,
                    "anchor": {
                        "paragraph_id": matched_pid,
                        "exact_quote": quote,
                        "start_offset": matched_start,
                        "end_offset": matched_start + len(quote),
                    },
                    "category": "fait_conteste",
                    "short_justification": claim["justification"],
                    "is_isolated_word_exception": False,
                    "exception_rationale": None,
                    "supporting_source_ids": list(claim.get("supporting_source_ids", [])),
                }
            )

    # 2. Détection heuristique auditables : cadre_manquant et cadrage_rhetorique.
    for p in paragraphs:
        text = p["text"]
        pid = p["id"]

        for match in QUANTITATIVE_CLAIM_RE.finditer(text):
            missing = [
                dim for dim, pattern in DIMENSION_CUES.items() if not pattern.search(text)
            ]
            if missing:
                quote = match.group(0)
                dims_fr = ", ".join(missing)
                candidates.append(
                    {
                        "id": next_id(),
                        "target_drawer": drawer,
                        "target_id": item_id,
                        "anchor": {
                            "paragraph_id": pid,
                            "exact_quote": quote,
                            "start_offset": match.start(),
                            "end_offset": match.end(),
                        },
                        "category": "cadre_manquant",
                        "short_justification": (
                            f"Affirmation chiffrée sans précision détectée dans le paragraphe pour : {dims_fr}."
                        ),
                        "is_isolated_word_exception": False,
                        "exception_rationale": None,
                        "missing_dimensions": missing,
                    }
                )

        for pattern, pattern_name, justification in RHETORICAL_PATTERNS:
            for match in pattern.finditer(text):
                quote = match.group(0)
                candidates.append(
                    {
                        "id": next_id(),
                        "target_drawer": drawer,
                        "target_id": item_id,
                        "anchor": {
                            "paragraph_id": pid,
                            "exact_quote": quote,
                            "start_offset": match.start(),
                            "end_offset": match.end(),
                        },
                        "category": "cadrage_rhetorique",
                        "short_justification": justification,
                        "is_isolated_word_exception": False,
                        "exception_rationale": None,
                        "rhetorical_pattern": pattern_name,
                    }
                )

    accepted: list[dict[str, Any]] = []
    rejected: list[dict[str, str]] = []
    for cand in candidates:
        p_text = paragraphs_by_id.get(cand["anchor"]["paragraph_id"], "")
        ok, reason = enforce_highlight_contract(cand, p_text, known_source_ids)
        if ok:
            accepted.append(cand)
        else:
            rejected.append({"id": cand["id"], "reason": reason or "Non conforme"})

    return accepted, rejected
