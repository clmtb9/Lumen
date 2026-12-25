import { describe, expect, it } from "vitest";
import { SEED_BUNDLE } from "../data/seedBundle";
import { getItemArchivingEligibility, syncTargetedSnapshots } from "./archiving";
import {
  exportItemToJson,
  exportItemToMarkdown,
  validateImportedBundle,
} from "./exportImport";
import {
  DEFAULT_CATEGORY_VISIBILITY,
  EMPTY_STATE_CHECKED,
  EMPTY_STATE_UNCHECKED,
  getEmptyHighlightNotice,
  getVisibleSystemAnnotations,
  segmentParagraphText,
} from "./highlights";
import type { LumenBundle } from "./types";

describe("Contrat des 3 surlignages & Mode lecture nue", () => {
  it("masque cadrage_rhetorique par défaut sur Digest flash uniquement", () => {
    expect(DEFAULT_CATEGORY_VISIBILITY.digest_flash).toEqual({
      fait_conteste: true,
      cadre_manquant: true,
      cadrage_rhetorique: false,
    });
    expect(DEFAULT_CATEGORY_VISIBILITY.dossier_long.cadrage_rhetorique).toBe(true);
    expect(DEFAULT_CATEGORY_VISIBILITY.parcours_cours.cadrage_rhetorique).toBe(true);
  });

  it("Mode lecture nue masque uniquement les surlignages système", () => {
    const df1Anns = SEED_BUNDLE.system_annotations.filter(
      (a) => a.target_drawer === "digest_flash" && a.target_id === "df-elec-2026",
    );
    const visibleDefault = getVisibleSystemAnnotations(
      df1Anns,
      DEFAULT_CATEGORY_VISIBILITY.digest_flash,
      false,
    );
    expect(visibleDefault.map((a) => a.category)).toEqual([
      "fait_conteste",
      "cadre_manquant",
    ]);

    const visibleBare = getVisibleSystemAnnotations(
      df1Anns,
      DEFAULT_CATEGORY_VISIBILITY.digest_flash,
      true,
    );
    expect(visibleBare).toHaveLength(0);

    // La segmentation conserve les surlignages personnels quand visibleSys est vide
    const p = SEED_BUNDLE.long_dossiers[0].chapters[1].paragraphs[0];
    const pers = SEED_BUNDLE.personal_highlights.filter(
      (h) => h.anchor.paragraph_id === p.id,
    );
    const segments = segmentParagraphText(p.text, [], pers);
    expect(segments.some((s) => s.personalHighlights.length > 0)).toBe(true);
    expect(segments.every((s) => s.systemAnnotations.length === 0)).toBe(true);
    expect(segments.map((s) => s.text).join("")).toBe(p.text);
  });

  it("gère proprement les chevauchements entre annotations système sans perte de texte", () => {
    const lesson3 = SEED_BUNDLE.course_lessons.find((l) => l.id === "lesson-hist-03")!;
    const p1 = lesson3.paragraphs[0];
    const anns = SEED_BUNDLE.system_annotations.filter(
      (a) => a.anchor.paragraph_id === p1.id,
    );
    const segments = segmentParagraphText(p1.text, anns, []);
    expect(segments.map((s) => s.text).join("")).toBe(p1.text);
    expect(segments.some((s) => s.systemAnnotations.length === 2)).toBe(true);
  });

  it("distingue exactement les deux états vides transparents", () => {
    const lesson1 = SEED_BUNDLE.course_lessons.find((l) => l.id === "lesson-hist-01")!;
    const noticeChecked = getEmptyHighlightNotice(
      lesson1.verification_state,
      [],
      DEFAULT_CATEGORY_VISIBILITY.parcours_cours,
      false,
    );
    expect(noticeChecked?.kind).toBe("checked_empty");
    expect(noticeChecked?.label).toBe(EMPTY_STATE_CHECKED);

    const lesson2 = SEED_BUNDLE.course_lessons.find((l) => l.id === "lesson-hist-02")!;
    const noticeUnchecked = getEmptyHighlightNotice(
      lesson2.verification_state,
      [],
      DEFAULT_CATEGORY_VISIBILITY.parcours_cours,
      false,
    );
    expect(noticeUnchecked?.kind).toBe("unchecked");
    expect(noticeUnchecked?.label).toBe(EMPTY_STATE_UNCHECKED);
    expect(noticeUnchecked?.reasonLabel).toContain("tronqué");

    // Digest flash où seul un cadrage_rhetorique existe et est masqué par défaut
    const df1RhetoricOnly = SEED_BUNDLE.system_annotations.filter(
      (a) => a.id === "sys-ann-003",
    );
    const flash = SEED_BUNDLE.digest_flashes[0];
    const noticeMasked = getEmptyHighlightNotice(
      flash.verification_state,
      df1RhetoricOnly,
      DEFAULT_CATEGORY_VISIBILITY.digest_flash,
      false,
    );
    expect(noticeMasked?.label).toBe(EMPTY_STATE_CHECKED);
    expect(noticeMasked?.hiddenByCategory.cadrage_rhetorique).toBe(1);
  });
});

