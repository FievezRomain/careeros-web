import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { routes } from "../app/router";
import { AuthProvider } from "../auth/auth-provider";
import { JobsContext, type JobsPort } from "../jobs/jobs-context";
import type { Job, Recommendation } from "../jobs/jobs-http";
import { AtsContext, HttpAts } from "./ats-client";
import { HttpResumes, ResumeContext } from "./resume-client";

const pins = {
  recommendationId: "12345678-0000-4000-8000-000000000001",
  evaluationId: "12345678-0000-4000-8000-000000000002",
  groupId: "12345678-0000-4000-8000-000000000003",
  opportunityVersionId: "12345678-0000-4000-8000-000000000004",
  profileSnapshotId: "12345678-0000-4000-8000-000000000005",
  criteriaVersionId: "12345678-0000-4000-8000-000000000006",
};
const requirement = {
  requirementId: "12345678-0000-4000-8000-000000000007",
  statement: "Confirm additional framework experience.",
  status: "partial",
};
const digest = "d".repeat(64);
const version = {
  resumeId: pins.recommendationId,
  version: 1,
  recommendation: { pins, missingRequirements: [requirement] },
  artifacts: [{ format: "pdf", sha256: digest }],
};
const currentReview = {
  version,
  current: true,
  approval: null,
  eligibleForPackage: false,
};
const approved = { approvedAt: "2026-11-27T08:30:00Z" };
const base = "https://resume.example.invalid/v1";
const versionPath = `${base}/resumes/${version.resumeId}/versions/1`;
const reviewRoute = `/app/resumes/${version.resumeId}/1`;
const offer: Job = {
  opportunityId: pins.opportunityVersionId,
  groupId: pins.groupId,
  title: "Synthetic engineer",
  employer: null,
  location: null,
  status: "active",
  sourceAccess: "full_text",
  version: 1,
  description: "Maintain synthetic services.",
  source: {
    kind: "manual",
    reference: "https://example.invalid/job",
    capturedAt: "2026-11-20T08:00:00Z",
  },
  evidence: { statedFields: ["title"], inferredFields: [], unknownFields: [] },
};
const recommendation: Recommendation = {
  ...pins,
  title: offer.title,
  employer: offer.employer,
  state: "active",
  reason: "qualified",
  match: {
    opportunityVersionId: pins.opportunityVersionId,
    profileSnapshotId: pins.profileSnapshotId,
    sourceAccess: "full_text",
    score: 90,
    findings: [],
    hardConflicts: [],
    explanation: {
      assessedRequirements: 1,
      totalRequirements: 1,
      assessedWeight: 1,
      totalWeight: 1,
      earnedWeight: 1,
      uncertainty: null,
      scoreBounds: null,
    },
    limitation: "The score is an estimate.",
  },
};

function open(
  path: string,
  fetchPort: typeof fetch,
  match = recommendation,
  atsFetch?: typeof fetch,
) {
  const jobs: JobsPort = {
    listJobs: () =>
      Promise.resolve({ items: [], page: 1, pageSize: 20, total: 0 }),
    listRecommendations: () => Promise.resolve([match]),
    getJob: () => Promise.resolve(offer),
    getRecommendation: () => Promise.resolve(match),
  };
  const client = new HttpResumes(
    "https://resume.example.invalid/",
    { getAccessToken: () => Promise.resolve("synthetic-token") },
    fetchPort,
  );
  const ats = atsFetch
    ? new HttpAts(
        atsBase,
        { getAccessToken: () => Promise.resolve("synthetic-token") },
        atsFetch,
      )
    : null;
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override createObjectURL() {
        return "blob:synthetic-resume";
      }
      static override revokeObjectURL = revoke;
    },
  );
  return {
    revoke,
    ...render(
      <AuthProvider
        sessionPort={{
          restore: () =>
            Promise.resolve({
              user: { subject: "owner", displayName: "Example owner" },
            }),
          beginSignIn: vi.fn(),
          completeSignIn: vi.fn(),
          signOut: vi.fn(),
          onSessionChanged: () => vi.fn(),
        }}
      >
        <JobsContext.Provider value={jobs}>
          <ResumeContext.Provider value={client}>
            <AtsContext.Provider value={ats}>
              <RouterProvider router={router} />
            </AtsContext.Provider>
          </ResumeContext.Provider>
        </JobsContext.Provider>
      </AuthProvider>,
    ),
  };
}

