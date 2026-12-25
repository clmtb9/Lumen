import { syncTargetedSnapshots } from "./archiving";
import { findForbiddenCatchallTerms } from "./highlights";
import type { EditorialBundle, LumenBundle, PolePreference } from "./types";

export interface PipelineReportItem {
  id: string;
  drawer: "digest_flash" | "dossier_long" | "parcours_cours";
  corroboration_status: string;
  textual_check_status: "effectue" | "non_effectue";
  unchecked_reason: string | null;
  annotations_accepted: number;
  annotations_rejected: number;
}

export interface PipelineReport {
  items_processed: number;
  annotations_accepted: number;
  annotations_rejected: number;
  critical_updates: number;
  minor_updates: number;
  course_evolutions: number;
  items: PipelineReportItem[];
}

export interface EditorialFeedPayload {
  feed_version: "1.0.0" | "1.1.0";
  generated_at: string;
  pipeline_report?: PipelineReport;
  editorial: EditorialBundle;
}

export interface FeedValidationResult {
  valid: boolean;
  errors: string[];
  feed?: EditorialFeedPayload;
}

export interface MergeSummary {
  addedFlashes: number;
  updatedFlashes: number;
  addedDossiers: number;
  updatedDossiers: number;
  addedLessons: number;
  updatedLessons: number;
  addedCriticalUpdates: number;
  addedSystemAnnotations: number;
  newSnapshots: number;
  retractedSnapshots: number;
  preservedPersonalHighlights: number;
  preservedPersonalNotes: number;
}

const VALID_CATEGORIES = new Set([
  "fait_conteste",
  "cadre_manquant",
  "cadrage_rhetorique",
]);

const REQUIRED_EDITORIAL_KEYS: Array<keyof EditorialBundle> = [
  "schema_version",
  "generated_at",
  "topics",
  "sources",
  "source_conflicts",
  "digest_flashes",
  "long_dossiers",
  "courses",
  "course_lessons",
  "system_annotations",
  "update_events",
];

function upsertById<T extends { id: string }>(
  existing: T[],
  incoming: T[],
): { items: T[]; added: number; updated: number } {
  const byId = new Map<string, T>();
  const order: string[] = [];
  for (const item of existing) {
    byId.set(item.id, item);
    order.push(item.id);
  }
  let added = 0;
  let updated = 0;
  for (const item of incoming) {
    if (byId.has(item.id)) {
      updated += 1;
    } else {
      added += 1;
      order.push(item.id);
    }
    byId.set(item.id, item);
  }
  return { items: order.map((id) => byId.get(id)!), added, updated };
}

