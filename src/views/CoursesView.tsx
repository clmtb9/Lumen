import { ArrowRight, Check, Clock, List, Map as MapIcon, MessageSquare } from "lucide-react";
import { CourseGraphView } from "../components/CourseGraphView";
import { DualBadges } from "../components/Badges";
import { LimitsBox } from "../components/LimitsBox";
import { LESSON_STATUS_LABELS, formatShortDate } from "../domain/highlights";
import type { LumenBundle } from "../domain/types";

const FRAMING_DIM_LABELS: Record<"angle" | "echelle" | "periode", string> = {
  angle: "Angle",
  echelle: "Échelle",
  periode: "Période",
};

interface CoursesViewProps {
  bundle: LumenBundle;
  viewMode: "sequence" | "map";
  onChangeViewMode: (mode: "sequence" | "map") => void;
  onOpenLesson: (lessonId: string) => void;
  onToggleFollowCourse: (courseId: string) => void;
}

export function CoursesView({
  bundle,
  viewMode,
  onChangeViewMode,
  onOpenLesson,
  onToggleFollowCourse,
}: CoursesViewProps) {
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));

  return (
    <section aria-labelledby="courses-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="courses-title" className="page-title">
            Parcours de cours
          </h1>
          <div className="toolbar-row">
            <button
              id="course-view-sequence"
              type="button"
              className={`btn btn-sm ${viewMode === "sequence" ? "btn-active" : ""}`}
              onClick={() => onChangeViewMode("sequence")}
            >
              <List size={14} aria-hidden="true" />
              <span>Vue séquencée</span>
            </button>
            <button
              id="course-view-map"
              type="button"
              className={`btn btn-sm ${viewMode === "map" ? "btn-active" : ""}`}
              onClick={() => onChangeViewMode("map")}
            >
              <MapIcon size={14} aria-hidden="true" />
              <span>Carte / arbre libre</span>
            </button>
          </div>
        </div>
        <p className="page-lead">
          Leçons courtes séquencées avec navigation libre et <em>prérequis conseillés</em> non
          bloquants. <strong>Sans</strong> indice de maturité temporelle.
        </p>
      </header>

      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {bundle.courses.map((course) => {
          const lessons = bundle.course_lessons
            .filter((l) => l.course_id === course.id)
            .sort((a, b) => a.sequence_order - b.sequence_order);
          const enrollment = bundle.user_course_enrollments.find(
            (e) => e.course_id === course.id,
          );
          const isFollowed = enrollment?.is_followed ?? false;
          const courseUpdates = bundle.update_events.filter(
            (ev) => ev.channel === "course_card" && ev.course_id === course.id,
          );
          const noteCountsByLesson = new Map<string, number>();
          for (const lesson of lessons) {
            const count = bundle.personal_notes.filter(
              (n) => n.target_drawer === "parcours_cours" && n.target_id === lesson.id,
            ).length;
            noteCountsByLesson.set(lesson.id, count);
          }

          return (
            <div key={course.id} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="panel-section">
                <div className="page-header-row">
                  <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem" }}>
                    {course.title}
                  </h2>
                  <button
                    id={`toggle-follow-${course.id}`}
                    type="button"
                    className={`btn btn-sm ${isFollowed ? "btn-active" : "btn-primary"}`}
                    onClick={() => onToggleFollowCourse(course.id)}
                  >
                    {isFollowed && <Check size={14} aria-hidden="true" />}
                    <span>{isFollowed ? "Parcours suivi (archivé)" : "Suivre ce parcours"}</span>
                  </button>
                </div>

                {/* Fiche d'identité obligatoire par parcours */}
                <div className="identity-card" aria-label="Fiche d'identité du parcours">
                  <div className="identity-field">
                    <span className="section-label">Périmètre</span>
                    <span>{course.identity_card.scope}</span>
                  </div>
                  <div className="identity-field">
                    <span className="section-label">Angle / tradition dominante</span>
                    <span>{course.identity_card.dominant_tradition}</span>
                  </div>
                  <div className="identity-field">
                    <span className="section-label">Angles morts assumés</span>
                    <ul>
                      {course.identity_card.acknowledged_blind_spots.map((spot, idx) => (
                        <li key={idx}>{spot}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Évolutions de cours conservées uniquement sur la fiche parcours */}
                {courseUpdates.length > 0 && (
                  <div className="limits-box" aria-label="Évolutions du parcours">
                    <span className="section-label">
                      Évolutions du parcours (hors onglet Mises à jour)
                    </span>
                    {courseUpdates.map((ev) => (
                      <div key={ev.id} className="subtle-note" style={{ color: "var(--ink-secondary)" }}>
                        <strong>{formatShortDate(ev.occurred_at)}</strong> — {ev.summary}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {viewMode === "map" ? (
                <CourseGraphView
                  lessons={lessons}
                  userItemStates={bundle.user_item_states}
                  noteCountsByLesson={noteCountsByLesson}
                  onOpenLesson={onOpenLesson}
                />
              ) : (
                <div className="item-list">
                  {lessons.map((lesson) => {
                    const state = bundle.user_item_states.find(
                      (s) => s.target_drawer === "parcours_cours" && s.target_id === lesson.id,
                    );
                    const status = state?.lesson_status ?? "non_commence";
                    const noteCount = noteCountsByLesson.get(lesson.id) ?? 0;

                    return (
                      <article key={lesson.id} className="editorial-card">
                        <div className="card-meta-top">
                          <div className="toolbar-row">
                            <span>Leçon {lesson.sequence_order}</span>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Clock size={13} aria-hidden="true" />
                              {lesson.estimated_minutes} min
                            </span>
                            <span className={`badge-tag status-${status}`}>
                              {LESSON_STATUS_LABELS[status]}
                            </span>
                          </div>
                          {lesson.recommended_prerequisite_ids.length > 0 && (
                            <span className="subtle-note" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <ArrowRight size={11} aria-hidden="true" />
                              Prérequis conseillé :{" "}
                              {lesson.recommended_prerequisite_ids.map((id) => {
                                const found = lessons.find((l) => l.id === id);
                                return found ? `Leçon ${found.sequence_order}` : id;
                              }).join(", ")}
                            </span>
                          )}
                        </div>

                        <button
                          id={`open-lesson-${lesson.id}`}
                          type="button"
                          className="card-title-btn"
                          onClick={() => onOpenLesson(lesson.id)}
                        >
                          {lesson.title}
                        </button>

                        <DualBadges
                          documentNature={lesson.document_nature}
                          verificationState={lesson.verification_state}
                        />

                        <LimitsBox
                          limitsBox={lesson.limits_box}
                          sourcesById={sourcesById}
                          idPrefix={`list-${lesson.id}`}
                        />

                        <div className="card-footer-row">
                          <div className="toolbar-row">
                            {lesson.chapter_framing_note && (
                              <span className="badge-tag">
                                Micro-cartouche :{" "}
                                {lesson.chapter_framing_note.changed_dimensions
                                  .map((d) => FRAMING_DIM_LABELS[d])
                                  .join(" / ")}
                              </span>
                            )}
                            {noteCount > 0 && (
                              <span className="subtle-note" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <MessageSquare size={12} aria-hidden="true" />
                                {noteCount} note(s) liée(s)
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => onOpenLesson(lesson.id)}
                          >
                            Ouvrir la leçon
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
