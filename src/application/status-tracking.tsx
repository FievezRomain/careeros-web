import { useCallback, useState, type SyntheticEvent } from "react";

import {
  ApplicationError,
  type Application,
  type ApplicationPort,
  type ApplicationStatus,
  type StatusCommand,
  type StatusEvent,
} from "./application-client";
import {
  failureMessage,
  statusLabel,
  useApplicationCommand,
  useApplicationRead,
} from "./application-state";
import { useI18n } from "../i18n/i18n";

const terminal: ApplicationStatus[] = ["rejected", "withdrawn", "archived"];
const destinations: Record<ApplicationStatus, ApplicationStatus[]> = {
  draft: ["withdrawn", "archived"],
  ready_for_approval: ["submitted", "draft", "withdrawn", "archived"],
  submitted: ["acknowledged", "interview", "offer", ...terminal],
  acknowledged: ["interview", "offer", ...terminal],
  interview: ["offer", ...terminal],
  offer: terminal,
  rejected: [],
  withdrawn: [],
  archived: [],
};

function correctionChoices(items: StatusEvent[], current: ApplicationStatus) {
  const latest = items.at(-1);
  if (latest?.status !== current || latest.kind === "reopen") return [];
  const byId = new Map(items.map((item) => [item.transitionId, item]));
  let original = latest;
  while (original.kind === "correction") {
    const prior = original.correctsTransitionId
      ? byId.get(original.correctsTransitionId)
      : undefined;
    if (!prior || prior.position >= original.position) return [];
    original = prior;
  }
  const base = original.previousStatus;
  return [base, ...destinations[base]].filter(
    (target) =>
      target !== current &&
      (!terminal.includes(current) || terminal.includes(target)),
  );
}

