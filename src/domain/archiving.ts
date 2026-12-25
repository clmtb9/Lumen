import type {
  CourseLesson,
  DrawerKind,
  LumenBundle,
  LumenItem,
  PersonalHighlight,
  PersonalNote,
  SnapshotTriggerReason,
  SourceRef,
  SourceSnapshot,
  UserCourseEnrollment,
  UserItemState,
} from "./types";

export interface EligibilityResult {
  eligible: boolean;
  reason: SnapshotTriggerReason | null;
}

/**
 * Archivage ciblé (anti-liens morts) :
 * actif uniquement si la fiche est sauvegardée, annotée personnellement
 * ou appartient à un parcours suivi.
 */
export function getItemArchivingEligibility(
  drawer: DrawerKind,
  itemId: string,
  userItemStates: UserItemState[],
  personalHighlights: PersonalHighlight[],
  personalNotes: PersonalNote[],
  enrollments: UserCourseEnrollment[],
  lessons: CourseLesson[],
): EligibilityResult {
  const state = userItemStates.find(
    (s) => s.target_drawer === drawer && s.target_id === itemId,
  );
  if (state?.is_saved) {
    return { eligible: true, reason: "saved" };
  }

  const hasHighlight = personalHighlights.some(
    (h) => h.target_drawer === drawer && h.target_id === itemId,
  );
  const hasNote = personalNotes.some(
    (n) => n.target_drawer === drawer && n.target_id === itemId,
  );
  if (hasHighlight || hasNote) {
    return { eligible: true, reason: "annotated" };
  }

  if (drawer === "parcours_cours") {
    const lesson = lessons.find((l) => l.id === itemId);
    if (lesson) {
      const enrolled = enrollments.some(
        (e) => e.course_id === lesson.course_id && e.is_followed,
      );
      if (enrolled) {
        return { eligible: true, reason: "course_followed" };
      }
    }
  }

  return { eligible: false, reason: null };
}

function getAllItems(bundle: {
  digest_flashes: LumenBundle["digest_flashes"];
  long_dossiers: LumenBundle["long_dossiers"];
  course_lessons: LumenBundle["course_lessons"];
}): LumenItem[] {
  return [
    ...bundle.digest_flashes,
    ...bundle.long_dossiers,
    ...bundle.course_lessons,
  ];
}

function buildExcerptForSnapshot(item: LumenItem, source: SourceRef): string {
  const firstParagraph =
    item.drawer === "dossier_long"
      ? item.chapters[0]?.paragraphs[0]?.text
      : item.paragraphs[0]?.text;
  if (firstParagraph) {
    return firstParagraph.slice(0, 220);
  }
  return `Extrait figé de référence pour « ${source.title} ».`;
}

/**
 * Crée uniquement les SourceSnapshot manquants pour les contenus éligibles.
 * Ne crée jamais de snapshot sur un contenu non sauvegardé / non annoté / non suivi.
 */
export function syncTargetedSnapshots(params: {
  digest_flashes: LumenBundle["digest_flashes"];
  long_dossiers: LumenBundle["long_dossiers"];
  course_lessons: LumenBundle["course_lessons"];
  sources: SourceRef[];
  existingSnapshots: SourceSnapshot[];
  userItemStates: UserItemState[];
  personalHighlights: PersonalHighlight[];
  personalNotes: PersonalNote[];
  enrollments: UserCourseEnrollment[];
  nowIso?: string;
}): { snapshots: SourceSnapshot[]; created: SourceSnapshot[] } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const sourcesById = new Map(params.sources.map((s) => [s.id, s]));
  const existingKeys = new Set(
    params.existingSnapshots.map(
      (s) => `${s.target_drawer}:${s.target_id}:${s.source_id}`,
    ),
  );
  const created: SourceSnapshot[] = [];

  for (const item of getAllItems(params)) {
    const eligibility = getItemArchivingEligibility(
      item.drawer,
      item.id,
      params.userItemStates,
      params.personalHighlights,
      params.personalNotes,
      params.enrollments,
      params.course_lessons,
    );
    if (!eligibility.eligible || !eligibility.reason) {
      continue;
    }

    for (const sourceId of item.source_ids) {
      const composite = `${item.drawer}:${item.id}:${sourceId}`;
      if (existingKeys.has(composite)) continue;
      const source = sourcesById.get(sourceId);
      if (!source) continue;

      const snapshot: SourceSnapshot = {
        id: `snap-${item.id}-${sourceId}`,
        source_id: source.id,
        target_drawer: item.drawer,
        target_id: item.id,
        trigger_reason: eligibility.reason,
        verified_excerpt: buildExcerptForSnapshot(item, source),
        frozen_metadata: {
          doi_or_id: source.doi_or_id,
          title: source.title,
          source_name: source.source_name,
          canonical_url: source.url,
          accessed_at: source.accessed_at,
        },
        availability_status: "disponible",
        checked_at: nowIso,
      };
      created.push(snapshot);
      existingKeys.add(composite);
    }
  }

  return {
    snapshots: [...params.existingSnapshots, ...created],
    created,
  };
}
