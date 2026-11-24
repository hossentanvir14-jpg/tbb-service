import { describe, expect, it } from "vitest";
import { matchesQuery, mapNuportOrder, normalizeOrderQuery, statusLabel } from "@/lib/nuport";

describe("Nuport order lookup", () => {
  it("accepts invoice numbers in any case and with or without the dash", () => {
    expect(normalizeOrderQuery(" pkg-100018612 ")).toBe("PKG-100018612");
    expect(normalizeOrderQuery("PKG100018612")).toBe("PKG-100018612");
  });
  it("turns a bare Order ID into the invoice number", () => {
    expect(normalizeOrderQuery("100018612")).toBe("PKG-100018612");
  });
  it("rejects input that can't be an order number", () => {
    expect(normalizeOrderQuery("")).toBeNull();
    expect(normalizeOrderQuery("../users")).toBeNull();
  });
  it("shows customer, courier, tracking and status from a Nuport order", () => {
    const o = mapNuportOrder({ internalId: "PKG-1", status: "COMPLETED", subStatus: "PAYMENT_DUE", deliveryTrackingId: "T9", deliveryTrackingUrl: "javascript:alert(1)", distributor: { name: "Rahim", phone: "+880" }, deliveryPartner: { name: "Hian Courier" }, updatedAt: "2026-10-22T06:43:09.750Z" }, "PKG-1");
    expect(o).toMatchObject({ invoiceNumber: "PKG-1", customerName: "Rahim", courier: "Hian Courier", trackingId: "T9", trackingUrl: null, orderStatus: "Completed", subStatus: "Payment Due", lastUpdated: "2026-10-22T06:43:09.750Z" });
    expect(o).not.toHaveProperty("customerPhone");
  });
  it("formats status words", () => {
    expect(statusLabel("IN_TRANSIT")).toBe("In Transit");
  });
  it("only accepts the order whose invoice or order number was searched", () => {
    expect(matchesQuery({ internalId: "PKG-100018612", shortId: 100018612 }, "PKG-100018612")).toBe(true);
    expect(matchesQuery({ internalId: "PKG-555", shortId: 555 }, "PKG-100018612")).toBe(false);
  });
});
