import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useParams, useSearchParams } from "react-router-dom";

import { useAuth } from "../auth/auth-context";
import { pipelineLink } from "../application/application-navigation";
import { useI18n } from "../i18n/i18n";
import { ResumeAction } from "../resume/resume-flow";
import { JobsError, useJobs } from "./jobs-context";
import {
  recommendationPageSize,
  type Job,
  type Recommendation,
} from "./jobs-http";
import {
  MatchExplanation,
  cadenceDetails,
  directionDetails,
} from "./match-explanation";

type ReadState<T> =
  { key: string; result: T } | { key: string; error: JobsError };

function useJobRead<T>(
  requestKey: string,
  load: (signal: AbortSignal) => Promise<T>,
) {
  const { state } = useAuth();
  const subject =
    state.status === "authenticated" ? state.session.user.subject : "";
  const key = JSON.stringify([subject, requestKey]);
  const [stateForKey, setState] = useState<ReadState<T>>();
  useEffect(() => {
    const request = new AbortController();
    void load(request.signal).then(
      (result) => {
        if (!request.signal.aborted) setState({ key, result });
      },
      (error: unknown) => {
        if (!request.signal.aborted) {
          setState({
            key,
            error:
              error instanceof JobsError ? error : new JobsError("unavailable"),
          });
        }
      },
    );
    return () => {
      request.abort();
    };
  }, [key, load]);
  return stateForKey?.key === key ? stateForKey : undefined;
}

const messages = {
  denied: "Access to this opportunity was denied.",
  notFound: "This opportunity could not be found.",
  unavailable: "Opportunities could not be loaded. Try again shortly.",
};

const jobStatuses: Record<Job["status"], string> = {
  active: "Active",
  saved: "Saved",
  ignored: "Ignored",
  expired: "Expired",
  applied: "Applied",
};

function DataView<T>({
  state,
  children,
}: {
  state: ReadState<T> | undefined;
  children: (result: T) => ReactNode;
}) {
  const { t } = useI18n();
  if (!state) return <p role="status">{t("Loading opportunities…")}</p>;
  if ("error" in state)
    return (
      <p className="error-message" role="alert">
        {t(messages[state.error.kind])}
      </p>
    );
  return children(state.result);
}

function JobNav() {
  const { t } = useI18n();
  return (
    <nav className="job-nav" aria-label={t("Jobs")}>
      <NavLink end to="/app/jobs">
        {t("Recommendations")}
      </NavLink>
      <NavLink end to="/app/jobs/catalog">
        {t("Browse catalog")}
      </NavLink>
    </nav>
  );
}

function usePage() {
  const [params] = useSearchParams();
  const page = Number(params.get("page"));
  return Number.isSafeInteger(page) &&
    page > 0 &&
    page <= Math.floor(Number.MAX_SAFE_INTEGER / 20)
    ? page
    : 1;
}

function Pagination({ page, hasMore }: { page: number; hasMore: boolean }) {
  const { t } = useI18n();
  if (page === 1 && !hasMore) return null;
  return (
    <nav className="job-nav" aria-label={t("Opportunity pages")}>
      {page > 1 && (
        <Link to={`?page=${String(page - 1)}`}>{t("Previous")}</Link>
      )}
      <span>{t("Page {{page}}", { page })}</span>
      {hasMore && <Link to={`?page=${String(page + 1)}`}>{t("Next")}</Link>}
    </nav>
  );
}

function SourceBadge({ access }: { access: Job["sourceAccess"] }) {
  const { t } = useI18n();
  return (
    <span
      className={
        access === "full_text" ? "fact-status userConfirmed" : "fact-status"
      }
    >
      {access === "full_text"
        ? t("Verified full text")
        : t("External to verify")}
    </span>
  );
}

function JobRow({
  id,
  title,
  employer,
  access,
  children,
}: {
  id: string;
  title: string;
  employer: string | null;
  access: Job["sourceAccess"];
  children: ReactNode;
}) {
  return (
    <li>
      <div>
        <h2>
          <Link to={`/app/jobs/${id}`}>{title}</Link>
        </h2>
        {employer && <p>{employer}</p>}
      </div>
      <div className="job-row-meta">
        <SourceBadge access={access} />
        {children}
      </div>
    </li>
  );
}

export function RecommendationsPage() {
  const jobs = useJobs();
  const { t } = useI18n();
  const page = usePage();
  const load = useCallback(
    (signal: AbortSignal) =>
      jobs.listRecommendations((page - 1) * recommendationPageSize, signal),
    [jobs, page],
  );
  const state = useJobRead(`recommendations-${String(page)}`, load);
  return (
    <main className="page-content jobs-page">
      <h1>{t("Jobs")}</h1>
      <JobNav />
      <DataView state={state}>
        {(items) => (
          <>
            {items.length === 0 ? (
              <p>{t("No recommendations on this page.")}</p>
            ) : (
              <ul className="job-list">
                {items.map((recommendation) => {
                  const {
                    groupId,
                    title,
                    employer,
                    match,
                    hybridCadenceFit,
                    directionAlignment,
                  } = recommendation;
                  return (
                    <JobRow
                      key={groupId}
                      id={match.opportunityVersionId}
                      title={title}
                      employer={employer}
                      access={match.sourceAccess}
                    >
                      <strong>
                        {match.score === null
                          ? t("Score unavailable")
                          : t("{{score}}% match", { score: match.score })}
                      </strong>
                      {hybridCadenceFit && (
                        <span>{t(cadenceDetails[hybridCadenceFit])}</span>
                      )}
                      {directionAlignment && (
                        <span>{t(directionDetails[directionAlignment])}</span>
                      )}
                      <ResumeAction recommendation={recommendation} />
                    </JobRow>
                  );
                })}
              </ul>
            )}
            <Pagination
              page={page}
              hasMore={items.length === recommendationPageSize}
            />
          </>
        )}
      </DataView>
    </main>
  );
}

