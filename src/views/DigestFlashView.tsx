import { useState } from "react";
import { Bookmark, Clock } from "lucide-react";
import { DualBadges, PreprintBanner, TemporalMaturityBadge } from "../components/Badges";
import { LimitsBox } from "../components/LimitsBox";
import type { LumenBundle } from "../domain/types";

interface DigestFlashViewProps {
  bundle: LumenBundle;
  onOpenItem: (id: string) => void;
}

export function DigestFlashView({ bundle, onOpenItem }: DigestFlashViewProps) {
  const [selectedPoleId, setSelectedPoleId] = useState<string>("all");

  const poles = bundle.topics.filter((t) => t.is_pole);
  const sourcesById = new Map(bundle.sources.map((s) => [s.id, s]));
  const prefsByPole = new Map(
    bundle.pole_preferences.map((p) => [p.pole_id, p.show_preprints_and_controversies]),
  );

  const visibleFlashes = bundle.digest_flashes.filter((flash) => {
    const matchesPole =
      selectedPoleId === "all" || flash.topic_ids.includes(selectedPoleId);
    if (!matchesPole) return false;

    if (flash.is_preprint_or_controversy) {
      const itemPole = poles.find((p) => flash.topic_ids.includes(p.id));
      const allowed = itemPole ? (prefsByPole.get(itemPole.id) ?? true) : true;
      return allowed;
    }
    return true;
  });

  const hiddenPreprintCount = bundle.digest_flashes.filter((flash) => {
    if (!flash.is_preprint_or_controversy) return false;
    const itemPole = poles.find((p) => flash.topic_ids.includes(p.id));
    return itemPole ? !(prefsByPole.get(itemPole.id) ?? true) : false;
  }).length;

  return (
    <section aria-labelledby="flash-title">
      <header className="page-header">
        <div className="page-header-row">
          <h1 id="flash-title" className="page-title">
            Digest flash
          </h1>
          <span className="subtle-note">3–5 min · sans quota punitif · Cadrage rhétorique masqué par défaut</span>
        </div>
        <p className="page-lead">
          Fiches condensées pour les temps morts. L’indice de maturité temporelle distingue ce
          qui est encore <em>à chaud</em> de ce qui se stabilise.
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
      </div>

      {hiddenPreprintCount > 0 && (
        <div className="banner framing" style={{ marginBottom: 16 }}>
          <span>
            {hiddenPreprintCount} fiche(s) de prépublication/controverse masquée(s) selon vos
            réglages de pôle (modifiables dans Bibliothèque &amp; Export).
          </span>
        </div>
      )}

      <div className="item-list">
        {visibleFlashes.map((flash) => {
          const state = bundle.user_item_states.find(
            (s) => s.target_drawer === "digest_flash" && s.target_id === flash.id,
          );
          const hasCriticalUpdate = bundle.update_events.some(
            (ev) =>
              ev.target_drawer === "digest_flash" &&
              ev.target_id === flash.id &&
              ev.marks_item,
          );
          return (
            <article key={flash.id} className="editorial-card">
              <div className="card-meta-top">
                <div className="toolbar-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Clock size={13} aria-hidden="true" />
                    {flash.estimated_minutes} min
                  </span>
                  <TemporalMaturityBadge maturity={flash.temporal_maturity} />
                  {hasCriticalUpdate && (
                    <span className="badge-tag critique">Mise à jour critique</span>
                  )}
                  {state?.needs_review && (
                    <span className="badge-tag status-a_revoir">À revoir</span>
                  )}
                </div>
                {state?.is_saved && (
                  <span className="badge-tag">
                    <Bookmark size={11} aria-hidden="true" />
                    Sauvegardée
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
                <span className="subtle-note">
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