export function validateEditorialFeed(raw: unknown): FeedValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, errors: ["Le flux éditorial JSON doit être un objet racine."] };
  }

  const candidate = raw as Record<string, unknown>;
  if (candidate.feed_version !== "1.0.0" && candidate.feed_version !== "1.1.0") {
    errors.push(`Version de flux non supportée : ${String(candidate.feed_version)}`);
  }
  if (!candidate.editorial || typeof candidate.editorial !== "object") {
    errors.push("Objet 'editorial' manquant dans le flux.");
    return { valid: false, errors };
  }

  const ed = candidate.editorial as Record<string, unknown>;
  for (const key of REQUIRED_EDITORIAL_KEYS) {
    if (!(key in ed)) {
      errors.push(`Clé éditoriale manquante : ${key}`);
    }
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const editorial = ed as unknown as EditorialBundle;
  for (const course of editorial.courses) {
    if ("temporal_maturity" in (course as unknown as Record<string, unknown>)) {
      errors.push(`'temporal_maturity' est strictement interdit sur le parcours ${course.id}.`);
    }
  }
  for (const lesson of editorial.course_lessons) {
    if ("temporal_maturity" in (lesson as unknown as Record<string, unknown>)) {
      errors.push(`'temporal_maturity' est strictement interdit sur la leçon ${lesson.id}.`);
    }
  }

  for (const ann of editorial.system_annotations) {
    if (!VALID_CATEGORIES.has(ann.category)) {
      errors.push(`Catégorie de surlignage interdite : ${String(ann.category)}`);
    }
    const badTerms = [
      ...findForbiddenCatchallTerms(ann.short_justification ?? ""),
      ...findForbiddenCatchallTerms(ann.rhetorical_pattern ?? ""),
      ...findForbiddenCatchallTerms(ann.exception_rationale ?? ""),
    ];
    if (badTerms.length > 0) {
      errors.push(
        `Terme fourre-tout interdit dans ${ann.id} : ${Array.from(new Set(badTerms)).join(", ")}.`,
      );
    }
  }

  for (const ev of editorial.update_events) {
    if (ev.severity === "evolution_cours" && ev.channel !== "course_card") {
      errors.push(`L'événement ${ev.id} (evolution_cours) doit utiliser le canal course_card.`);
    }
    if (ev.severity === "critique" && ev.channel !== "updates_tab") {
      errors.push(`L'événement ${ev.id} (critique) doit utiliser le canal updates_tab.`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, errors: [], feed: candidate as unknown as EditorialFeedPayload };
}

/**
 * Fusion éditoriale NON DESTRUCTIVE :
 * - Met à jour / ajoute uniquement la couche éditoriale et système.
 * - Préserve intégralement les notes, surlignages personnels, états de lecture,
 *   inscriptions aux cours et préférences de pôles existantes.
 * - Synchronise les SourceSnapshot ciblés et propage le statut "retracte".
 */
export function mergeEditorialFeed(
  current: LumenBundle,
  feed: EditorialFeedPayload,
  nowIso = new Date().toISOString(),
): { bundle: LumenBundle; summary: MergeSummary } {
  const ed = feed.editorial;

  const topics = upsertById(current.topics, ed.topics);
  const sources = upsertById(current.sources, ed.sources);
  const conflicts = upsertById(current.source_conflicts, ed.source_conflicts);
  const flashes = upsertById(current.digest_flashes, ed.digest_flashes);
  const dossiers = upsertById(current.long_dossiers, ed.long_dossiers);
  const courses = upsertById(current.courses, ed.courses);
  const lessons = upsertById(current.course_lessons, ed.course_lessons);
  const annotations = upsertById(current.system_annotations, ed.system_annotations);
  const updates = upsertById(current.update_events, ed.update_events);

  // Ajouter la préférence Option B par défaut (true) uniquement pour d'éventuels nouveaux pôles.
  const existingPoleIds = new Set(current.pole_preferences.map((p) => p.pole_id));
  const addedPolePrefs: PolePreference[] = topics.items
    .filter((t) => t.is_pole && !existingPoleIds.has(t.id))
    .map((t) => ({ pole_id: t.id, show_preprints_and_controversies: true }));
  const nextPolePrefs = [...current.pole_preferences, ...addedPolePrefs];

  // Propager le statut "retracte" aux snapshots ciblés concernés.
  const retractedItemKeys = new Set<string>();
  const retractedSourceIds = new Set<string>();
  for (const item of [...flashes.items, ...dossiers.items, ...lessons.items]) {
    if (item.verification_state.correction_status === "retractation") {
      retractedItemKeys.add(`${item.drawer}:${item.id}`);
      for (const sid of item.source_ids) {
        retractedSourceIds.add(sid);
      }
    }
  }

  let retractedSnapshots = 0;
  const updatedExistingSnapshots = current.source_snapshots.map((snap) => {
    const key = `${snap.target_drawer}:${snap.target_id}`;
    if (
      snap.availability_status !== "retracte" &&
      (retractedItemKeys.has(key) || retractedSourceIds.has(snap.source_id))
    ) {
      retractedSnapshots += 1;
      return { ...snap, availability_status: "retracte" as const, checked_at: nowIso };
    }
    return snap;
  });

  const { snapshots, created } = syncTargetedSnapshots({
    digest_flashes: flashes.items,
    long_dossiers: dossiers.items,
    course_lessons: lessons.items,
    sources: sources.items,
    existingSnapshots: updatedExistingSnapshots,
    userItemStates: current.user_item_states,
    personalHighlights: current.personal_highlights,
    personalNotes: current.personal_notes,
    enrollments: current.user_course_enrollments,
    nowIso,
  });

  const existingCriticalIds = new Set(
    current.update_events
      .filter((e) => e.channel === "updates_tab")
      .map((e) => e.id),
  );
  const addedCriticalUpdates = ed.update_events.filter(
    (e) => e.channel === "updates_tab" && !existingCriticalIds.has(e.id),
  ).length;

  const merged: LumenBundle = {
    schema_version: current.schema_version,
    generated_at: feed.generated_at,
    topics: topics.items,
    pole_preferences: nextPolePrefs,
    sources: sources.items,
    source_conflicts: conflicts.items,
    digest_flashes: flashes.items,
    long_dossiers: dossiers.items,
    courses: courses.items,
    course_lessons: lessons.items,
    system_annotations: annotations.items,
    update_events: updates.items,
    // Couches personnelles préservées intégralement :
    personal_highlights: current.personal_highlights,
    personal_notes: current.personal_notes,
    user_item_states: current.user_item_states,
    user_course_enrollments: current.user_course_enrollments,
    source_snapshots: snapshots,
  };

  return {
    bundle: merged,
    summary: {
      addedFlashes: flashes.added,
      updatedFlashes: flashes.updated,
      addedDossiers: dossiers.added,
      updatedDossiers: dossiers.updated,
      addedLessons: lessons.added,
      updatedLessons: lessons.updated,
      addedCriticalUpdates,
      addedSystemAnnotations: annotations.added,
      newSnapshots: created.length,
      retractedSnapshots,
      preservedPersonalHighlights: current.personal_highlights.length,
      preservedPersonalNotes: current.personal_notes.length,
    },
  };
}
