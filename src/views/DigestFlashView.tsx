import { useState } from "react";
import { Bookmark, Clock, RefreshCw } from "lucide-react";
import { DualBadges, PreprintBanner, TemporalMaturityBadge } from "../components/Badges";
import { LimitsBox } from "../components/LimitsBox";
import type { DigestFlash, LumenBundle } from "../domain/types";

interface DigestFlashViewProps {
  bundle: LumenBundle;
  visibleFlashes: DigestFlash[];
  protectedIds: string[];
  hiddenCount: number;
  dateKey: string;
  onRenewBatch: () => void;
  onShowAllToggle: () => void;
  showAll: boolean;
  onOpenItem: (id: string) => void;
}

export function DigestFlashView({
  bundle,
  visibleFlashes,
  protectedIds,
  hiddenCount,
  dateKey,
  onRenewBatch,
  onShowAllToggle,
  showAll,
  onOpenItem,
}: DigestFlashViewProps) {
  const [selectedPoleId, setSelectedPoleId] = useState<string>("all");

  const poles = bundle.topics.filter((t) => t.is_pole);
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));
  const prefsByPole = new Map(
    bundle.pole_preferences.map((p) => [p.pole_id, p.show_preprints_and_controversies]),
  );
  const protectedSet = new Set(protectedIds);

  const pool = showAll ? bundle.digest_flashes : visibleFlashes;
  const displayedFlashes = pool.filter((flash) => {
    const matchesPole =
      selectedPoleId === "all" || flash.topic_ids.includes(selectedPoleId);
    if (!matchesPole) return false;
    if (flash.is_preprint_or_controversy) {
      const itemPole = poles.find((p) => flash.topic_ids.includes(p.id));
      return itemPole ? (prefsByPole.get(itemPole.id) ?? true) : true;
    }
    return true;
  });

  const hiddenPreprintCount = pool.filter((flash) => {
    if (!flash.is_preprint_or_controversy) return false;
    const itemPole = poles.find((p) => flash.topic_ids.includes(p.id));
    return itemPole ? !(prefsByPole.get(itemPole.id) ?? true) : false;
  }).length;

  return (
    <section className="view-stack" aria-labelledby="flash-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="flash-title" className="page-title">
            Digest flash
          </h1>
          <div className="toolbar-row">
            <button
              id="btn-renew-daily-flash"
              type="button"
              className="btn btn-sm btn-primary"
              onClick={onRenewBatch}
            >
              <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
              <span>Renouveler le lot du jour</span>
            </button>
          </div>
        </div>
        <p className="page-lead">
          Lot quotidien (<span className="tabular">{dateKey}</span>) · 3–5 min par fiche ·{" "}
          <span className="tabular">{protectedIds.length}</span> fiche(s) protégée(s)
          (sauvegardées, annotées ou à revoir). <em>Cadrage rhétorique</em> masqué par défaut.
        </p>
      </header>

      <div className="filter-bar" role="group" aria-label="Filtrer par pôle">
        <button
          type="button"
          className={`chip ${selectedPoleId === "all" ? "selected" : ""}`}
          onClick={() => setSelectedPoleId("all")}
        >
          Tous les pôles
        </button>
        {poles.map((pole) => (
          <button
            key={pole.id}
            type="button"
            className={`chip ${selectedPoleId === pole.id ? "selected" : ""}`}
            onClick={() => setSelectedPoleId(pole.id)}
          >
            {pole.label}
          </button>
        ))}
        {(hiddenCount > 0 || showAll) && (
          <button
            id="btn-toggle-all-flashes"
            type="button"
            className="chip"
            onClick={onShowAllToggle}
          >
            {showAll
              ? "Revenir au lot du jour"
              : `Voir tout (+${hiddenCount})`}
          </button>
        )}
      </div>

      {hiddenPreprintCount > 0 && (
        <div className="banner preprint">
          <span>
            <span className="tabular">{hiddenPreprintCount}</span> fiche(s) de
            prépublication/controverse masquée(s) selon vos réglages de pôle (modifiables dans
            Réglages).
          </span>
        </div>
      )}

      <div className="item-list">
        {displayedFlashes.map((flash) => {
          const state = bundle.user_item_states.find(
            (s) => s.target_drawer === "digest_flash" && s.target_id === flash.id,
          );
          const hasCriticalUpdate = bundle.update_events.some(
            (ev) =>
              ev.target_drawer === "digest_flash" &&
              ev.target_id === flash.id &&
              ev.marks_item,
          );
          const isProtected = protectedSet.has(flash.id);

          return (
            <article key={flash.id} className="editorial-card">
              <div className="card-meta-top">
                <div className="toolbar-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Clock size={13} strokeWidth={2} aria-hidden="true" />
                    <span className="tabular">{flash.estimated_minutes}</span> min
                  </span>
                  <TemporalMaturityBadge maturity={flash.temporal_maturity} />
                  {hasCriticalUpdate && (
                    <span className="badge-tag critique">Mise à jour critique</span>
                  )}
                  {state?.needs_review && (
                    <span className="badge-tag status-a_revoir">À revoir</span>
                  )}
                </div>
                {isProtected && (
                  <span className="badge-tag">
                    <Bookmark size={11} strokeWidth={2} aria-hidden="true" />
                    {state?.is_saved ? "Sauvegardée" : "Protégée"}
                  </span>
                )}
              </div>

              <button
                id={`open-flash-${flash.id}`}
                type="button"
                className="card-title-btn"
                onClick={() => onOpenItem(flash.id)}
              >
                {flash.title}
              </button>

              <DualBadges
                documentNature={flash.document_nature}
                verificationState={flash.verification_state}
              />

              {flash.is_preprint_or_controversy && <PreprintBanner />}

              <LimitsBox
                limitsBox={flash.limits_box}
                sourcesById={sourcesById}
                idPrefix={`list-${flash.id}`}
              />

              <div className="card-footer-row">
                <span className="subtle-note tabular">
                  {flash.paragraphs.length} paragraphes · {flash.source_ids.length} source(s)
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onOpenItem(flash.id)}
                >
                  Ouvrir la fiche
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
