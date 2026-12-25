import { useRef, useState } from "react";
import { Archive, Download, RotateCcw, Upload } from "lucide-react";
import { AVAILABILITY_LABELS, DRAWER_LABELS, formatShortDate } from "../domain/highlights";
import { validateImportedBundle } from "../domain/exportImport";
import type { DrawerKind, LumenBundle } from "../domain/types";

interface LibrarySettingsViewProps {
  bundle: LumenBundle;
  onTogglePolePreprints: (poleId: string, value: boolean) => void;
  onExportFullJson: () => void;
  onImportBundle: (bundle: LumenBundle) => void;
  onResetSeed: () => void;
  onOpenItem: (drawer: DrawerKind, id: string) => void;
}

export function LibrarySettingsView({
  bundle,
  onTogglePolePreprints,
  onExportFullJson,
  onImportBundle,
  onResetSeed,
  onOpenItem,
}: LibrarySettingsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);

  const poles = bundle.topics.filter((t) => t.is_pole);
  const prefsByPole = new Map(
    bundle.pole_preferences.map((p) => [p.pole_id, p.show_preprints_and_controversies]),
  );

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
        setImportFeedback({
          kind: "ok",
          message: `Bundle importé et enregistré dans IndexedDB (${file.name}).`,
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
    <section aria-labelledby="library-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="library-title" className="page-title">
            Bibliothèque &amp; Export
          </h1>
          <span className="subtle-note">Local-first pur · IndexedDB</span>
        </div>
        <p className="page-lead">
          Gérez vos préférences par pôle (Option B), consultez vos archives ciblées anti-liens
          morts et exportez/importez l’intégralité de vos données sans serveur distant.
        </p>
      </header>

      <div className="settings-grid">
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
