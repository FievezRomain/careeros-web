import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { AnalyticsContext, HttpAnalytics } from "./analytics/analytics-client";
import { RouterProvider } from "react-router-dom";

import {
  ApplicationContext,
  HttpApplications,
} from "./application/application-client";
import { AuthProvider } from "./auth/auth-provider";
import { OidcSession } from "./auth/oidc-session";
import { createAppRouter } from "./app/router";
import { loadEnvironment, loadRuntimeEnvironment } from "./config/environment";
import { JobsContext } from "./jobs/jobs-context";
import { HttpJobs } from "./jobs/jobs-http";
import { I18nProvider } from "./i18n/i18n";
import { ProfileProvider } from "./profile/profile-provider";
import { HttpProfile } from "./profile/profile-http";
import { AtsContext, HttpAts } from "./resume/ats-client";
import { HttpResumes, ResumeContext } from "./resume/resume-client";
import "./styles.css";

const root = document.getElementById("root");
if (root === null) throw new Error("CareerOS application root is missing.");

async function loadContainerEnvironment() {
  const response = await fetch("/runtime-config.json", { cache: "no-store" });
  if (!response.ok)
    throw new Error("Web runtime configuration is unavailable.");
  return loadRuntimeEnvironment(await response.json(), window.location.origin);
}

const environment =
  import.meta.env.VITE_LOAD_RUNTIME_CONFIG === "true"
    ? await loadContainerEnvironment()
    : loadEnvironment(import.meta.env);
const session = new OidcSession(environment);
const profile = new HttpProfile(environment.VITE_PROFILE_API_BASE_URL, session);
const jobs = new HttpJobs(
  environment.VITE_JOB_API_BASE_URL ?? "/api/jobs",
  environment.VITE_MATCHING_API_BASE_URL ?? "/api/matching",
  session,
);
const router = createAppRouter();
const resumes = new HttpResumes(
  environment.VITE_RESUME_API_BASE_URL ?? "/api/resume",
  session,
);
const applications = new HttpApplications(
  environment.VITE_APPLICATION_API_BASE_URL ?? "/api/applications",
  session,
);
const analytics = new HttpAnalytics(
  environment.VITE_ANALYTICS_API_BASE_URL ?? "/api/analytics",
  session,
);
const ats = new HttpAts(
  environment.VITE_ATS_API_BASE_URL ?? "/api/ats",
  session,
);

createRoot(root).render(
  <StrictMode>
    <I18nProvider>
      <AuthProvider sessionPort={session}>
        <ProfileProvider profilePort={profile}>
          <JobsContext.Provider value={jobs}>
            <ResumeContext.Provider value={resumes}>
              <AtsContext.Provider value={ats}>
                <ApplicationContext.Provider value={applications}>
                  <AnalyticsContext.Provider value={analytics}>
                    <RouterProvider router={router} />
                  </AnalyticsContext.Provider>
                </ApplicationContext.Provider>
              </AtsContext.Provider>
            </ResumeContext.Provider>
          </JobsContext.Provider>
        </ProfileProvider>
      </AuthProvider>
    </I18nProvider>
  </StrictMode>,
);