export function JobCatalogPage() {
  const jobs = useJobs();
  const { t } = useI18n();
  const page = usePage();
  const load = useCallback(
    (signal: AbortSignal) => jobs.listJobs(page, signal),
    [jobs, page],
  );
  const state = useJobRead(`catalog-${String(page)}`, load);
  return (
    <main className="page-content jobs-page">
      <h1>{t("Job catalog")}</h1>
      <JobNav />
      <DataView state={state}>
        {({ items, page, pageSize, total }) => (
          <>
            {items.length === 0 ? (
              <p>{t("No opportunities on this page.")}</p>
            ) : (
              <ul className="job-list">
                {items.map(
                  ({
                    opportunityId,
                    title,
                    employer,
                    sourceAccess,
                    status,
                  }) => (
                    <JobRow
                      key={opportunityId}
                      id={opportunityId}
                      title={title}
                      employer={employer}
                      access={sourceAccess}
                    >
                      <span>{t(jobStatuses[status])}</span>
                    </JobRow>
                  ),
                )}
              </ul>
            )}
            <Pagination page={page} hasMore={page * pageSize < total} />
          </>
        )}
      </DataView>
    </main>
  );
}

function JobDetail({
  offer,
  match,
}: {
  offer: Job;
  match: Recommendation | null;
}) {
  const { t, formatDate } = useI18n();
  const url = URL.canParse(offer.source.reference)
    ? new URL(offer.source.reference)
    : null;
  const sourceLink =
    url &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    !url.username &&
    !url.password;
  const sourceDate =
    offer.source.kind === "manual"
      ? offer.source.capturedAt
      : offer.source.observedAt;
  const metadata = [offer.employer, offer.location].filter(Boolean).join(" · ");
  return (
    <>
      <h1>{offer.title}</h1>
      {metadata && <p>{metadata}</p>}
      <div className="job-row-meta">
        <SourceBadge access={offer.sourceAccess} />
        <span>
          {t("Version {{version}} · {{status}}", {
            version: offer.version,
            status: t(jobStatuses[offer.status]),
          })}
        </span>
      </div>
      <section className="job-panel">
        <h2>{t("Opportunity")}</h2>
        <p>{offer.description ?? t("Full description unavailable.")}</p>
        <p>
          {sourceLink ? (
            <a href={url.href} target="_blank" rel="noreferrer">
              {t("View source")}
            </a>
          ) : (
            offer.source.reference
          )}
          {" · "}
          <time dateTime={sourceDate}>
            {formatDate(sourceDate, { dateStyle: "medium" })}
          </time>
        </p>
        <dl className="job-facts">
          <dt>{t("Stated by the source")}</dt>
          <dd>
            {offer.evidence.statedFields.join(", ") || t("None recorded")}
          </dd>
          <dt>{t("Inferred")}</dt>
          <dd>
            {offer.evidence.inferredFields.join(", ") || t("None recorded")}
          </dd>
          <dt>{t("Unknown fields")}</dt>
          <dd>
            {offer.evidence.unknownFields.join(", ") || t("None recorded")}
          </dd>
        </dl>
      </section>
      <Link className="secondary-button" to={pipelineLink(offer.opportunityId)}>
        {t("Track application for this offer")}
      </Link>
      <section className="job-panel">
        <h2>{t("Match explanation")}</h2>
        {match ? (
          <>
            <MatchExplanation recommendation={match} />
            <ResumeAction recommendation={match} />
          </>
        ) : (
          <>
            <p>{t("No match explanation for this version yet.")}</p>
            {offer.sourceAccess === "external_to_verify" && (
              <p>
                {t(
                  "Verify or manually import the full offer before creating a resume.",
                )}
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}

export function JobDetailPage() {
  const jobs = useJobs();
  const { id = "" } = useParams();
  const load = useCallback(
    async (signal: AbortSignal) => {
      const offer = await jobs.getJob(id, signal);
      const match = await jobs.getRecommendation(offer, signal);
      return { offer, match };
    },
    [id, jobs],
  );
  const state = useJobRead(`job-${id}`, load);
  return (
    <main className="page-content jobs-page">
      <JobNav />
      <DataView state={state}>
        {({ offer, match }) => <JobDetail offer={offer} match={match} />}
      </DataView>
    </main>
  );
}
