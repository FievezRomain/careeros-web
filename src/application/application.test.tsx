import userEvent from "@testing-library/user-event";
import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { expect, it, vi } from "vitest";

import { routes } from "../app/router";
import { AuthProvider } from "../auth/auth-provider";
import { ResumeContext, type ResumePort } from "../resume/resume-client";
import {
  ApplicationContext,
  ApplicationError,
  HttpApplications,
  type Application,
  type ApplicationPort,
  type StatusEvent,
} from "./application-client";

const id = (value: number) =>
  "12345678-0000-4000-8000-" + String(value).padStart(12, "0");
const account = id(8);
const createdAt = "2026-11-15T11:00:00Z";
const draft: Application = {
  applicationId: id(1),
  opportunityGroupId: id(2),
  opportunityVersionId: id(3),
  status: "draft",
  createdAt,
  separateApplicationConfirmed: false,
};
const selectedResume = id(4);
const pkg = {
  opportunityVersionId: draft.opportunityVersionId,
  resumeId: selectedResume,
  resumeVersion: 1,
  pdfSha256: "a".repeat(64),
};
const receipt = {
  applicationId: draft.applicationId,
  approvalId: id(7),
  package: pkg,
  approvedAt: createdAt,
  approvedBy: account,
};
const historyEvent: StatusEvent = {
  transitionId: id(9),
  applicationId: draft.applicationId,
  position: 1,
  phase: 1,
  kind: "transition",
  previousStatus: "submitted",
  status: "interview",
  source: "manual",
  reportedAt: createdAt,
  reportedBy: account,
  note: "Telephone interview",
  correctsTransitionId: null,
};
const empty = { items: [], page: { nextCursor: null } };

function ports(overrides: Partial<ApplicationPort> = {}): ApplicationPort {
  return {
    list: vi.fn().mockResolvedValue(empty),
    get: vi.fn().mockResolvedValue(draft),
    create: vi.fn().mockResolvedValue(draft),
    approve: vi.fn().mockResolvedValue(receipt),
    receipt: vi.fn().mockResolvedValue(receipt),
    record: vi.fn().mockResolvedValue(historyEvent),
    history: vi.fn().mockResolvedValue(empty),
    ...overrides,
  };
}

function open(
  path: string,
  client: ApplicationPort,
  resumes: ResumePort | null = null,
) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AuthProvider
      sessionPort={{
        restore: () =>
          Promise.resolve({
            user: { subject: account, displayName: "Synthetic owner" },
          }),
        beginSignIn: vi.fn(),
        completeSignIn: vi.fn(),
        signOut: vi.fn(),
        onSessionChanged: () => vi.fn(),
      }}
    >
      <ApplicationContext.Provider value={client}>
        <ResumeContext.Provider value={resumes}>
          <RouterProvider router={router} />
        </ResumeContext.Provider>
      </ApplicationContext.Provider>
    </AuthProvider>,
  );
  return router;
}

function resumes(eligible: boolean): ResumePort {
  return {
    create: vi.fn(),
    preview: vi.fn(),
    approve: vi.fn(),
    review: vi.fn().mockResolvedValue({
      version: {
        resumeId: selectedResume,
        version: 1,
        recommendation: {
          pins: {
            groupId: draft.opportunityGroupId,
            opportunityVersionId: draft.opportunityVersionId,
          },
        },
        artifacts: [{ format: "pdf", sha256: pkg.pdfSha256 }],
      },
      current: eligible,
      eligibleForPackage: eligible,
      approval: { approvedAt: createdAt },
    }),
  };
}

it("browses application pages and restarts a denied page without retaining private rows", async () => {
  const list = vi
    .fn<ApplicationPort["list"]>()
    .mockResolvedValueOnce({
      items: [draft],
      page: { nextCursor: draft.applicationId },
    })
    .mockRejectedValueOnce(new ApplicationError("denied"))
    .mockResolvedValueOnce(empty);
  open("/app/applications", ports({ list }));
  expect(await screen.findByText("Draft")).not.toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /access to these applications/i,
  );
  expect(
    screen.queryByRole("link", { name: /application 12345678/i }),
  ).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("No applications here yet.")).not.toBeNull();
  expect(list.mock.calls.map((call) => call[0])).toEqual([
    null,
    draft.applicationId,
    null,
  ]);
});

