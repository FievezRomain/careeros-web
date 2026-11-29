import { createContext } from "react";
import { z } from "zod";

import type { AccessTokenPort } from "../auth/session";

export const applicationIdSchema = z.uuid();
const uuid = applicationIdSchema;
const instant = z.iso.datetime({ offset: true });
const version = z.number().int().min(1).max(2147483647);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const status = z.enum([
  "draft",
  "ready_for_approval",
  "submitted",
  "acknowledged",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
  "archived",
]);
const application = z.object({
  applicationId: uuid,
  opportunityGroupId: uuid,
  opportunityVersionId: uuid,
  status,
  createdAt: instant,
  separateApplicationConfirmed: z.boolean(),
});
const packageSchema = z.object({
  opportunityVersionId: uuid,
  resumeId: uuid,
  resumeVersion: version,
  pdfSha256: digest,
});
const approval = z.object({
  approvalId: uuid,
  applicationId: uuid,
  package: packageSchema,
  approvedAt: instant,
  approvedBy: uuid,
});
const event = z.object({
  transitionId: uuid,
  applicationId: uuid,
  position: z.number().int().positive(),
  phase: z.number().int().positive(),
  kind: z.enum(["transition", "correction", "reopen"]),
  previousStatus: status,
  status,
  reportedAt: instant,
  reportedBy: uuid,
  note: z.string().nullable(),
  correctsTransitionId: uuid.nullable(),
  source: z.literal("manual"),
});
const page = z.object({ nextCursor: uuid.nullable() });
const pipeline = z.object({ items: z.array(application), page });
const history = z.object({ items: z.array(event), page });

export type Application = z.infer<typeof application>;
export type ApplicationStatus = z.infer<typeof status>;
export type ApplicationPackage = z.infer<typeof packageSchema>;
export type Approval = z.infer<typeof approval>;
export type StatusEvent = z.infer<typeof event>;
export type StatusCommand =
  | {
      kind: "transition";
      status: ApplicationStatus;
      note?: string;
      confirmSubmitted?: true;
    }
  | {
      kind: "correction";
      correctsTransitionId: string;
      status: ApplicationStatus;
      note?: string;
      confirmSubmitted?: true;
    }
  | { kind: "reopen"; note?: string; confirmSeparateApplication?: true };

export class ApplicationError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export interface ApplicationPort {
  list(
    cursor: string | null,
    versionId: string | null,
    signal: AbortSignal,
  ): Promise<z.infer<typeof pipeline>>;
  get(id: string, signal: AbortSignal): Promise<Application>;
  create(
    versionId: string,
    separate: boolean,
    key: string,
    signal: AbortSignal,
  ): Promise<Application>;
  approve(
    id: string,
    pkg: ApplicationPackage,
    key: string,
    signal: AbortSignal,
  ): Promise<Approval>;
  receipt(
    id: string,
    approvalId: string,
    signal: AbortSignal,
  ): Promise<Approval>;
  history(
    id: string,
    cursor: string | null,
    signal: AbortSignal,
  ): Promise<z.infer<typeof history>>;
  record(
    id: string,
    command: StatusCommand,
    key: string,
    signal: AbortSignal,
  ): Promise<StatusEvent>;
}

export const ApplicationContext = createContext<ApplicationPort | null>(null);
const path = "/v1/applications";

function idSegment(id: string) {
  if (!uuid.safeParse(id).success) throw new ApplicationError("notFound");
  return id.toLowerCase();
}

function check(condition: boolean) {
  if (!condition) throw new ApplicationError("unavailable");
}

function command(key: string, body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify(body),
  };
}

function query(cursor: string | null, versionId?: string | null) {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", idSegment(cursor));
  if (versionId) params.set("opportunityVersionId", idSegment(versionId));
  return params.size ? `?${params.toString()}` : "";
}

export class HttpApplications implements ApplicationPort {
  constructor(
    private readonly base: string,
    private readonly tokens: AccessTokenPort,
    private readonly fetchPort: typeof fetch = globalThis.fetch.bind(
      globalThis,
    ),
  ) {}

