import { AlertTriangle, ArrowRight } from "lucide-react";
import { DRAWER_LABELS, formatShortDate } from "../domain/highlights";
import type { DrawerKind, LumenBundle } from "../domain/types";

interface UpdatesViewProps {
  bundle: LumenBundle;
  onOpenItem: (drawer: DrawerKind, id: string) => void;
}

export function UpdatesView({ bundle, onOpenItem }: UpdatesViewProps) {
  const criticalUpdates = bundle.update_events
    .filter((ev) => ev.channel === "updates_tab")
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  const minorCount = bundle.update_events.filter((ev) => ev.channel === "item_history").length;
  const courseEvoCount = bundle.update_events.filter((ev) => ev.channel === "course_card").length;

  function resolveTitle(drawer: DrawerKind, id: string): string {
    if (drawer === "digest_flash") {
      return bundle.digest_flashes.find((i) => i.id === id)?.title ?? id;
    }
    if (drawer === "dossier_long") {
      return bundle.long_dossiers.find((i) => i.id === id)?.title ?? id;
    }
    return bundle.course_lessons.find((i) => i.id === id)?.title ?? id;
  }

  return (
    <section className="view-stack" aria-labelledby="updates-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="updates-title" className="page-title">
            Mises à jour
          </h1>
          <span className="subtle-note">Canal réservé aux corrections critiques &amp; rétractations</span>
        </div>
        <p className="page-lead">
          Seules les rétractations et corrections de fond apparaissent ici. Pour éviter le bruit,
          les évolutions mineures ({minorCount}) restent dans l’historique de chaque fiche et les
          évolutions de cours ({courseEvoCount}) sur la fiche du parcours uniquement.
        </p>
      </header>

      {criticalUpdates.length === 0 ? (
        <div className="panel-section">
          <p className="subtle-note">Aucune correction critique en attente.</p>
        </div>
      ) : (
        <div className="item-list">
          {criticalUpdates.map((ev) => (
            <article key={ev.id} className="editorial-card">
              <div className="card-meta-top">
                <div className="toolbar-row">
                  <span className="badge-tag critique">
                    <AlertTriangle size={11} aria-hidden="true" />
                    Correction critique
                  </span>
                  <span>{DRAWER_LABELS[ev.target_drawer]}</span>
                </div>
                <span>{formatShortDate(ev.occurred_at)}</span>
              </div>

              <button
                type="button"
                className="card-title-btn"
                onClick={() => onOpenItem(ev.target_drawer, ev.target_id)}
              >
                {resolveTitle(ev.target_drawer, ev.target_id)}
              </button>

              <p style={{ color: "var(--ink-secondary)", fontSize: "0.92rem" }}>{ev.summary}</p>

              <div className="card-footer-row">
                <span className="subtle-note">Repère actif sur la fiche concernée</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onOpenItem(ev.target_drawer, ev.target_id)}
                >
                  <span>Consulter la fiche</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