it("asks before creating a separate application and navigates to its owned detail", async () => {
  const create = vi
    .fn<ApplicationPort["create"]>()
    .mockRejectedValueOnce(new ApplicationError("ACTIVE_APPLICATION_EXISTS"))
    .mockResolvedValueOnce(draft);
  const router = open(
    "/app/applications?opportunity=" + draft.opportunityVersionId,
    ports({ create }),
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "Create application draft" }),
  );
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /active application already exists/i,
  );
  await userEvent.click(
    screen.getByLabelText(/i want a separate application/i),
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Create application draft" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Application" }),
  ).not.toBeNull();
  expect(router.state.location.pathname).toBe(
    "/app/applications/" + draft.applicationId,
  );
  expect(create.mock.calls.map((call) => call[1])).toEqual([false, true]);
});

it("checks current eligibility before offering package approval", async () => {
  const approve = vi.fn();
  open(
    "/app/applications/" +
      draft.applicationId +
      "?resume=" +
      selectedResume +
      "&resumeVersion=1",
    ports({ approve }),
    resumes(false),
  );
  expect(
    await screen.findByText(/choose a current approved pdf/i),
  ).not.toBeNull();
  expect(
    screen.queryByRole("button", { name: "Approve application package" }),
  ).toBeNull();
  expect(approve).not.toHaveBeenCalled();
});

it("records an approved package and reads its receipt after the detail refresh", async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(draft)
    .mockResolvedValue({ ...draft, status: "ready_for_approval" });
  const approve = vi.fn().mockResolvedValue(receipt);
  const fetchReceipt = vi.fn().mockResolvedValue(receipt);
  open(
    "/app/applications/" +
      draft.applicationId +
      "?resume=" +
      selectedResume +
      "&resumeVersion=1",
    ports({ get: read, approve, receipt: fetchReceipt }),
    resumes(true),
  );
  const approval = await screen.findByRole("button", {
    name: "Approve application package",
  });
  expect(approval.hasAttribute("disabled")).toBe(true);
  await userEvent.click(screen.getByLabelText(/i approve this exact pdf/i));
  await userEvent.click(approval);
  expect(await screen.findByText("Package approval recorded.")).not.toBeNull();
  expect(approve).toHaveBeenCalledWith(
    draft.applicationId,
    pkg,
    expect.any(String),
    expect.any(AbortSignal),
  );
  expect(fetchReceipt).toHaveBeenCalledWith(
    draft.applicationId,
    receipt.approvalId,
    expect.any(AbortSignal),
  );
});

it("shows a paged history and lets the owner correct only the latest status", async () => {
  const second = {
    ...historyEvent,
    transitionId: id(10),
    position: 2,
    previousStatus: "interview" as const,
    status: "offer" as const,
  };
  const app = { ...draft, status: "offer" as const };
  const history = vi
    .fn()
    .mockResolvedValueOnce({
      items: [historyEvent],
      page: { nextCursor: historyEvent.transitionId },
    })
    .mockResolvedValue({ items: [second], page: { nextCursor: null } });
  const record = vi
    .fn()
    .mockRejectedValue(new ApplicationError("STALE_CORRECTION"));
  open(
    "/app/applications/" + draft.applicationId,
    ports({ get: vi.fn().mockResolvedValue(app), history, record }),
  );
  const more = await screen.findByRole("button", { name: "Load more history" });
  expect(
    screen.queryByRole("option", { name: "Correct the latest change" }),
  ).toBeNull();
  await userEvent.click(more);
  const panel = within(
    await screen.findByRole("region", { name: "Status history" }),
  );
  await panel.findByRole("option", { name: "Correct the latest change" });
  await userEvent.selectOptions(panel.getByLabelText("Action"), "correction");
  await userEvent.selectOptions(
    panel.getByLabelText("New status"),
    "interview",
  );
  await userEvent.click(panel.getByRole("button", { name: "Save status" }));
  expect((await panel.findByRole("alert")).textContent).toMatch(
    /a newer status change/i,
  );
  expect(record).toHaveBeenCalledWith(
    draft.applicationId,
    {
      kind: "correction",
      status: "interview",
      correctsTransitionId: second.transitionId,
    },
    expect.any(String),
    expect.any(AbortSignal),
  );
});

