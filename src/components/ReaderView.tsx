import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  History,
  Info,
  MessageSquare,
  Scale,
} from "lucide-react";
import {
  ALL_ANNOTATION_CATEGORIES,
  ANNOTATION_CATEGORY_LABELS,
  DEFAULT_CATEGORY_VISIBILITY,
  DRAWER_LABELS,
  LESSON_STATUS_LABELS,
  getEmptyHighlightNotice,
  getVisibleSystemAnnotations,
} from "../domain/highlights";
import { getItemArchivingEligibility } from "../domain/archiving";
import type {
  AnnotationCategory,
  CategoryVisibilityMap,
  LessonStatus,
  LumenBundle,
  LumenItem,
  PersonalHighlightColor,
  SystemAnnotation,
} from "../domain/types";
import { AnnotatedParagraph } from "./AnnotatedParagraph";
import { DualBadges, PreprintBanner, TemporalMaturityBadge } from "./Badges";
import { InspectorDrawer, type InspectorTab } from "./InspectorDrawer";
import { LimitsBox } from "./LimitsBox";

interface ReaderViewProps {
  bundle: LumenBundle;
  item: LumenItem;
  onBack: () => void;
  onToggleSave: () => void;
  onToggleNeedsReview: () => void;
  onDismissReminder: () => void;
  onSetLessonStatus: (status: LessonStatus) => void;
  onSetReadingProgress: (chapterId: string, paragraphId: string, ratio: number) => void;
  onCreatePersonalAnnotation: (params: {
    paragraphId: string;
    exactQuote: string;
    startOffset: number;
    endOffset: number;
    color: PersonalHighlightColor;
    noteBody: string;
  }) => void;
  onAddFreeNote: (body: string) => void;
  onDeleteHighlight: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onExportJson: () => void;
  onExportMarkdown: () => void;
}

const FRAMING_DIM_LABELS: Record<"angle" | "echelle" | "periode", string> = {
  angle: "Angle",
  echelle: "Échelle",
  periode: "Période",
};

