import {
  detailLink,
  resumeFromQuery,
  uid,
  type ResumeSelection,
} from "./application-navigation";
import { useCallback, useContext, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { JobsContext } from "../jobs/jobs-context";
import {
  ApplicationContext,
  ApplicationError,
  type Application,
} from "./application-client";
import { ApplicationDetail } from "./application-detail";
import {
  failureMessage,
  statusLabel,
  useApplicationCommand,
  useApplicationRead,
} from "./application-state";

function OfferName({ item }: { item: Application }) {
  const jobs = useContext(JobsContext);
  const read = useCallback(
    async (signal: AbortSignal) => {
      const offer = await jobs?.getJob(item.opportunityVersionId, signal);
      return offer?.groupId === item.opportunityGroupId ? offer : undefined;
    },
    [item.opportunityGroupId, item.opportunityVersionId, jobs],
  );
  const state = useApplicationRead(read);
  const offer = state.state === "ready" ? state.data : undefined;
  return (
    <>
      {offer?.title ?? `Application ${item.applicationId.slice(0, 8)}`}
      {offer?.employer && ` · ${offer.employer}`}
    </>
  );
}

function Pipeline({
  versionId,
  resume,
}: {
  versionId: string | null;
  resume: ResumeSelection | null;
}) {
  const client = useContext(ApplicationContext);
  const navigate = useNavigate();
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [refresh, setRefresh] = useState(0);
  const [separate, setSeparate] = useState(false);
  const cursor = cursors.at(-1) ?? null;
  const read = useCallback(
    async (signal: AbortSignal) => {
      if (!client) throw new ApplicationError("unavailable");
      return client.list(cursor, versionId, signal);
    },
    [client, cursor, versionId],
  );
  const view = useApplicationRead(read, refresh);
  const draft = useApplicationCommand();
  const duplicate =
    draft.error instanceof ApplicationError &&
    draft.error.code === "ACTIVE_APPLICATION_EXISTS";

  async function create() {
    if (!client || !versionId || (duplicate && !separate)) return;
    const result = await draft.run(
      `draft:${versionId}:${String(separate)}`,
      (key, signal) => client.create(versionId, separate, key, signal),
    );
    if (result) void navigate(detailLink(result.applicationId, resume));
  }

  return (
    <main className="page-content applications-page">
      <h1>Applications</h1>
      {versionId ? (
        <nav className="job-nav" aria-label="Application scope">
          <Link to="/app/applications">All applications</Link>
          <Link to={`/app/jobs/${versionId}`}>Open the selected offer</Link>
        </nav>
      ) : (
        <Link to="/app/jobs">Browse opportunities</Link>
      )}
      {resume && (
        <p>
          Choose an application for resume version {resume.version} or create a
          draft.
        </p>
      )}

      {view.state === "loading" && <p role="status">Loading applications…</p>}
      {view.state === "error" && (
        <>
          <p role="alert" className="error-message">
            {failureMessage(view.error)}
          </p>
          <button
            className="secondary-button"
            onClick={() => {
              setCursors([null]);
              setRefresh((value) => value + 1);
            }}
            type="button"
          >
            Retry
          </button>
        </>
      )}
      {view.state === "ready" && (
        <>
          {view.data.items.length === 0 ? (
            <p>No applications here yet.</p>
          ) : (
            <ul className="job-list" aria-label="Application pipeline">
              {view.data.items.map((item) => (
                <li key={item.applicationId}>
                  <div>
                    <h2>
                      <Link to={detailLink(item.applicationId, resume)}>
                        <OfferName item={item} />
                      </Link>
                    </h2>
                    <p>
                      Created{" "}
                      <time dateTime={item.createdAt}>
                        {new Date(item.createdAt).toLocaleDateString()}
                      </time>
                    </p>
                  </div>
                  <span
                    className="application-status"
                    data-status={item.status}
                  >
                    {statusLabel[item.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <nav className="job-nav" aria-label="Application pages">
            {cursors.length > 1 && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setCursors((stack) => stack.slice(0, -1));
                }}
              >
                Previous page
              </button>
            )}
            {view.data.page.nextCursor && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setCursors((stack) => [...stack, view.data.page.nextCursor]);
                }}
              >
                Next page
              </button>
            )}
          </nav>
        </>
      )}

      {versionId && view.state === "ready" && (
        <section className="job-panel" aria-labelledby="draft-heading">
          <h2 id="draft-heading">Track this opportunity</h2>
          {draft.error !== null && (
            <p role="alert" className="error-message">
              {failureMessage(draft.error)}
            </p>
          )}
          {duplicate && (
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={separate}
                onChange={(event) => {
                  setSeparate(event.currentTarget.checked);
                }}
              />
              I want a separate application for this opportunity
            </label>
          )}
          <button
            type="button"
            className="primary-button"
            disabled={draft.busy || (duplicate && !separate)}
            onClick={() => {
              void create();
            }}
          >
            {draft.busy ? "Creating draft…" : "Create application draft"}
          </button>
        </section>
      )}
    </main>
  );
}

export function ApplicationsPage() {
  const { state } = useAuth();
  const [query] = useSearchParams();
  if (state.status !== "authenticated") return null;
  const versionId = uid(query.get("opportunity"));
  const resume = versionId ? resumeFromQuery(query) : null;
  return (
    <Pipeline
      key={`${state.session.user.subject}:${query.toString()}`}
      versionId={versionId}
      resume={resume}
    />
  );
}

export function ApplicationPage() {
  const { state } = useAuth();
  const { id } = useParams();
  const [query, setQuery] = useSearchParams();
  if (state.status !== "authenticated") return null;
  const applicationId = uid(id);
  if (!applicationId)
    return (
      <main className="page-content">
        <h1>Application</h1>
        <p role="alert">This application is unavailable.</p>
      </main>
    );
  const resume = resumeFromQuery(query);
  return (
    <ApplicationDetail
      key={`${state.session.user.subject}:${applicationId}:${resume?.id ?? ""}:${String(resume?.version ?? "")}`}
      id={applicationId}
      resume={resume}
      approvalId={uid(query.get("approval"))}
      onApproval={(approvalId) => {
        setQuery(
          (current) => {
            const next = new URLSearchParams(current);
            next.set("approval", approvalId);
            return next;
          },
          { replace: true },
        );
      }}
    />
  );
}
