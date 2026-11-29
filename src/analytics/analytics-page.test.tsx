import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { AuthProvider } from "../auth/auth-provider";
import type { SessionPort } from "../auth/session";
import {
  AnalyticsContext,
  AnalyticsError,
  type AnalyticsPort,
  type FunnelReport,
} from "./analytics-client";
import { AnalyticsPage } from "./analytics-page";

const owner = {
  user: { subject: "synthetic-owner", displayName: "Synthetic Owner" },
};
const session: SessionPort = {
  restore: () => Promise.resolve(owner),
  beginSignIn: () => Promise.resolve(),
  completeSignIn: () => Promise.resolve({ session: owner, returnTo: "/app" }),
  signOut: () => Promise.resolve(),
  onSessionChanged: () => vi.fn(),
};

function open(analytics: AnalyticsPort | null) {
  return render(
    <AuthProvider sessionPort={session}>
      <AnalyticsContext.Provider value={analytics}>
        <AnalyticsPage />
      </AnalyticsContext.Provider>
    </AuthProvider>,
  );
}

function changePeriod(from: string, through: string) {
  fireEvent.change(screen.getByLabelText("From (UTC)"), {
    target: { value: from },
  });
  fireEvent.change(screen.getByLabelText("Through (UTC)"), {
    target: { value: through },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply period" }));
}

const supportedCounts: FunnelReport["counts"] = {
  detected: 6,
  saved: null,
  applied: 2,
  interviewed: 1,
  offered: 0,
  accepted: null,
};

it("validates the selected range and shows observed zeroes alongside unavailable stages", async () => {
  const report = vi.fn<AnalyticsPort["report"]>().mockImplementation((period) =>
    Promise.resolve({
      period,
      scope: "owned_lifecycle_observations",
      counts: supportedCounts,
      conversions: [
        {
          fromStage: "applied",
          toStage: "interviewed",
          numerator: 1,
          denominator: 2,
          rate: 0.5,
        },
        {
          fromStage: "interviewed",
          toStage: "offered",
          numerator: 0,
          denominator: 1,
          rate: 0,
        },
      ],
    }),
  );
  open({ report });
  await screen.findByRole("heading", { name: "Milestones" });
  changePeriod("2025-02-20", "2025-02-10");
  expect(screen.getByRole("alert").textContent).toContain(
    "chronological order",
  );
  expect(report).toHaveBeenCalledTimes(1);
  changePeriod("2025-02-10", "2025-02-10");
  await screen.findByRole("heading", { name: "Feb 10, 2025 UTC" });
  expect(report.mock.calls[1]?.[0]).toEqual({
    from: "2025-02-10",
    to: "2025-02-11",
  });
  expect(screen.getByText("50%")).toBeTruthy();
  expect(screen.getByText("0%")).toBeTruthy();
  expect(screen.getByText("Resumes validated")).toBeTruthy();
  expect(
    screen.queryByText("No milestone counts are available for this period."),
  ).toBeNull();
});

it("detaches earlier results, retries failures and clears a denied view", async () => {
  const report = vi.fn<AnalyticsPort["report"]>();
  report.mockRejectedValueOnce(new AnalyticsError("unavailable"));
  report.mockImplementationOnce((period) =>
    Promise.resolve({
      period,
      scope: "owned_lifecycle_observations",
      counts: {
        detected: null,
        saved: null,
        applied: null,
        interviewed: null,
        offered: null,
        accepted: null,
      },
      conversions: [],
    }),
  );
  report.mockRejectedValueOnce(new AnalyticsError("denied"));
  open({ report });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "temporarily",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No milestone counts are available for this period.");
  expect(report.mock.calls[0]?.[0]).toEqual(report.mock.calls[1]?.[0]);
  changePeriod("2025-08-10", "2025-08-11");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "access is unavailable",
  );
  expect(screen.queryByRole("heading", { name: "Milestones" })).toBeNull();
});

it("cancels a pending read when leaving the dashboard", async () => {
  const report = vi
    .fn<AnalyticsPort["report"]>()
    .mockReturnValue(new Promise<FunnelReport>(() => undefined));
  const view = open({ report });
  await waitFor(() => {
    expect(report).toHaveBeenCalledOnce();
  });
  expect(screen.getByRole("status").textContent).toContain("Loading analytics");
  const signal = report.mock.calls[0]?.[1];
  view.unmount();
  expect(signal?.aborted).toBe(true);
});

it("handles a missing Analytics adapter", async () => {
  open(null);
  expect((await screen.findByRole("alert")).textContent).toContain(
    "temporarily unavailable",
  );
});