function pdf() {
  return new Response("%PDF-1.4", {
    headers: { "Content-Type": "application/pdf" },
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("creates a pinned draft from recommendations and approves its protected PDF", async () => {
  const http = vi.fn<typeof fetch>((url) => {
    switch (url) {
      case `${base}/recommendation-resumes`:
        return Promise.resolve(Response.json(version, { status: 201 }));
      case `${versionPath}/review`:
        return Promise.resolve(Response.json(currentReview));
      case `${versionPath}/artifacts/pdf`:
        return Promise.resolve(pdf());
      case `${versionPath}/approval`:
        return Promise.resolve(
          Response.json({
            ...currentReview,
            approval: approved,
            eligibleForPackage: true,
          }),
        );
      default:
        return Promise.reject(new Error("Unexpected request"));
    }
  });
  const { revoke, unmount } = open("/app/jobs", http);
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole(
      "button",
      { name: "Create resume" },
      { timeout: 5000 },
    ),
  );

  expect(await screen.findByTitle("Resume PDF preview")).toBeTruthy();
  expect(screen.getByText(requirement.statement)).toBeTruthy();
  const approve = screen.getByRole<HTMLButtonElement>("button", {
    name: "Approve this version",
  });
  expect(approve.disabled).toBe(true);
  await user.click(
    screen.getByRole("checkbox", { name: /I reviewed this PDF/ }),
  );
  await user.click(approve);
  expect(
    await screen.findByText("This version is approved for a package."),
  ).toBeTruthy();

  const create = http.mock.calls.find(
    ([url]) => url === `${base}/recommendation-resumes`,
  )?.[1];
  expect(create?.body).toBe(JSON.stringify(pins));
  expect(new Headers(create?.headers).get("Idempotency-Key")).toBe(
    pins.evaluationId,
  );
  const preview = http.mock.calls.find(
    ([url]) => url === `${versionPath}/artifacts/pdf`,
  )?.[1];
  expect(new Headers(preview?.headers).get("Authorization")).toBe(
    "Bearer synthetic-token",
  );
  expect(preview?.redirect).toBe("error");
  const approval = http.mock.calls.find(
    ([url]) => url === `${versionPath}/approval`,
  )?.[1];
  expect(approval?.body).toBe(
    JSON.stringify({ approved: true, pdfSha256: digest }),
  );
  unmount();
  expect(revoke).toHaveBeenCalledWith("blob:synthetic-resume");
});

it("shows the creation action on the matching detail", async () => {
  const http = vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response(null, { status: 503 })),
  );
  open(`/app/jobs/${offer.opportunityId}`, http);
  await userEvent.click(
    await screen.findByRole("button", { name: "Create resume" }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "You can retry.",
  );
});

it("guides the user to verify a link-only offer before creating a resume", async () => {
  const http = vi.fn<typeof fetch>();
  open("/app/jobs", http, {
    ...recommendation,
    state: "unassessed",
    reason: "external_to_verify",
    match: {
      ...recommendation.match,
      sourceAccess: "external_to_verify",
      score: null,
    },
  });
  expect(
    await screen.findByText(/Verify or manually import the full offer/),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Create resume" })).toBeNull();
  expect(http).not.toHaveBeenCalled();
});

it.each([
  [403, {}, "Resume access was denied."],
  [404, {}, "This resume or recommendation is unavailable to you."],
  [
    422,
    { code: "missing_facts", missingRequirements: [requirement] },
    requirement.statement,
  ],
] as const)(
  "shows useful feedback when draft creation returns %s",
  async (status, problem, message) => {
    const http = vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json(problem, { status })),
    );
    open("/app/jobs", http);
    await userEvent.click(
      await screen.findByRole("button", { name: "Create resume" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(message);
  },
);

it("keeps the PDF and historical approval visible after source facts change", async () => {
  const http = vi.fn<typeof fetch>((url) =>
    Promise.resolve(
      url === `${versionPath}/review`
        ? Response.json({
            ...currentReview,
            current: false,
            approval: approved,
          })
        : pdf(),
    ),
  );
  open(reviewRoute, http);
  expect(
    await screen.findByText("This version has a historical approval."),
  ).toBeTruthy();
  expect(screen.getByTitle("Resume PDF preview")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Refresh recommendations" })
      .getAttribute("href"),
  ).toBe("/app/jobs");
  expect(
    screen.queryByRole("button", { name: "Approve this version" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Regenerate resume" }),
  ).toBeNull();
});

it("regenerates a new version and requires a separate approval", async () => {
  const next = { ...version, version: 2 };
  const http = vi.fn<typeof fetch>((url) => {
    if (url === `${base}/recommendation-resumes`)
      return Promise.resolve(Response.json(next, { status: 201 }));
    if (url === `${versionPath}/review`)
      return Promise.resolve(
        Response.json({
          ...currentReview,
          approval: approved,
          eligibleForPackage: true,
        }),
      );
    if (url === versionPath.replace(/1$/, "2") + "/review")
      return Promise.resolve(
        Response.json({ ...currentReview, version: next }),
      );
    return Promise.resolve(pdf());
  });
  open(reviewRoute, http);
  await userEvent.click(
    await screen.findByRole("button", { name: "Regenerate resume" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Review resume version 2" }),
  ).toBeTruthy();
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Approve this version",
    }).disabled,
  ).toBe(true);
  const create = http.mock.calls.find(
    ([url]) => url === `${base}/recommendation-resumes`,
  )?.[1];
  const key = new Headers(create?.headers).get("Idempotency-Key");
  expect(key).toBeTruthy();
  expect(key).not.toBe(pins.evaluationId);
});

const atsBase = "https://ats.example.invalid";
const artifactPath = `/v1/resumes/${version.resumeId}/versions/1/artifacts/pdf`;
const artifact = {
  resumeId: version.resumeId,
  version: 1,
  format: "pdf",
  artifactSha256: digest,
  extractorVersion: "text-v1",
};
const structure = {
  ...artifact,
  status: "evaluated",
  rubricVersion: "structure-v1",
  scoreScope: "careeros_document_structure",
  technicalScore: 75,
  checks: [
    {
      ruleId: "experience_dates",
      label: "Experience dates",
      status: "needs_attention",
      line: 3,
      correction: "Include a four-digit year.",
    },
    {
      ruleId: "text_integrity",
      label: "Readable text",
      status: "passed",
      line: null,
      correction: null,
    },
  ],
};
const offerEvidence = {
  ...artifact,
  opportunityGroupId: pins.groupId,
  opportunityVersionId: pins.opportunityVersionId,
  relevanceVersion: "mentions-v1",
  limitation: "Employers decide eligibility and interview outcomes.",
};
const assessment = {
  status: "evaluated",
  evaluationId: pins.evaluationId,
  profileSnapshotId: pins.profileSnapshotId,
  findings: [
    {
      requirementId: pins.recommendationId,
      statement: "Minimum experience",
      unit: "experience_months",
      required: 24,
      confirmed: 1,
      severity: "error",
      status: "not_met",
      factId: pins.evaluationId,
    },
    {
      requirementId: pins.groupId,
      statement: "English",
      unit: "cefr",
      required: "B2",
      confirmed: null,
      severity: "warning",
      status: "unknown",
      factId: null,
    },
    {
      requirementId: pins.opportunityVersionId,
      statement: "Skill level",
      unit: "level",
      required: 3,
      confirmed: 4,
      severity: "info",
      status: "met",
      factId: pins.evaluationId,
    },
  ],
};
const relevance = {
  ...offerEvidence,
  status: "evaluated",
  requirementExtractorVersion: "requirements-v1",
  requirementsSha256: digest,
  requirementsStatus: "partial",
  findings: [
    {
      requirement: {
        requirementId: requirement.requirementId,
        description: "Python",
        evidence: ["Offer mentions Python."],
      },
      ruleId: "source_term_mention",
      status: "mentioned",
      resumeEvidence: {
        line: 2,
        matchedText: "Python",
        excerpt: "Built Python tools.",
      },
      correction: null,
    },
    {
      requirement: {
        requirementId: pins.groupId,
        description: "Rust",
        evidence: ["Offer mentions Rust."],
      },
      ruleId: "source_term_mention",
      status: "not_mentioned",
      resumeEvidence: null,
      correction: "Add this term if you have confirmed experience.",
    },
  ],
  qualificationAssessment: assessment,
};

function openAts({
  structureResult = Response.json(structure),
  relevanceResult = Response.json(relevance),
  current = true,
}: {
  structureResult?: Response;
  relevanceResult?: Response;
  current?: boolean;
} = {}) {
  const http = vi.fn<typeof fetch>((url) =>
    Promise.resolve(
      url === `${versionPath}/review`
        ? Response.json({ ...currentReview, current })
        : pdf(),
    ),
  );
  const ats = vi.fn<typeof fetch>((url) =>
    Promise.resolve(
      url === `${atsBase}${artifactPath}/structure`
        ? structureResult.clone()
        : relevanceResult.clone(),
    ),
  );
  open(reviewRoute, http, recommendation, ats);
  return ats;
}

async function runAts() {
  await userEvent.click(
    await screen.findByRole("button", { name: "Run ATS checks" }),
  );
}

it("loads exact ATS reports and displays evidence, qualifications and corrections", async () => {
  const ats = openAts();
  expect(await screen.findByTitle("Resume PDF preview")).toBeTruthy();
  expect(ats).not.toHaveBeenCalled();
  await runAts();
  expect(
    await screen.findByText("75/100 CareerOS technical score"),
  ).toBeTruthy();
  for (const message of [
    "Include a four-digit year.",
    "Document scope",
    "Offer mentions Python.",
    "Built Python tools.",
    "Add this term if you have confirmed experience.",
    "Some offer requirements could not be verified.",
    "Eligibility error",
    "Profile confirms 1 month of experience.",
    "Warning",
    "Profile value needs confirmation.",
    "Requirement met",
    "Profile confirms level 4/5.",
  ]) {
    expect(screen.getByText(message, { exact: false })).toBeTruthy();
  }
  expect(ats).toHaveBeenCalledTimes(2);
  expect(ats.mock.calls[1]?.[0]).toBe(
    `${atsBase}${artifactPath}/relevance?opportunityGroupId=${pins.groupId}&opportunityVersionId=${pins.opportunityVersionId}`,
  );
  expect(
    new Headers(ats.mock.calls[1]?.[1]?.headers).get("Authorization"),
  ).toBe("Bearer synthetic-token");
  await userEvent.click(
    screen.getByRole("button", { name: "Run ATS checks again" }),
  );
  expect(
    await screen.findByText("75/100 CareerOS technical score"),
  ).toBeTruthy();
  expect(ats).toHaveBeenCalledTimes(4);
});

it.each([
  [403, "ATS report access was denied."],
  [404, "The PDF or offer evidence is unavailable to you."],
  [503, "The ATS report could not be loaded. You can retry."],
] as const)(
  "exposes an ATS %s without displaying provider payloads",
  async (status, message) => {
    openAts({
      relevanceResult: Response.json(
        { detail: "private provider details" },
        { status },
      ),
    });
    await runAts();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByText("75/100 CareerOS technical score")).toBeTruthy();
    expect(screen.queryByText("private provider details")).toBeNull();
  },
);

it("shows inconclusive results with their independent reasons", async () => {
  openAts({
    structureResult: Response.json({
      ...artifact,
      rubricVersion: "structure-v1",
      status: "inconclusive",
      reason: "no_text",
    }),
    relevanceResult: Response.json({
      ...offerEvidence,
      status: "inconclusive",
      reason: "offer_version_changed",
    }),
  });
  await runAts();
  expect(await screen.findByText(/No text could be extracted/)).toBeTruthy();
  expect(screen.getByText(/The offer version changed/)).toBeTruthy();
  expect(screen.queryByText(/technical score/)).toBeNull();
});

it.each([
  [undefined, "Qualification evidence is unavailable for this version."],
  [
    { status: "offer_version_changed" },
    "The offer version changed. Refresh your recommendations.",
  ],
  [
    { ...assessment, profileSnapshotId: pins.evaluationId },
    "Refresh your recommendations to check qualifications against current profile facts.",
  ],
  [
    { ...assessment, findings: [] },
    "No explicit qualification minimum was available to check.",
  ],
] as const)(
  "shows the qualification evidence status for %j",
  async (qualificationAssessment, message) => {
    openAts({
      relevanceResult: Response.json({
        ...relevance,
        requirementsStatus: "extracted",
        qualificationAssessment,
      }),
    });
    await runAts();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByText("Eligibility error")).toBeNull();
  },
);

it("keeps wording visible while suppressing eligibility findings on a historical review", async () => {
  openAts({ current: false });
  await runAts();
  expect(await screen.findByText("Offer mentions Python.")).toBeTruthy();
  expect(
    screen.getByText(/check qualifications against current profile facts/),
  ).toBeTruthy();
  expect(screen.queryByText("Eligibility error")).toBeNull();
});

it("discards a report for a different artifact or offer", async () => {
  openAts({
    structureResult: Response.json({
      ...structure,
      artifactSha256: "e".repeat(64),
    }),
    relevanceResult: Response.json({
      ...relevance,
      opportunityVersionId: pins.evaluationId,
    }),
  });
  await runAts();
  expect(
    await screen.findAllByText(/ATS report could not be loaded/),
  ).toHaveLength(2);
  expect(screen.queryByText(/technical score/)).toBeNull();
  expect(screen.queryByText("Eligibility error")).toBeNull();
});

it("validates successful ATS payloads before rendering them", async () => {
  openAts({
    relevanceResult: Response.json({ ...relevance, findings: ["invalid"] }),
  });
  await runAts();
  expect(
    await screen.findByText(/ATS report could not be loaded/),
  ).toBeTruthy();
  expect(screen.queryByText("Eligibility error")).toBeNull();
});
