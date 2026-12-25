import { useState } from "react";
import { Bookmark, Clock } from "lucide-react";
import { DualBadges, TemporalMaturityBadge } from "../components/Badges";
import { LimitsBox } from "../components/LimitsBox";
import { getItemFocusPriority, sortAndPartitionByFocus } from "../domain/focusPriority";
import type { FocusPriority, LumenBundle } from "../domain/types";

interface DossiersViewProps {
  bundle: LumenBundle;
  topicFocusOverrides: Record<string, FocusPriority>;
  onOpenItem: (id: string) => void;
}

export function DossiersView({
  bundle,
  topicFocusOverrides,
  onOpenItem,
}: DossiersViewProps) {
  const [showPaused, setShowPaused] = useState(false);
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));

  const partition = sortAndPartitionByFocus(
    bundle.long_dossiers,
    bundle.topics,
    topicFocusOverrides,
  );
  const activeDossiers = [...partition.prioritized, ...partition.normal];
  const displayed = showPaused
    ? [...activeDossiers, ...partition.paused]
    : activeDossiers;

  return (
    <section className="view-stack" aria-labelledby="dossiers-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="dossiers-title" className="page-title">
            Dossiers longs
          </h1>
          <span className="subtle-note">Reprise au paragraphe · pilotés par priorité</span>
        </div>
        <p className="page-lead">
          Lectures approfondies ancrées sur des sources réelles. Les thèmes marqués{" "}
          <strong>Prioritaire</strong> sont remontés automatiquement ; les thèmes en{" "}
          <strong>Pause</strong> sont masqués sans perte de progression.
        </p>
      </header>

      <div className="item-list">
        {displayed.length === 0 && (
          <div className="empty-dashed">
            <span>Tous les dossiers longs actuels appartiennent à des thèmes en pause.</span>
          </div>
        )}

        {displayed.map((dossier) => {
          const priority = getItemFocusPriority(
            dossier.topic_ids,
            bundle.topics,
            topicFocusOverrides,
          );
          const state = bundle.user_item_states.find(
            (s) => s.target_drawer === "dossier_long" && s.target_id === dossier.id,
          );
          const progress = state?.reading_progress;
          const currentChapter = progress
            ? dossier.chapters.find((c) => c.id === progress.chapter_id)
            : null;
          const noteCount = bundle.personal_notes.filter(
            (n) => n.target_drawer === "dossier_long" && n.target_id === dossier.id,
          ).length;

          return (
            <article key={dossier.id} className="editorial-card">
              <div className="card-meta-top">
                <div className="toolbar-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Clock size={13} strokeWidth={2} aria-hidden="true" />
                    <span className="tabular">{dossier.estimated_minutes}</span> min
                  </span>
                  <TemporalMaturityBadge maturity={dossier.temporal_maturity} />
                  {priority === "prioritaire" && (
                    <span className="badge-tag is-priority">Prioritaire</span>
                  )}
                  {priority === "pause" && (
                    <span className="badge-tag">Thème en pause</span>
                  )}
                  {state?.needs_review && (
                    <span className="badge-tag status-a_revoir">À revoir</span>
                  )}
                </div>
                <span className="subtle-note tabular">
                  {dossier.chapters.length} chapitres · {dossier.conflict_ids.length} conflit(s)
                </span>
              </div>

              <button
                id={`open-dossier-${dossier.id}`}
                type="button"
                className="card-title-btn"
                onClick={() => onOpenItem(dossier.id)}
              >
                {dossier.title}
              </button>

              <p className="card-scope">
                <strong>Périmètre :</strong> {dossier.scope}
              </p>

              <DualBadges
                documentNature={dossier.document_nature}
                verificationState={dossier.verification_state}
              />

              <LimitsBox
                limitsBox={dossier.limits_box}
                sourcesById={sourcesById}
                idPrefix={`list-${dossier.id}`}
              />

              <div className="card-footer-row">
                {progress ? (
                  <div className="progress-block" style={{ flex: 1, maxWidth: 320 }}>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.round(progress.local_progress_ratio * 100)}%` }}
                      />
                    </div>
                    <div className="progress-caption">
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Bookmark size={11} strokeWidth={2} aria-hidden="true" />
                        {currentChapter ? `Ch. ${currentChapter.order} — ${currentChapter.title}` : "Reprise enregistrée"}
                      </span>
                      <span className="tabular">
                        {Math.round(progress.local_progress_ratio * 100)} %
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="subtle-note">Lecture non commencée</span>
                )}

                <div className="toolbar-row">
                  {noteCount > 0 && (
                    <span className="subtle-note tabular">{noteCount} note(s) perso</span>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onOpenItem(dossier.id)}
                  >
                    {progress ? "Reprendre la lecture" : "Ouvrir le dossier"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {partition.paused.length > 0 && (
        <div className="empty-dashed">
          <div className="toolbar-row" style={{ justifyContent: "space-between", width: "100%" }}>
            <span className="tabular">
              {partition.paused.length} dossier(s) issu(s) de thèmes en pause (progression et
              archives conservées).
            </span>
            <button
              id="btn-toggle-paused-dossiers"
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
