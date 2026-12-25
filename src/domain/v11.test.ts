import { describe, expect, it } from "vitest";
import { SEED_BUNDLE } from "../data/seedBundle";
import { computeDailyFlashBatch, isFlashProtected } from "./dailyRotation";
import { migrateBundleToV11, validateImportedBundle } from "./exportImport";
import { resolveAnchor, segmentParagraphTextWithFallback } from "./highlights";
import { sortAndPartitionByFocus } from "./focusPriority";
import { exploreTopicOnline, searchLocalBundle } from "./search";
import type { LumenBundle } from "./types";

describe("Lumen v1.1 — Nouvelles fonctionnalités & robustesse", () => {
  it("renouvelle le lot du jour du Digest flash en protégeant les fiches sauvegardées", () => {
    expect(isFlashProtected("df-elec-2026", SEED_BUNDLE)).toBe(true);
    expect(isFlashProtected("df-preprint-ia-2026", SEED_BUNDLE)).toBe(false);

    const first = computeDailyFlashBatch(
      SEED_BUNDLE,
      SEED_BUNDLE.digest_flashes,
      null,
      "2026-12-25",
      3,
      false,
    );
    expect(first.visibleFlashes).toHaveLength(3);
    expect(first.visibleFlashes.some((f) => f.id === "df-elec-2026")).toBe(true);

    const renewed = computeDailyFlashBatch(
      SEED_BUNDLE,
      SEED_BUNDLE.digest_flashes,
      first.state,
      "2026-12-25",
      3,
      true,
    );
    expect(renewed.visibleFlashes).toHaveLength(3);
    expect(renewed.visibleFlashes.some((f) => f.id === "df-elec-2026")).toBe(true);
    expect(renewed.rotatedCount).toBeGreaterThanOrEqual(1);
    expect(renewed.visibleFlashes.map((f) => f.id)).not.toEqual(
      first.visibleFlashes.map((f) => f.id),
    );
  });

  it("trie et partitionne dossiers/cours selon focusPriority sans perte", () => {
    const partition = sortAndPartitionByFocus(
      SEED_BUNDLE.long_dossiers,
      SEED_BUNDLE.topics,
      { "topic-ecologie": "prioritaire", "topic-economie": "pause", "topic-politiques-publiques": "pause" },
    );
    expect(partition.prioritized.map((d) => d.id)).toEqual(["dl-mix-europe-2026"]);
    expect(partition.paused.map((d) => d.id)).toEqual(["dl-inflation-salaires-2026"]);
  });

  it("effectue une recherche locale transversale et distingue l'exploration niveau 2", async () => {
    const localHits = searchLocalBundle(SEED_BUNDLE, "actualisation");
    expect(localHits.length).toBeGreaterThanOrEqual(2);
    expect(localHits.every((h) => h.origin === "local")).toBe(true);
    expect(localHits.some((h) => h.matchLocation === "Archive")).toBe(true);

    const noteHits = searchLocalBundle(SEED_BUNDLE, "5 %");
    expect(noteHits.some((h) => h.matchLocation === "Note personnelle")).toBe(true);

    const fallbackExplore = await exploreTopicOnline("fusion nucléaire", SEED_BUNDLE, false);
    expect(fallbackExplore.mode).toBe("offline_fallback");
    expect(fallbackExplore.proposals.length).toBeGreaterThanOrEqual(2);
    expect(fallbackExplore.proposals.every((p) => p.origin === "online_proposal")).toBe(true);
  });

  it("relocalise ou détache proprement un ancrage décalé sans planter", () => {
    const original = "Un rapport mesure une baisse de 14 % en 2026.";
    const revised = "Nouvelle introduction. Un rapport mesure une baisse de 14 % en 2026.";
    const quote = "baisse de 14 %";
    const oldStart = original.indexOf(quote);

    const relocated = resolveAnchor(revised, {
      exact_quote: quote,
      start_offset: oldStart,
      end_offset: oldStart + quote.length,
    });
    expect(relocated.status).toBe("relocated");
    expect(revised.slice(relocated.startOffset, relocated.endOffset)).toBe(quote);

    const deleted = "Ce paragraphe a été entièrement réécrit sans la formule initiale.";
    const seg = segmentParagraphTextWithFallback(
      deleted,
      [
        {
          id: "sys-detached",
          target_drawer: "digest_flash",
          target_id: "df-elec-2026",
          anchor: {
            paragraph_id: "p-1",
            exact_quote: quote,
            start_offset: oldStart,
            end_offset: oldStart + quote.length,
          },
          category: "cadre_manquant",
          short_justification: "Test de repli gracieux.",
          is_isolated_word_exception: false,
          exception_rationale: null,
          missing_dimensions: ["periode"],
        },
      ],
      [],
    );
    expect(seg.detachedSystem).toHaveLength(1);
    expect(seg.segments.map((s) => s.text).join("")).toBe(deleted);
  });

  it("migre en douceur un bundle v1.0.0 vers v1.1.0 et valide le schéma", () => {
    const legacy = JSON.parse(JSON.stringify(SEED_BUNDLE)) as Record<string, unknown>;
    legacy.schema_version = "1.0.0";
    for (const t of legacy.topics as Array<Record<string, unknown>>) {
      delete t.focusPriority;
    }
    for (const c of legacy.courses as Array<Record<string, unknown>>) {
      delete c.synthesis_mode;
    }
    for (const l of legacy.course_lessons as Array<Record<string, unknown>>) {
      delete l.synthesis_mode;
      delete l.source_refs;
    }

    const res = validateImportedBundle(legacy);
    expect(res.valid).toBe(true);
    expect(res.migrated).toBe(true);
    expect(res.bundle?.schema_version).toBe("1.1.0");
    expect(res.bundle?.courses[0].synthesis_mode).toBe("ai_grounded");
    expect(res.bundle?.course_lessons[0].source_refs.length).toBeGreaterThan(0);

    const migDirect = migrateBundleToV11(legacy as unknown as LumenBundle);
    expect(migDirect.bundle.topics.every((t) => Boolean(t.focusPriority))).toBe(true);
  });
});
