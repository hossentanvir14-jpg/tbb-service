import { describe, expect, it } from "vitest";
import { basketValue, EXPORT_COLUMNS, LOB_METRICS, matchEid, periodRange } from "@/lib/agent-performance";

describe("Agent Performance rules", () => {
  it("Basket Value = Upsale Amount / Approved Count", () => {
    expect(basketValue(12000, 8)).toBe(1500);
  });
  it("Basket Value is N/A when Approved Count is zero or missing", () => {
    expect(basketValue(5000, 0)).toBeNull();
    expect(basketValue(5000, null)).toBeNull();
    expect(basketValue(null, 4)).toBeNull();
  });
  it("Non-Voice has no Basket Value and uses iDesk 360 for chat metrics", () => {
    const keys = LOB_METRICS["Non-Voice"].map((m) => m.key);
    expect(keys).not.toContain("basketValue");
    expect(LOB_METRICS["Non-Voice"].find((m) => m.key === "chats")?.source).toBe("iDesk 360");
  });
  it("Up-Sell and Push-Sell never use iDesk 360", () => {
    for (const lob of ["Up-Sell", "Push-Sell"] as const) expect(LOB_METRICS[lob].some((m) => m.source === "iDesk 360")).toBe(false);
  });
  it("Quality Score and Audit Count come only from the Quality Audit Report", () => {
    for (const list of Object.values(LOB_METRICS)) for (const m of list) if (m.key === "quality" || m.key === "audits") expect(m.source).toBe("Quality Audit Report");
  });
  it("Push-Sell export has exactly the seven confirmed columns", () => {
    expect(EXPORT_COLUMNS["Push-Sell"].map((c) => c.label)).toEqual(["Agent Name", "EID", "Chat Count", "Missed Chats", "Conversion Rate", "FRT", "AHT"]);
  });
  it("EID search matches exactly, never partially", () => {
    const users = [{ internalId: "1951", name: "A" }, { internalId: "19510", name: "B" }];
    expect(matchEid(users, "1951")).toEqual({ kind: "found", name: "A", eid: "1951" });
    expect(matchEid(users, "195").kind).toBe("none");
  });
  it("Same EID on two different people is reported, not guessed", () => {
    expect(matchEid([{ internalId: "7", name: "A" }, { internalId: "7", name: "B" }], "7")).toEqual({ kind: "duplicate", count: 2 });
  });
  it("Weekly covers 7 days and Monthly starts on the 1st (Dhaka time)", () => {
    const now = new Date("2026-11-26T07:00:00Z");
    expect(periodRange("weekly", now)).toEqual({ kind: "weekly", from: "2026-11-20", to: "2026-11-26" });
    expect(periodRange("monthly", now)).toEqual({ kind: "monthly", from: "2026-11-01", to: "2026-11-26" });
  });
});

describe("EID name cleanup", () => {
  it("drops a leading 'EID,' from Nuport names", () => {
    expect(matchEid([{ internalId: "1951", name: "1951,Sabbir Islam" }], "1951")).toEqual({ kind: "found", name: "Sabbir Islam", eid: "1951" });
  });
});

describe("Basket Value brief example", () => {
  it("15,000 BDT upsale / 20 approved = 750 BDT, delivery charge excluded", () => {
    expect(basketValue(15000, 20)).toBe(750);
  });
});
