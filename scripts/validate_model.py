#!/usr/bin/env python3
"""Validateur stdlib du modèle conceptuel de données Lumen (v1).

Vérifie :
1. La validité structurelle de schema/lumen.schema.json et la présence des définitions critiques.
2. Tous les invariants métier de docs/contrat_surlignages.md et docs/modele_donnees.md
   sur un bundle JSON (par défaut schema/examples/sample_bundle.json).
3. Avec --run-tests : une suite de tests négatifs confirmant que les violations critiques sont rejetées.
"""

from __future__ import annotations

import argparse
import copy
import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SCHEMA_PATH = ROOT / "schema" / "lumen.schema.json"
DEFAULT_BUNDLE_PATH = ROOT / "schema" / "examples" / "sample_bundle.json"

REQUIRED_BUNDLE_KEYS = {
    "schema_version",
    "generated_at",
    "topics",
    "pole_preferences",
    "sources",
    "source_conflicts",
    "digest_flashes",
    "long_dossiers",
    "courses",
    "course_lessons",
    "system_annotations",
    "update_events",
    "personal_highlights",
    "personal_notes",
    "user_item_states",
    "user_course_enrollments",
    "source_snapshots",
}

DRAWERS = {"digest_flash", "dossier_long", "parcours_cours"}
TEMPORAL_MATURITIES = {"a_chaud", "en_consolidation", "stabilise"}
DOCUMENT_NATURES = {
    "source_primaire_institutionnelle",
    "synthese_meta_analyse",
    "presse_recoupee",
    "signal_precoce",
}
DOCUMENT_FAMILIES = {
    "etude_revue",
    "texte_institutionnel",
    "presse_recoupee",
    "archive_cours",
}
CORROBORATION_STATUSES = {
    "recoupe_multi_sources",
    "source_unique_identifiee",
    "en_cours_recoupement",
    "indexe_non_recoupe",
}
UNCHECKED_REASONS = {
    "texte_absent",
    "texte_tronque",
    "format_non_analysable",
    "analyse_non_lancee",
}
CORRECTION_STATUSES = {"aucun", "erratum", "correction_majeure", "retractation"}
ANNOTATION_CATEGORIES = {"fait_conteste", "cadre_manquant", "cadrage_rhetorique"}
MISSING_DIMENSIONS = {"perimetre", "echantillon", "periode", "methode"}
FRAMING_DIMENSIONS = {"angle", "echelle", "periode"}
FOCUS_PRIORITIES = {"prioritaire", "normal", "pause"}
SYNTHESIS_MODES = {"ai_grounded"}
FORBIDDEN_VERDICT_FIELDS = {"winner", "is_true", "verdict", "preferred_position"}
FORBIDDEN_CATCHALL_TERMS = {
    "tendancieux",
    "tendancieuse",
    "biaise",
    "biaisee",
    "faux",
    "fausse",
    "propagande",
    "manipulateur",
    "manipulatrice",
    "desinformation",
}


