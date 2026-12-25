import { useState } from "react";
import { Archive, ExternalLink, Trash2, X } from "lucide-react";
import {
  ANNOTATION_CATEGORY_LABELS,
  AVAILABILITY_LABELS,
  MISSING_DIMENSION_LABELS,
  PERSONAL_COLOR_LABELS,
  formatShortDate,
} from "../domain/highlights";
import type {
  PersonalHighlight,
  PersonalNote,
  SourceConflict,
  SourceRef,
  SourceSnapshot,
  SystemAnnotation,
  UpdateEvent,
} from "../domain/types";

export type InspectorTab = "justification" | "conflicts" | "notes" | "history";

interface InspectorDrawerProps {
  open: boolean;
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  onClose: () => void;
  selectedAnnotation: SystemAnnotation | null;
  allSystemAnnotations: SystemAnnotation[];
  conflicts: SourceConflict[];
  sourcesById: Map<string, SourceRef>;
  personalHighlights: PersonalHighlight[];
  personalNotes: PersonalNote[];
  onAddFreeNote: (body: string) => void;
  onDeleteHighlight: (id: string) => void;
  onDeleteNote: (id: string) => void;
  itemUpdates: UpdateEvent[];
  snapshots: SourceSnapshot[];
  isArchivedEligible: boolean;
}

const EVIDENCE_TIER_LABELS: Record<
  SourceConflict["positions"][number]["evidence_tier"],
  string
> = {
  synthese_meta_analyse: "Synthèse / méta-analyse",
  etude_primaire: "Étude primaire",
  rapport_institutionnel: "Rapport institutionnel",
  enquete_presse: "Enquête de presse",
  signal_precoce: "Signal précoce",
};

const TRIGGER_LABELS: Record<SourceSnapshot["trigger_reason"], string> = {
  saved: "Fiche sauvegardée",
  annotated: "Fiche annotée",
  course_followed: "Parcours suivi",
};

