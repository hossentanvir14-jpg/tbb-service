/** Nuport order lookup helpers shared by the server function, the tracker section and tests. */

/** Nuport looks orders up by their exact invoice number, e.g. "PKG-100018612". */
export const INVOICE_PREFIX = "PKG-";

/**
 * Turns what an employee typed into Nuport's invoice format.
 * "pkg-100018612", "PKG100018612" and the bare order number "100018612" all become "PKG-100018612".
 * Returns null when the input can't be an order number.
 */
export function normalizeOrderQuery(input: string): string | null {
  const s = input.trim().toUpperCase().replace(/\s+/g, "").replace(/^#/, "");
  if (!s || s.length > 40) return null;
  if (/^\d{1,20}$/.test(s)) return INVOICE_PREFIX + s;
  const m = /^PKG-?(\d{1,20})$/.exec(s);
  if (m) return INVOICE_PREFIX + m[1];
  return /^[A-Z0-9][A-Z0-9-]{0,39}$/.test(s) ? s : null;
}

/**
 * Bangladesh mobile number in local form "01XXXXXXXXX".
 * Accepts 017XXXXXXXX, +88017XXXXXXXX, 88017XXXXXXXX, with spaces, dashes or brackets.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = input.trim().replace(/[\s\-().]/g, "");
  const m = /^(?:\+?88)?(01[3-9]\d{8})$/.exec(s);
  return m ? m[1]! : null;
}

/** Looks like a phone number attempt (so a wrong one gets a phone-specific message). */
export function looksLikePhone(input: string): boolean {
  const s = input.trim().replace(/[\s\-().]/g, "");
  return /^\+/.test(s) || /^(?:880|0)1\d*$/.test(s);
}

export type NuportQuery = { kind: "invoice"; invoice: string } | { kind: "phone"; phone: string };

/** Works out from one input whether the employee typed a phone number or an invoice / order number. */
export function detectQuery(input: string): NuportQuery | null {
  const phone = normalizePhone(input);
  if (phone) return { kind: "phone", phone };
  if (looksLikePhone(input)) return null;
  const invoice = normalizeOrderQuery(input);
  return invoice ? { kind: "invoice", invoice } : null;
}

/** "01712345678" → "01712•••678" for lists where the full number isn't needed. */
export function maskPhone(phone: string): string {
  return phone.length === 11 ? `${phone.slice(0, 5)}•••${phone.slice(8)}` : phone;
}

/** "PAYMENT_DUE" → "Payment Due". */
export function statusLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.toLowerCase().split(/[_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}

/** Badge colour groups. "other" = a Nuport value we don't recognise; it keeps Nuport's own wording in a neutral badge. */
export type StatusTone = "pending" | "processing" | "ready" | "transit" | "delivered" | "cancelled" | "returned" | "failed" | "other";

const ORDER_TONES: Record<string, StatusTone> = {
  REQUESTED: "pending", PENDING: "pending", ON_HOLD: "pending", FLAGGED: "pending", DRAFT: "pending",
  APPROVED: "processing", PROCESSING: "processing", PROCESSED: "processing", PRINTED: "processing",
  READY_TO_SHIP: "ready", READY_FOR_DELIVERY: "ready",
  SHIPPED: "transit", IN_TRANSIT: "transit",
  COMPLETED: "delivered", DELIVERED: "delivered",
  CANCELLED: "cancelled", CANCELED: "cancelled",
  RETURNED: "returned", PENDING_RETURN: "returned", PENDING_RETURNED: "returned", PARTIALLY_RETURNED: "returned",
  DAMAGED: "failed", LOST: "failed", FAILED: "failed", FAILED_DELIVERY: "failed",
};
const DELIVERY_TONES: Record<string, StatusTone> = {
  pending: "pending", on_hold: "pending", pickup_pending: "pending",
  assigned_for_delivery: "ready", ready_for_delivery: "ready",
  picked_up: "transit", in_transit: "transit", received_at_last_mile_hub: "transit", exchange: "transit",
  delivered: "delivered", partial_delivery: "delivered",
  cancelled: "cancelled",
  returned: "returned", return: "returned", returning: "returned", pending_return: "returned",
  failed: "failed", failed_delivery: "failed", lost: "failed", damaged: "failed",
};
export function orderTone(raw: string | null | undefined): StatusTone {
  return (raw && ORDER_TONES[raw.toUpperCase()]) || "other";
}
export function deliveryTone(raw: string | null | undefined): StatusTone {
  return (raw && DELIVERY_TONES[raw.toLowerCase()]) || "other";
}

export type NuportProduct = { name: string; quantity: string | null; price: string | null };

export type NuportOrder = {
  invoiceNumber: string;
  orderNumber: string | null;
  customerName: string | null;
  customerPhone: string | null;
  address: string | null;
  products: NuportProduct[];
  courier: string | null;
  trackingId: string | null;
  trackingUrl: string | null;
  /** Nuport's raw codes, kept so the badge colour is decided by the real value. */
  orderStatusCode: string | null;
  deliveryStatusCode: string | null;
  orderStatus: string | null;
  subStatus: string | null;
  deliveryStatus: string | null;
  totalAmount: string | null;
  dueAmount: string | null;
  deliveryCharge: string | null;
  orderDate: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  lastUpdated: string | null;
  /** Nuport's own order details page (opens Nuport, which asks staff to sign in). */
  nuportUrl: string | null;
};

type Raw = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const obj = (v: unknown): Raw | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : null);
const safeUrl = (v: unknown) => {
  const s = str(v);
  return s && /^https?:\/\//i.test(s) ? s : null;
};

function addressOf(o: Raw): string | null {
  const loc = obj(o["location"]);
  if (!loc) return null;
  const parts = [str(loc["address"]) ?? str(loc["label"]), str(loc["thana"]), str(loc["district"])].filter((p): p is string => !!p);
  const out: string[] = [];
  for (const p of parts) if (!out.some((x) => x.toLowerCase().includes(p.toLowerCase()))) out.push(p);
  return out.length ? out.join(", ") : null;
}

function productsOf(o: Raw): NuportProduct[] {
  const items = Array.isArray(o["salesOrderItems"]) ? (o["salesOrderItems"] as unknown[]) : [];
  return items.flatMap((it) => {
    const i = obj(it);
    const name = str(obj(i?.["product"])?.["name"]);
    return i && name ? [{ name, quantity: str(i["quantity"]), price: str(i["price"]) }] : [];
  });
}

/** Picks only the fields the tracker shows; everything else from Nuport stays on the server. */
export function mapNuportOrder(raw: unknown, fallbackInvoice: string): NuportOrder {
  const o = obj(raw) ?? {};
  const dist = obj(o["distributor"]);
  const rawPhone = str(dist?.["phone"]);
  return {
    invoiceNumber: str(o["internalId"]) ?? fallbackInvoice,
    orderNumber: str(o["shortId"]),
    customerName: str(dist?.["name"]),
    customerPhone: normalizePhone(rawPhone) ?? rawPhone,
    address: addressOf(o),
    products: productsOf(o),
    courier: str(obj(o["deliveryPartner"])?.["name"]),
    trackingId: str(o["deliveryTrackingId"]) ?? str(o["deliveryConsignment"]) ?? str(o["deliveryOrderId"]),
    trackingUrl: safeUrl(o["deliveryTrackingUrl"]),
    orderStatusCode: str(o["status"]),
    deliveryStatusCode: str(o["deliveryStatus"]),
    orderStatus: statusLabel(str(o["status"])),
    subStatus: statusLabel(str(o["subStatus"])),
    deliveryStatus: statusLabel(str(o["deliveryStatus"])),
    totalAmount: str(o["totalAmount"]),
    dueAmount: str(o["totalDueAmount"]),
    deliveryCharge: str(o["deliveryCharge"]),
    orderDate: str(o["orderDate"]) ?? str(o["createdAt"]),
    shippedAt: str(o["shippedAt"]),
    deliveredAt: str(o["deliveredAt"]),
    lastUpdated: str(o["updatedAt"]),
    nuportUrl: nuportOrderUrl(o["id"]),
  };
}

/**
 * Nuport web app order page. Nuport's own app links each order as /sales-orders/{order id}
 * (the order's internal id from the API, never the API key).
 */
export const NUPORT_APP = "https://app.nuport.io";
export function nuportOrderUrl(id: unknown): string | null {
  const s = str(id);
  return s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? `${NUPORT_APP}/sales-orders/${s.toLowerCase()}` : null;
}

/** What a visitor (not signed in) may see: status and delivery progress only — no name, phone, address, products or amounts. */
export type PublicNuportOrder = Pick<NuportOrder,
  "invoiceNumber" | "orderNumber" | "orderDate" | "orderStatusCode" | "orderStatus" | "subStatus" | "deliveryStatusCode" | "deliveryStatus" |
  "courier" | "trackingId" | "trackingUrl" | "shippedAt" | "deliveredAt" | "lastUpdated">;
export function toPublicOrder(o: NuportOrder): PublicNuportOrder {
  return {
    invoiceNumber: o.invoiceNumber, orderNumber: o.orderNumber, orderDate: o.orderDate,
    orderStatusCode: o.orderStatusCode, orderStatus: o.orderStatus, subStatus: o.subStatus,
    deliveryStatusCode: o.deliveryStatusCode, deliveryStatus: o.deliveryStatus,
    courier: o.courier, trackingId: o.trackingId, trackingUrl: o.trackingUrl,
    shippedAt: o.shippedAt, deliveredAt: o.deliveredAt, lastUpdated: o.lastUpdated,
  };
}

/** Visitor verification: the phone typed must be the order's customer phone. */
export function phoneMatchesOrder(raw: unknown, phone: string): boolean {
  const dist = obj(obj(raw)?.["distributor"]);
  return !!phone && normalizePhone(str(dist?.["phone"])) === phone;
}

/** Visitor limits: per visitor per minute / per hour, and wrong-phone attempts per order per hour. */
export const PUBLIC_PER_MINUTE = 5;
export const PUBLIC_PER_HOUR = 20;
export const PUBLIC_FAILS_PER_ORDER_HOUR = 5;
/** Automatic Order Copy Creator limits per connection (an office may share one connection). */
export const FORMATTER_PER_MINUTE = 20;
export const FORMATTER_PER_HOUR = 300;
export const FORMATTER_BATCH_LIMIT = 20;

/** Normalizes a batch once, skips repeated orders and keeps invalid entries separate for clear feedback. */
export function normalizeOrderBatch(inputs: string[]): { orders: string[]; duplicates: string[]; invalid: string[] } {
  const orders: string[] = [];
  const duplicates: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const raw of inputs.map((value) => value.trim()).filter(Boolean)) {
    const invoice = normalizePhone(raw) ? null : normalizeOrderQuery(raw);
    if (!invoice) { invalid.push(raw); continue; }
    if (seen.has(invoice)) { duplicates.push(invoice); continue; }
    seen.add(invoice);
    orders.push(invoice);
  }
  return { orders, duplicates, invalid };
}

