import {
  Archive,
  Bell,
  BookOpen,
  Compass,
  Moon,
  Sun,
  Zap,
} from "lucide-react";
import type { ActiveTab, ThemeMode } from "../domain/types";

interface NavigationProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  criticalUpdateCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isOnline: boolean;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof Zap;
}> = [
  { id: "flash", label: "Digest flash", shortLabel: "Flash", icon: Zap },
  { id: "dossiers", label: "Dossiers longs", shortLabel: "Dossiers", icon: BookOpen },
  { id: "cours", label: "Parcours de cours", shortLabel: "Cours", icon: Compass },
  { id: "updates", label: "Mises à jour", shortLabel: "Mises à j.", icon: Bell },
  { id: "library", label: "Bibliothèque & Export", shortLabel: "Biblioth.", icon: Archive },
];

export function Navigation({
  activeTab,
  onSelectTab,
  criticalUpdateCount,
  theme,
  onToggleTheme,
  isOnline,
}: NavigationProps) {
  return (
    <>
      <aside className="sidebar" aria-label="Navigation principale">
        <div className="brand">
          <img
            src={`${import.meta.env.BASE_URL}icons/lumen-icon.svg`}
            alt=""
            className="brand-mark"
            width={30}
            height={30}
          />
          <div>
            <div className="brand-title">Lumen</div>
            <div className="brand-subtitle">Lecture calme &amp; traçable</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={`nav-${id}`}
              type="button"
              className={`nav-item ${activeTab === id ? "active" : ""}`}
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => onSelectTab(id)}
            >
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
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
        </nav>

        <div className="sidebar-footer">
          <div className="offline-pill" role="status">
            <span className={`status-dot ${isOnline ? "" : "offline"}`} />
            <span>{isOnline ? "Local-first · prêt hors-ligne" : "Mode hors-ligne actif"}</span>
          </div>

          <button
            id="theme-toggle-desktop"
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
          >
            <span>{theme === "dark" ? "Mode clair" : "Mode sombre"}</span>
            {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </div>
      </aside>

      <header className="mobile-topbar">
        <div className="brand" style={{ padding: 0 }}>
          <img
            src={`${import.meta.env.BASE_URL}icons/lumen-icon.svg`}
            alt=""
            className="brand-mark"
            width={26}
            height={26}
          />
          <span className="brand-title">Lumen</span>
        </div>
        <div className="mobile-topbar-actions">
          <span
            className={`status-dot ${isOnline ? "" : "offline"}`}
            title={isOnline ? "Prêt hors-ligne" : "Hors-ligne"}
            aria-label={isOnline ? "En ligne" : "Hors-ligne"}
          />
          <button
            id="theme-toggle-mobile"
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
          >
            {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Navigation mobile">
        {NAV_ITEMS.map(({ id, shortLabel, label, icon: Icon }) => (
          <button
            key={id}
            id={`mobile-nav-${id}`}
            type="button"
            className={`mobile-nav-btn ${activeTab === id ? "active" : ""}`}
            aria-current={activeTab === id ? "page" : undefined}
            aria-label={label}
            onClick={() => onSelectTab(id)}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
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
