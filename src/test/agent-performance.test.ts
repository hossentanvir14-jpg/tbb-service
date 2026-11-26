import { describe, expect, it } from "vitest";
import { basketValue, EXPORT_COLUMNS, LOB, matchEid, METRICS, periodRange, summarize, type AgentMetrics } from "@/lib/agent-performance";

const row = (approved: number | null, upsaleAmount: number | null): AgentMetrics => ({ assigned: null, approved, hold: null, pending: null, cancelled: null, upsellCount: null, upsaleAmount });

describe("Up-Sell Agent Performance rules", () => {
  it("dashboard covers the Up-Sell LOB only", () => {
    expect(LOB).toBe("Up-Sell");
  });
  it("Basket Value brief example: ৳40,000 / 65 approved = ৳615.38", () => {
    expect(basketValue(40000, 65)!.toFixed(2)).toBe("615.38");
  });
  it("Basket Value is N/A when Approved Count is zero or missing", () => {
    expect(basketValue(5000, 0)).toBeNull();
    expect(basketValue(5000, null)).toBeNull();
    expect(basketValue(null, 4)).toBeNull();
  });
  it("Average Basket Value = total upsale / total approved, not an average of agents' values", () => {
    // Agent A: 1000/1 = 1000, Agent B: 9000/9 = 1000 → same; use unequal: A 3000/1 = 3000, B 1000/4 = 250 → average of values 1625, correct 4000/5 = 800.
    expect(summarize([row(1, 3000), row(4, 1000)]).basketValue).toBe(800);
  });
  it("no chat metrics and no iDesk fields remain", () => {
    const labels = [...METRICS.map((m) => m.label), ...EXPORT_COLUMNS.map((c) => c.label)].join(" ");
    for (const banned of ["AHT", "FRT", "Chat", "Missed", "Conversion"]) expect(labels).not.toContain(banned);
  });
  it("Excel export has exactly the ten Up-Sell columns", () => {
    expect(EXPORT_COLUMNS.map((c) => c.label)).toEqual(["Agent Name", "Employee ID", "Assigned Calls", "Approved Calls", "Hold Calls", "Pending Calls", "Cancelled Calls", "Upsell Count", "Upsale Amount", "Basket Value"]);
  });
  it("EID search matches exactly, never partially", () => {
    const users = [{ internalId: "1951", name: "A" }, { internalId: "19510", name: "B" }];
    expect(matchEid(users, "1951")).toEqual({ kind: "found", name: "A", eid: "1951" });
    expect(matchEid(users, "195").kind).toBe("none");
  });
  it("Same EID on two different people is reported, not guessed", () => {
    expect(matchEid([{ internalId: "7", name: "A" }, { internalId: "7", name: "B" }], "7")).toEqual({ kind: "duplicate", count: 2 });
  });
  it("drops a leading 'EID,' from Nuport names", () => {
    expect(matchEid([{ internalId: "1951", name: "1951,Sabbir Islam" }], "1951")).toEqual({ kind: "found", name: "Sabbir Islam", eid: "1951" });
  });
  it("Daily is today, Weekly covers 7 days, Monthly starts on the 1st (Dhaka time)", () => {
    const now = new Date("2026-11-26T07:00:00Z");
    expect(periodRange("daily", now)).toEqual({ kind: "daily", from: "2026-11-26", to: "2026-11-26" });
    expect(periodRange("weekly", now)).toEqual({ kind: "weekly", from: "2026-11-20", to: "2026-11-26" });
    expect(periodRange("monthly", now)).toEqual({ kind: "monthly", from: "2026-11-01", to: "2026-11-26" });
  });
});
