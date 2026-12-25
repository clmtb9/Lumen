import type { FocusPriority, Topic } from "./types";

export const FOCUS_PRIORITY_LABELS: Record<FocusPriority, string> = {
  prioritaire: "Prioritaire",
  normal: "Normal",
  pause: "En pause",
};

export function getEffectiveTopicPriority(
  topic: Topic,
  overrides: Record<string, FocusPriority>,
): FocusPriority {
  return overrides[topic.id] ?? topic.focusPriority ?? "normal";
}

/**
 * Calcule la priorité effective d'un dossier ou d'un parcours de cours :
 * - prioritaire si au moins un thème/pôle associé est prioritaire (et aucun n'impose pause totale)
 * - pause si tous les thèmes/pôles associés (présents dans `topics`) sont en pause
 * - normal sinon
 */
export function getItemFocusPriority(
  topicIds: string[],
  topics: Topic[],
  overrides: Record<string, FocusPriority>,
): FocusPriority {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const matched = topicIds
    .map((id) => byId.get(id))
    .filter((t): t is Topic => Boolean(t));
  if (matched.length === 0) return "normal";

  const priorities = matched.map((t) => getEffectiveTopicPriority(t, overrides));
  if (priorities.includes("prioritaire")) {
    return "prioritaire";
  }
  if (priorities.every((p) => p === "pause")) {
    return "pause";
  }
  // Si un pôle parent est en pause et que seul le pôle est renseigné
  const poles = matched.filter((t) => t.is_pole);
  if (
    poles.length > 0 &&
    poles.every((p) => getEffectiveTopicPriority(p, overrides) === "pause") &&
    !priorities.includes("prioritaire")
  ) {
    return "pause";
  }
  return "normal";
}

export interface FocusPartition<T> {
  prioritized: T[];
  normal: T[];
  paused: T[];
}

export function sortAndPartitionByFocus<T extends { topic_ids: string[] }>(
  items: T[],
  topics: Topic[],
  overrides: Record<string, FocusPriority>,
): FocusPartition<T> {
  const prioritized: T[] = [];
  const normal: T[] = [];
  const paused: T[] = [];

  for (const item of items) {
    const p = getItemFocusPriority(item.topic_ids, topics, overrides);
    if (p === "prioritaire") {
      prioritized.push(item);
    } else if (p === "pause") {
      paused.push(item);
    } else {
      normal.push(item);
    }
  }

  return { prioritized, normal, paused };
}
