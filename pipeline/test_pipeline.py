"""Tests unitaires du pipeline local-first Lumen (Python stdlib uniquement)."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

from pipeline.build_bundle import build_editorial_feed, merge_feed_for_validation
from pipeline.collect import load_inbox_directory, normalize_inbox_record
from pipeline.corroborate import (
    build_source_conflict,
    build_update_event,
    compute_corroboration_status,
)
from pipeline.verify_highlights import (
    detect_annotations_for_record,
    enforce_highlight_contract,
)
from validate_model import validate_bundle


class TestPipeline(unittest.TestCase):
    def test_absent_and_truncated_text_skip_highlights(self) -> None:
        empty = normalize_inbox_record(
            {"id": "df-empty", "drawer": "digest_flash", "raw_text": "   "}
        )
        self.assertEqual(empty["textual_check_status"], "non_effectue")
        self.assertEqual(empty["unchecked_reason"], "texte_absent")
        accepted, rejected = detect_annotations_for_record(empty, set())
        self.assertEqual(accepted, [])
        self.assertEqual(rejected, [])

        trunc = normalize_inbox_record(
            {
                "id": "df-trunc",
                "drawer": "digest_flash",
                "raw_text": "Une étude évoque une baisse de 30 % mais le flux est coupé...",
            }
        )
        self.assertEqual(trunc["textual_check_status"], "non_effectue")
        self.assertEqual(trunc["unchecked_reason"], "texte_tronque")
        accepted, _ = detect_annotations_for_record(trunc, set())
        self.assertEqual(accepted, [])

    def test_anti_false_corroboration(self) -> None:
        # Deux médias reprenant la même dépêche d'agence -> 1 seule origine
        same_origin = [
            {
                "id": "s1",
                "origin_group": "afp-wire",
                "document_family": "presse_recoupee",
                "document_nature": "presse_recoupee",
                "corroborates_claim": True,
            },
            {
                "id": "s2",
                "origin_group": "afp-wire",
                "document_family": "presse_recoupee",
                "document_nature": "presse_recoupee",
                "corroborates_claim": True,
            },
        ]
        self.assertEqual(compute_corroboration_status(same_origin), "indexe_non_recoupe")

        # Deux origines indépendantes corroborantes -> recoupe_multi_sources
        independent = [
            {
                "id": "s1",
                "origin_group": "agence-a",
                "document_family": "texte_institutionnel",
                "document_nature": "source_primaire_institutionnelle",
                "corroborates_claim": True,
            },
            {
                "id": "s2",
                "origin_group": "media-b",
                "document_family": "presse_recoupee",
                "document_nature": "presse_recoupee",
                "corroborates_claim": True,
            },
        ]
        self.assertEqual(compute_corroboration_status(independent), "recoupe_multi_sources")

    def test_detects_missing_frame_and_rhetorical_framing_exact_offsets(self) -> None:
        rec = normalize_inbox_record(
            {
                "id": "df-test",
                "drawer": "digest_flash",
                "raw_text": (
                    "Le rapport mentionne une baisse de 18 % des coûts d'exploitation.\n\n"
                    "Les auteurs parlent d'une révolution sans précédent pour toute la filière."
                ),
            }
        )
        accepted, rejected = detect_annotations_for_record(rec, set())
        self.assertEqual(rejected, [])
        categories = {a["category"] for a in accepted}
        self.assertIn("cadre_manquant", categories)
        self.assertIn("cadrage_rhetorique", categories)

        by_pid = {p["id"]: p["text"] for p in rec["all_paragraphs"]}
        for ann in accepted:
            anc = ann["anchor"]
            self.assertEqual(
                by_pid[anc["paragraph_id"]][anc["start_offset"] : anc["end_offset"]],
                anc["exact_quote"],
            )

    def test_contract_filter_rejects_forbidden_terms_and_isolated_words(self) -> None:
        text = "Ce bilan annonce un chiffre surprenant."
        ok_term, reason_term = enforce_highlight_contract(
            {
                "category": "cadrage_rhetorique",
                "anchor": {"exact_quote": "un chiffre", "start_offset": 17, "end_offset": 27},
                "short_justification": "Formulation très biaisée.",
                "is_isolated_word_exception": False,
                "exception_rationale": None,
                "rhetorical_pattern": "amplification",
            },
            text,
            set(),
        )
        self.assertFalse(ok_term)
        self.assertIn("Terme fourre-tout interdit", reason_term or "")

        ok_word, reason_word = enforce_highlight_contract(
            {
                "category": "cadre_manquant",
                "anchor": {"exact_quote": "bilan", "start_offset": 3, "end_offset": 8},
                "short_justification": "Manque de précision sur le périmètre.",
                "is_isolated_word_exception": False,
                "exception_rationale": None,
                "missing_dimensions": ["perimetre"],
            },
            text,
            set(),
        )
        self.assertFalse(ok_word)
        self.assertIn("Mot isolé interdit", reason_word or "")

    def test_conflict_builder_orders_by_robustness_without_verdict(self) -> None:
        conf = build_source_conflict(
            "conf-test",
            "Évaluation d'un indicateur",
            [
                {
                    "evidence_tier": "signal_precoce",
                    "source_id": "src-early",
                    "dated_at": "2026-10-01",
                    "summary": "Signal initial",
                },
                {
                    "evidence_tier": "synthese_meta_analyse",
                    "source_id": "src-meta",
                    "dated_at": "2026-06-01",
                    "summary": "Méta-analyse",
                },
            ],
        )
        self.assertEqual(conf["positions"][0]["source_id"], "src-meta")
        self.assertEqual(conf["positions"][0]["methodological_rank"], 1)
        self.assertEqual(conf["positions"][1]["methodological_rank"], 2)
        for forbidden in ("winner", "is_true", "verdict"):
            self.assertNotIn(forbidden, conf)

    def test_update_event_routing(self) -> None:
        crit = build_update_event(
            event_id="u1",
            target_drawer="digest_flash",
            target_id="df-1",
            correction_status="retractation",
            summary="Rétractation officielle.",
            occurred_at="2026-12-25T15:00:00Z",
            source_ids=["src-1"],
        )
        self.assertEqual(crit["channel"], "updates_tab")
        self.assertTrue(crit["marks_item"])

        evo = build_update_event(
            event_id="u2",
            target_drawer="parcours_cours",
            target_id="lesson-1",
            course_id="course-1",
            correction_status="aucun",
            summary="Ajout de section.",
            occurred_at="2026-12-25T15:00:00Z",
            source_ids=["src-1"],
            is_course_evolution=True,
        )
        self.assertEqual(evo["channel"], "course_card")

    def test_inbox_end_to_end_passes_model_validator(self) -> None:
        base = json.loads((ROOT / "schema" / "examples" / "sample_bundle.json").read_text(encoding="utf-8"))
        records = load_inbox_directory(ROOT / "pipeline" / "inbox")
        feed = build_editorial_feed(records, base, generated_at="2026-12-25T16:00:00Z")
        merged = merge_feed_for_validation(base, feed)
        self.assertEqual(validate_bundle(merged), [])

        by_id = {i["id"]: i for i in feed["pipeline_report"]["items"]}
        self.assertEqual(by_id["df-sobriete-eau-2026"]["corroboration_status"], "recoupe_multi_sources")
        self.assertEqual(by_id["df-depeche-rss-2026"]["corroboration_status"], "indexe_non_recoupe")
        self.assertEqual(by_id["df-depeche-rss-2026"]["textual_check_status"], "non_effectue")
        self.assertEqual(by_id["df-depeche-rss-2026"]["unchecked_reason"], "texte_tronque")
        self.assertEqual(by_id["df-preprint-ia-2026"]["corroboration_status"], "source_unique_identifiee")


if __name__ == "__main__":
    unittest.main()
