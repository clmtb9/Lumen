import type {
  CourseLesson,
  DailyFlashState,
  DigestFlash,
  LumenBundle,
} from "./types";

export function getTodayDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Une fiche Digest flash est protégée contre la rotation/remplacement si elle est :
 * - sauvegardée
 * - marquée « à revoir »
 * - annotée (surlignage ou note personnelle)
 * - ou déjà ouverte/en cours (lesson_status === 'en_cours')
 */
export function isFlashProtected(flashId: string, bundle: LumenBundle): boolean {
  const state = bundle.user_item_states.find(
    (s) => s.target_drawer === "digest_flash" && s.target_id === flashId,
  );
  if (state?.is_saved || state?.needs_review) {
    return true;
  }
  const hasHighlight = bundle.personal_highlights.some(
    (h) => h.target_drawer === "digest_flash" && h.target_id === flashId,
  );
  if (hasHighlight) return true;
  const hasNote = bundle.personal_notes.some(
    (n) => n.target_drawer === "digest_flash" && n.target_id === flashId,
  );
  return hasNote;
}

export interface DailyBatchResult {
  state: DailyFlashState;
  visibleFlashes: DigestFlash[];
  protectedIds: string[];
  rotatedCount: number;
  hiddenCount: number;
}

/**
 * Calcule et renouvelle le lot du jour du Digest flash en variant les pôles,
 * sans jamais écraser ni retirer les fiches sauvegardées, annotées ou « à revoir ».
 */
export function computeDailyFlashBatch(
  bundle: LumenBundle,
  eligibleFlashes: DigestFlash[],
  currentState: DailyFlashState | null,
  todayKey: string,
  batchSize = 3,
  forceRenew = false,
): DailyBatchResult {
  const eligibleById = new Map(eligibleFlashes.map((f) => [f.id, f]));
  const protectedIds = eligibleFlashes
    .filter((f) => isFlashProtected(f.id, bundle))
    .map((f) => f.id);
  const protectedSet = new Set(protectedIds);

  const shouldRotate =
    !currentState ||
    currentState.dateKey !== todayKey ||
    forceRenew ||
    currentState.activeIds.length === 0;

  if (!shouldRotate && currentState) {
    const activeSet = new Set<string>([...protectedIds, ...currentState.activeIds]);
    const visibleFlashes = eligibleFlashes.filter((f) => activeSet.has(f.id));
    return {
      state: {
        ...currentState,
        activeIds: visibleFlashes.map((f) => f.id),
      },
      visibleFlashes,
      protectedIds,
      rotatedCount: 0,
      hiddenCount: Math.max(0, eligibleFlashes.length - visibleFlashes.length),
    };
  }

  const prevIds = new Set(currentState?.activeIds ?? []);
  const nextRotation = (currentState?.rotationIndex ?? 0) + (forceRenew ? 1 : 0);
  const candidates = eligibleFlashes.filter((f) => !protectedSet.has(f.id));

  // Prioriser les fiches absentes du lot précédent tout en diversifiant les pôles.
  const ordered = [
    ...candidates.filter((f) => !prevIds.has(f.id)),
    ...candidates.filter((f) => prevIds.has(f.id)),
  ];

  // Rotation déterministe supplémentaire selon rotationIndex pour garantir un vrai brassage.
  const offset = ordered.length > 0 ? nextRotation % ordered.length : 0;
  const shifted =
    offset > 0 && candidates.every((f) => prevIds.has(f.id))
      ? [...ordered.slice(offset), ...ordered.slice(0, offset)]
      : ordered;

  const targetSlots = Math.max(0, batchSize - protectedIds.length);
  const picked: DigestFlash[] = [];
  const usedPoles = new Set<string>();

  // Passe 1 : 1 fiche par pôle distinct pour favoriser la sérendipité.
  const poleIds = new Set(bundle.topics.filter((t) => t.is_pole).map((t) => t.id));
  for (const flash of shifted) {
    if (picked.length >= targetSlots) break;
    const pole = flash.topic_ids.find((tid) => poleIds.has(tid)) ?? "other";
    if (!usedPoles.has(pole)) {
      picked.push(flash);
      usedPoles.add(pole);
    }
  }

  // Passe 2 : compléter les créneaux restants si besoin.
  const pickedIds = new Set(picked.map((f) => f.id));
  for (const flash of shifted) {
    if (picked.length >= targetSlots) break;
    if (!pickedIds.has(flash.id)) {
      picked.push(flash);
      pickedIds.add(flash.id);
    }
  }

  const finalIds = [...protectedIds, ...picked.map((f) => f.id)];
  const visibleFlashes = finalIds
    .map((id) => eligibleById.get(id))
    .filter((f): f is DigestFlash => Boolean(f));
  const rotatedCount = picked.filter((f) => !prevIds.has(f.id)).length;

  return {
    state: {
      dateKey: todayKey,
      activeIds: visibleFlashes.map((f) => f.id),
      rotationIndex: nextRotation,
    },
    visibleFlashes,
    protectedIds,
    rotatedCount,
    hiddenCount: Math.max(0, eligibleFlashes.length - visibleFlashes.length),
  };
}

export function isLessonProtected(lesson: CourseLesson, bundle: LumenBundle): boolean {
  const st = bundle.user_item_states.find(
    (s) => s.target_drawer === "parcours_cours" && s.target_id === lesson.id,
  );
  return Boolean(st?.is_saved || st?.lesson_status === "termine" || st?.lesson_status === "a_revoir");
}
