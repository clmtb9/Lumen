import { useRef, useState } from "react";
import { Archive, Download, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { AVAILABILITY_LABELS, DRAWER_LABELS, formatShortDate } from "../domain/highlights";
import { validateImportedBundle } from "../domain/exportImport";
import {
  validateEditorialFeed,
  type EditorialFeedPayload,
  type MergeSummary,
} from "../domain/mergeEditorial";
import {
  FOCUS_PRIORITY_LABELS,
  getEffectiveTopicPriority,
} from "../domain/focusPriority";
import type { DrawerKind, FocusPriority, LumenBundle } from "../domain/types";

interface LibrarySettingsViewProps {
  bundle: LumenBundle;
  schemaVersion: string;
  topicFocusOverrides: Record<string, FocusPriority>;
  onSetTopicFocus: (topicId: string, priority: FocusPriority) => void;
  onTogglePolePreprints: (poleId: string, value: boolean) => void;
  onExportFullJson: () => void;
  onImportBundle: (bundle: LumenBundle) => void;
  onMergeEditorialFeed: (feed: EditorialFeedPayload) => Promise<MergeSummary>;
  onResetSeed: () => void;
  onOpenItem: (drawer: DrawerKind, id: string) => void;
}

const PRIORITY_OPTIONS: FocusPriority[] = ["prioritaire", "normal", "pause"];

export function LibrarySettingsView({
  bundle,
  schemaVersion,
  topicFocusOverrides,
  onSetTopicFocus,
  onTogglePolePreprints,
  onExportFullJson,
  onImportBundle,
  onMergeEditorialFeed,
  onResetSeed,
  onOpenItem,
}: LibrarySettingsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const feedFileRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);
  const [feedFeedback, setFeedFeedback] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);
  const [isApplyingFeed, setIsApplyingFeed] = useState(false);

  const poles = bundle.topics.filter((t) => t.is_pole);
  const prefsByPole = new Map(
    bundle.pole_preferences.map((p) => [p.pole_id, p.show_preprints_and_controversies]),
  );

  function formatSummary(summary: MergeSummary, sourceLabel: string): string {
    const parts: string[] = [];
    if (summary.addedFlashes > 0) parts.push(`+${summary.addedFlashes} flash`);
    if (summary.updatedFlashes > 0) parts.push(`${summary.updatedFlashes} flash mis à jour`);
    if (summary.addedDossiers > 0) parts.push(`+${summary.addedDossiers} dossier(s)`);
    if (summary.addedLessons > 0) parts.push(`+${summary.addedLessons} leçon(s)`);
    if (summary.addedCriticalUpdates > 0) {
      parts.push(`+${summary.addedCriticalUpdates} mise(s) à jour critique(s)`);
    }
    if (summary.retractedSnapshots > 0) {
      parts.push(`${summary.retractedSnapshots} archive(s) rétractée(s)`);
    }
    const delta = parts.length > 0 ? parts.join(" · ") : "aucun nouvel élément";
    return (
      `Fusion appliquée (${sourceLabel}) : ${delta}. ` +
      `Préservés : ${summary.preservedPersonalHighlights} surlignage(s) et ` +
      `${summary.preservedPersonalNotes} note(s) personnelle(s).`
    );
  }

  async function handleApplyDemoFeed() {
    setIsApplyingFeed(true);
    setFeedFeedback(null);
    try {
      const resp = await fetch(`${import.meta.env.BASE_URL}feeds/pipeline_feed.json`, {
        cache: "no-store",
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const parsed: unknown = await resp.json();
      const validation = validateEditorialFeed(parsed);
      if (!validation.valid || !validation.feed) {
        setFeedFeedback({
          kind: "error",
          message: `Flux refusé : ${validation.errors.join(" · ")}`,
        });
        return;
      }
      const summary = await onMergeEditorialFeed(validation.feed);
      setFeedFeedback({
        kind: "ok",
        message: formatSummary(summary, "pipeline_feed.json"),
      });
    } catch (err) {
      setFeedFeedback({
        kind: "error",
        message: `Impossible de charger le flux local : ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsApplyingFeed(false);
    }
  }

  async function handleEditorialFeedFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validation = validateEditorialFeed(parsed);
      if (!validation.valid || !validation.feed) {
        setFeedFeedback({
          kind: "error",
          message: `Flux éditorial refusé : ${validation.errors.join(" · ")}`,
        });
      } else {
        const summary = await onMergeEditorialFeed(validation.feed);
        setFeedFeedback({
          kind: "ok",
          message: formatSummary(summary, file.name),
        });
      }
    } catch (err) {
      setFeedFeedback({
        kind: "error",
        message: `Fichier de flux illisible : ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      e.target.value = "";
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const result = validateImportedBundle(parsed);
      if (!result.valid || !result.bundle) {
        setImportFeedback({
          kind: "error",
          message: `Import refusé : ${result.errors.join(" · ")}`,
        });
      } else {
        onImportBundle(result.bundle);
        const migNote = result.migrated ? " (migré automatiquement en v1.1.0)" : "";
        setImportFeedback({
          kind: "ok",
          message: `Bundle importé et enregistré dans IndexedDB (${file.name})${migNote}.`,
        });
      }
    } catch (err) {
      setImportFeedback({
        kind: "error",
        message: `Fichier JSON illisible : ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      e.target.value = "";
    }
  }

  return (
    <section className="view-stack" aria-labelledby="library-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="library-title" className="page-title">
            Bibliothèque &amp; Réglages
          </h1>
          <span className="subtle-note tabular">
            IndexedDB lumen_v1 · schéma v{schemaVersion}
          </span>
        </div>
        <p className="page-lead">
          Pilotez vos thèmes (<code>focusPriority</code>), fusionnez un lot du pipeline local,
          consultez vos archives ciblées et exportez/importez vos données hors-ligne.
        </p>
      </header>

      <div className="settings-grid">
        <section className="panel-section" aria-labelledby="focus-title">
          <h2 id="focus-title" className="section-heading">
            Pilotage des thèmes (Dossiers longs &amp; Cours)
          </h2>
          <p className="subtle-note">
            <strong>Prioritaire</strong> remonte le thème en tête. <strong>Pause</strong> le
            masque des suggestions sans perdre la progression ni bloquer le Digest flash.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {bundle.topics.map((topic) => {
              const effective = getEffectiveTopicPriority(topic, topicFocusOverrides);
              return (
                <div key={topic.id} className="pref-row">
                  <div>
                    <strong style={{ fontSize: "0.9rem" }}>
                      {topic.is_pole ? topic.label : `↳ ${topic.label}`}
                    </strong>
                    <div className="subtle-note">
                      {topic.is_pole ? "Pôle principal" : "Sous-thème"}
                    </div>
                  </div>
                  <div
                    className="segmented-control"
                    role="group"
                    aria-label={`Priorité pour ${topic.label}`}
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        id={`focus-${topic.id}-${opt}`}
                        type="button"
                        className={`seg-btn ${effective === opt ? "active" : ""}`}
                        aria-pressed={effective === opt}
                        onClick={() => onSetTopicFocus(topic.id, opt)}
                      >
                        {FOCUS_PRIORITY_LABELS[opt]}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel-section" aria-labelledby="pipeline-title">
          <h2 id="pipeline-title" style={{ fontSize: "1.08rem" }}>
            Collecte &amp; recoupement (pipeline local)
          </h2>
          <p className="subtle-note">
            Fusionne un lot éditorial généré par <code>pipeline/build_bundle.py</code> (règles
            anti faux recoupement, 3 surlignages sous contrat) <strong>sans jamais écraser</strong>{" "}
            vos surlignages, notes ni états de lecture personnels.
          </p>
          <div className="toolbar-row">
            <button
              id="btn-apply-pipeline-feed"
              type="button"
              className="btn btn-primary"
              disabled={isApplyingFeed}
              onClick={() => void handleApplyDemoFeed()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>
                {isApplyingFeed
                  ? "Application en cours…"
                  : "Appliquer le lot du pipeline (démo)"}
              </span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => feedFileRef.current?.click()}
            >
              <Upload size={15} aria-hidden="true" />
              <span>Importer un flux éditorial JSON</span>
            </button>
            <input
              ref={feedFileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void handleEditorialFeedFile(e)}
            />
          </div>
          {feedFeedback && (
            <div
              id="pipeline-feed-feedback"
              className={`feedback-line ${feedFeedback.kind}`}
              role="status"
            >
              {feedFeedback.message}
            </div>
          )}
        </section>

        <section className="panel-section" aria-labelledby="prefs-title">
          <h2 id="prefs-title" style={{ fontSize: "1.08rem" }}>
            Prépublications &amp; controverses par pôle (Option B)
          </h2>
          <p className="subtle-note">
            Actives par défaut avec bandeau d’alerte explicite. Vous pouvez masquer un pôle
            temporairement sans censure silencieuse.
          </p>
          <div>
            {poles.map((pole) => {
              const checked = prefsByPole.get(pole.id) ?? true;
              return (
                <div key={pole.id} className="pref-row">
                  <div>
                    <strong>{pole.label}</strong>
                    <div className="subtle-note">
                      {checked
                        ? "Visibles avec bandeau d’alerte explicite"
                        : "Masquées dans le Digest flash"}
                    </div>
                  </div>
                  <button
                    id={`toggle-pole-${pole.id}`}
                    type="button"
                    className={`btn btn-sm ${checked ? "btn-active" : ""}`}
                    aria-pressed={checked}
                    onClick={() => onTogglePolePreprints(pole.id, !checked)}
                  >
                    {checked ? "Afficher (actif)" : "Masquer"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel-section" aria-labelledby="export-title">
          <h2 id="export-title" style={{ fontSize: "1.08rem" }}>
            Export &amp; import ouverts (local-first)
          </h2>
          <p className="subtle-note">
            Les annotations système et vos surlignages/notes personnels sont conservés dans des
            structures strictement distinctes. L’import valide les invariants avant toute
            restauration.
          </p>
          <div className="toolbar-row">
            <button type="button" className="btn btn-primary" onClick={onExportFullJson}>
              <Download size={15} aria-hidden="true" />
              <span>Exporter tout en JSON</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={15} aria-hidden="true" />
              <span>Importer un JSON</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleFileSelect}
            />
            <button type="button" className="btn btn-ghost" onClick={onResetSeed}>
              <RotateCcw size={14} aria-hidden="true" />
              <span>Réinitialiser les données témoins</span>
            </button>
          </div>
          {importFeedback && (
            <div className={`feedback-line ${importFeedback.kind}`} role="status">
              {importFeedback.message}
            </div>
          )}
        </section>

        <section className="panel-section" aria-labelledby="snapshots-title">
          <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
            <h2 id="snapshots-title" style={{ fontSize: "1.08rem", display: "flex", alignItems: "center", gap: 8 }}>
              <Archive size={17} aria-hidden="true" />
              <span>Archives ciblées ({bundle.source_snapshots.length})</span>
            </h2>
            <span className="subtle-note">Sauvegardées · annotées · cours suivis uniquement</span>
          </div>
          {bundle.source_snapshots.length === 0 ? (
            <p className="subtle-note">Aucune archive enregistrée.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {bundle.source_snapshots.map((snap) => (
                <div key={snap.id} className="snapshot-row">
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
                    <span className="subtle-note">
                      {DRAWER_LABELS[snap.target_drawer]} · {snap.trigger_reason} · vérifié{" "}
                      {formatShortDate(snap.checked_at)}
                    </span>
                  </div>
                  <strong>{snap.frozen_metadata.title}</strong>
                  <blockquote className="quote-excerpt">« {snap.verified_excerpt} »</blockquote>
                  <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                    <span className="subtle-note">
                      <code>{snap.frozen_metadata.doi_or_id}</code> · consulté le{" "}
                      {formatShortDate(snap.frozen_metadata.accessed_at)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onOpenItem(snap.target_drawer, snap.target_id)}
                    >
                      Ouvrir la fiche liée
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
