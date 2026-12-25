import { useState } from "react";
import { ArrowRight, Check, Clock, List, Map as MapIcon, MessageSquare } from "lucide-react";
import { CourseGraphView } from "../components/CourseGraphView";
import { DualBadges } from "../components/Badges";
import { LimitsBox } from "../components/LimitsBox";
import { getItemFocusPriority, sortAndPartitionByFocus } from "../domain/focusPriority";
import { LESSON_STATUS_LABELS, formatShortDate } from "../domain/highlights";
import type { FocusPriority, LumenBundle } from "../domain/types";

const FRAMING_DIM_LABELS: Record<"angle" | "echelle" | "periode", string> = {
  angle: "Angle",
  echelle: "Échelle",
  periode: "Période",
};

interface CoursesViewProps {
  bundle: LumenBundle;
  topicFocusOverrides: Record<string, FocusPriority>;
  viewMode: "sequence" | "map";
  onChangeViewMode: (mode: "sequence" | "map") => void;
  onOpenLesson: (lessonId: string) => void;
  onToggleFollowCourse: (courseId: string) => void;
}

export function CoursesView({
  bundle,
  topicFocusOverrides,
  viewMode,
  onChangeViewMode,
  onOpenLesson,
  onToggleFollowCourse,
}: CoursesViewProps) {
  const [showPaused, setShowPaused] = useState(false);
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));

  const partition = sortAndPartitionByFocus(
    bundle.courses,
    bundle.topics,
    topicFocusOverrides,
  );
  const activeCourses = [...partition.prioritized, ...partition.normal];
  const displayedCourses = showPaused
    ? [...activeCourses, ...partition.paused]
    : activeCourses;

  return (
    <section className="view-stack" aria-labelledby="courses-title">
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
              <List size={14} strokeWidth={2} aria-hidden="true" />
              <span>Vue séquencée</span>
            </button>
            <button
              id="course-view-map"
              type="button"
              className={`btn btn-sm ${viewMode === "map" ? "btn-active" : ""}`}
              onClick={() => onChangeViewMode("map")}
            >
              <MapIcon size={14} strokeWidth={2} aria-hidden="true" />
              <span>Carte / arbre libre</span>
            </button>
          </div>
        </div>
        <p className="page-lead">
          Synthèses pédagogiques IA sourcées (<code>ai_grounded</code>), ancrées sur des sources
          de référence explicites. Navigation libre avec <em>prérequis conseillés</em> non
          bloquants, <strong>sans</strong> indice de maturité temporelle.
        </p>
      </header>

      <div className="view-stack">
        {displayedCourses.length === 0 && (
          <div className="empty-dashed">
            <span>Tous les parcours actuels appartiennent à des thèmes en pause.</span>
          </div>
        )}

        {displayedCourses.map((course) => {
          const priority = getItemFocusPriority(
            course.topic_ids,
            bundle.topics,
            topicFocusOverrides,
          );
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
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div className="toolbar-row">
                      <span className="badge-tag is-grounded">
                        Synthèse IA sourcée (ai_grounded)
                      </span>
                      {priority === "prioritaire" && (
                        <span className="badge-tag is-priority">Prioritaire</span>
                      )}
                      {priority === "pause" && (
                        <span className="badge-tag">Thème en pause</span>
                      )}
                    </div>
                    <h3 style={{ fontSize: "1.28rem" }}>{course.title}</h3>
                  </div>
                  <button
                    id={`toggle-follow-${course.id}`}
                    type="button"
                    className={`btn btn-sm ${isFollowed ? "btn-active" : "btn-primary"}`}
                    onClick={() => onToggleFollowCourse(course.id)}
                  >
                    {isFollowed && <Check size={14} strokeWidth={2} aria-hidden="true" />}
                    <span>{isFollowed ? "Parcours suivi (archivé)" : "Suivre ce parcours"}</span>
                  </button>
                </div>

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

                {course.reference_source_ids && course.reference_source_ids.length > 0 && (
                  <div className="subtle-note">
                    <strong>Sources de référence ({course.reference_source_ids.length}) :</strong>{" "}
                    {course.reference_source_ids
                      .map((sid) => {
                        const src = sourcesById.get(sid);
                        return src ? `${src.source_name} (${src.doi_or_id})` : sid;
                      })
                      .join(" · ")}
                  </div>
                )}

                {courseUpdates.length > 0 && (
                  <div className="limits-box" aria-label="Évolutions du parcours">
                    <span className="section-label">
                      Évolutions du parcours (hors onglet Mises à jour)
                    </span>
                    {courseUpdates.map((ev) => (
                      <div key={ev.id} className="subtle-note" style={{ color: "var(--text)" }}>
                        <strong className="tabular">{formatShortDate(ev.occurred_at)}</strong> —{" "}
                        {ev.summary}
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
                            <span className="tabular">Leçon {lesson.sequence_order}</span>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Clock size={13} strokeWidth={2} aria-hidden="true" />
                              <span className="tabular">{lesson.estimated_minutes}</span> min
                            </span>
                            <span className={`badge-tag status-${status}`}>
                              {LESSON_STATUS_LABELS[status]}
                            </span>
                          </div>
                          {lesson.recommended_prerequisite_ids.length > 0 && (
                            <span
                              className="subtle-note"
                              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                            >
                              <ArrowRight size={11} strokeWidth={2} aria-hidden="true" />
                              Prérequis conseillé :{" "}
                              {lesson.recommended_prerequisite_ids
                                .map((id) => {
                                  const found = lessons.find((l) => l.id === id);
                                  return found ? `Leçon ${found.sequence_order}` : id;
                                })
                                .join(", ")}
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

                        {lesson.source_refs.length > 0 && (
                          <div className="subtle-note tabular">
                            <strong>source_refs ({lesson.source_refs.length}) :</strong>{" "}
                            {lesson.source_refs.join(" · ")}
                          </div>
                        )}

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
                              <span
                                className="subtle-note tabular"
                                style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                              >
                                <MessageSquare size={12} strokeWidth={2} aria-hidden="true" />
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

      {partition.paused.length > 0 && (
        <div className="empty-dashed">
          <div className="toolbar-row" style={{ justifyContent: "space-between", width: "100%" }}>
            <span className="tabular">
              {partition.paused.length} parcours issu(s) de thèmes en pause (progression conservée).
            </span>
            <button
              id="btn-toggle-paused-courses"
              type="button"
              className="btn btn-sm"
              onClick={() => setShowPaused((prev) => !prev)}
            >
              {showPaused ? "Masquer" : "Afficher"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
