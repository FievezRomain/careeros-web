import { createContext } from "react";
import { z } from "zod";

import type { AccessTokenPort } from "../auth/session";
import type { ResumeVersion } from "./resume-client";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const extractionReasons = ["no_text", "unreadable", "limits_exceeded"] as const;
const identity = {
  resumeId: z.uuid(),
  version: z.int().positive(),
  format: z.literal("pdf"),
  artifactSha256: digest,
  extractorVersion: z.literal("text-v1"),
};

const structure = z.discriminatedUnion("status", [
  z.object({
    ...identity,
    rubricVersion: z.literal("structure-v1"),
    status: z.literal("evaluated"),
    scoreScope: z.literal("careeros_document_structure"),
    technicalScore: z.int().min(0).max(100),
    checks: z.array(
      z.object({
        ruleId: z.enum([
          "text_integrity",
          "section_headings",
          "experience_dates",
        ]),
        label: z.string(),
        status: z.enum(["passed", "needs_attention", "not_applicable"]),
        line: z.int().positive().nullable(),
        correction: z.string().nullable(),
      }),
    ),
  }),
  z.object({
    ...identity,
    rubricVersion: z.literal("structure-v1"),
    status: z.literal("inconclusive"),
    reason: z.enum(extractionReasons),
  }),
]);

const commonQualification = {
  requirementId: z.uuid(),
  statement: z.string(),
  severity: z.enum(["info", "warning", "error"]),
  status: z.enum(["met", "not_met", "unknown"]),
  factId: z.uuid().nullable(),
};
const cefr = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);
const numericQualification = z.int().nonnegative();
const qualification = z.discriminatedUnion("unit", [
  z.object({
    ...commonQualification,
    unit: z.enum(["level", "experience_months"]),
    required: numericQualification,
    confirmed: numericQualification.nullable(),
  }),
  z.object({
    ...commonQualification,
    unit: z.literal("cefr"),
    required: cefr,
    confirmed: cefr.nullable(),
  }),
]);
const qualificationAssessment = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("evaluated"),
    profileSnapshotId: z.uuid(),
    evaluationId: z.uuid(),
    findings: z.array(qualification),
  }),
  z.object({
    status: z.enum([
      "unavailable",
      "offer_version_changed",
      "profile_snapshot_changed",
    ]),
  }),
]);

const offer = {
  ...identity,
  opportunityGroupId: z.uuid(),
  opportunityVersionId: z.uuid(),
  relevanceVersion: z.literal("mentions-v1"),
  limitation: z.string(),
};
const relevance = z.discriminatedUnion("status", [
  z.object({
    ...offer,
    status: z.literal("evaluated"),
    requirementExtractorVersion: z.literal("requirements-v1"),
    requirementsSha256: digest,
    requirementsStatus: z.enum(["extracted", "partial"]),
    findings: z.array(
      z.object({
        ruleId: z.literal("source_term_mention"),
        requirement: z.object({
          requirementId: z.uuid(),
          description: z.string(),
          evidence: z.array(z.string()).min(1),
        }),
        status: z.enum(["mentioned", "not_mentioned"]),
        resumeEvidence: z
          .object({
            line: z.int().positive(),
            matchedText: z.string(),
            excerpt: z.string(),
          })
          .nullable(),
        correction: z.string().nullable(),
      }),
    ),
    qualificationAssessment: qualificationAssessment.optional(),
  }),
  z.object({
    ...offer,
    status: z.literal("inconclusive"),
    reason: z.enum([
      ...extractionReasons,
      "external_to_verify",
      "offer_version_changed",
      "no_verified_requirements",
    ]),
  }),
]);

export type StructureReport = z.infer<typeof structure>;
export type RelevanceReport = z.infer<typeof relevance>;
export type AtsFailure = "denied" | "notFound" | "unavailable";

export class AtsError extends Error {
  constructor(readonly kind: AtsFailure) {
    super(kind);
  }
}

export interface AtsPort {
  structure(
    version: ResumeVersion,
    signal: AbortSignal,
  ): Promise<StructureReport>;
  relevance(
    version: ResumeVersion,
    signal: AbortSignal,
  ): Promise<RelevanceReport>;
}

export const AtsContext = createContext<AtsPort | null>(null);

export class HttpAts implements AtsPort {
  constructor(
    private readonly base: string,
    private readonly tokens: AccessTokenPort,
    private readonly fetchPort: typeof fetch = globalThis.fetch.bind(
      globalThis,
    ),
  ) {}

  structure(version: ResumeVersion, signal: AbortSignal) {
    return this.report(version, "structure", structure, signal);
  }

  async relevance(version: ResumeVersion, signal: AbortSignal) {
    const { groupId, opportunityVersionId, profileSnapshotId } =
      version.recommendation.pins;
    const query = new URLSearchParams({
      opportunityGroupId: groupId,
      opportunityVersionId,
    });
    const report = await this.report(
      version,
      `relevance?${query.toString()}`,
      relevance,
      signal,
    );
    if (
      report.opportunityGroupId !== groupId ||
      report.opportunityVersionId !== opportunityVersionId
    )
      throw new AtsError("unavailable");

    if (
      report.status === "evaluated" &&
      report.qualificationAssessment?.status === "evaluated" &&
      report.qualificationAssessment.profileSnapshotId !== profileSnapshotId
    ) {
      return {
        ...report,
        qualificationAssessment: {
          status: "profile_snapshot_changed" as const,
        },
      };
    }
    return report;
  }

  private async report<T extends z.infer<z.ZodObject<typeof identity>>>(
    version: ResumeVersion,
    path: string,
    schema: z.ZodType<T>,
    signal: AbortSignal,
  ): Promise<T> {
    const token = await this.tokens.getAccessToken();
    if (!token) throw new AtsError("denied");
    const pdf = version.artifacts.find((artifact) => artifact.format === "pdf");
    if (!pdf) throw new AtsError("unavailable");
    const artifactPath = `/v1/resumes/${version.resumeId}/versions/${String(version.version)}/artifacts/pdf`;
    const response = await this.fetchPort(
      `${this.base.replace(/\/$/, "")}${artifactPath}/${path}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal,
        redirect: "error",
        cache: "no-store",
      },
    );
    if (response.status === 401 || response.status === 403)
      throw new AtsError("denied");
    if (response.status === 404) throw new AtsError("notFound");
    if (!response.ok) throw new AtsError("unavailable");
    const result = schema.parse(await response.json());
    if (
      result.resumeId !== version.resumeId ||
      result.version !== version.version ||
      result.artifactSha256 !== pdf.sha256
    ) {
      throw new AtsError("unavailable");
    }
    return result;
  }
}
