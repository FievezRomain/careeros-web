import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { qualificationLabel } from "../jobs/qualification-label";
import { useI18n } from "../i18n/i18n";
import {
  AtsContext,
  AtsError,
  type RelevanceReport,
  type StructureReport,
} from "./ats-client";
import type { ResumeVersion } from "./resume-client";

const reasons = {
  no_text: "No text could be extracted from this PDF.",
  unreadable: "The PDF could not be read.",
  limits_exceeded: "The PDF exceeds the extraction limits.",
  external_to_verify:
    "Verify the full offer before comparing it with this PDF.",
  offer_version_changed:
    "The offer version changed. Refresh your recommendations.",
  no_verified_requirements:
    "No source-verified requirements are available for this offer.",
};
const structureStatuses = {
  passed: "Passed",
  needs_attention: "Needs attention",
  not_applicable: "Does not apply",
};
const severityLabels = {
  error: "Eligibility error",
  warning: "Warning",
  info: "Requirement met",
};

function ReportFailure({ failure }: { failure: unknown }) {
  const { t } = useI18n();
  const kind = failure instanceof AtsError ? failure.kind : "unavailable";
  const messages = {
    denied: "ATS report access was denied.",
    notFound: "The PDF or offer evidence is unavailable to you.",
    unavailable: "The ATS report could not be loaded. You can retry.",
  };
  return <p role="alert">{t(messages[kind])}</p>;
}

function Structure({ report }: { report: StructureReport }) {
  const { t } = useI18n();
  if (report.status === "inconclusive")
    return (
      <p>
        {t("Inconclusive. {{reason}}", { reason: t(reasons[report.reason]) })}
      </p>
    );
  return (
    <>
      <p className="job-score">
        {t("{{score}}/100 CareerOS technical score", {
          score: report.technicalScore,
        })}
      </p>
      <p>
        {t("PDF structure and readability · {{version}}", {
          version: report.rubricVersion,
        })}
      </p>
      <ul className="match-findings">
        {report.checks.map((check) => (
          <li key={check.ruleId}>
            <strong>{check.label}</strong>
            <p>
              {t("{{status}} · {{rule}}", {
                status: t(structureStatuses[check.status]),
                rule: check.ruleId,
              })}
            </p>
            <p>
              {check.line === null
                ? t("Document scope")
                : t("Extracted line {{line}}", { line: check.line })}
            </p>
            {check.correction && <p>{check.correction}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}

function Relevance({
  report,
}: {
  report: Extract<RelevanceReport, { status: "evaluated" }>;
}) {
  const { t } = useI18n();
  return (
    <>
      <p>
        {report.requirementsStatus === "partial"
          ? `${t("Some offer requirements could not be verified.")} `
          : null}
        {t("Wording comparison · {{version}}", {
          version: report.relevanceVersion,
        })}
      </p>
      <ul className="match-findings">
        {report.findings.map(
          ({ ruleId, requirement, status, resumeEvidence, correction }) => (
            <li key={requirement.requirementId}>
              <strong>{requirement.description}</strong>
              <p>
                {status === "mentioned" ? t("Mentioned") : t("Not mentioned")} ·{" "}
                {ruleId}
              </p>
              {requirement.evidence.map((quote, index) => (
                <blockquote key={index}>{quote}</blockquote>
              ))}
              {resumeEvidence && (
                <p>
                  {t("PDF line {{line}}", { line: resumeEvidence.line })} ·{" "}
                  <q>{resumeEvidence.excerpt}</q>
                </p>
              )}
              {correction && <p>{correction}</p>}
            </li>
          ),
        )}
      </ul>
    </>
  );
}

function Qualifications({
  assessment,
  current,
}: {
  assessment: Extract<
    RelevanceReport,
    { status: "evaluated" }
  >["qualificationAssessment"];
  current: boolean;
}) {
  const { t } = useI18n();
  if (!current || assessment?.status === "profile_snapshot_changed")
    return (
      <p>
        {t(
          "Refresh your recommendations to check qualifications against current profile facts.",
        )}
      </p>
    );
  if (assessment?.status === "offer_version_changed")
    return <p>{t(reasons.offer_version_changed)}</p>;
  if (assessment?.status !== "evaluated")
    return (
      <p>{t("Qualification evidence is unavailable for this version.")}</p>
    );
  if (assessment.findings.length === 0)
    return (
      <p>{t("No explicit qualification minimum was available to check.")}</p>
    );
  return (
    <ul className="match-findings">
      {assessment.findings.map((finding) => (
        <li key={finding.requirementId}>
          <strong
            className={
              finding.severity === "error" ? "error-message" : undefined
            }
          >
            {t(severityLabels[finding.severity])}
          </strong>
          <blockquote>{finding.statement}</blockquote>
          <p>
            {t("Required {{value}}.", {
              value: qualificationLabel(finding.unit, finding.required, t),
            })}
          </p>
          <p>
            {finding.confirmed === null
              ? t("Profile value needs confirmation.")
              : t("Profile confirms {{value}}.", {
                  value: qualificationLabel(finding.unit, finding.confirmed, t),
                })}
          </p>
          {finding.severity === "error" && (
            <p>{t("This shortfall may affect eligibility.")}</p>
          )}
          {finding.status === "unknown" && (
            <Link to="/app/profile">{t("Review profile facts")}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}

type ReportResult<T> =
  { status: "fulfilled"; value: T } | { status: "rejected"; reason: unknown };

type Results = [ReportResult<StructureReport>, ReportResult<RelevanceReport>];

export function AtsReport({
  version,
  current,
}: {
  version: ResumeVersion;
  current: boolean;
}) {
  const client = useContext(AtsContext);
  const { t } = useI18n();
  const active = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [results, setResults] = useState<Results | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  if (!client) return null;

  async function assess() {
    if (!client || active.current) return;
    const request = new AbortController();
    active.current = request;
    setResults(null);
    setPending(true);
    try {
      const reports = await Promise.allSettled([
        client.structure(version, request.signal),
        client.relevance(version, request.signal),
      ]);
      if (!request.signal.aborted) setResults(reports);
    } finally {
      active.current = null;
      if (!request.signal.aborted) setPending(false);
    }
  }

  return (
    <section className="job-panel" aria-labelledby="ats-report-title">
      <h2 id="ats-report-title">{t("ATS assessment")}</h2>
      <p>
        {t(
          "CareerOS checks the PDF and available offer evidence. Employers decide eligibility and interview outcomes.",
        )}
      </p>
      {results && (
        <>
          <h3>{t("Document structure")}</h3>
          {results[0].status === "fulfilled" ? (
            <Structure report={results[0].value} />
          ) : (
            <ReportFailure failure={results[0].reason} />
          )}
          <h3>{t("Offer wording")}</h3>
          {results[1].status === "rejected" ? (
            <ReportFailure failure={results[1].reason} />
          ) : results[1].value.status === "inconclusive" ? (
            <p>
              {t("Inconclusive. {{reason}}", {
                reason: t(reasons[results[1].value.reason]),
              })}
            </p>
          ) : (
            <>
              <Relevance report={results[1].value} />
              <h3>{t("Qualifications against the offer")}</h3>
              <Qualifications
                assessment={results[1].value.qualificationAssessment}
                current={current}
              />
            </>
          )}
        </>
      )}
      {pending && (
        <p role="status">{t("Checking the PDF and offer evidence…")}</p>
      )}
      <button
        className="secondary-button"
        disabled={pending}
        type="button"
        onClick={() => {
          void assess();
        }}
      >
        {results ? t("Run ATS checks again") : t("Run ATS checks")}
      </button>
    </section>
  );
}
