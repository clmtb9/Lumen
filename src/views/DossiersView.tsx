import { Bookmark, Clock } from "lucide-react";
import { DualBadges, TemporalMaturityBadge } from "../components/Badges";
import { LimitsBox } from "../components/LimitsBox";
import type { LumenBundle } from "../domain/types";

interface DossiersViewProps {
  bundle: LumenBundle;
  onOpenItem: (id: string) => void;
}

export function DossiersView({ bundle, onOpenItem }: DossiersViewProps) {
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));

  return (
    <section aria-labelledby="dossiers-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="dossiers-title" className="page-title">
            Dossiers longs
          </h1>
          <span className="subtle-note">Reprise exacte au paragraphe · périmètre explicite</span>
        </div>
        <p className="page-lead">
          Lectures approfondies de type livre avec barre de progression locale, conflits de sources
          présentés en parallèle et les trois catégories de surlignages actives par défaut.
        </p>
      </header>

      <div className="item-list">
        {bundle.long_dossiers.map((dossier) => {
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
                    <Clock size={13} aria-hidden="true" />
                    {dossier.estimated_minutes} min
                  </span>
                  <TemporalMaturityBadge maturity={dossier.temporal_maturity} />
                  {state?.needs_review && (
                    <span className="badge-tag status-a_revoir">À revoir</span>
                  )}
                </div>
                <span className="subtle-note">
                  {dossier.chapters.length} chapitres · {dossier.conflict_ids.length} conflit(s) de sources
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
                        <Bookmark size={11} aria-hidden="true" />
                        {currentChapter ? `Ch. ${currentChapter.order} — ${currentChapter.title}` : "Reprise enregistrée"}
                      </span>
                      <span>{Math.round(progress.local_progress_ratio * 100)} %</span>
                    </div>
                  </div>
                ) : (
                  <span className="subtle-note">Lecture non commencée</span>
                )}

                <div className="toolbar-row">
                  {noteCount > 0 && (
                    <span className="subtle-note">{noteCount} note(s) perso</span>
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
    </section>
  );
}