  async list(
    cursor: string | null,
    versionId: string | null,
    signal: AbortSignal,
  ) {
    const result = await this.read(
      `${path}${query(cursor, versionId)}`,
      pipeline,
      signal,
    );
    check(
      result.items.every(
        (item) =>
          !versionId || item.opportunityVersionId === idSegment(versionId),
      ),
    );
    check(
      result.page.nextCursor === null ||
        (result.page.nextCursor !== cursor &&
          result.items.at(-1)?.applicationId === result.page.nextCursor),
    );
    return result;
  }

  async get(id: string, signal: AbortSignal) {
    const result = await this.read(
      `${path}/${idSegment(id)}`,
      application,
      signal,
    );
    check(result.applicationId === idSegment(id));
    return result;
  }

  async create(
    versionId: string,
    separate: boolean,
    key: string,
    signal: AbortSignal,
  ) {
    const result = await this.read(
      path,
      application,
      signal,
      command(key, {
        opportunityVersionId: idSegment(versionId),
        confirmSeparateApplication: separate,
      }),
    );
    check(
      result.opportunityVersionId === idSegment(versionId) &&
        result.separateApplicationConfirmed === separate &&
        result.status === "draft",
    );
    return result;
  }

  async approve(
    id: string,
    pkg: ApplicationPackage,
    key: string,
    signal: AbortSignal,
  ) {
    const result = await this.read(
      `${path}/${idSegment(id)}/approvals`,
      approval,
      signal,
      command(key, { approved: true, package: pkg }),
    );
    check(
      result.applicationId === idSegment(id) &&
        result.package.opportunityVersionId === pkg.opportunityVersionId &&
        result.package.resumeId === pkg.resumeId &&
        result.package.resumeVersion === pkg.resumeVersion &&
        result.package.pdfSha256 === pkg.pdfSha256,
    );
    return result;
  }

  async receipt(id: string, approvalId: string, signal: AbortSignal) {
    const result = await this.read(
      `${path}/${idSegment(id)}/approvals/${idSegment(approvalId)}`,
      approval,
      signal,
    );
    check(
      result.applicationId === idSegment(id) &&
        result.approvalId === idSegment(approvalId),
    );
    return result;
  }

  async history(id: string, cursor: string | null, signal: AbortSignal) {
    const result = await this.read(
      `${path}/${idSegment(id)}/history${query(cursor)}`,
      history,
      signal,
    );
    check(
      result.items.every(
        (item, index) =>
          item.applicationId === idSegment(id) &&
          item.position > (result.items[index - 1]?.position ?? 0),
      ),
    );
    check(
      result.page.nextCursor === null ||
        (result.page.nextCursor !== cursor &&
          result.items.at(-1)?.transitionId === result.page.nextCursor),
    );
    return result;
  }

  async record(
    id: string,
    input: StatusCommand,
    key: string,
    signal: AbortSignal,
  ) {
    const result = await this.read(
      `${path}/${idSegment(id)}/transitions`,
      event,
      signal,
      command(key, input),
    );
    check(
      result.applicationId === idSegment(id) &&
        result.kind === input.kind &&
        result.status === (input.kind === "reopen" ? "draft" : input.status) &&
        (input.kind !== "correction" ||
          result.correctsTransitionId === input.correctsTransitionId),
    );
    return result;
  }

  private async read<T>(
    resource: string,
    schema: z.ZodType<T>,
    signal: AbortSignal,
    init: RequestInit = {},
  ): Promise<T> {
    const token = await this.tokens.getAccessToken();
    if (!token) throw new ApplicationError("denied");
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    headers.set("Accept", "application/json");
    if (init.body !== undefined)
      headers.set("Content-Type", "application/json");
    try {
      const response = await this.fetchPort(
        `${this.base.replace(/\/$/, "")}${resource}`,
        {
          ...init,
          headers,
          signal,
          cache: "no-store",
          redirect: "error",
        },
      );
      if (response.ok) return schema.parse(await response.json());
      if (response.status === 401 || response.status === 403)
        throw new ApplicationError("denied");
      if (response.status === 404) throw new ApplicationError("notFound");
      if ([400, 409, 422].includes(response.status)) {
        const problem = z
          .object({ code: z.string() })
          .safeParse(await response.json());
        throw new ApplicationError(
          problem.success ? problem.data.code : "invalid",
        );
      }
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
    }
    throw new ApplicationError("unavailable");
  }
}
