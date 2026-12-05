import { useEffect, useRef, useState } from "react";

import { ApplicationError, type ApplicationStatus } from "./application-client";

const statusMessages: Record<ApplicationStatus, string> = {
  draft: "Draft",
  ready_for_approval: "Ready for approval",
  submitted: "Submitted",
  acknowledged: "Acknowledged",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  archived: "Archived",
};

type Translate = (message: string) => string;

export function statusLabel(
  status: ApplicationStatus,
  t: Translate = (message) => message,
) {
  return t(statusMessages[status]);
}

const failures: Record<string, string> = {
  denied: "Access to these applications is unavailable for this account.",
  notFound: "This application or approval is unavailable.",
  ACTIVE_APPLICATION_EXISTS:
    "An active application already exists for this opportunity.",
  RESUME_NOT_ELIGIBLE:
    "Review and approve the current resume PDF before approving the package.",
  PACKAGE_MISMATCH:
    "The resume PDF and the pinned offer no longer match. Open the latest review.",
  APPLICATION_NOT_REVIEWABLE:
    "The current application status no longer allows approval.",
  INVALID_TRANSITION:
    "This status change is no longer available. Refresh the application and try again.",
  STALE_CORRECTION:
    "A newer status change exists. Refresh the history before correcting it.",
  INVALID_APPLICATION_CURSOR:
    "This page is unavailable. Reopen the application list.",
};

export function failureMessage(
  error: unknown,
  t: Translate = (message) => message,
) {
  return t(
    error instanceof ApplicationError
      ? (failures[error.code] ??
          "The application request could not be completed. Try again.")
      : "The application request could not be completed. Try again.",
  );
}

export type Load<T> =
  | { state: "loading" }
  | { state: "ready"; data: T }
  | { state: "error"; error: unknown };

export function useApplicationRead<T>(
  read: (signal: AbortSignal) => Promise<T>,
  revision = 0,
): Load<T> {
  const [result, setResult] = useState<{
    read: typeof read;
    revision: number;
    value: Exclude<Load<T>, { state: "loading" }>;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    void read(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted)
          setResult({ read, revision, value: { state: "ready", data } });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setResult({ read, revision, value: { state: "error", error } });
      },
    );
    return () => {
      controller.abort();
    };
  }, [read, revision]);
  return result?.read === read && result.revision === revision
    ? result.value
    : { state: "loading" };
}

export function useApplicationCommand() {
  const controller = useRef<AbortController | null>(null);
  const keys = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function run<T>(
    identity: string,
    write: (key: string, signal: AbortSignal) => Promise<T>,
  ) {
    if (controller.current) return undefined;
    const active = new AbortController();
    controller.current = active;
    const key = keys.current.get(identity) ?? crypto.randomUUID();
    keys.current.set(identity, key);
    setBusy(true);
    setError(null);
    try {
      const result = await write(key, active.signal);
      if (active.signal.aborted) return undefined;
      keys.current.delete(identity);
      return result;
    } catch (failure) {
      if (!active.signal.aborted) setError(failure);
      return undefined;
    } finally {
      controller.current = null;
      if (!active.signal.aborted) setBusy(false);
    }
  }

  return { busy, error, run };
}