describe("Archivage ciblé (anti-liens morts)", () => {
  it("ne crée jamais de snapshot sur une fiche non sauvegardée, non annotée et hors cours suivi", () => {
    const elig = getItemArchivingEligibility(
      "digest_flash",
      "df-preprint-ia-2026",
      SEED_BUNDLE.user_item_states,
      SEED_BUNDLE.personal_highlights,
      SEED_BUNDLE.personal_notes,
      SEED_BUNDLE.user_course_enrollments,
      SEED_BUNDLE.course_lessons,
    );
    expect(elig).toEqual({ eligible: false, reason: null });

    const { created } = syncTargetedSnapshots({
      digest_flashes: SEED_BUNDLE.digest_flashes,
      long_dossiers: SEED_BUNDLE.long_dossiers,
      course_lessons: SEED_BUNDLE.course_lessons,
      sources: SEED_BUNDLE.sources,
      existingSnapshots: SEED_BUNDLE.source_snapshots,
      userItemStates: SEED_BUNDLE.user_item_states,
      personalHighlights: SEED_BUNDLE.personal_highlights,
      personalNotes: SEED_BUNDLE.personal_notes,
      enrollments: SEED_BUNDLE.user_course_enrollments,
    });
    expect(created.some((s) => s.target_id === "df-preprint-ia-2026")).toBe(false);
  });

  it("crée un snapshot dès qu'une fiche est sauvegardée", () => {
    const updatedStates = [
      ...SEED_BUNDLE.user_item_states,
      {
        target_drawer: "digest_flash" as const,
        target_id: "df-preprint-ia-2026",
        is_saved: true,
        needs_review: false,
        reading_progress: null,
        lesson_status: null,
        light_reminder_dismissed_at: null,
      },
    ];
    const { created } = syncTargetedSnapshots({
      digest_flashes: SEED_BUNDLE.digest_flashes,
      long_dossiers: SEED_BUNDLE.long_dossiers,
      course_lessons: SEED_BUNDLE.course_lessons,
      sources: SEED_BUNDLE.sources,
      existingSnapshots: SEED_BUNDLE.source_snapshots,
      userItemStates: updatedStates,
      personalHighlights: SEED_BUNDLE.personal_highlights,
      personalNotes: SEED_BUNDLE.personal_notes,
      enrollments: SEED_BUNDLE.user_course_enrollments,
      nowIso: "2026-12-25T16:00:00Z",
    });
    const preprintSnap = created.find((s) => s.target_id === "df-preprint-ia-2026");
    expect(preprintSnap).toBeDefined();
    expect(preprintSnap?.trigger_reason).toBe("saved");
    expect(preprintSnap?.source_id).toBe("src-preprint-triage-2026");
    expect(created.every((s) => s.target_id !== "non-eligible")).toBe(true);
  });
});

describe("Export ouvert, validation d'import & canaux de mise à jour", () => {
  it("sépare strictement annotations système et notes perso en JSON et Markdown", () => {
    const json = exportItemToJson(SEED_BUNDLE, "dossier_long", "dl-mix-europe-2026");
    expect(json.system_annotations.length).toBeGreaterThan(0);
    expect(json.personal_annotations.highlights.length).toBeGreaterThan(0);
    expect(json.personal_annotations.notes.length).toBeGreaterThan(0);
    expect(json.sources[0].accessed_at).toBeTruthy();

    const md = exportItemToMarkdown(SEED_BUNDLE, "parcours_cours", "lesson-hist-01");
    expect(md).toContain("## Annotations système (lecture seule)");
    expect(md).toContain("## Mes notes & surlignages personnels");
    expect(md).not.toContain("Maturité temporelle");
    expect(md).toContain(EMPTY_STATE_CHECKED);
  });

  it("rejette un import violant les invariants (temporal_maturity sur cours ou terme interdit)", () => {
    const badCourse = JSON.parse(JSON.stringify(SEED_BUNDLE)) as LumenBundle;
    (badCourse.course_lessons[0] as unknown as Record<string, unknown>).temporal_maturity =
      "stabilise";
    const res1 = validateImportedBundle(badCourse);
    expect(res1.valid).toBe(false);
    expect(res1.errors.some((e) => e.includes("temporal_maturity"))).toBe(true);

    const badTerm = JSON.parse(JSON.stringify(SEED_BUNDLE)) as LumenBundle;
    badTerm.system_annotations[0].short_justification = "Article très biaisé.";
    const res2 = validateImportedBundle(badTerm);
    expect(res2.valid).toBe(false);
    expect(res2.errors.some((e) => e.includes("Terme fourre-tout interdit"))).toBe(true);
  });

  it("route uniquement les corrections critiques dans l'onglet Mises à jour", () => {
    const updatesTab = SEED_BUNDLE.update_events.filter((e) => e.channel === "updates_tab");
    const courseCard = SEED_BUNDLE.update_events.filter((e) => e.channel === "course_card");
    expect(updatesTab.every((e) => e.severity === "critique")).toBe(true);
    expect(courseCard.every((e) => e.severity === "evolution_cours")).toBe(true);
    expect(courseCard.length).toBeGreaterThan(0);
  });
});
