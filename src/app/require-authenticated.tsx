import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { useI18n } from "../i18n/i18n";

export function RequireAuthenticated() {
  const { state } = useAuth();
  const location = useLocation();
  const { t } = useI18n();

  if (state.status === "loading") {
    return (
      <main className="centered-state" role="status">
        {t("Restoring your secure session…")}
      </main>
    );
  }
  if (state.status === "error") {
    return (
      <main className="centered-state">
        <h1>{t("Session unavailable")}</h1>
        <p>
          {t(
            "CareerOS could not restore your session. No private workspace data was loaded.",
          )}
        </p>
        <a className="primary-link" href="/sign-in">
          {t("Return to sign in")}
        </a>
      </main>
    );
  }
  if (state.status === "anonymous") {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate replace state={{ returnTo }} to="/sign-in" />;
  }
  return <Outlet />;
}
