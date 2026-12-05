import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { LanguageSelector, useI18n } from "../i18n/i18n";

const navigation = [
  { label: "Overview", to: "/app" },
  { label: "Profile", to: "/app/profile" },
  { label: "Jobs", to: "/app/jobs" },
  { label: "Resumes", to: "/app/resumes" },
  { label: "Applications", to: "/app/applications" },
  { label: "Analytics", to: "/app/analytics" },
] as const;

export function AppShell() {
  const { state, signOut } = useAuth();
  const { t } = useI18n();
  if (state.status !== "authenticated") return null;

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <a className="brand" href="/app" aria-label={t("CareerOS overview")}>
          <span className="brand-mark">C</span>
          <span>CareerOS</span>
        </a>
        <nav aria-label={t("Primary navigation")}>
          {navigation.map((item) => (
            <NavLink
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
              end={item.to === "/app"}
              key={item.to}
              to={item.to}
            >
              {t(item.label)}
            </NavLink>
          ))}
        </nav>
        <div className="session-card">
          <span className="eyebrow">{t("Signed in")}</span>
          <strong>{state.session.user.displayName}</strong>
          <button
            className="text-button"
            type="button"
            onClick={() => void signOut()}
          >
            {t("Sign out")}
          </button>
        </div>
      </aside>
      <div className="content-column">
        <header className="topbar">
          <p>{t("Your career workspace")}</p>
          <div className="topbar-actions">
            <LanguageSelector compact />
            <span className="privacy-chip">{t("Private session")}</span>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  );
}