export const RECENT_LIMIT = 10;
/** Nuport's largest page size for customer orders. */
export const PAGE_LIMIT = 100;
/** Safety cap on pages fetched for one phone search (PAGE_LIMIT × MAX_PAGES orders). */
export const MAX_PAGES = 20;
/** Searches allowed per employee per minute. */
export const SEARCHES_PER_MINUTE = 20;

/** True when Nuport's order is the one searched: invoice number (internalId) or numeric order number (shortId) must match. */
export function matchesQuery(raw: unknown, invoice: string): boolean {
  const o = obj(raw);
  if (!o) return false;
  const id = str(o["internalId"])?.toUpperCase();
  const digits = /^PKG-(\d+)$/.exec(invoice)?.[1];
  return id === invoice || (!!digits && str(o["shortId"]) === digits);
}

/** True when an order from a customer listing really belongs to that customer (same customer record, or same phone when no record id). */
export function belongsToCustomer(raw: unknown, customerId: string | null, phone: string): boolean {
  const o = obj(raw);
  if (!o) return false;
  const dist = obj(o["distributor"]);
  const distId = str(o["distributorId"]) ?? str(dist?.["id"]);
  if (customerId) return distId === customerId;
  return normalizePhone(str(dist?.["phone"])) === phone;
}

const time = (iso: string | null) => (iso ? new Date(iso).getTime() || 0 : 0);
/** Newest order first. */
export function sortNewestFirst(orders: NuportOrder[]): NuportOrder[] {
  return [...orders].sort((a, b) => time(b.orderDate) - time(a.orderDate));
}

export type CustomerSummary = { total: number; delivered: number; processing: number; pending: number; cancelled: number; returned: number; other: number };

/** Counts orders by their Nuport order status. Processing includes approved, ready and in-transit orders; failed/unknown go to "other". */
export function summarizeOrders(orders: NuportOrder[]): CustomerSummary {
  const s: CustomerSummary = { total: orders.length, delivered: 0, processing: 0, pending: 0, cancelled: 0, returned: 0, other: 0 };
  for (const o of orders) {
    const t = orderTone(o.orderStatusCode);
    if (t === "delivered") s.delivered++;
    else if (t === "processing" || t === "ready" || t === "transit") s.processing++;
    else if (t === "pending") s.pending++;
    else if (t === "cancelled") s.cancelled++;
    else if (t === "returned") s.returned++;
    else s.other++;
  }
  return s;
}