export function InspectorDrawer({
  open,
  activeTab,
  onChangeTab,
  onClose,
  selectedAnnotation,
  allSystemAnnotations,
  conflicts,
  sourcesById,
  personalHighlights,
  personalNotes,
  onAddFreeNote,
  onDeleteHighlight,
  onDeleteNote,
  itemUpdates,
  snapshots,
  isArchivedEligible,
}: InspectorDrawerProps) {
  const [freeNote, setFreeNote] = useState("");

  if (!open) return null;

  function submitFreeNote(e: React.FormEvent) {
    e.preventDefault();
    if (!freeNote.trim()) return;
    onAddFreeNote(freeNote.trim());
    setFreeNote("");
  }

  const annotationToShow = selectedAnnotation ?? allSystemAnnotations[0] ?? null;

  return (
    <div
      className="inspector-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Panneau de détail Couche 3"
      onClick={onClose}
    >
      <div className="inspector-panel" onClick={(e) => e.stopPropagation()}>
        <div className="inspector-header">
          <div>
            <div className="section-label">Couche 3 · Détail à la demande</div>
            <h3>Justifications, sources &amp; notes</h3>
          </div>
          <button
            id="close-inspector-btn"
            type="button"
            className="icon-btn"
            aria-label="Fermer le panneau"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="inspector-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "justification"}
            className={`inspector-tab ${activeTab === "justification" ? "active" : ""}`}
            onClick={() => onChangeTab("justification")}
          >
            Justification
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "conflicts"}
            className={`inspector-tab ${activeTab === "conflicts" ? "active" : ""}`}
            onClick={() => onChangeTab("conflicts")}
          >
            Conflits ({conflicts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "notes"}
            className={`inspector-tab ${activeTab === "notes" ? "active" : ""}`}
            onClick={() => onChangeTab("notes")}
          >
            Mes notes ({personalHighlights.length + personalNotes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            className={`inspector-tab ${activeTab === "history" ? "active" : ""}`}
            onClick={() => onChangeTab("history")}
          >
            Historique &amp; Archives
          </button>
        </div>

        <div className="inspector-body">
          {activeTab === "justification" && (
            <>
              <p className="subtle-note">
                Annotations système en lecture seule. Aucune intention n’est prêtée à l’auteur.
              </p>
              {annotationToShow ? (
                <div className="inspector-card">
                  <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                    <span className="badge-tag">
                      <span className={`cat-dot ${annotationToShow.category}`} />
                      {ANNOTATION_CATEGORY_LABELS[annotationToShow.category]}
                    </span>
                    <span className="subtle-note">{annotationToShow.id}</span>
                  </div>
                  <blockquote className="quote-excerpt">
                    « {annotationToShow.anchor.exact_quote} »
                  </blockquote>
                  <p>{annotationToShow.short_justification}</p>

                  {annotationToShow.category === "cadre_manquant" &&
                    annotationToShow.missing_dimensions && (
                      <div>
                        <span className="section-label">Dimensions absentes : </span>
                        {annotationToShow.missing_dimensions
                          .map((d) => MISSING_DIMENSION_LABELS[d])
                          .join(", ")}
                      </div>
                    )}

                  {annotationToShow.category === "cadrage_rhetorique" &&
                    annotationToShow.rhetorical_pattern && (
                      <div>
                        <span className="section-label">Procédé observable : </span>
                        <code>{annotationToShow.rhetorical_pattern}</code>
                      </div>
                    )}

                  {annotationToShow.category === "fait_conteste" &&
                    annotationToShow.supporting_source_ids && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span className="section-label">Sources contradictoires</span>
                        {annotationToShow.supporting_source_ids.map((sid) => {
                          const src = sourcesById.get(sid);
                          return (
                            <div key={sid} className="subtle-note">
                              {src ? (
                                <>
                                  <strong>{src.source_name}</strong> — {src.title} (
                                  <code>{src.doi_or_id}</code>)
                                </>
                              ) : (
                                sid
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                </div>
              ) : (
                <p className="subtle-note">
                  Aucun signalement système sur ce contenu.
                </p>
              )}

              {allSystemAnnotations.length > 1 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="section-label">Autres signalements système de la fiche</div>
                  {allSystemAnnotations.map((ann) => (
                    <div
                      key={ann.id}
                      className="inspector-card"
                      style={{
                        borderColor:
                          annotationToShow?.id === ann.id ? "var(--accent)" : undefined,
                      }}
                    >
                      <span className="subtle-note">
                        <strong>{ANNOTATION_CATEGORY_LABELS[ann.category]}</strong> · «{" "}
                        {ann.anchor.exact_quote} »
                      </span>
                      <span>{ann.short_justification}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "conflicts" && (
            <>
              <p className="subtle-note">
                Les positions sont présentées en parallèle, datées et ordonnées par robustesse
                méthodologique, sans verdict imposé.
              </p>
              {conflicts.length === 0 ? (
                <p className="subtle-note">Aucun conflit de sources répertorié sur cette fiche.</p>
              ) : (
                conflicts.map((conflict) => (
                  <div key={conflict.id} className="inspector-card">
                    <div className="section-label">Point de divergence</div>
                    <strong>{conflict.claim_in_dispute}</strong>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
                      {[...conflict.positions]
                        .sort((a, b) => a.methodological_rank - b.methodological_rank)
                        .map((pos) => {
                          const src = sourcesById.get(pos.source_id);
                          return (
                            <div
                              key={pos.position_id}
                              style={{
                                padding: "10px 12px",
                                borderRadius: "var(--radius-sm)",
                                background: "var(--surface)",
                                border: "1px solid var(--border)",
                                display: "flex",
                                flexDirection: "column",
                                gap: 4,
                              }}
                            >
                              <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                                <span className="badge-tag">
                                  Rang {pos.methodological_rank} ·{" "}
                                  {EVIDENCE_TIER_LABELS[pos.evidence_tier]}
                                </span>
                                <span className="subtle-note">{formatShortDate(pos.dated_at)}</span>
                              </div>
                              <p>{pos.summary}</p>
                              {src && (
                                <div className="subtle-note">
                                  {src.source_name} · <code>{src.doi_or_id}</code>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {activeTab === "notes" && (
            <>
              <p className="subtle-note">
                Couche personnelle stockée séparément des annotations système. Reste visible même
                en Mode lecture nue.
              </p>

              <form onSubmit={submitFreeNote} className="inline-annotator">
                <span className="section-label">Ajouter une note libre</span>
                <textarea
                  value={freeNote}
                  onChange={(e) => setFreeNote(e.target.value)}
                  placeholder="Votre note personnelle sur cette fiche..."
                />
                <button type="submit" className="btn btn-sm btn-primary">
                  Ajouter la note
                </button>
              </form>

              {personalHighlights.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="section-label">Mes surlignages</div>
                  {personalHighlights.map((ph) => (
                    <div key={ph.id} className="inspector-card">
                      <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                        <span className={`hl-pers color-${ph.color}`} style={{ fontSize: "0.75rem" }}>
                          {PERSONAL_COLOR_LABELS[ph.color]}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label="Supprimer le surlignage"
                          onClick={() => onDeleteHighlight(ph.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                      <blockquote className="quote-excerpt">« {ph.anchor.exact_quote} »</blockquote>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="section-label">Mes notes</div>
                {personalNotes.length === 0 ? (
                  <p className="subtle-note">Aucune note personnelle sur cette fiche.</p>
                ) : (
                  personalNotes.map((note) => (
                    <div key={note.id} className="inspector-card">
                      <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                        <span className="subtle-note">
                          {note.highlight_id ? "Note liée à un surlignage" : "Note libre"} ·{" "}
                          {formatShortDate(note.updated_at)}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label="Supprimer la note"
                          onClick={() => onDeleteNote(note.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                      <p>{note.body_markdown}</p>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {activeTab === "history" && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="section-label">Historique des modifications</div>
                {itemUpdates.length === 0 ? (
                  <p className="subtle-note">Aucun événement enregistré pour cette fiche.</p>
                ) : (
                  itemUpdates.map((ev) => (
                    <div key={ev.id} className="inspector-card">
                      <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                        <span className={`badge-tag ${ev.severity === "critique" ? "critique" : ""}`}>
                          {ev.severity === "critique"
                            ? "Critique"
                            : ev.severity === "evolution_cours"
                              ? "Évolution de cours"
                              : "Mineure"}
                        </span>
                        <span className="subtle-note">{formatShortDate(ev.occurred_at)}</span>
                      </div>
                      <p>{ev.summary}</p>
                    </div>
                  ))
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="section-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Archive size={13} aria-hidden="true" />
                  <span>Archivage ciblé (anti-liens morts)</span>
                </div>
                {!isArchivedEligible ? (
                  <p className="subtle-note">
                    Aucun instantané figé n’est stocké pour cette fiche. L’archivage ciblé
                    s’active uniquement si vous la sauvegardez, l’annotez ou suivez son parcours.
                  </p>
                ) : snapshots.length === 0 ? (
                  <p className="subtle-note">Cette fiche est éligible mais n’a pas encore d’archive.</p>
                ) : (
                  snapshots.map((snap) => (
                    <div key={snap.id} className="inspector-card">
                      <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                        <span
                          className={`badge-tag ${
                            snap.availability_status === "indisponible" ||
                            snap.availability_status === "retracte"
                              ? "critique"
                              : ""
                          }`}
                        >
                          {AVAILABILITY_LABELS[snap.availability_status]}
                        </span>
                        <span className="subtle-note">{TRIGGER_LABELS[snap.trigger_reason]}</span>
                      </div>
                      <strong>{snap.frozen_metadata.title}</strong>
                      <blockquote className="quote-excerpt">« {snap.verified_excerpt} »</blockquote>
                      <div className="subtle-note">
                        <code>{snap.frozen_metadata.doi_or_id}</code> · consulté le{" "}
                        {formatShortDate(snap.frozen_metadata.accessed_at)}{" "}
                        <a href={snap.frozen_metadata.canonical_url} target="_blank" rel="noreferrer">
                          <ExternalLink size={11} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
