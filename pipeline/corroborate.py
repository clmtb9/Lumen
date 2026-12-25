"""Recoupement par famille de documents, garde-fou anti faux recoupement, conflits et routage des mises à jour.

Règle clé (AGENT.md / cahier_des_charges_lumen.md) :
- Indexation ≠ validation : deux reprises partageant le même origin_group
  (ex. dépêche d'agence reprise par deux titres) comptent pour UNE seule origine.
- En cas de conflit : positions datées et ordonnées par robustesse méthodologique,
  sans jamais ajouter de champ de verdict (winner, is_true, verdict).
"""

from __future__ import annotations

from typing import Any

EVIDENCE_HIERARCHY: dict[str, int] = {
    "synthese_meta_analyse": 1,
    "etude_primaire": 2,
    "rapport_institutionnel": 3,
    "enquete_presse": 4,
    "signal_precoce": 5,
}

PRIMARY_OR_REVIEW_FAMILIES = {"etude_revue", "texte_institutionnel"}


def _normalize_origin_group(source: dict[str, Any]) -> str:
    group = source.get("origin_group") or source.get("source_name") or source.get("id", "")
    return str(group).strip().lower()


def compute_corroboration_status(sources: list[dict[str, Any]]) -> str:
    """Calcule corroboration_status en empêchant tout faux recoupement."""
    if not sources:
        return "indexe_non_recoupe"

    corroborating_origins: set[str] = set()
    has_identified_primary = False

    for src in sources:
        origin = _normalize_origin_group(src)
        corroborates = bool(src.get("corroborates_claim", False))
        if corroborates and origin:
            corroborating_origins.add(origin)

        if (
            src.get("document_family") in PRIMARY_OR_REVIEW_FAMILIES
            and src.get("document_nature")
            in {"source_primaire_institutionnelle", "synthese_meta_analyse"}
        ):
            has_identified_primary = True
        elif corroborates and src.get("document_nature") == "signal_precoce":
            # Un signal précoce (prépublication) identifié peut rester en source_unique_identifiee
            has_identified_primary = True

    if len(corroborating_origins) >= 2:
        return "recoupe_multi_sources"

    if len(corroborating_origins) == 1 and has_identified_primary:
        return "source_unique_identifiee"

    if any(src.get("in_progress_review") for src in sources):
        return "en_cours_recoupement"

    # Par défaut (y compris 2 reprises du même origin_group non corroborées) :
    return "indexe_non_recoupe"


def clean_source_ref(source: dict[str, Any]) -> dict[str, Any]:
    """Ne conserve que les champs conformes à SourceRef dans lumen.schema.json."""
    return {
        "id": source["id"],
        "doi_or_id": source["doi_or_id"],
        "title": source["title"],
        "source_name": source["source_name"],
        "document_family": source["document_family"],
        "document_nature": source["document_nature"],
        "url": source["url"],
        "published_at": source["published_at"],
        "accessed_at": source["accessed_at"],
    }


def build_source_conflict(
    conflict_id: str,
    claim_in_dispute: str,
    raw_positions: list[dict[str, Any]],
) -> dict[str, Any]:
    """Construit un SourceConflict ordonné par robustesse méthodologique, sans verdict."""
    if len(raw_positions) < 2:
        raise ValueError(f"Un conflit ({conflict_id}) exige au moins 2 positions.")

    sorted_positions = sorted(
        raw_positions,
        key=lambda p: (
            EVIDENCE_HIERARCHY.get(p.get("evidence_tier", "signal_precoce"), 99),
            p.get("dated_at", ""),
        ),
    )

    positions: list[dict[str, Any]] = []
    for rank, pos in enumerate(sorted_positions, start=1):
        positions.append(
            {
                "position_id": pos.get("position_id", f"pos-{rank:02d}"),
                "methodological_rank": rank,
                "evidence_tier": pos["evidence_tier"],
                "source_id": pos["source_id"],
                "dated_at": pos["dated_at"],
                "summary": pos["summary"],
            }
        )

    return {
        "id": conflict_id,
        "claim_in_dispute": claim_in_dispute,
        "positions": positions,
    }


def build_update_event(
    *,
    event_id: str,
    target_drawer: str,
    target_id: str,
    correction_status: str,
    summary: str,
    occurred_at: str,
    source_ids: list[str],
    course_id: str | None = None,
    is_course_evolution: bool = False,
) -> dict[str, Any]:
    """Route un événement de mise à jour sur le canal strictement autorisé."""
    if is_course_evolution:
        if target_drawer != "parcours_cours" or not course_id:
            raise ValueError(
                "Une évolution de cours exige target_drawer='parcours_cours' et un course_id."
            )
        return {
            "id": event_id,
            "target_drawer": target_drawer,
            "target_id": target_id,
            "course_id": course_id,
            "severity": "evolution_cours",
            "channel": "course_card",
            "marks_item": correction_status != "aucun",
            "summary": summary,
            "occurred_at": occurred_at,
            "source_ids": source_ids,
        }

    if correction_status in {"erratum", "correction_majeure", "retractation"}:
        return {
            "id": event_id,
            "target_drawer": target_drawer,
            "target_id": target_id,
            "course_id": None,
            "severity": "critique",
            "channel": "updates_tab",
            "marks_item": True,
            "summary": summary,
            "occurred_at": occurred_at,
            "source_ids": source_ids,
        }

    return {
        "id": event_id,
        "target_drawer": target_drawer,
        "target_id": target_id,
        "course_id": None,
        "severity": "mineure",
        "channel": "item_history",
        "marks_item": False,
        "summary": summary,
        "occurred_at": occurred_at,
        "source_ids": source_ids,
    }