def normalize_for_check(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return stripped.lower()


def find_forbidden_terms(text: str) -> list[str]:
    norm = normalize_for_check(text)
    found: list[str] = []
    for term in sorted(FORBIDDEN_CATCHALL_TERMS):
        if re.search(rf"\b{re.escape(term)}\b", norm):
            found.append(term)
    return found


def validate_schema_file(schema_path: Path) -> list[str]:
    errors: list[str] = []
    try:
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
    except Exception as exc:
        return [f"Impossible de lire le schéma JSON ({schema_path}): {exc}"]

    if schema.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
        errors.append("Le schéma doit déclarer JSON Schema Draft 2020-12.")

    defs = schema.get("$defs", {})
    expected_defs = {
        "DigestFlash",
        "LongDossier",
        "Course",
        "CourseLesson",
        "DocumentNatureBadge",
        "VerificationStateBadge",
        "LimitsBox",
        "SourceRef",
        "SourceConflict",
        "SystemAnnotation",
        "UpdateEvent",
        "PersonalHighlight",
        "PersonalNote",
        "UserItemState",
        "UserCourseEnrollment",
        "SourceSnapshot",
    }
    missing = sorted(expected_defs - set(defs.keys()))
    if missing:
        errors.append(f"Définitions manquantes dans $defs : {', '.join(missing)}")

    for course_def in ("Course", "CourseLesson"):
        d = defs.get(course_def, {})
        not_req = d.get("not", {}).get("required", [])
        if "temporal_maturity" not in not_req:
            errors.append(f"{course_def} doit interdire explicitement 'temporal_maturity'.")

    return errors


def _validate_badges(
    item_id: str, item: dict[str, Any], errors: list[str]
) -> None:
    doc_nature = item.get("document_nature")
    ver_state = item.get("verification_state")
    if not isinstance(doc_nature, dict):
        errors.append(f"[{item_id}] document_nature manquant ou invalide.")
    else:
        if doc_nature.get("nature") not in DOCUMENT_NATURES:
            errors.append(f"[{item_id}] document_nature.nature invalide : {doc_nature.get('nature')!r}.")
        if doc_nature.get("document_family") not in DOCUMENT_FAMILIES:
            errors.append(
                f"[{item_id}] document_nature.document_family invalide : {doc_nature.get('document_family')!r}."
            )

    if not isinstance(ver_state, dict):
        errors.append(f"[{item_id}] verification_state manquant ou invalide.")
    else:
        if ver_state.get("corroboration_status") not in CORROBORATION_STATUSES:
            errors.append(
                f"[{item_id}] verification_state.corroboration_status invalide : {ver_state.get('corroboration_status')!r}."
            )
        check_status = ver_state.get("textual_check_status")
        reason = ver_state.get("unchecked_reason")
        if check_status not in {"effectue", "non_effectue"}:
            errors.append(f"[{item_id}] textual_check_status invalide : {check_status!r}.")
        elif check_status == "non_effectue" and reason not in UNCHECKED_REASONS:
            errors.append(
                f"[{item_id}] textual_check_status='non_effectue' exige un unchecked_reason valide."
            )
        elif check_status == "effectue" and reason is not None:
            errors.append(
                f"[{item_id}] textual_check_status='effectue' exige unchecked_reason=null."
            )
        if ver_state.get("correction_status") not in CORRECTION_STATUSES:
            errors.append(
                f"[{item_id}] verification_state.correction_status invalide : {ver_state.get('correction_status')!r}."
            )


def _validate_limits_box(
    item_id: str, item: dict[str, Any], source_ids: set[str], errors: list[str]
) -> None:
    box = item.get("limits_box")
    if not isinstance(box, dict):
        errors.append(f"[{item_id}] limits_box obligatoire manquant.")
        return
    summary = box.get("compact_summary")
    if not isinstance(summary, str) or not summary.strip():
        errors.append(f"[{item_id}] limits_box.compact_summary vide ou manquant.")
    elif len(summary) > 180:
        errors.append(
            f"[{item_id}] limits_box.compact_summary dépasse 180 caractères ({len(summary)})."
        )
    items = box.get("items")
    if not isinstance(items, list) or not items:
        errors.append(f"[{item_id}] limits_box.items doit contenir au moins 1 entrée.")
        return
    for idx, entry in enumerate(items):
        if entry.get("kind") not in {"limite_methodologique", "contre_argument", "zone_grise"}:
            errors.append(f"[{item_id}] limits_box.items[{idx}].kind invalide.")
        if not isinstance(entry.get("summary"), str) or not entry["summary"].strip():
            errors.append(f"[{item_id}] limits_box.items[{idx}].summary vide.")
        for sid in entry.get("source_ids", []):
            if sid not in source_ids:
                errors.append(f"[{item_id}] limits_box référence une source inconnue : {sid}.")


def _detect_prerequisite_cycle(lessons_by_id: dict[str, dict[str, Any]]) -> list[str]:
    state: dict[str, int] = {}  # 0=unvisited, 1=visiting, 2=done
    cycles: list[str] = []

    def dfs(lid: str) -> None:
        state[lid] = 1
        for prereq in lessons_by_id[lid].get("recommended_prerequisite_ids", []):
            if prereq not in lessons_by_id:
                continue
            st = state.get(prereq, 0)
            if st == 1:
                cycles.append(f"{lid} -> {prereq}")
            elif st == 0:
                dfs(prereq)
        state[lid] = 2

    for lid in lessons_by_id:
        if state.get(lid, 0) == 0:
            dfs(lid)
    return cycles


def validate_bundle(bundle: dict[str, Any]) -> list[str]:
    errors: list[str] = []

    missing_keys = sorted(REQUIRED_BUNDLE_KEYS - set(bundle.keys()))
    if missing_keys:
        errors.append(f"Clés racine manquantes : {', '.join(missing_keys)}")
        return errors

    topics = {t["id"]: t for t in bundle["topics"]}
    for tid, topic in topics.items():
        if topic["is_pole"] and topic["parent_id"] is not None:
            errors.append(f"[{tid}] Un pôle racine (is_pole=true) doit avoir parent_id=null.")
        if not topic["is_pole"] and topic["parent_id"] not in topics:
            errors.append(f"[{tid}] parent_id inconnu pour sous-thème : {topic['parent_id']!r}.")
        if "focusPriority" in topic and topic["focusPriority"] not in FOCUS_PRIORITIES:
            errors.append(f"[{tid}] focusPriority invalide : {topic['focusPriority']!r}.")

    for pref in bundle["pole_preferences"]:
        pole = topics.get(pref["pole_id"])
        if not pole or not pole["is_pole"]:
            errors.append(f"[pole_preferences] pole_id invalide ou non racine : {pref['pole_id']!r}.")

    sources = {s["id"]: s for s in bundle["sources"]}
    source_ids = set(sources.keys())

    # Conflits entre sources (aucun verdict autorisé)
    conflicts = {c["id"]: c for c in bundle["source_conflicts"]}
    for cid, conflict in conflicts.items():
        for forbidden in FORBIDDEN_VERDICT_FIELDS:
            if forbidden in conflict:
                errors.append(f"[{cid}] Champ de verdict interdit sur SourceConflict : {forbidden}.")
        positions = conflict.get("positions", [])
        if len(positions) < 2:
            errors.append(f"[{cid}] SourceConflict doit exposer au moins 2 positions.")
            continue
        ranks = [p.get("methodological_rank") for p in positions]
        if any(not isinstance(r, int) or r < 1 for r in ranks):
            errors.append(f"[{cid}] methodological_rank doit être un entier >= 1.")
        elif ranks != sorted(ranks) or len(ranks) != len(set(ranks)):
            errors.append(
                f"[{cid}] Positions doivent être uniques et triées par methodological_rank croissant ({ranks})."
            )
        for pos in positions:
            for forbidden in FORBIDDEN_VERDICT_FIELDS:
                if forbidden in pos:
                    errors.append(f"[{cid}] Champ de verdict interdit sur ConflictPosition : {forbidden}.")
            if pos.get("source_id") not in source_ids:
                errors.append(f"[{cid}] ConflictPosition référence une source inconnue : {pos.get('source_id')!r}.")

    # Indexation des contenus adressables par (drawer, id)
    items_by_key: dict[tuple[str, str], dict[str, Any]] = {}
    paragraphs_by_item: dict[tuple[str, str], dict[str, str]] = {}
    chapters_by_dossier: dict[str, dict[str, set[str]]] = {}

    for df in bundle["digest_flashes"]:
        item_id = df["id"]
        if df.get("drawer") != "digest_flash":
            errors.append(f"[{item_id}] drawer doit valoir 'digest_flash'.")
        if not (3 <= df.get("estimated_minutes", 0) <= 5):
            errors.append(f"[{item_id}] DigestFlash estimated_minutes doit être compris entre 3 et 5.")
        if df.get("temporal_maturity") not in TEMPORAL_MATURITIES:
            errors.append(f"[{item_id}] DigestFlash exige un temporal_maturity valide.")
        _validate_badges(item_id, df, errors)
        _validate_limits_box(item_id, df, source_ids, errors)
        for sid in df.get("source_ids", []):
            if sid not in source_ids:
                errors.append(f"[{item_id}] source_id inconnu : {sid}.")
        for cid in df.get("conflict_ids", []):
            if cid not in conflicts:
                errors.append(f"[{item_id}] conflict_id inconnu : {cid}.")
        items_by_key[("digest_flash", item_id)] = df
        paragraphs_by_item[("digest_flash", item_id)] = {p["id"]: p["text"] for p in df["paragraphs"]}

    for dl in bundle["long_dossiers"]:
        item_id = dl["id"]
        if dl.get("drawer") != "dossier_long":
            errors.append(f"[{item_id}] drawer doit valoir 'dossier_long'.")
        if not isinstance(dl.get("scope"), str) or not dl["scope"].strip():
            errors.append(f"[{item_id}] LongDossier exige un périmètre (scope) explicite.")
        if dl.get("temporal_maturity") not in TEMPORAL_MATURITIES:
            errors.append(f"[{item_id}] LongDossier exige un temporal_maturity valide.")
        _validate_badges(item_id, dl, errors)
        _validate_limits_box(item_id, dl, source_ids, errors)
        for sid in dl.get("source_ids", []):
            if sid not in source_ids:
                errors.append(f"[{item_id}] source_id inconnu : {sid}.")
        for cid in dl.get("conflict_ids", []):
            if cid not in conflicts:
                errors.append(f"[{item_id}] conflict_id inconnu : {cid}.")
        p_map: dict[str, str] = {}
        c_map: dict[str, set[str]] = {}
        for chapter in dl["chapters"]:
            pids = {p["id"] for p in chapter["paragraphs"]}
            c_map[chapter["id"]] = pids
            for p in chapter["paragraphs"]:
                p_map[p["id"]] = p["text"]
        items_by_key[("dossier_long", item_id)] = dl
        paragraphs_by_item[("dossier_long", item_id)] = p_map
        chapters_by_dossier[item_id] = c_map

    courses: dict[str, dict[str, Any]] = {}
    for course in bundle["courses"]:
        cid = course["id"]
        if "temporal_maturity" in course:
            errors.append(f"[{cid}] 'temporal_maturity' est strictement interdit sur Course.")
        if course.get("synthesis_mode") not in SYNTHESIS_MODES:
            errors.append(f"[{cid}] Course exige synthesis_mode='ai_grounded'.")
        for sid in course.get("reference_source_ids", []):
            if sid not in source_ids:
                errors.append(f"[{cid}] reference_source_ids référence une source inconnue : {sid}.")
        id_card = course.get("identity_card")
        if (
            not isinstance(id_card, dict)
            or not id_card.get("scope")
            or not id_card.get("dominant_tradition")
            or not id_card.get("acknowledged_blind_spots")
        ):
            errors.append(f"[{cid}] Course.identity_card incomplète.")
        courses[cid] = course

    lessons_by_id: dict[str, dict[str, Any]] = {}
    lesson_to_course: dict[str, str] = {}
    for lesson in bundle["course_lessons"]:
        lid = lesson["id"]
        if lesson.get("drawer") != "parcours_cours":
            errors.append(f"[{lid}] drawer doit valoir 'parcours_cours'.")
        if "temporal_maturity" in lesson:
            errors.append(f"[{lid}] 'temporal_maturity' est strictement interdit sur CourseLesson.")
        if lesson.get("synthesis_mode") not in SYNTHESIS_MODES:
            errors.append(f"[{lid}] CourseLesson exige synthesis_mode='ai_grounded'.")
        srefs = lesson.get("source_refs")
        if not isinstance(srefs, list) or not srefs:
            errors.append(f"[{lid}] CourseLesson exige source_refs non vide.")
        else:
            for sid in srefs:
                if sid not in source_ids:
                    errors.append(f"[{lid}] source_refs référence une source inconnue : {sid}.")
        if lesson.get("course_id") not in courses:
            errors.append(f"[{lid}] course_id inconnu : {lesson.get('course_id')!r}.")
        else:
            lesson_to_course[lid] = lesson["course_id"]
        framing = lesson.get("chapter_framing_note")
        if framing is not None:
            dims = framing.get("changed_dimensions", [])
            if not dims or not set(dims).issubset(FRAMING_DIMENSIONS):
                errors.append(
                    f"[{lid}] chapter_framing_note.changed_dimensions invalide ou vide : {dims!r}."
                )
            if not framing.get("note", "").strip():
                errors.append(f"[{lid}] chapter_framing_note.note vide.")
        _validate_badges(lid, lesson, errors)
        _validate_limits_box(lid, lesson, source_ids, errors)
        for sid in lesson.get("source_ids", []):
            if sid not in source_ids:
                errors.append(f"[{lid}] source_id inconnu : {sid}.")
        for cid in lesson.get("conflict_ids", []):
            if cid not in conflicts:
                errors.append(f"[{lid}] conflict_id inconnu : {cid}.")
        lessons_by_id[lid] = lesson
        items_by_key[("parcours_cours", lid)] = lesson
        paragraphs_by_item[("parcours_cours", lid)] = {p["id"]: p["text"] for p in lesson["paragraphs"]}

    for cid, course in courses.items():
        for lid in course.get("lesson_ids", []):
            if lid not in lessons_by_id:
                errors.append(f"[{cid}] lesson_ids référence une leçon inconnue : {lid}.")

    for lid, lesson in lessons_by_id.items():
        for prereq in lesson.get("recommended_prerequisite_ids", []):
            if prereq not in lessons_by_id:
                errors.append(f"[{lid}] prérequis conseillé inconnu : {prereq}.")
            elif prereq == lid:
                errors.append(f"[{lid}] une leçon ne peut pas être son propre prérequis.")
    for cycle in _detect_prerequisite_cycle(lessons_by_id):
        errors.append(f"Cycle détecté dans recommended_prerequisite_ids : {cycle}.")

    # Vérification stricte de séparation des identifiants système / personnels
    sys_ids = {a["id"] for a in bundle["system_annotations"]}
    ph_ids = {h["id"] for h in bundle["personal_highlights"]}
    pn_ids = {n["id"] for n in bundle["personal_notes"]}
    overlap_sys_pers = sys_ids & (ph_ids | pn_ids)
    if overlap_sys_pers:
        errors.append(
            f"Collision d'identifiants entre couche système et couche personnelle : {sorted(overlap_sys_pers)}."
        )

    # Validation des annotations système
    sys_count_by_item: dict[tuple[str, str], int] = {}
    for ann in bundle["system_annotations"]:
        aid = ann["id"]
        key = (ann.get("target_drawer"), ann.get("target_id"))
        if key not in items_by_key:
            errors.append(f"[{aid}] Cible inconnue : {key}.")
            continue
        sys_count_by_item[key] = sys_count_by_item.get(key, 0) + 1

        cat = ann.get("category")
        if cat not in ANNOTATION_CATEGORIES:
            errors.append(f"[{aid}] Catégorie interdite : {cat!r}.")

        anchor = ann.get("anchor", {})
        pid = anchor.get("paragraph_id")
        quote = anchor.get("exact_quote", "")
        start = anchor.get("start_offset")
        end = anchor.get("end_offset")
        p_text = paragraphs_by_item[key].get(pid)
        if p_text is None:
            errors.append(f"[{aid}] paragraph_id introuvable dans {key} : {pid!r}.")
        elif not isinstance(start, int) or not isinstance(end, int) or not (0 <= start < end <= len(p_text)):
            errors.append(f"[{aid}] Offsets invalides [{start}:{end}] sur {pid} (longueur {len(p_text)}).")
        elif p_text[start:end] != quote:
            errors.append(
                f"[{aid}] exact_quote ne correspond pas à text[{start}:{end}] "
                f"(attendu={p_text[start:end]!r}, reçu={quote!r})."
            )

        words = [w for w in quote.strip().split() if w]
        if len(words) < 2:
            if not ann.get("is_isolated_word_exception"):
                errors.append(
                    f"[{aid}] Mot isolé interdit sans is_isolated_word_exception=true ({quote!r})."
                )
            elif not (ann.get("exception_rationale") or "").strip():
                errors.append(
                    f"[{aid}] is_isolated_word_exception=true exige exception_rationale non vide."
                )

        justif = ann.get("short_justification", "")
        if not isinstance(justif, str) or not justif.strip():
            errors.append(f"[{aid}] short_justification obligatoire et non vide.")
        elif len(justif) > 280:
            errors.append(f"[{aid}] short_justification dépasse 280 caractères ({len(justif)}).")

        for field_name in ("short_justification", "rhetorical_pattern", "exception_rationale", "category"):
            val = ann.get(field_name)
            if isinstance(val, str):
                bad = find_forbidden_terms(val)
                if bad:
                    errors.append(
                        f"[{aid}] Terme fourre-tout interdit dans {field_name} : {', '.join(bad)}."
                    )

        if cat == "fait_conteste":
            sup = ann.get("supporting_source_ids") or []
            if not sup:
                errors.append(f"[{aid}] fait_conteste exige supporting_source_ids non vide.")
            for sid in sup:
                if sid not in source_ids:
                    errors.append(f"[{aid}] supporting_source_ids inconnu : {sid}.")
        elif cat == "cadre_manquant":
            dims = ann.get("missing_dimensions") or []
            if not dims or not set(dims).issubset(MISSING_DIMENSIONS):
                errors.append(f"[{aid}] cadre_manquant exige missing_dimensions valide et non vide.")
        elif cat == "cadrage_rhetorique":
            if not (ann.get("rhetorical_pattern") or "").strip():
                errors.append(f"[{aid}] cadrage_rhetorique exige rhetorical_pattern non vide.")

    # Cohérence états vides
    for key, item in items_by_key.items():
        check_status = item.get("verification_state", {}).get("textual_check_status")
        if check_status == "non_effectue" and sys_count_by_item.get(key, 0) > 0:
            errors.append(
                f"[{key[1]}] textual_check_status='non_effectue' interdit toute SystemAnnotation attachée."
            )

    # Validation surlignages et notes personnels
    annotated_items: set[tuple[str, str]] = set()
    for ph in bundle["personal_highlights"]:
        hid = ph["id"]
        key = (ph["target_drawer"], ph["target_id"])
        if key not in items_by_key:
            errors.append(f"[{hid}] PersonalHighlight cible inconnue : {key}.")
            continue
        annotated_items.add(key)
        anchor = ph["anchor"]
        p_text = paragraphs_by_item[key].get(anchor["paragraph_id"])
        if p_text is None:
            errors.append(f"[{hid}] PersonalHighlight paragraph_id inconnu : {anchor['paragraph_id']!r}.")
        elif p_text[anchor["start_offset"] : anchor["end_offset"]] != anchor["exact_quote"]:
            errors.append(f"[{hid}] PersonalHighlight exact_quote ne correspond pas aux offsets.")

    for pn in bundle["personal_notes"]:
        nid = pn["id"]
        key = (pn["target_drawer"], pn["target_id"])
        if key not in items_by_key:
            errors.append(f"[{nid}] PersonalNote cible inconnue : {key}.")
            continue
        annotated_items.add(key)
        if pn["highlight_id"] is not None and pn["highlight_id"] not in ph_ids:
            errors.append(f"[{nid}] PersonalNote highlight_id inconnu : {pn['highlight_id']!r}.")

    # Validation états utilisateur & cours suivis
    saved_items: set[tuple[str, str]] = set()
    for st in bundle["user_item_states"]:
        key = (st["target_drawer"], st["target_id"])
        if key not in items_by_key:
            errors.append(f"[user_item_states] Cible inconnue : {key}.")
            continue
        if st["is_saved"]:
            saved_items.add(key)
        rp = st["reading_progress"]
        if rp is not None:
            if key[0] != "dossier_long":
                errors.append(f"[user_item_states] reading_progress réservé à dossier_long ({key}).")
            else:
                cmap = chapters_by_dossier.get(key[1], {})
                if rp["chapter_id"] not in cmap or rp["paragraph_id"] not in cmap[rp["chapter_id"]]:
                    errors.append(f"[user_item_states] reading_progress invalide pour {key} : {rp}.")
                if not (0.0 <= rp["local_progress_ratio"] <= 1.0):
                    errors.append(f"[user_item_states] local_progress_ratio hors [0, 1] pour {key}.")

    followed_courses: set[str] = set()
    for enr in bundle["user_course_enrollments"]:
        if enr["course_id"] not in courses:
            errors.append(f"[user_course_enrollments] course_id inconnu : {enr['course_id']!r}.")
        elif enr["is_followed"]:
            followed_courses.add(enr["course_id"])

    # Validation archivage ciblé (anti-liens morts)
    for snap in bundle["source_snapshots"]:
        sid = snap["id"]
        key = (snap["target_drawer"], snap["target_id"])
        if key not in items_by_key:
            errors.append(f"[{sid}] SourceSnapshot cible inconnue : {key}.")
            continue
        if snap["source_id"] not in source_ids:
            errors.append(f"[{sid}] SourceSnapshot source_id inconnu : {snap['source_id']!r}.")
        reason = snap["trigger_reason"]
        is_saved = key in saved_items
        is_annotated = key in annotated_items
        is_in_followed_course = (
            key[0] == "parcours_cours" and lesson_to_course.get(key[1]) in followed_courses
        )
        if not (is_saved or is_annotated or is_in_followed_course):
            errors.append(
                f"[{sid}] Archivage ciblé violé : {key} n'est ni sauvegardé, ni annoté, ni dans un cours suivi."
            )
        if reason == "saved" and not is_saved:
            errors.append(f"[{sid}] trigger_reason='saved' mais {key} n'est pas sauvegardé.")
        if reason == "annotated" and not is_annotated:
            errors.append(f"[{sid}] trigger_reason='annotated' mais {key} n'est pas annoté.")
        if reason == "course_followed" and not is_in_followed_course:
            errors.append(f"[{sid}] trigger_reason='course_followed' mais {key} n'appartient pas à un cours suivi.")

    # Validation routage des mises à jour
    for ev in bundle["update_events"]:
        eid = ev["id"]
        key = (ev["target_drawer"], ev["target_id"])
        if key not in items_by_key:
            errors.append(f"[{eid}] UpdateEvent cible inconnue : {key}.")
        sev = ev["severity"]
        ch = ev["channel"]
        marks = ev["marks_item"]
        if sev == "critique":
            if ch != "updates_tab" or marks is not True:
                errors.append(
                    f"[{eid}] severity='critique' exige channel='updates_tab' et marks_item=true."
                )
        elif sev == "mineure":
            if ch != "item_history" or marks is not False:
                errors.append(
                    f"[{eid}] severity='mineure' exige channel='item_history' et marks_item=false."
                )
        elif sev == "evolution_cours":
            if ch != "course_card" or ev["target_drawer"] != "parcours_cours" or ev["course_id"] not in courses:
                errors.append(
                    f"[{eid}] severity='evolution_cours' exige channel='course_card', "
                    "target_drawer='parcours_cours' et un course_id valide."
                )
        else:
            errors.append(f"[{eid}] severity invalide : {sev!r}.")

    return errors


def run_negative_tests(base_bundle: dict[str, Any]) -> list[str]:
    failures: list[str] = []

    def expect_rejected(name: str, mutator: Any, expected_substring: str) -> None:
        mutated = copy.deepcopy(base_bundle)
        mutator(mutated)
        errs = validate_bundle(mutated)
        if not errs:
            failures.append(f"Test négatif '{name}' : le validateur a accepté un bundle invalide.")
        elif not any(expected_substring in e for e in errs):
            failures.append(
                f"Test négatif '{name}' : rejeté mais sans mention de {expected_substring!r}. Erreurs : {errs}"
            )
        else:
            print(f"  [OK rejet attendu] {name}")

    expect_rejected(
        "temporal_maturity interdit sur CourseLesson",
        lambda b: b["course_lessons"][0].__setitem__("temporal_maturity", "stabilise"),
        "strictement interdit sur CourseLesson",
    )
    expect_rejected(
        "terme fourre-tout 'biaisé' interdit",
        lambda b: b["system_annotations"][0].__setitem__(
            "short_justification", "Formulation très biaisée dans le rapport."
        ),
        "Terme fourre-tout interdit",
    )
    expect_rejected(
        "mot isolé interdit sans exception",
        lambda b: b["system_annotations"][0]["anchor"].update(
            {
                "exact_quote": b["digest_flashes"][0]["paragraphs"][0]["text"].split()[0],
                "start_offset": 0,
                "end_offset": len(b["digest_flashes"][0]["paragraphs"][0]["text"].split()[0]),
            }
        ),
        "Mot isolé interdit",
    )
    expect_rejected(
        "evolution_cours routé vers updates_tab interdit",
        lambda b: next(e for e in b["update_events"] if e["severity"] == "evolution_cours").__setitem__(
            "channel", "updates_tab"
        ),
        "severity='evolution_cours' exige channel='course_card'",
    )
    expect_rejected(
        "snapshot sur contenu non sauvegardé/non annoté/non suivi interdit",
        lambda b: (
            b["user_course_enrollments"][0].__setitem__("is_followed", False),
        ),
        "Archivage ciblé violé",
    )
    expect_rejected(
        "offset exact_quote décalé interdit",
        lambda b: b["system_annotations"][0]["anchor"].__setitem__("start_offset", 1),
        "ne correspond pas",
    )
    expect_rejected(
        "limits_box manquant interdit",
        lambda b: b["digest_flashes"][0].pop("limits_box"),
        "limits_box obligatoire manquant",
    )
    expect_rejected(
        "synthesis_mode et source_refs obligatoires sur CourseLesson",
        lambda b: (
            b["course_lessons"][0].pop("synthesis_mode"),
            b["course_lessons"][0].__setitem__("source_refs", []),
        ),
        "synthesis_mode='ai_grounded'",
    )

    return failures


def main() -> int:
    parser = argparse.ArgumentParser(description="Valide le schéma et le bundle témoin Lumen v1.")
    parser.add_argument("--schema", type=Path, default=DEFAULT_SCHEMA_PATH)
    parser.add_argument("--bundle", type=Path, default=DEFAULT_BUNDLE_PATH)
    parser.add_argument("--run-tests", action="store_true", help="Exécute les tests négatifs.")
    args = parser.parse_args()

    schema_errors = validate_schema_file(args.schema)
    if schema_errors:
        print("ÉCHEC validation du schéma :")
        for err in schema_errors:
            print(f"  - {err}")
        return 1
    print(f"[OK] Schéma valide : {args.schema.relative_to(ROOT)}")

    bundle = json.loads(args.bundle.read_text(encoding="utf-8"))
    bundle_errors = validate_bundle(bundle)
    if bundle_errors:
        print("ÉCHEC validation du bundle témoin :")
        for err in bundle_errors:
            print(f"  - {err}")
        return 1
    print(f"[OK] Bundle témoin valide : {args.bundle.relative_to(ROOT)}")

    if args.run_tests:
        print("Exécution des tests négatifs :")
        failures = run_negative_tests(bundle)
        if failures:
            print("ÉCHEC des tests négatifs :")
            for fail in failures:
                print(f"  - {fail}")
            return 1
        print("[OK] Tous les tests négatifs (8/8) ont été rejetés comme attendu.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
