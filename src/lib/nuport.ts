/** Nuport order lookup helpers shared by the server function, the tracker page and tests. */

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

/** "PAYMENT_DUE" → "Payment Due". */
export function statusLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.toLowerCase().split(/[_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}

export type NuportOrder = {
  invoiceNumber: string;
  customerName: string | null;
  courier: string | null;
  trackingId: string | null;
  trackingUrl: string | null;
  orderStatus: string | null;
  subStatus: string | null;
  deliveryStatus: string | null;
  totalAmount: string | null;
  dueAmount: string | null;
  orderDate: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  lastUpdated: string | null;
};

type Raw = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const obj = (v: unknown): Raw | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : null);
const safeUrl = (v: unknown) => {
  const s = str(v);
  return s && /^https?:\/\//i.test(s) ? s : null;
};

/** Picks only the fields the tracker shows; everything else from Nuport stays on the server. */
export function mapNuportOrder(raw: unknown, fallbackInvoice: string): NuportOrder {
  const o = obj(raw) ?? {};
  return {
    invoiceNumber: str(o["internalId"]) ?? fallbackInvoice,
    customerName: str(obj(o["distributor"])?.["name"]),
    courier: str(obj(o["deliveryPartner"])?.["name"]),
    trackingId: str(o["deliveryTrackingId"]) ?? str(o["deliveryConsignment"]) ?? str(o["deliveryOrderId"]),
    trackingUrl: safeUrl(o["deliveryTrackingUrl"]),
    orderStatus: statusLabel(str(o["status"])),
    subStatus: statusLabel(str(o["subStatus"])),
    deliveryStatus: statusLabel(str(o["deliveryStatus"])),
    totalAmount: str(o["totalAmount"]),
    dueAmount: str(o["totalDueAmount"]),
    orderDate: str(o["orderDate"]) ?? str(o["createdAt"]),
    shippedAt: str(o["shippedAt"]),
    deliveredAt: str(o["deliveredAt"]),
    lastUpdated: str(o["updatedAt"]),
  };
}

export const RECENT_LIMIT = 10;

/** True when Nuport's order is the one searched: invoice number (internalId) or numeric order number (shortId) must match. */
export function matchesQuery(raw: unknown, invoice: string): boolean {
  const o = obj(raw);
  if (!o) return false;
  const id = str(o["internalId"])?.toUpperCase();
  const digits = /^PKG-(\d+)$/.exec(invoice)?.[1];
  return id === invoice || (!!digits && str(o["shortId"]) === digits);
}
