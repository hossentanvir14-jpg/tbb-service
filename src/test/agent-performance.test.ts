import { describe, expect, it } from "vitest";
import { countOrders, dhakaBounds, mapColumns, matchEid, parseImportRows, parseOrderDate, periodRange } from "@/lib/agent-performance";

describe("Non-Voice Order Check Report", () => {
  it("matches EID exactly on internalId and returns Nuport id as author", () => {
    const users = [{ id: "u1", internalId: "1951", name: "1951,Sabbir" }, { id: "u2", internalId: "19510", name: "X" }];
    expect(matchEid(users, "1951")).toEqual({ kind: "found", name: "Sabbir", eid: "1951", userId: "u1" });
    expect(matchEid(users, "195").kind).toBe("none");
  });
  it("counts unique orders and maps the four statuses; COMPLETED only in total", () => {
    const c = countOrders([{ invoice: "A", status: "PENDING" }, { invoice: "A", status: "APPROVED" }, { invoice: "B", status: "ON_HOLD" }, { invoice: "C", status: "CANCELLED" }, { invoice: "D", status: "COMPLETED" }]);
    expect(c).toEqual({ total: 4, approved: 1, hold: 1, cancelled: 1, pending: 0 });
  });
  it("re-imported invoice keeps one row with the latest status", () => {
    const { columns } = mapColumns(["Invoice Number", "Employee ID", "createdAt", "status"]);
    const r = parseImportRows([{ "Invoice Number": "1", "Employee ID": "1951", createdAt: "2026-11-26", status: "PENDING" }, { "Invoice Number": "1", "Employee ID": "1951", createdAt: "2026-11-26", status: "APPROVED" }], columns);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]!.status).toBe("APPROVED");
  });
  it("names missing required columns", () => {
    expect(mapColumns(["Invoice Number", "status"]).missing).toEqual(["Employee ID or Nuport Author ID", "Order Created Date (createdAt)"]);
  });
  it("uses Dhaka time for periods and bounds", () => {
    const now = new Date("2026-11-26T20:00:00Z"); // 27 Nov 02:00 in Dhaka (Friday)
    expect(periodRange("today", now)).toMatchObject({ from: "2026-11-27", to: "2026-11-27" });
    expect(periodRange("yesterday", now)).toMatchObject({ from: "2026-11-26", to: "2026-11-26" });
    expect(periodRange("week", now).from).toBe("2026-11-21");
    expect(periodRange("month", now).from).toBe("2026-11-01");
    expect(dhakaBounds("2026-11-27", "2026-11-27")).toEqual({ start: "2026-11-26T18:00:00.000Z", end: "2026-11-27T18:00:00.000Z" });
    expect(parseOrderDate("2026-11-27 01:00")).toBe("2026-11-26T19:00:00.000Z");
  });
});
