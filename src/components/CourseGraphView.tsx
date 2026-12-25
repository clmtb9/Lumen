import { ArrowRight, MessageSquare } from "lucide-react";
import { LESSON_STATUS_LABELS } from "../domain/highlights";
import type { CourseLesson, UserItemState } from "../domain/types";

interface CourseGraphViewProps {
  lessons: CourseLesson[];
  userItemStates: UserItemState[];
  noteCountsByLesson: Map<string, number>;
  onOpenLesson: (lessonId: string) => void;
}

/**
 * Vue carte / arbre libre des leçons d'un parcours (navigation libre non bloquante).
 * Les prérequis sont affichés uniquement à titre conseillé.
 */
export function CourseGraphView({
  lessons,
  userItemStates,
  noteCountsByLesson,
  onOpenLesson,
}: CourseGraphViewProps) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const depthMemo = new Map<string, number>();

  function getDepth(lesson: CourseLesson, seen = new Set<string>()): number {
    if (depthMemo.has(lesson.id)) return depthMemo.get(lesson.id)!;
    if (seen.has(lesson.id)) return 0;
    seen.add(lesson.id);
    if (lesson.recommended_prerequisite_ids.length === 0) {
      depthMemo.set(lesson.id, 0);
      return 0;
    }
    const maxParent = Math.max(
      ...lesson.recommended_prerequisite_ids.map((pid) => {
        const parent = byId.get(pid);
        return parent ? getDepth(parent, seen) : -1;
      }),
    );
    const depth = maxParent + 1;
    depthMemo.set(lesson.id, depth);
    return depth;
  }

  const levels = new Map<number, CourseLesson[]>();
  for (const lesson of lessons) {
    const d = getDepth(lesson);
    const bucket = levels.get(d) ?? [];
    bucket.push(lesson);
    levels.set(d, bucket);
  }
  const sortedLevels = Array.from(levels.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div className="course-graph-wrap" aria-label="Carte libre du parcours">
      <div className="subtle-note" style={{ marginBottom: 14 }}>
        Navigation libre : les flèches indiquent un <strong>prérequis conseillé</strong>, jamais
        bloquant. Cliquez sur n’importe quelle leçon pour l’ouvrir.
      </div>
      <div className="course-graph-grid">
        {sortedLevels.map(([level, levelLessons]) => (
          <div key={level} className="graph-level">
            <div className="graph-level-label">Étape {level + 1}</div>
            {levelLessons.map((lesson) => {
              const state = userItemStates.find(
                (s) => s.target_drawer === "parcours_cours" && s.target_id === lesson.id,
              );
              const status = state?.lesson_status ?? "non_commence";
              const noteCount = noteCountsByLesson.get(lesson.id) ?? 0;

              return (
                <button
                  key={lesson.id}
                  id={`graph-lesson-${lesson.id}`}
                  type="button"
                  className="graph-node"
                  onClick={() => onOpenLesson(lesson.id)}
                >
                  <div className="toolbar-row" style={{ justifyContent: "space-between", width: "100%" }}>
                    <span className="subtle-note">Leçon {lesson.sequence_order} · {lesson.estimated_minutes} min</span>
                    <span className={`badge-tag status-${status}`}>
                      {LESSON_STATUS_LABELS[status]}
                    </span>
                  </div>
                  <div className="graph-node-title">{lesson.title}</div>
                  {lesson.recommended_prerequisite_ids.length > 0 && (
                    <div className="subtle-note" style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                      <ArrowRight size={11} aria-hidden="true" />
                      <span>
                        Prérequis conseillé :{" "}
                        {lesson.recommended_prerequisite_ids
                          .map((pid) => {
                            const p = byId.get(pid);
                            return p ? `L${p.sequence_order}` : pid;
                          })
                          .join(", ")}
                      </span>
                    </div>
                  )}
                  {noteCount > 0 && (
                    <div className="subtle-note" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <MessageSquare size={11} aria-hidden="true" />
                      <span>{noteCount} note{noteCount > 1 ? "s" : ""} liée{noteCount > 1 ? "s" : ""}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