function StatusForm({
  app,
  client,
  items,
  complete,
  changed,
}: {
  app: Application;
  client: ApplicationPort;
  items: StatusEvent[];
  complete: boolean;
  changed: () => void;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"transition" | "correction" | "reopen">(
    terminal.includes(app.status) ? "reopen" : "transition",
  );
  const [selection, setSelection] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [separate, setSeparate] = useState(false);
  const write = useApplicationCommand();
  const corrections = complete ? correctionChoices(items, app.status) : [];
  const choices =
    mode === "correction" ? corrections : destinations[app.status];
  const target = choices.find((choice) => choice === selection);
  const needsConfirmation = mode === "reopen" || target === "submitted";
  const duplicate =
    write.error instanceof ApplicationError &&
    write.error.code === "ACTIVE_APPLICATION_EXISTS";
  const blocked =
    write.busy ||
    (needsConfirmation && !confirmed) ||
    (mode !== "reopen" && !target) ||
    (mode === "reopen" && duplicate && !separate);

  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked) return;
    const text = note.trim();
    const extra = text ? { note: text } : {};
    let input: StatusCommand;
    if (mode === "reopen") {
      input = {
        kind: mode,
        ...extra,
        ...(separate ? { confirmSeparateApplication: true } : {}),
      };
    } else {
      if (!target) return;
      const selectionFields = {
        status: target,
        ...extra,
        ...(confirmed && target === "submitted"
          ? { confirmSubmitted: true as const }
          : {}),
      };
      const latest = items.at(-1);
      if (mode === "correction" && latest)
        input = {
          kind: mode,
          correctsTransitionId: latest.transitionId,
          ...selectionFields,
        };
      else if (mode === "transition")
        input = { kind: mode, ...selectionFields };
      else return;
    }
    const result = await write.run(JSON.stringify(input), (key, signal) =>
      client.record(app.applicationId, input, key, signal),
    );
    if (result) changed();
  }

  return (
    <form
      className="application-form"
      onSubmit={(event) => {
        void save(event);
      }}
    >
      <label>
        {t("Action")}
        <select
          value={mode}
          disabled={write.busy}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (
              next !== "transition" &&
              next !== "correction" &&
              next !== "reopen"
            )
              return;
            setMode(next);
            setSelection("");
            setConfirmed(false);
          }}
        >
          {terminal.includes(app.status) ? (
            <option value="reopen">{t("Reopen as a draft")}</option>
          ) : (
            <option value="transition">{t("Record a status change")}</option>
          )}
          {corrections.length > 0 && (
            <option value="correction">{t("Correct the latest change")}</option>
          )}
        </select>
      </label>
      {mode !== "reopen" && (
        <label>
          {t("New status")}
          <select
            value={selection}
            disabled={write.busy}
            onChange={(event) => {
              setSelection(event.currentTarget.value);
              setConfirmed(false);
            }}
          >
            <option value="">{t("Choose a status")}</option>
            {choices.map((choice) => (
              <option key={choice} value={choice}>
                {statusLabel(choice, t)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {t("Note (optional)")}
        <textarea
          value={note}
          maxLength={1000}
          disabled={write.busy}
          onChange={(event) => {
            setNote(event.currentTarget.value);
          }}
        />
      </label>
      {needsConfirmation && (
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={write.busy}
            onChange={(event) => {
              setConfirmed(event.currentTarget.checked);
            }}
          />
          {mode === "reopen"
            ? t("I confirm reopening this application as a new draft")
            : t(
                "I confirm I already submitted this application to the employer",
              )}
        </label>
      )}
      {mode === "reopen" && duplicate && (
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={separate}
            disabled={write.busy}
            onChange={(event) => {
              setSeparate(event.currentTarget.checked);
            }}
          />
          {t("I want a separate active application for this opportunity")}
        </label>
      )}
      <button className="primary-button" type="submit" disabled={blocked}>
        {write.busy
          ? t("Saving…")
          : mode === "reopen"
            ? t("Reopen application")
            : t("Save status")}
      </button>
      {write.error !== null && (
        <p role="alert" className="error-message">
          {failureMessage(write.error, t)}
        </p>
      )}
    </form>
  );
}

export function StatusTracking({
  app,
  client,
  changed,
}: {
  app: Application;
  client: ApplicationPort;
  changed: () => void;
}) {
  const { t, formatDate } = useI18n();
  const [prior, setPrior] = useState<StatusEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const read = useCallback(
    (signal: AbortSignal) => client.history(app.applicationId, cursor, signal),
    [app.applicationId, client, cursor],
  );
  const view = useApplicationRead(read);
  const items = view.state === "ready" ? [...prior, ...view.data.items] : prior;
  const nextCursor = view.state === "ready" ? view.data.page.nextCursor : null;
  return (
    <section className="job-panel" aria-labelledby="history-heading">
      <h2 id="history-heading">{t("Status history")}</h2>
      {view.state === "loading" && (
        <p role="status">{t("Loading status history…")}</p>
      )}
      {view.state === "error" && (
        <p role="alert" className="error-message">
          {failureMessage(view.error, t)}
        </p>
      )}
      {view.state === "ready" && (
        <>
          {items.length === 0 ? (
            <p>{t("No manual status changes yet.")}</p>
          ) : (
            <ol className="application-history">
              {items.map((item) => (
                <li key={item.transitionId}>
                  <strong>
                    {item.kind === "correction"
                      ? t("Correction · ")
                      : item.kind === "reopen"
                        ? t("Reopened · ")
                        : ""}
                    {statusLabel(item.previousStatus, t)} →{" "}
                    {statusLabel(item.status, t)}
                  </strong>
                  <span>
                    {t("Phase {{phase}} · {{date}}", {
                      phase: item.phase,
                      date: formatDate(item.reportedAt, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }),
                    })}
                  </span>
                  {item.note && <p>{item.note}</p>}
                </li>
              ))}
            </ol>
          )}
          {nextCursor && (
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                setPrior(items);
                setCursor(nextCursor);
              }}
            >
              {t("Load more history")}
            </button>
          )}
          <StatusForm
            key={`${app.status}:${items.at(-1)?.transitionId ?? ""}:${nextCursor ?? ""}`}
            app={app}
            client={client}
            items={items}
            complete={nextCursor === null}
            changed={changed}
          />
        </>
      )}
    </section>
  );
}
