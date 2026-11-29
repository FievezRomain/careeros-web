import { useContext, useEffect, useState, type SubmitEvent } from "react";

import { useAuth } from "../auth/auth-context";
import {
  AnalyticsContext,
  AnalyticsError,
  type FunnelReport,
  type FunnelStage,
} from "./analytics-client";
import {
  initialPeriod,
  lastDay,
  periodLabel,
  selectedPeriod,
  type FunnelPeriod,
} from "./analytics-period";

const stageLabels: Record<FunnelStage, string> = {
  detected: "Recommendations detected",
  saved: "Opportunities saved",
  applied: "Applications submitted",
  interviewed: "Interviews",
  offered: "Offers received",
  accepted: "Offers accepted",
};
const integer = new Intl.NumberFormat("en");
const percent = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 1,
});

type ReadState =
  { kind: "ready"; report: FunnelReport } | { kind: "denied" | "unavailable" };
interface ReadResult {
  request: FunnelPeriod;
  state: ReadState;
}

function shownCount(value: number | null) {
  return value === null ? "Unavailable" : integer.format(value);
}

function Milestone({
  label,
  count,
  maximum,
  detail,
}: {
  label: string;
  count: number | null;
  maximum: number;
  detail?: string;
}) {
  return (
    <div className="analytics-milestone">
      <dt>
        {label}
        {detail && <small>{detail}</small>}
      </dt>
      <dd>
        <span
          aria-hidden="true"
          className={
            count === null
              ? "analytics-track is-unavailable"
              : "analytics-track"
          }
        >
          {count !== null && (
            <span style={{ width: `${String((count / maximum) * 100)}%` }} />
          )}
        </span>
        <strong className={count === null ? "analytics-muted" : undefined}>
          {shownCount(count)}
        </strong>
      </dd>
    </div>
  );
}

function AnalyticsReport({ report }: { report: FunnelReport }) {
  const { counts, period, conversions } = report;
  const maximum = Math.max(
    1,
    ...Object.values(counts).map((value) => value ?? 0),
  );
  return (
    <section aria-labelledby="analytics-report-period">
      <header className="analytics-report-heading">
        <h2 id="analytics-report-period">{periodLabel(period)}</h2>
        <p>Milestones recorded for your account during this period.</p>
      </header>
      {Object.values(counts).every((value) => value === null) && (
        <p className="analytics-empty">
          No milestone counts are available for this period.
        </p>
      )}
      <div className="analytics-report-grid">
        <section
          className="analytics-panel"
          aria-labelledby="analytics-milestones"
        >
          <h3 id="analytics-milestones">Milestones</h3>
          <dl className="analytics-milestones">
            <Milestone
              label={stageLabels.detected}
              count={counts.detected}
              maximum={maximum}
            />
            <Milestone
              label={stageLabels.saved}
              count={counts.saved}
              maximum={maximum}
            />
            <Milestone
              label="Resumes validated"
              count={null}
              maximum={maximum}
              detail="Waiting for resume validation events."
            />
            <Milestone
              label={stageLabels.applied}
              count={counts.applied}
              maximum={maximum}
            />
            <Milestone
              label={stageLabels.interviewed}
              count={counts.interviewed}
              maximum={maximum}
            />
            <Milestone
              label={stageLabels.offered}
              count={counts.offered}
              maximum={maximum}
            />
            <Milestone
              label={stageLabels.accepted}
              count={counts.accepted}
              maximum={maximum}
            />
          </dl>
        </section>
        <section
          className="analytics-panel"
          aria-labelledby="analytics-conversions"
        >
          <h3 id="analytics-conversions">Observed conversions</h3>
          <p>
            Each rate follows the same applications between stages in the
            selected period.
          </p>
          <ul className="analytics-conversions">
            {conversions.map(
              ({ fromStage, toStage, numerator, denominator, rate }) => (
                <li key={fromStage}>
                  <div>
                    <h4>
                      {stageLabels[fromStage]} → {stageLabels[toStage]}
                    </h4>
                    <p>
                      Reached next stage{" "}
                      <strong>{shownCount(numerator)}</strong>
                      <span aria-hidden="true"> · </span>
                      <span className="analytics-cohort-size">
                        Starting cohort{" "}
                        <strong>{shownCount(denominator)}</strong>
                      </span>
                    </p>
                  </div>
                  <strong
                    className={
                      rate === null ? "analytics-muted" : "analytics-rate"
                    }
                  >
                    {rate === null ? "Unavailable" : percent.format(rate)}
                  </strong>
                </li>
              ),
            )}
          </ul>
        </section>
      </div>
    </section>
  );
}

function AnalyticsDashboard() {
  const analytics = useContext(AnalyticsContext);
  const [request, setRequest] = useState(initialPeriod);
  const [from, setFrom] = useState(request.from);
  const [through, setThrough] = useState(() => lastDay(request));
  const [dateError, setDateError] = useState(false);
  const [result, setResult] = useState<ReadResult | null>(null);
  const current = result?.request === request ? result.state : null;
  const state = analytics ? current : ({ kind: "unavailable" } as const);

  useEffect(() => {
    if (!analytics) return;
    const controller = new AbortController();
    void analytics.report(request, controller.signal).then(
      (report) => {
        if (!controller.signal.aborted)
          setResult({ request, state: { kind: "ready", report } });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const kind =
          error instanceof AnalyticsError && error.code === "denied"
            ? "denied"
            : "unavailable";
        setResult({ request, state: { kind } });
      },
    );
    return () => {
      controller.abort();
    };
  }, [analytics, request]);

  function applyPeriod(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const period = selectedPeriod(from, through);
    setDateError(!period);
    if (period) setRequest(period);
  }

  return (
    <main className="page-content analytics-page">
      <header className="analytics-header">
        <div>
          <h1>Analytics</h1>
          <p>Track your job search activity from recommendations to offers.</p>
        </div>
        <form className="analytics-filter" onSubmit={applyPeriod} noValidate>
          <label>
            <span>From (UTC)</span>
            <input
              type="date"
              value={from}
              aria-invalid={dateError}
              onChange={(event) => {
                setFrom(event.target.value);
                setDateError(false);
              }}
            />
          </label>
          <label>
            <span>Through (UTC)</span>
            <input
              type="date"
              value={through}
              aria-invalid={dateError}
              onChange={(event) => {
                setThrough(event.target.value);
                setDateError(false);
              }}
            />
          </label>
          <button className="primary-button" type="submit">
            Apply period
          </button>
          {dateError && (
            <p className="analytics-date-error" role="alert">
              Enter a valid start and end date in chronological order.
            </p>
          )}
        </form>
      </header>
      {state === null && <p role="status">Loading analytics…</p>}
      {state?.kind === "denied" && (
        <p role="alert">Analytics access is unavailable for this session.</p>
      )}
      {state?.kind === "unavailable" && (
        <div className="analytics-error">
          <p role="alert">Analytics is temporarily unavailable.</p>
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setRequest({ ...request });
            }}
          >
            Try again
          </button>
        </div>
      )}
      {state?.kind === "ready" && <AnalyticsReport report={state.report} />}
    </main>
  );
}

export function AnalyticsPage() {
  const { state } = useAuth();
  return state.status === "authenticated" ? (
    <AnalyticsDashboard key={state.session.user.subject} />
  ) : null;
}