export function ReaderView({
  bundle,
  item,
  onBack,
  onToggleSave,
  onToggleNeedsReview,
  onDismissReminder,
  onSetLessonStatus,
  onSetReadingProgress,
  onCreatePersonalAnnotation,
  onAddFreeNote,
  onDeleteHighlight,
  onDeleteNote,
  onExportJson,
  onExportMarkdown,
}: ReaderViewProps) {
  const [bareReadingMode, setBareReadingMode] = useState(false);
  const [activeCategories, setActiveCategories] = useState<CategoryVisibilityMap>(
    () => ({ ...DEFAULT_CATEGORY_VISIBILITY[item.drawer] }),
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("justification");
  const [selectedAnnotation, setSelectedAnnotation] = useState<SystemAnnotation | null>(null);

  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));
  const itemState = bundle.user_item_states.find(
    (s) => s.target_drawer === item.drawer && s.target_id === item.id,
  );
  const isSaved = itemState?.is_saved ?? false;
  const isToReview =
    item.drawer === "parcours_cours"
      ? itemState?.lesson_status === "a_revoir"
      : Boolean(itemState?.needs_review);
  const showReminder = isToReview && !itemState?.light_reminder_dismissed_at;

  const allItemSystemAnns = bundle.system_annotations.filter(
    (a) => a.target_drawer === item.drawer && a.target_id === item.id,
  );
  const visibleSystemAnns = getVisibleSystemAnnotations(
    allItemSystemAnns,
    activeCategories,
    bareReadingMode,
  );
  const emptyNotice = getEmptyHighlightNotice(
    item.verification_state,
    allItemSystemAnns,
    activeCategories,
    bareReadingMode,
  );

  const personalHighlights = bundle.personal_highlights.filter(
    (h) => h.target_drawer === item.drawer && h.target_id === item.id,
  );
  const personalNotes = bundle.personal_notes.filter(
    (n) => n.target_drawer === item.drawer && n.target_id === item.id,
  );
  const conflicts = bundle.source_conflicts.filter((c) =>
    item.conflict_ids.includes(c.id),
  );
  const itemUpdates = bundle.update_events.filter(
    (ev) => ev.target_drawer === item.drawer && ev.target_id === item.id,
  );
  const snapshots = bundle.source_snapshots.filter(
    (sn) => sn.target_drawer === item.drawer && sn.target_id === item.id,
  );
  const archiving = getItemArchivingEligibility(
    item.drawer,
    item.id,
    bundle.user_item_states,
    bundle.personal_highlights,
    bundle.personal_notes,
    bundle.user_course_enrollments,
    bundle.course_lessons,
  );

  function toggleCategory(cat: AnnotationCategory) {
    setActiveCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  }

  function openInspector(tab: InspectorTab, ann?: SystemAnnotation) {
    if (ann) setSelectedAnnotation(ann);
    setInspectorTab(tab);
    setInspectorOpen(true);
  }

  function scrollToBookmark() {
    const pid = itemState?.reading_progress?.paragraph_id;
    if (!pid) return;
    document.getElementById(`para-${pid}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const totalDossierParagraphs =
    item.drawer === "dossier_long"
      ? item.chapters.reduce((sum, ch) => sum + ch.paragraphs.length, 0)
      : 0;
  let runningParagraphIndex = 0;

  return (
    <article className="reader-layout">
      {/* COUCHE 1 : aperçu sobre */}
      <header className="reader-layer1">
        <div className="reader-top-row">
          <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Retour · {DRAWER_LABELS[item.drawer]}</span>
          </button>

          <div className="toolbar-row">
            <button
              id="btn-save-item"
              type="button"
              className={`btn btn-sm ${isSaved ? "btn-active" : ""}`}
              onClick={onToggleSave}
            >
              <Bookmark size={14} aria-hidden="true" />
              <span>{isSaved ? "Sauvegardée" : "Sauvegarder"}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onExportJson}
              title="Exporter cette fiche en JSON (système et perso séparés)"
            >
              <FileJson size={14} aria-hidden="true" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onExportMarkdown}
              title="Exporter cette fiche en Markdown"
            >
              <FileText size={14} aria-hidden="true" />
              <span>MD</span>
            </button>
          </div>
        </div>

        <h1 className="reader-title">{item.title}</h1>

        <div className="reader-meta-line">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Clock size={14} aria-hidden="true" />
            {item.estimated_minutes} min de lecture
          </span>
          {/* Maturité temporelle : UNIQUEMENT Digest flash et Dossiers longs (jamais Parcours de cours) */}
          {item.drawer !== "parcours_cours" && (
            <TemporalMaturityBadge maturity={item.temporal_maturity} />
          )}
          {item.drawer === "parcours_cours" && (
            <>
              <span className="badge-tag is-grounded">
                Synthèse IA sourcée (ai_grounded)
              </span>
              {itemState?.lesson_status && (
                <span className={`badge-tag status-${itemState.lesson_status}`}>
                  {LESSON_STATUS_LABELS[itemState.lesson_status]}
                </span>
              )}
            </>
          )}
        </div>

        {item.drawer === "parcours_cours" && item.source_refs.length > 0 && (
          <div className="subtle-note">
            <strong>Sources de référence du chapitre :</strong>{" "}
            {item.source_refs
              .map((sid) => {
                const src = sourcesById.get(sid);
                return src ? `${src.source_name} (${src.doi_or_id})` : sid;
              })
              .join(" · ")}
          </div>
        )}

        {item.drawer === "dossier_long" && (
          <p className="card-scope">
            <strong>Périmètre :</strong> {item.scope}
          </p>
        )}

        <DualBadges
          documentNature={item.document_nature}
          verificationState={item.verification_state}
        />

        {item.is_preprint_or_controversy && <PreprintBanner />}

        {/* Micro-cartouche de cours affiché uniquement si angle, échelle ou période change */}
        {item.drawer === "parcours_cours" && item.chapter_framing_note && (
          <div className="banner framing" role="note">
            <div className="banner-content">
              <Info size={15} className="banner-icon" aria-hidden="true" />
              <div>
                <strong>
                  {(() => {
                    const dims = item.chapter_framing_note.changed_dimensions.map((d) =>
                      FRAMING_DIM_LABELS[d].toLowerCase(),
                    );
                    const prefix =
                      dims[0]?.startsWith("é") || dims[0]?.startsWith("a")
                        ? "Changement d’"
                        : "Changement de ";
                    return `${prefix}${dims.join(" / ")} :`;
                  })()}
                </strong>{" "}
                {item.chapter_framing_note.note}
              </div>
            </div>
          </div>
        )}

        {/* Encart permanent « Limites & contre-arguments » */}
        <LimitsBox
          limitsBox={item.limits_box}
          sourcesById={sourcesById}
          idPrefix={item.id}
        />

        {/* Rappel léger Couche 3 dédié à la reprise/relecture « À revoir » (ignorable en 1 clic) */}
        {showReminder && (
          <div id="light-reminder-banner" className="banner reminder" role="status">
            <div className="banner-content">
              <AlertCircle size={15} className="banner-icon" aria-hidden="true" />
              <div>
                <strong>Rappel léger · À revoir</strong> — Vous avez marqué cet élément pour
                reprise ultérieure. Aucune action obligatoire.
              </div>
            </div>
            <button
              id="dismiss-reminder-btn"
              type="button"
              className="btn btn-sm"
              onClick={onDismissReminder}
            >
              Ignorer
            </button>
          </div>
        )}
      </header>

      {/* COUCHE 2 : Barre de lecture fluide & Mode lecture nue */}
      <section className="reader-toolbar" aria-label="Contrôles de lecture">
        <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
          <div className="toolbar-row">
            <button
              id="bare-reading-toggle"
              type="button"
              className={`btn btn-sm ${bareReadingMode ? "btn-active" : ""}`}
              aria-pressed={bareReadingMode}
              onClick={() => setBareReadingMode((prev) => !prev)}
            >
              {bareReadingMode ? (
                <EyeOff size={14} aria-hidden="true" />
              ) : (
                <Eye size={14} aria-hidden="true" />
              )}
              <span>Mode lecture nue</span>
            </button>

            <span className="subtle-note">
              {bareReadingMode
                ? "Surlignages système masqués · vos notes restent visibles"
                : "Surlignages système actifs selon les critères ci-dessous"}
            </span>
          </div>

          <div className="toolbar-row">
            {item.drawer === "parcours_cours" ? (
              <select
                aria-label="Statut de la leçon"
                className="btn btn-sm"
                value={itemState?.lesson_status ?? "non_commence"}
                onChange={(e) => onSetLessonStatus(e.target.value as LessonStatus)}
              >
                <option value="non_commence">Non commencé</option>
                <option value="en_cours">En cours</option>
                <option value="termine">Terminé</option>
                <option value="a_revoir">À revoir</option>
              </select>
            ) : (
              <button
                type="button"
                className={`btn btn-sm ${itemState?.needs_review ? "btn-active" : ""}`}
                onClick={onToggleNeedsReview}
              >
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>{itemState?.needs_review ? "Marquée à revoir" : "Marquer à revoir"}</span>
              </button>
            )}
          </div>
        </div>

        <div className="toolbar-row">
          <span className="toolbar-group-label">Critères actifs</span>
          {ALL_ANNOTATION_CATEGORIES.map((cat) => (
            <button
              key={cat}
              id={`toggle-cat-${cat}`}
              type="button"
              disabled={bareReadingMode}
              aria-pressed={activeCategories[cat]}
              className={`cat-toggle ${activeCategories[cat] ? `active ${cat}` : ""}`}
              onClick={() => toggleCategory(cat)}
            >
              <span className={`cat-dot ${cat}`} />
              <span>{ANNOTATION_CATEGORY_LABELS[cat]}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-row">
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => openInspector("conflicts")}
          >
            <Scale size={13} aria-hidden="true" />
            <span>Conflits ({conflicts.length})</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => openInspector("notes")}
          >
            <MessageSquare size={13} aria-hidden="true" />
            <span>Mes notes ({personalHighlights.length + personalNotes.length})</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => openInspector("history")}
          >
            <History size={13} aria-hidden="true" />
            <span>Historique &amp; Archives ({snapshots.length})</span>
          </button>
        </div>

        {item.drawer === "dossier_long" && itemState?.reading_progress && (
          <div
            className="toolbar-row"
            style={{
              justifyContent: "space-between",
              paddingTop: 8,
              borderTop: "1px solid var(--border)",
            }}
          >
            <div className="progress-block" style={{ flex: 1 }}>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(itemState.reading_progress.local_progress_ratio * 100)}%` }}
                />
              </div>
              <div className="progress-caption">
                <span>Progression locale</span>
                <span>{Math.round(itemState.reading_progress.local_progress_ratio * 100)} %</span>
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={scrollToBookmark}>
              <Bookmark size={13} aria-hidden="true" />
              <span>Aller à ma reprise</span>
            </button>
          </div>
        )}
      </section>

      {/* États vides transparents verrouillés */}
      {emptyNotice && (
        <div
          id="highlight-empty-notice"
          className={`banner empty-state ${emptyNotice.kind === "unchecked" ? "unchecked" : ""}`}
          role="status"
        >
          <div className="banner-content">
            <Info size={16} className="banner-icon" aria-hidden="true" />
            <div>
              <strong>{emptyNotice.label}</strong>
              {emptyNotice.kind === "unchecked" && emptyNotice.reasonLabel && (
                <span> — Motif : {emptyNotice.reasonLabel}.</span>
              )}
              {emptyNotice.kind === "checked_empty" && emptyNotice.totalHiddenByCategory > 0 && (
                <div className="subtle-note" style={{ marginTop: 2 }}>
                  Masqué(s) par vos critères :{" "}
                  {Object.entries(emptyNotice.hiddenByCategory)
                    .map(([cat, count]) => `${count} ${ANNOTATION_CATEGORY_LABELS[cat as AnnotationCategory]}`)
                    .join(", ")}
                  .
                </div>
              )}
              {emptyNotice.kind === "checked_empty" && emptyNotice.hiddenByBareMode > 0 && (
                <div className="subtle-note" style={{ marginTop: 2 }}>
                  {emptyNotice.hiddenByBareMode} signalement(s) temporairement masqué(s) par le
                  Mode lecture nue.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Corps de lecture */}
      <div className="reader-body">
        {item.drawer === "dossier_long"
          ? item.chapters.map((chapter) => (
              <section key={chapter.id} className="chapter-section">
                <h2 className="chapter-heading">
                  {chapter.order}. {chapter.title}
                </h2>
                {chapter.paragraphs.map((p) => {
                  runningParagraphIndex += 1;
                  const ratio = Number(
                    (runningParagraphIndex / Math.max(1, totalDossierParagraphs)).toFixed(2),
                  );
                  const isBookmark = itemState?.reading_progress?.paragraph_id === p.id;
                  return (
                    <AnnotatedParagraph
                      key={p.id}
                      paragraph={p}
                      visibleSystemAnnotations={visibleSystemAnns.filter(
                        (a) => a.anchor.paragraph_id === p.id,
                      )}
                      personalHighlights={personalHighlights.filter(
                        (h) => h.anchor.paragraph_id === p.id,
                      )}
                      onClickSystemAnnotation={(ann) => openInspector("justification", ann)}
                      onCreatePersonalAnnotation={onCreatePersonalAnnotation}
                      isBookmark={isBookmark}
                      canBookmark
                      onSetBookmark={() => onSetReadingProgress(chapter.id, p.id, ratio)}
                    />
                  );
                })}
              </section>
            ))
          : item.paragraphs.map((p) => (
              <AnnotatedParagraph
                key={p.id}
                paragraph={p}
                visibleSystemAnnotations={visibleSystemAnns.filter(
                  (a) => a.anchor.paragraph_id === p.id,
                )}
                personalHighlights={personalHighlights.filter(
                  (h) => h.anchor.paragraph_id === p.id,
                )}
                onClickSystemAnnotation={(ann) => openInspector("justification", ann)}
                onCreatePersonalAnnotation={onCreatePersonalAnnotation}
              />
            ))}
      </div>

      {/* Bas de fiche : sources & accès export */}
      <footer className="panel-section" aria-label="Sources de la fiche">
        <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
          <span className="section-label">Sources référencées ({item.source_ids.length})</span>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onExportMarkdown}>
            <Download size={13} aria-hidden="true" />
            <span>Télécharger le résumé Markdown</span>
          </button>
        </div>
        {item.source_ids.map((sid) => {
          const src = sourcesById.get(sid);
          if (!src) return null;
          return (
            <div key={sid} className="subtle-note">
              <strong>{src.source_name}</strong> — {src.title} (<code>{src.doi_or_id}</code>) ·
              consulté le {src.accessed_at.slice(0, 10)}
            </div>
          );
        })}
      </footer>

      <InspectorDrawer
        open={inspectorOpen}
        activeTab={inspectorTab}
        onChangeTab={setInspectorTab}
        onClose={() => setInspectorOpen(false)}
        selectedAnnotation={selectedAnnotation}
        allSystemAnnotations={allItemSystemAnns}
        conflicts={conflicts}
        sourcesById={sourcesById}
        personalHighlights={personalHighlights}
        personalNotes={personalNotes}
        onAddFreeNote={onAddFreeNote}
        onDeleteHighlight={onDeleteHighlight}
        onDeleteNote={onDeleteNote}
        itemUpdates={itemUpdates}
        snapshots={snapshots}
        isArchivedEligible={archiving.eligible}
      />
    </article>
  );
}
