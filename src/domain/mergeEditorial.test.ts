import { describe, expect, it } from "vitest";
import rawFeed from "../../public/feeds/pipeline_feed.json";
import { SEED_BUNDLE } from "../data/seedBundle";
import {
  mergeEditorialFeed,
  validateEditorialFeed,
  type EditorialFeedPayload,
} from "./mergeEditorial";

describe("Fusion éditoriale non destructive (pipeline local)", () => {
  it("valide le flux réel public/feeds/pipeline_feed.json et préserve les couches personnelles", () => {
    const validation = validateEditorialFeed(rawFeed);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);

    const { bundle, summary } = mergeEditorialFeed(
      SEED_BUNDLE,
      validation.feed!,
      "2026-12-25T16:30:00Z",
    );

    expect(summary.addedFlashes).toBe(2); // df-sobriete-eau-2026 + df-depeche-rss-2026
    expect(summary.updatedFlashes).toBe(1); // df-preprint-ia-2026
    expect(summary.addedCriticalUpdates).toBe(1); // upd-pipeline-001

    // Vérification stricte de préservation des données personnelles
    expect(bundle.personal_highlights).toEqual(SEED_BUNDLE.personal_highlights);
    expect(bundle.personal_notes).toEqual(SEED_BUNDLE.personal_notes);
    expect(bundle.user_item_states).toEqual(SEED_BUNDLE.user_item_states);
    expect(bundle.user_course_enrollments).toEqual(SEED_BUNDLE.user_course_enrollments);
    expect(bundle.pole_preferences).toEqual(SEED_BUNDLE.pole_preferences);

    // Vérification des règles métier sur les nouvelles fiches
    const depeche = bundle.digest_flashes.find((f) => f.id === "df-depeche-rss-2026")!;
    expect(depeche.verification_state.corroboration_status).toBe("indexe_non_recoupe");
    expect(depeche.verification_state.textual_check_status).toBe("non_effectue");
    expect(depeche.verification_state.unchecked_reason).toBe("texte_tronque");

    const eau = bundle.digest_flashes.find((f) => f.id === "df-sobriete-eau-2026")!;
    expect(eau.verification_state.corroboration_status).toBe("recoupe_multi_sources");
    const eauAnns = bundle.system_annotations.filter((a) => a.target_id === eau.id);
    expect(eauAnns.map((a) => a.category)).toContain("cadre_manquant");
    expect(eauAnns.map((a) => a.category)).toContain("cadrage_rhetorique");
  });

  it("rejette un flux éditorial violant les invariants (terme interdit ou temporal_maturity sur cours)", () => {
    const badTerm = JSON.parse(JSON.stringify(rawFeed)) as EditorialFeedPayload;
    badTerm.editorial.system_annotations[0].short_justification = "Propos faux et biaisé.";
    const r1 = validateEditorialFeed(badTerm);
    expect(r1.valid).toBe(false);
    expect(r1.errors.some((e) => e.includes("Terme fourre-tout interdit"))).toBe(true);

    const badCourse = JSON.parse(JSON.stringify(rawFeed)) as EditorialFeedPayload;
    badCourse.editorial.course_lessons.push({
      ...SEED_BUNDLE.course_lessons[0],
      temporal_maturity: "stabilise",
    } as never);
    const r2 = validateEditorialFeed(badCourse);
    expect(r2.valid).toBe(false);
    expect(r2.errors.some((e) => e.includes("temporal_maturity"))).toBe(true);
  });

  it("propage le statut 'retracte' sur les snapshots ciblés existants en cas de rétractation", () => {
    const retractFeed = JSON.parse(JSON.stringify(rawFeed)) as EditorialFeedPayload;
    const retractedFlash = JSON.parse(JSON.stringify(SEED_BUNDLE.digest_flashes[0]));
    retractedFlash.verification_state.correction_status = "retractation";
    retractFeed.editorial.digest_flashes = [retractedFlash];
    retractFeed.editorial.system_annotations = [];
    retractFeed.editorial.update_events = [];

    const { bundle, summary } = mergeEditorialFeed(SEED_BUNDLE, retractFeed);
    expect(summary.retractedSnapshots).toBeGreaterThanOrEqual(1);
    const snap = bundle.source_snapshots.find((s) => s.target_id === "df-elec-2026");
    expect(snap?.availability_status).toBe("retracte");
  });
});
