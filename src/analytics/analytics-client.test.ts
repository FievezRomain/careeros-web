import { describe, expect, it, vi } from "vitest";

import {
  HttpAnalytics,
  type FunnelReport,
  type FunnelStage,
} from "./analytics-client";
import { lastDay, selectedPeriod } from "./analytics-period";

const period = { from: "2024-02-01", to: "2024-03-01" };
const stages: FunnelStage[] = [
  "detected",
  "saved",
  "applied",
  "interviewed",
  "offered",
  "accepted",
];
const counts = {
  detected: 22,
  saved: null,
  applied: 4,
  interviewed: 1,
  offered: 0,
  accepted: null,
};
const numerators = [null, null, 1, 0, null] as const;
const report: FunnelReport = {
  period,
  scope: "owned_lifecycle_observations",
  counts,
  conversions: stages.slice(1).map((toStage, index) => {
    const fromStage = stages[index];
    if (fromStage === undefined) throw new Error("Expected an adjacent stage");
    const numerator = numerators[index] ?? null;
    const denominator = counts[fromStage];
    return {
      fromStage,
      toStage,
      numerator,
      denominator,
      rate: denominator && numerator !== null ? numerator / denominator : null,
    };
  }),
};

function withResponse(body: unknown, status = 200) {
  const fetchPort = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(body, { status }));
  return {
    fetchPort,
    client: new HttpAnalytics(
      "https://analytics.example.invalid/",
      {
        getAccessToken: () => Promise.resolve("synthetic-owner"),
      },
      fetchPort,
    ),
  };
}

function signal() {
  return new AbortController().signal;
}

describe("Analytics contract", () => {
  it("validates and orders the private report without returning extra payload fields", async () => {
    const { client, fetchPort } = withResponse({
      ...report,
      conversions: [...report.conversions].reverse(),
      sourceText: "synthetic text",
    });
    await expect(client.report(period, signal())).resolves.toEqual(report);
    const [url, init] = fetchPort.mock.calls[0] ?? [];
    if (url === undefined) throw new Error("Expected the Analytics request");
    const request = new Request(url, init);
    expect(request.url).toBe(
      "https://analytics.example.invalid/v1/analytics/funnel?from=2024-02-01&to=2024-03-01",
    );
    expect(request.headers.get("authorization")).toBe("Bearer synthetic-owner");
    expect(request.headers.get("x-correlation-id")).toMatch(/^[a-f0-9-]{36}$/);
    expect(request.cache).toBe("no-store");
    expect(request.redirect).toBe("error");
  });

  it.each([401, 403])(
    "maps HTTP %s to permission denial without exposing its body",
    async (status) => {
      const { client } = withResponse(
        { detail: "Synthetic private content" },
        status,
      );
      await expect(client.report(period, signal())).rejects.toMatchObject({
        code: "denied",
        message: "denied",
      });
    },
  );

  it("requires a token and avoids a canceled request", async () => {
    const fetchPort = vi.fn<typeof fetch>();
    const client = new HttpAnalytics(
      "/api/analytics",
      { getAccessToken: () => Promise.resolve(null) },
      fetchPort,
    );
    await expect(client.report(period, signal())).rejects.toMatchObject({
      code: "denied",
    });
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.report(period, controller.signal),
    ).rejects.toMatchObject({ code: "unavailable" });
    expect(fetchPort).not.toHaveBeenCalled();
  });

  it.each([
    { ...report, period: { ...period, from: "2024-01-01" } },
    { ...report, counts: { ...counts, offered: -1 } },
    {
      ...report,
      conversions: report.conversions.map((item) => ({
        ...item,
        toStage: "offered",
      })),
    },
    {
      ...report,
      conversions: report.conversions.map((item) => ({
        ...item,
        denominator: 1,
      })),
    },
    {
      ...report,
      conversions: report.conversions.map((item) => ({ ...item, rate: 0.5 })),
    },
  ])(
    "rejects responses with an unexpected period or invalid cohorts",
    async (body) => {
      const { client } = withResponse(body);
      await expect(client.report(period, signal())).rejects.toMatchObject({
        code: "unavailable",
      });
    },
  );

  it("preserves a zero denominator and the unavailable rate", async () => {
    const body = {
      ...report,
      counts: { ...counts, applied: 0, interviewed: 0 },
      conversions: report.conversions.map((item) =>
        item.fromStage === "applied" || item.fromStage === "interviewed"
          ? { ...item, numerator: 0, denominator: 0, rate: null }
          : item,
      ),
    };
    const { client } = withResponse(body);
    await expect(client.report(period, signal())).resolves.toEqual(body);
  });
});

describe("Dashboard period", () => {
  it("maps an inclusive leap day to the exclusive first of March", () => {
    expect(selectedPeriod("2024-02-01", "2024-02-29")).toEqual(period);
    expect(lastDay(period)).toBe("2024-02-29");
  });

  it.each([
    ["", "2024-02-10"],
    ["2024-02-10", "2024-02-01"],
    ["2023-02-29", "2023-03-10"],
    ["2024-02-10", "9999-12-31"],
  ])("rejects an invalid inclusive range", (from, through) => {
    expect(selectedPeriod(from, through)).toBeNull();
  });
});
