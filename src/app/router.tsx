import {
  Navigate,
  createBrowserRouter,
  type RouteObject,
} from "react-router-dom";

import { AppShell } from "./app-shell";
import { AccountPage } from "./account-page";
import { AnalyticsPage } from "../analytics/analytics-page";
import {
  ApplicationPage,
  ApplicationsPage,
} from "../application/application-pages";
import {
  AuthCallbackPage,
  NotFoundPage,
  OverviewPage,
  PlaceholderPage,
  SignInPage,
} from "./pages";
import { RequireAuthenticated } from "./require-authenticated";
import {
  JobCatalogPage,
  JobDetailPage,
  RecommendationsPage,
} from "../jobs/jobs-pages";
import { ProfilePage } from "../profile/profile-page";
import { ResumeReviewPage } from "../resume/resume-flow";

export const routes: RouteObject[] = [
  { path: "/", element: <Navigate replace to="/app" /> },
  { path: "/sign-in", element: <SignInPage /> },
  { path: "/auth/callback", element: <AuthCallbackPage /> },
  {
    element: <RequireAuthenticated />,
    children: [
      {
        path: "/app",
        element: <AppShell />,
        children: [
          { index: true, element: <OverviewPage /> },
          {
            path: "profile",
            element: <ProfilePage />,
          },
          { path: "jobs", element: <RecommendationsPage /> },
          { path: "jobs/catalog", element: <JobCatalogPage /> },
          { path: "jobs/:id", element: <JobDetailPage /> },
          { path: "resumes/:id/:version", element: <ResumeReviewPage /> },
          {
            path: "resumes",
            element: (
              <PlaceholderPage
                title="Resumes"
                detail="Grounded resume versions will appear here."
              />
            ),
          },
          { path: "applications", element: <ApplicationsPage /> },
          { path: "applications/:id", element: <ApplicationPage /> },
          { path: "account", element: <AccountPage /> },
          { path: "analytics", element: <AnalyticsPage /> },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
