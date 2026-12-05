import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { safeReturnTo } from "../auth/session";
import { LanguageSelector, useI18n } from "../i18n/i18n";

function locationReturnTo(value: unknown): string {
  if (typeof value !== "object" || value === null || !("returnTo" in value))
    return "/app";
  return safeReturnTo(value.returnTo);
}

export function SignInPage() {
  const { state, beginSignIn } = useAuth();
  const location = useLocation();
  const returnTo = locationReturnTo(location.state);
  const [pending, setPending] = useState(false);
  const { t } = useI18n();

  if (state.status === "authenticated")
    return <Link to={returnTo}>{t("Continue to your workspace")}</Link>;

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="sign-in-title">
        <span className="brand auth-brand">
          <span className="brand-mark">C</span>CareerOS
        </span>
        <LanguageSelector />
        <p className="eyebrow">{t("Private by design")}</p>
        <h1 id="sign-in-title">
          {t("Build your next move on verified facts.")}
        </h1>
        <p className="auth-copy">
          {t(
            "Sign in to manage your profile, opportunities and applications. CareerOS never submits or sends anything without your explicit approval.",
          )}
        </p>
        <button
          className="primary-button"
          disabled={pending || state.status === "loading"}
          type="button"
          onClick={() => {
            setPending(true);
            void beginSignIn(returnTo).catch(() => {
              setPending(false);
            });
          }}
        >
          {pending ? t("Opening secure sign in…") : t("Sign in securely")}
        </button>
        {state.status === "error" && (
          <p className="error-message" role="alert">
            {t("Sign in is temporarily unavailable.")}
          </p>
        )}
      </section>
      <aside className="auth-aside" aria-label={t("CareerOS principles")}>
        <p className="eyebrow">{t("Your workspace")}</p>
        <h2>{t("Clear evidence. Human decisions.")}</h2>
        <ul>
          <li>{t("Profile facts stay traceable to their source.")}</li>
          <li>{t("Private records remain scoped to your account.")}</li>
          <li>{t("External actions always wait for your approval.")}</li>
        </ul>
      </aside>
    </main>
  );
}

export function AuthCallbackPage() {
  const { completeSignIn } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void completeSignIn()
      .then((returnTo) => {
        void navigate(returnTo, { replace: true });
      })
      .catch(() => {
        setFailed(true);
      });
  }, [completeSignIn, navigate]);

  if (failed) {
    return (
      <main className="centered-state">
        <h1>{t("Sign in could not be completed")}</h1>
        <p>
          {t("The authorization response was rejected. Please start again.")}
        </p>
        <Link className="primary-link" to="/sign-in">
          {t("Return to sign in")}
        </Link>
      </main>
    );
  }
  return (
    <main className="centered-state" role="status">
      {t("Completing secure sign in…")}
    </main>
  );
}

export function OverviewPage() {
  const { t } = useI18n();
  return (
    <main className="page-content">
      <p className="eyebrow">{t("Overview")}</p>
      <h1>{t("Welcome to your career workspace.")}</h1>
      <p className="lead">
        {t(
          "Start with a verified profile, then move through each application with control.",
        )}
      </p>
      <div className="card-grid">
        <Link className="feature-card" to="/app/profile">
          <span>01</span>
          <h2>{t("Build your profile")}</h2>
          <p>
            {t(
              "Capture experience, education and skills with clear provenance.",
            )}
          </p>
        </Link>
        <Link className="feature-card" to="/app/jobs">
          <span>02</span>
          <h2>{t("Track opportunities")}</h2>
          <p>
            {t("Keep the roles you care about in one deliberate pipeline.")}
          </p>
        </Link>
        <Link className="feature-card" to="/app/applications">
          <span>03</span>
          <h2>{t("Stay in control")}</h2>
          <p>{t("Review every artifact and approve every external action.")}</p>
        </Link>
      </div>
    </main>
  );
}

export function PlaceholderPage({
  title,
  detail,
}: Readonly<{ title: string; detail: string }>) {
  const { t } = useI18n();
  return (
    <main className="page-content">
      <p className="eyebrow">{t("Protected workspace")}</p>
      <h1>{t(title)}</h1>
      <p className="lead">{t(detail)}</p>
    </main>
  );
}

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <main className="centered-state">
      <h1>{t("Page not found")}</h1>
      <Link className="primary-link" to="/app">
        {t("Return to CareerOS")}
      </Link>
    </main>
  );
}
