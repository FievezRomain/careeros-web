import { applicationIdSchema } from "./application-client";

export function uid(value: string | null | undefined) {
  return applicationIdSchema.safeParse(value).data?.toLowerCase() ?? null;
}

export interface ResumeSelection {
  id: string;
  version: number;
}

export function resumeFromQuery(
  query: URLSearchParams,
): ResumeSelection | null {
  const id = uid(query.get("resume"));
  const raw = query.get("resumeVersion") ?? "";
  const version = Number(raw);
  return id &&
    /^[1-9][0-9]*$/.test(raw) &&
    Number.isSafeInteger(version) &&
    version <= 2147483647
    ? { id, version }
    : null;
}

export function pipelineLink(opportunityId: string, resume?: ResumeSelection) {
  const query = new URLSearchParams({ opportunity: opportunityId });
  if (resume) {
    query.set("resume", resume.id);
    query.set("resumeVersion", String(resume.version));
  }
  return `/app/applications?${query.toString()}`;
}

export function detailLink(id: string, resume: ResumeSelection | null) {
  if (!resume) return `/app/applications/${id}`;
  const query = new URLSearchParams({
    resume: resume.id,
    resumeVersion: String(resume.version),
  });
  return `/app/applications/${id}?${query.toString()}`;
}
