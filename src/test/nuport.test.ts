import { describe, expect, it } from "vitest";
import { belongsToCustomer, deliveryTone, detectQuery, matchesQuery, mapNuportOrder, normalizeOrderQuery, normalizePhone, orderTone, sortNewestFirst, statusLabel, summarizeOrders, nuportOrderUrl, phoneMatchesOrder, PUBLIC_FAILS_PER_ORDER_HOUR, PUBLIC_PER_HOUR, PUBLIC_PER_MINUTE, toPublicOrder } from "@/lib/nuport";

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
    expect(o.customerPhone).toBe("+880");
  });
  it("formats status words", () => {
    expect(statusLabel("IN_TRANSIT")).toBe("In Transit");
  });
  it("only accepts the order whose invoice or order number was searched", () => {
    expect(matchesQuery({ internalId: "PKG-100018612", shortId: 100018612 }, "PKG-100018612")).toBe(true);
    expect(matchesQuery({ internalId: "PKG-555", shortId: 555 }, "PKG-100018612")).toBe(false);
  });
  it("recognises Bangladesh phone numbers in all three formats", () => {
    expect(normalizePhone("01712345678")).toBe("01712345678");
    expect(normalizePhone("+8801712345678")).toBe("01712345678");
    expect(normalizePhone("8801712345678")).toBe("01712345678");
    expect(normalizePhone(" 017-1234 5678 ")).toBe("01712345678");
    expect(normalizePhone("0171234567")).toBeNull();
    expect(normalizePhone("01212345678")).toBeNull();
  });
  it("picks the search type from one input", () => {
    expect(detectQuery("pkg-100018612")).toEqual({ kind: "invoice", invoice: "PKG-100018612" });
    expect(detectQuery("100018612")).toEqual({ kind: "invoice", invoice: "PKG-100018612" });
    expect(detectQuery("+8801712345678")).toEqual({ kind: "phone", phone: "01712345678" });
    expect(detectQuery("0171234")).toBeNull();
    expect(detectQuery("+88017")).toBeNull();
  });
  it("keeps only orders of the searched customer", () => {
    expect(belongsToCustomer({ distributorId: "c1" }, "c1", "01712345678")).toBe(true);
    expect(belongsToCustomer({ distributorId: "c2", distributor: { phone: "+8801712345678" } }, "c1", "01712345678")).toBe(false);
    expect(belongsToCustomer({ distributor: { phone: "+8801712345678" } }, null, "01712345678")).toBe(true);
  });
  it("colours badges from Nuport's real status values", () => {
    expect(orderTone("REQUESTED")).toBe("pending");
    expect(orderTone("APPROVED")).toBe("processing");
    expect(orderTone("IN_TRANSIT")).toBe("transit");
    expect(orderTone("COMPLETED")).toBe("delivered");
    expect(orderTone("CANCELLED")).toBe("cancelled");
    expect(orderTone("RETURNED")).toBe("returned");
    expect(orderTone("SOMETHING_NEW")).toBe("other");
    expect(deliveryTone("assigned_for_delivery")).toBe("ready");
    expect(deliveryTone("delivered")).toBe("delivered");
  });
  it("sorts newest first and counts orders by status", () => {
    const mk = (id: string, status: string, date: string) => mapNuportOrder({ internalId: id, status, orderDate: date }, id);
    const list = sortNewestFirst([mk("A", "CANCELLED", "2025-01-01"), mk("B", "COMPLETED", "2026-01-01"), mk("C", "APPROVED", "2025-06-01"), mk("D", "ON_HOLD", "2024-01-01")]);
    expect(list.map((o) => o.invoiceNumber)).toEqual(["B", "C", "A", "D"]);
    expect(summarizeOrders(list)).toEqual({ total: 4, delivered: 1, processing: 1, pending: 1, cancelled: 1, returned: 0, other: 0 });
  });
});

describe("Nuport public order check", () => {
  const raw = { id: "08647A85-103A-48DA-8A0D-69B09A10D1BE", internalId: "PKG-100018612", shortId: "100018612", status: "SHIPPED", totalAmount: "900", distributor: { name: "Rahim", phone: "+8801712345678" }, location: { address: "House 1" }, salesOrderItems: [{ quantity: 1, product: { name: "Pack" } }] };
  it("verifies the visitor with the order's own phone number", () => {
    expect(phoneMatchesOrder(raw, "01712345678")).toBe(true);
    expect(phoneMatchesOrder(raw, "01812345678")).toBe(false);
  });
  it("never gives visitors name, phone, address, products or amounts", () => {
    const pub = toPublicOrder(mapNuportOrder(raw, "PKG-100018612")) as Record<string, unknown>;
    for (const k of ["customerName", "customerPhone", "address", "products", "totalAmount", "dueAmount", "deliveryCharge", "nuportUrl"]) expect(pub).not.toHaveProperty(k);
    expect(pub["orderStatus"]).toBe("Shipped");
  });
  it("links to Nuport's own order page by the order id, ignoring anything else", () => {
    expect(mapNuportOrder(raw, "").nuportUrl).toBe("https://app.nuport.io/sales-orders/08647a85-103a-48da-8a0d-69b09a10d1be");
    expect(nuportOrderUrl("../admin")).toBeNull();
  });
  it("limits visitors to 5 checks a minute, 20 an hour and 5 wrong tries per order", () => {
    expect([PUBLIC_PER_MINUTE, PUBLIC_PER_HOUR, PUBLIC_FAILS_PER_ORDER_HOUR]).toEqual([5, 20, 5]);
  });
});