it("validates ownership references, cursors and payloads at the HTTP adapter boundary", async () => {
  const fetchPort = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        items: [draft],
        page: { nextCursor: draft.applicationId },
      }),
    )
    .mockResolvedValueOnce(Response.json({ ...draft, applicationId: id(10) }))
    .mockResolvedValueOnce(
      Response.json({ ...draft, separateApplicationConfirmed: true }),
    )
    .mockResolvedValueOnce(Response.json(receipt))
    .mockResolvedValueOnce(Response.json(receipt))
    .mockResolvedValueOnce(
      Response.json({ items: [historyEvent], page: { nextCursor: null } }),
    )
    .mockResolvedValueOnce(Response.json(historyEvent))
    .mockResolvedValueOnce(
      Response.json({ code: "ACTIVE_APPLICATION_EXISTS" }, { status: 409 }),
    )
    .mockResolvedValueOnce(
      Response.json({ detail: "private" }, { status: 403 }),
    )
    .mockResolvedValueOnce(
      Response.json({ detail: "private" }, { status: 404 }),
    )
    .mockResolvedValueOnce(Response.json({ invalid: true }))
    .mockRejectedValueOnce(new Error("network"));
  const client = new HttpApplications(
    "https://app.example.invalid/",
    { getAccessToken: () => Promise.resolve("fixture-user") },
    fetchPort,
  );
  const signal = new AbortController().signal;

  expect(
    (await client.list(null, draft.opportunityVersionId, signal)).items,
  ).toEqual([draft]);
  expect(fetchPort.mock.calls[0]?.[0]).toContain(
    "opportunityVersionId=" + draft.opportunityVersionId,
  );
  await expect(client.get(draft.applicationId, signal)).rejects.toMatchObject({
    code: "unavailable",
  });
  expect(
    await client.create(
      draft.opportunityVersionId,
      true,
      "fixture-key",
      signal,
    ),
  ).toMatchObject({ separateApplicationConfirmed: true });
  expect(
    await client.approve(draft.applicationId, pkg, "fixture-key", signal),
  ).toEqual(receipt);
  expect(
    await client.receipt(draft.applicationId, receipt.approvalId, signal),
  ).toEqual(receipt);
  expect(
    (await client.history(draft.applicationId, null, signal)).items,
  ).toEqual([historyEvent]);
  expect(
    await client.record(
      draft.applicationId,
      { kind: "transition", status: "interview" },
      "fixture-key",
      signal,
    ),
  ).toEqual(historyEvent);
  await expect(
    client.create(draft.opportunityVersionId, false, "fixture-key", signal),
  ).rejects.toMatchObject({ code: "ACTIVE_APPLICATION_EXISTS" });
  await expect(client.list(null, null, signal)).rejects.toMatchObject({
    code: "denied",
  });
  await expect(client.get(draft.applicationId, signal)).rejects.toMatchObject({
    code: "notFound",
  });
  await expect(client.list(null, null, signal)).rejects.toMatchObject({
    code: "unavailable",
  });
  await expect(client.list(null, null, signal)).rejects.toMatchObject({
    code: "unavailable",
  });
  await expect(client.get("invalid", signal)).rejects.toMatchObject({
    code: "notFound",
  });
  const anonymous = new HttpApplications(
    "https://app.example.invalid",
    { getAccessToken: () => Promise.resolve(null) },
    fetchPort,
  );
  await expect(anonymous.list(null, null, signal)).rejects.toMatchObject({
    code: "denied",
  });
});
