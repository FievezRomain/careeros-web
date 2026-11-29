import { useCallback, useContext, useState } from "react";
import { Link } from "react-router-dom";

import { ResumeContext } from "../resume/resume-client";
import {
  ApplicationContext,
  ApplicationError,
  type Application,
  type ApplicationPackage,
  type ApplicationPort,
} from "./application-client";
import type { ResumeSelection } from "./application-navigation";
import {
  failureMessage,
  statusLabel,
  useApplicationCommand,
  useApplicationRead,
} from "./application-state";
import { StatusTracking } from "./status-tracking";

function ApprovalReceipt({
  app,
  client,
  approvalId,
}: {
  app: Application;
  client: ApplicationPort;
  approvalId: string;
}) {
  const read = useCallback(
    async (signal: AbortSignal) => {
      const result = await client.receipt(
        app.applicationId,
        approvalId,
        signal,
      );
      if (result.package.opportunityVersionId !== app.opportunityVersionId)
        throw new ApplicationError("unavailable");
      return result;
    },
    [app.applicationId, app.opportunityVersionId, approvalId, client],
  );
  const receipt = useApplicationRead(read);

  if (receipt.state === "error")
    return (
      <p role="alert" className="error-message">
        {failureMessage(receipt.error)}
      </p>
    );
  if (receipt.state === "loading")
    return <p role="status">Reading approval receipt…</p>;
  const result = receipt.data;
  return (
    <div className="application-receipt">
      <p role="status">Package approval recorded.</p>
      <p>
        <Link
          to={`/app/resumes/${result.package.resumeId}/${String(result.package.resumeVersion)}`}
        >
          Approved resume version {result.package.resumeVersion}
        </Link>
        {" · "}
        <time dateTime={result.approvedAt}>
          {new Date(result.approvedAt).toLocaleString()}
        </time>
      </p>
    </div>
  );
}

function ApprovePackage({
  app,
  client,
  resume,
  onApproval,
}: {
  app: Application;
  client: ApplicationPort;
  resume: ResumeSelection;
  onApproval: (id: string) => void;
}) {
  const resumes = useContext(ResumeContext);
  const [confirmed, setConfirmed] = useState(false);
  const command = useApplicationCommand();
  const read = useCallback(
    async (signal: AbortSignal): Promise<ApplicationPackage | null> => {
      if (!resumes) return null;
      const review = await resumes.review(resume.id, resume.version, signal);
      const pins = review.version.recommendation.pins;
      const pdf = review.version.artifacts.find(
        (artifact) => artifact.format === "pdf",
      );
      if (
        pins.groupId !== app.opportunityGroupId ||
        pins.opportunityVersionId !== app.opportunityVersionId ||
        !review.current ||
        !review.approval ||
        !review.eligibleForPackage ||
        !pdf
      )
        return null;
      return {
        opportunityVersionId: pins.opportunityVersionId,
        resumeId: review.version.resumeId,
        resumeVersion: review.version.version,
        pdfSha256: pdf.sha256,
      };
    },
    [
      app.opportunityGroupId,
      app.opportunityVersionId,
      resume.id,
      resume.version,
      resumes,
    ],
  );
  const view = useApplicationRead(read);

  async function approve(pkg: ApplicationPackage) {
    if (!confirmed) return;
    const result = await command.run(JSON.stringify(pkg), (key, signal) =>
      client.approve(app.applicationId, pkg, key, signal),
    );
    if (result) {
      setConfirmed(false);
      onApproval(result.approvalId);
    }
  }

  return (
    <div>
      <p>
        <Link to={`/app/resumes/${resume.id}/${String(resume.version)}`}>
          Review resume version {resume.version}
        </Link>
      </p>
      {view.state === "loading" && (
        <p role="status">Checking the selected PDF…</p>
      )}
      {view.state === "error" && (
        <p className="error-message" role="alert">
          The selected resume could not be reviewed.
        </p>
      )}
      {view.state === "ready" &&
        (view.data ? (
          <form
            className="application-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (view.data) void approve(view.data);
            }}
          >
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={command.busy}
                onChange={(event) => {
                  setConfirmed(event.currentTarget.checked);
                }}
              />
              I approve this exact PDF and the pinned offer for my application
            </label>
            <button
              type="submit"
              className="primary-button"
              disabled={!confirmed || command.busy}
            >
              {command.busy ? "Approving…" : "Approve application package"}
            </button>
            {command.error !== null && (
              <p role="alert" className="error-message">
                {failureMessage(command.error)}
              </p>
            )}
          </form>
        ) : (
          <p>
            Choose a current approved PDF for this exact offer before approving
            the package.
          </p>
        ))}
    </div>
  );
}

export function ApplicationDetail({
  id,
  resume,
  approvalId,
  onApproval,
}: {
  id: string;
  resume: ResumeSelection | null;
  approvalId: string | null;
  onApproval: (id: string) => void;
}) {
  const client = useContext(ApplicationContext);
  const [revision, setRevision] = useState(0);
  const refresh = () => {
    setRevision((value) => value + 1);
  };
  const read = useCallback(
    async (signal: AbortSignal) => {
      if (!client) throw new ApplicationError("unavailable");
      return client.get(id, signal);
    },
    [client, id],
  );
  const view = useApplicationRead(read, revision);

  return (
    <main className="page-content applications-page">
      <nav className="job-nav" aria-label="Application navigation">
        <Link to="/app/applications">All applications</Link>
      </nav>
      <h1>Application</h1>
      {view.state === "loading" && <p role="status">Loading application…</p>}
      {view.state === "error" && (
        <>
          <p role="alert" className="error-message">
            {failureMessage(view.error)}
          </p>
          <button className="secondary-button" onClick={refresh} type="button">
            Retry
          </button>
        </>
      )}
      {client && view.state === "ready" && (
        <>
          <div className="job-row-meta">
            <span className="application-status" data-status={view.data.status}>
              {statusLabel[view.data.status]}
            </span>
            <Link to={`/app/jobs/${view.data.opportunityVersionId}`}>
              View pinned offer
            </Link>
          </div>
          <section className="job-panel" aria-labelledby="package-heading">
            <h2 id="package-heading">Application package</h2>
            <p>
              Package approval records your decision. Submit through the
              employer’s channel and record the submission separately.
            </p>
            {approvalId && (
              <ApprovalReceipt
                app={view.data}
                client={client}
                approvalId={approvalId}
              />
            )}
            {resume &&
              !approvalId &&
              (view.data.status === "draft" ||
                view.data.status === "ready_for_approval") && (
                <ApprovePackage
                  app={view.data}
                  client={client}
                  resume={resume}
                  onApproval={(newId) => {
                    onApproval(newId);
                    refresh();
                  }}
                />
              )}
            {!resume &&
              !approvalId &&
              (view.data.status === "draft" ||
                view.data.status === "ready_for_approval") && (
                <p>
                  Open a reviewed resume for this offer and select this
                  application to approve its package.
                </p>
              )}
          </section>
          <StatusTracking app={view.data} client={client} changed={refresh} />
        </>
      )}
    </main>
  );
}
