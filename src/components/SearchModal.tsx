import { useEffect, useRef, useState } from "react";
import { ArrowRight, Compass, ExternalLink, Plus, Search, X } from "lucide-react";
import { DRAWER_LABELS } from "../domain/highlights";
import {
  exploreTopicOnline,
  searchLocalBundle,
  type OnlineProposal,
} from "../domain/search";
import type { DrawerKind, LumenBundle } from "../domain/types";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  bundle: LumenBundle;
  isOnline: boolean;
  onOpenItem: (drawer: DrawerKind, id: string) => void;
  onAddDraftFromProposal: (proposal: OnlineProposal) => void;
}

export function SearchModal({
  open,
  onClose,
  bundle,
  isOnline,
  onOpenItem,
  onAddDraftFromProposal,
}: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [exploring, setExploring] = useState(false);
  const [proposals, setProposals] = useState<OnlineProposal[]>([]);
  const [exploreMode, setExploreMode] = useState<"crossref" | "offline_fallback" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setProposals([]);
      setExploreMode(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = query.trim();
  const localResults = trimmed ? searchLocalBundle(bundle, trimmed) : [];

  async function handleExplore() {
    if (!trimmed) return;
    setExploring(true);
    try {
      const res = await exploreTopicOnline(trimmed, bundle, isOnline);
      setProposals(res.proposals);
      setExploreMode(res.mode);
    } finally {
      setExploring(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Recherche transversale à 2 niveaux"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="inspector-header">
          <div>
            <div className="section-label">Recherche à 2 niveaux</div>
            <h3>Local (IndexedDB) &amp; exploration à la demande</h3>
          </div>
          <button
            id="close-search-btn"
            type="button"
            className="icon-btn"
            aria-label="Fermer la recherche"
            onClick={onClose}
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="inspector-body">
          <div className="toolbar-row" style={{ flexWrap: "nowrap" }}>
            <input
              ref={inputRef}
              id="global-search-input"
              type="search"
              className="search-input"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setProposals([]);
                setExploreMode(null);
              }}
              placeholder="Titre, thème, note perso, archive, DOI…"
              aria-label="Rechercher dans Lumen"
            />
            <button
              id="btn-explore-topic"
              type="button"
              className="btn btn-primary"
              disabled={!trimmed || exploring}
              onClick={() => void handleExplore()}
            >
              <Compass size={15} strokeWidth={2} aria-hidden="true" />
              <span>{exploring ? "Recherche…" : "Explorer ce sujet"}</span>
            </button>
          </div>

          {!trimmed && (
            <div className="empty-dashed">
              <div className="toolbar-row">
                <Search size={15} strokeWidth={2} aria-hidden="true" />
                <span>Tapez un mot-clé pour filtrer instantanément votre bibliothèque hors-ligne.</span>
              </div>
              <span className="subtle-note">
                Couvre les titres, thèmes, périmètres, paragraphes, notes personnelles, archives
                figées et identifiants sources.
              </span>
            </div>
          )}

          {trimmed && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                <span className="section-label">
                  Niveau 1 · Résultats locaux ({localResults.length})
                </span>
                <span className="badge-tag">Local · hors-ligne</span>
              </div>

              {localResults.length === 0 ? (
                <div className="empty-dashed">
                  <span>Aucun résultat local pour « {trimmed} ».</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={exploring}
                    onClick={() => void handleExplore()}
                  >
                    <Compass size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Explorer ce sujet</span>
                  </button>
                </div>
              ) : (
                localResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    className="search-result-row"
                    onClick={() => {
                      if (res.drawer !== "course") {
                        onOpenItem(res.drawer, res.targetId);
                        onClose();
                      }
                    }}
                  >
                    <div className="toolbar-row" style={{ justifyContent: "space-between", width: "100%" }}>
                      <div className="toolbar-row">
                        <span className="badge-tag">Local</span>
                        <span className="subtle-note">
                          {res.drawer === "course" ? "Parcours" : DRAWER_LABELS[res.drawer]} ·{" "}
                          {res.matchLocation}
                        </span>
                      </div>
                      <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
                    </div>
                    <strong style={{ fontSize: "0.95rem" }}>{res.title}</strong>
                    <span className="subtle-note">{res.snippet}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {proposals.length > 0 && (
            <div
              id="explore-proposals-section"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                paddingTop: 12,
                borderTop: "1px solid var(--line)",
              }}
            >
              <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                <span className="section-label">
                  Niveau 2 · Propositions à explorer / vérifier ({proposals.length})
                </span>
                <span className="badge-tag">
                  {exploreMode === "crossref" ? "CrossRef en ligne" : "Hors-ligne / brouillon"}
                </span>
              </div>
              <p className="subtle-note">
                Distinguées explicitement de vos sources locales : ces pistes n’ont pas encore
                fait l’objet d’un contrôle textuel complet dans Lumen.
              </p>

              {proposals.map((prop) => (
                <div key={prop.id} className="empty-dashed" style={{ width: "100%" }}>
                  <div className="toolbar-row" style={{ justifyContent: "space-between", width: "100%" }}>
                    <span className="badge-tag">
                      {prop.kind === "course_outline"
                        ? "Proposition · parcours ai_grounded"
                        : "Proposition à vérifier"}
                    </span>
                    <span className="subtle-note">{prop.sourceLabel}</span>
                  </div>
                  <strong style={{ color: "var(--text)", fontSize: "0.95rem" }}>{prop.title}</strong>
                  <span>{prop.summary}</span>
                  <div className="subtle-note">{prop.statusNote}</div>
                  <div className="toolbar-row">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onAddDraftFromProposal(prop);
                        onClose();
                      }}
                    >
                      <Plus size={13} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {prop.kind === "course_outline"
                          ? "Créer le brouillon de parcours"
                          : "Ajouter comme dossier à vérifier"}
                      </span>
                    </button>
                    {prop.url && (
                      <a
                        href={prop.url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm"
                      >
                        <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
                        <span>Source</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
