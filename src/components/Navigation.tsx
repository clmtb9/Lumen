import {
  Archive,
  Bell,
  BookOpen,
  Compass,
  Moon,
  Search,
  Settings,
  Sun,
  Zap,
} from "lucide-react";
import type { ActiveTab, ThemeMode } from "../domain/types";

interface NavigationProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  criticalUpdateCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isOnline: boolean;
}

const DESKTOP_TABS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof Zap;
}> = [
  { id: "flash", label: "Digest flash", icon: Zap },
  { id: "dossiers", label: "Dossiers longs", icon: BookOpen },
  { id: "cours", label: "Parcours de cours", icon: Compass },
  { id: "updates", label: "Mises à jour", icon: Bell },
];

const MOBILE_TABS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof Zap;
}> = [
  { id: "flash", label: "Digest flash", shortLabel: "Flash", icon: Zap },
  { id: "dossiers", label: "Dossiers longs", shortLabel: "Dossiers", icon: BookOpen },
  { id: "cours", label: "Parcours de cours", shortLabel: "Cours", icon: Compass },
  { id: "updates", label: "Mises à jour", shortLabel: "Mises à j.", icon: Bell },
  { id: "library", label: "Bibliothèque & Réglages", shortLabel: "Réglages", icon: Archive },
];

export function Navigation({
  activeTab,
  onSelectTab,
  onOpenSearch,
  criticalUpdateCount,
  theme,
  onToggleTheme,
  isOnline,
}: NavigationProps) {
  return (
    <>
      <header className="laruche-header">
        <div className="laruche-header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => onSelectTab("flash")}
            aria-label="Lumen — Accueil Digest flash"
          >
            <img
              src={`${import.meta.env.BASE_URL}icons/lumen-icon.svg`}
              alt=""
              className="brand-mark"
              width={30}
              height={30}
            />
            <span className="brand-name">Lumen</span>
          </button>

          <div className="header-actions">
            <span
              className={`status-dot ${isOnline ? "" : "offline"}`}
              role="status"
              title={isOnline ? "En ligne · prêt hors-ligne" : "Mode hors-ligne actif"}
              aria-label={isOnline ? "En ligne" : "Hors-ligne"}
            />

            <button
              id="open-search-btn"
              type="button"
              className="header-icon-btn"
              onClick={onOpenSearch}
              aria-label="Rechercher ou explorer un sujet"
              title="Rechercher (local & exploration)"
            >
              <Search size={17} strokeWidth={2} aria-hidden="true" />
            </button>

            <button
              id="theme-toggle-desktop"
              type="button"
              className="header-icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
              title={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
            >
              {theme === "dark" ? (
                <Sun size={17} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Moon size={17} strokeWidth={2} aria-hidden="true" />
              )}
            </button>

            <button
              id="nav-library"
              type="button"
              className={`header-icon-btn ${activeTab === "library" ? "active" : ""}`}
              aria-current={activeTab === "library" ? "page" : undefined}
              onClick={() => onSelectTab("library")}
              aria-label="Bibliothèque, thèmes & réglages"
              title="Bibliothèque, thèmes & réglages"
            >
              <Settings size={17} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav className="drawer-nav-bar" aria-label="Tiroirs de lecture">
          <div className="drawer-nav-inner">
            {DESKTOP_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`nav-${id}`}
                type="button"
                className={`drawer-nav-btn ${activeTab === id ? "active" : ""}`}
                aria-current={activeTab === id ? "page" : undefined}
                onClick={() => onSelectTab(id)}
              >
                <Icon size={15} strokeWidth={2} aria-hidden="true" />
                <span>{label}</span>
                {id === "updates" && criticalUpdateCount > 0 && (
                  <span
                    className="nav-badge"
                    aria-label={`${criticalUpdateCount} ${
                      criticalUpdateCount > 1
                        ? "mises à jour critiques"
                        : "mise à jour critique"
                    }`}
                  >
                    {criticalUpdateCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <nav className="mobile-nav" aria-label="Navigation mobile">
        {MOBILE_TABS.map(({ id, shortLabel, label, icon: Icon }) => (
          <button
            key={id}
            id={`mobile-nav-${id}`}
            type="button"
            className={`mobile-nav-btn ${activeTab === id ? "active" : ""}`}
            aria-current={activeTab === id ? "page" : undefined}
            aria-label={label}
            onClick={() => onSelectTab(id)}
          >
            <Icon size={18} strokeWidth={2} aria-hidden="true" />
            <span>{shortLabel}</span>
            {id === "updates" && criticalUpdateCount > 0 && (
              <span className="mobile-nav-dot" aria-hidden="true" />
            )}
          </button>
        ))}
      </nav>
    </>
  );
}
