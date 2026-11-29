import { createContext } from "react";
import { z } from "zod";

import type { AccessTokenPort } from "../auth/session";
import type { FunnelPeriod } from "./analytics-period";

const stage = z.enum([
  "detected",
  "saved",
  "applied",
  "interviewed",
  "offered",
  "accepted",
]);
const count = z.number().int().nonnegative().nullable();
const conversion = z.object({
  fromStage: stage,
  toStage: stage,
  numerator: count,
  denominator: count,
  rate: z.number().min(0).max(1).nullable(),
});
const funnel = z.object({
  period: z.object({ from: z.iso.date(), to: z.iso.date() }),
  scope: z.literal("owned_lifecycle_observations"),
  counts: z.object({
    detected: count,
    saved: count,
    applied: count,
    interviewed: count,
    offered: count,
    accepted: count,
  }),
  conversions: z.array(conversion).length(stage.options.length - 1),
});

export type FunnelStage = z.infer<typeof stage>;
export type FunnelConversion = z.infer<typeof conversion>;
export type FunnelReport = z.infer<typeof funnel>;

export interface AnalyticsPort {
  report(period: FunnelPeriod, signal: AbortSignal): Promise<FunnelReport>;
}

export const AnalyticsContext = createContext<AnalyticsPort | null>(null);

export class AnalyticsError extends Error {
  constructor(readonly code: "denied" | "unavailable") {
    super(code);
  }
}

function coherent(entry: FunnelConversion, counts: FunnelReport["counts"]) {
  const { fromStage, toStage, numerator, denominator, rate } = entry;
  if (counts[fromStage] !== denominator) return false;
  if (numerator === null) return rate === null;
  const target = counts[toStage];
  if (
    denominator === null ||
    target === null ||
    numerator > Math.min(denominator, target)
  ) {
    return false;
  }
  if (denominator === 0) return rate === null;
  return (
    rate !== null && Math.abs(rate - numerator / denominator) <= Number.EPSILON
  );
}

function readReport(body: unknown, requested: FunnelPeriod): FunnelReport {
  const report = funnel.parse(body);
  if (
    report.period.from !== requested.from ||
    report.period.to !== requested.to
  ) {
    throw new AnalyticsError("unavailable");
  }
  const conversions = stage.options.slice(1).map((next, index) => {
    const entry = report.conversions.find(
      ({ fromStage, toStage }) =>
        fromStage === stage.options[index] && toStage === next,
    );
    if (!entry || !coherent(entry, report.counts))
      throw new AnalyticsError("unavailable");
    return entry;
  });
  return { ...report, conversions };
}

export class HttpAnalytics implements AnalyticsPort {
  constructor(
    private readonly base: string,
    private readonly tokens: AccessTokenPort,
    private readonly fetchPort: typeof fetch = globalThis.fetch.bind(
      globalThis,
    ),
  ) {}

  async report(period: FunnelPeriod, signal: AbortSignal) {
    try {
      const token = await this.tokens.getAccessToken();
      signal.throwIfAborted();
      if (!token) throw new AnalyticsError("denied");
      const query = new URLSearchParams({ from: period.from, to: period.to });
      const response = await this.fetchPort(
        `${this.base.replace(/\/$/, "")}/v1/analytics/funnel?${query.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "X-Correlation-ID": crypto.randomUUID(),
          },
          signal,
          cache: "no-store",
          redirect: "error",
        },
      );
      if (response.status === 401 || response.status === 403)
        throw new AnalyticsError("denied");
      if (response.ok) return readReport(await response.json(), period);
    } catch (error) {
      if (error instanceof AnalyticsError) throw error;
    }
    throw new AnalyticsError("unavailable");
  }
}
