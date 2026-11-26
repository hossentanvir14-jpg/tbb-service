/** Non-Voice Order Check Report: EID matching, import parsing, status counts and Dhaka-time periods (shared by server, UI and tests). */

export type StatusKey = "approved" | "hold" | "cancelled" | "pending";
export type MetricKey = "total" | StatusKey;

/** Dashboard metric → Nuport `status`. COMPLETED and other statuses count only toward Total Orders Created. */
export const STATUS_MAP: Record<StatusKey, string> = { approved: "APPROVED", hold: "ON_HOLD", cancelled: "CANCELLED", pending: "PENDING" };

export const METRICS: { key: MetricKey; label: string; hint: string }[] = [
  { key: "total", label: "Total Orders Created", hint: "Unique orders created (authorId) in the period" },
  { key: "approved", label: "Approved Orders", hint: "Latest status APPROVED" },
  { key: "hold", label: "Hold Orders", hint: "Latest status ON_HOLD" },
  { key: "cancelled", label: "Cancelled Orders", hint: "Latest status CANCELLED" },
  { key: "pending", label: "Pending Orders", hint: "Latest status PENDING" },
];

export type OrderCounts = Record<MetricKey, number>;

/** Counts unique invoices (last record per invoice wins) by latest status. */
export function countOrders(orders: { invoice: string; status: string }[]): OrderCounts {
  const latest = new Map<string, string>();
  for (const o of orders) latest.set(o.invoice, normalizeStatus(o.status));
  const c: OrderCounts = { total: latest.size, approved: 0, hold: 0, cancelled: 0, pending: 0 };
  for (const s of latest.values()) for (const k of Object.keys(STATUS_MAP) as StatusKey[]) if (STATUS_MAP[k] === s) c[k]++;
  return c;
}

export const normalizeStatus = (s: string) => s.trim().toUpperCase().replace(/[\s-]+/g, "_");

/** Employee ID as typed → canonical form. Null when it can't be an EID. */
export function normalizeEid(input: string): string | null {
  const s = input.trim().replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9-]{1,20}$/.test(s) ? s : null;
}

export type DirectoryUser = { id?: string | number | null; internalId?: string | null; name?: string | null };

const cleanName = (name: string | null | undefined, eid: string) => (name ?? "").trim().replace(new RegExp(`^${eid}\\s*[,\\-–:]\\s*`, "i"), "") || "Unknown";

/** Exact EID match on `internalId` only — never partial, never by name. Returns the Nuport user `id` used as `authorId`. */
export function matchEid(users: DirectoryUser[], eid: string): { kind: "found"; name: string; eid: string; userId: string } | { kind: "none" } | { kind: "duplicate"; count: number } {
  const want = normalizeEid(eid);
  if (!want) return { kind: "none" };
  const hits = users.filter((u) => u.internalId != null && normalizeEid(String(u.internalId)) === want && u.id != null);
  if (!hits.length) return { kind: "none" };
  if (new Set(hits.map((h) => String(h.id))).size > 1) return { kind: "duplicate", count: hits.length };
  return { kind: "found", name: cleanName(hits[0]!.name, want), eid: want, userId: String(hits[0]!.id) };
}

export type PeriodKind = "today" | "yesterday" | "week" | "month" | "custom";
export type Period = { kind: PeriodKind; from: string; to: string };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const DHAKA_MS = 6 * 3600_000;

/** Preset ranges in Asia/Dhaka (UTC+6, no DST). The week starts on Saturday, Bangladesh's working week. */
export function periodRange(kind: Exclude<PeriodKind, "custom">, now = new Date()): Period {
  const local = new Date(now.getTime() + DHAKA_MS);
  const start = new Date(local);
  const end = new Date(local);
  if (kind === "yesterday") { start.setUTCDate(start.getUTCDate() - 1); end.setUTCDate(end.getUTCDate() - 1); }
  if (kind === "week") start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 1) % 7));
  if (kind === "month") start.setUTCDate(1);
  return { kind, from: iso(start), to: iso(end) };
}

/** Inclusive Dhaka dates → UTC [start, endExclusive) instants. */
export function dhakaBounds(from: string, to: string): { start: string; end: string } {
  const start = new Date(Date.parse(`${from}T00:00:00Z`) - DHAKA_MS);
  const end = new Date(Date.parse(`${to}T00:00:00Z`) + 86_400_000 - DHAKA_MS);
  return { start: start.toISOString(), end: end.toISOString() };
}

/* ---------- Import ---------- */

const key = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES = {
  invoice: ["invoicenumber", "invoice", "invoiceno", "orderid", "ordernumber", "orderno", "invoicenumberorderid"],
  eid: ["employeeid", "eid", "internalid", "employeeidinternalid"],
  authorId: ["authorid", "nuportauthorid", "nuportuserid", "createdbyid"],
  createdAt: ["createdat", "ordercreateddate", "ordercreateddatecreatedat", "createddate", "orderdate"],
  status: ["status", "orderstatus", "orderstatusstatus"],
  subStatus: ["substatus", "substatussubstatus"],
} as const;
type Field = keyof typeof ALIASES;
const LABELS: Record<Field, string> = { invoice: "Invoice Number / Order ID", eid: "Employee ID", authorId: "Nuport Author ID", createdAt: "Order Created Date (createdAt)", status: "Order Status (status)", subStatus: "Sub Status (subStatus)" };

/** Maps file headers to fields. Missing required columns are named; Employee ID or Nuport Author ID must exist. */
export function mapColumns(headers: string[]): { columns: Partial<Record<Field, string>>; missing: string[] } {
  const columns: Partial<Record<Field, string>> = {};
  for (const f of Object.keys(ALIASES) as Field[]) {
    const h = headers.find((x) => (ALIASES[f] as readonly string[]).includes(key(x)));
    if (h) columns[f] = h;
  }
  const missing: string[] = [];
  if (!columns.invoice) missing.push(LABELS.invoice);
  if (!columns.eid && !columns.authorId) missing.push("Employee ID or Nuport Author ID");
  if (!columns.createdAt) missing.push(LABELS.createdAt);
  if (!columns.status) missing.push(LABELS.status);
  return { columns, missing };
}

/** Date cell → UTC ISO. Excel serial numbers and zone-less text are read as Dhaka time. */
export function parseOrderDate(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString();
  if (typeof v === "number" && Number.isFinite(v) && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86_400_000) - DHAKA_MS).toISOString();
  if (typeof v !== "string" || !v.trim()) return null;
  const s = v.trim();
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (dmy) {
    const [, d, m, y, hh = "0", mm = "0", ss = "0"] = dmy;
    return new Date(Date.UTC(+y!, +m! - 1, +d!, +hh, +mm, +ss) - DHAKA_MS).toISOString();
  }
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(s);
  const t = Date.parse(hasZone ? s : `${s.replace(" ", "T")}${s.length <= 10 ? "T00:00:00" : ""}+06:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export type ImportRow = { invoice: string; eid: string | null; authorId: string | null; createdAt: string; status: string; subStatus: string | null };

const cell = (r: Record<string, unknown>, col?: string) => (col == null || r[col] == null ? "" : String(r[col]).trim());

/** Validates rows; the last row for an invoice wins, so each order appears once. */
export function parseImportRows(rows: Record<string, unknown>[], columns: Partial<Record<Field, string>>): { rows: ImportRow[]; errors: string[] } {
  const out = new Map<string, ImportRow>();
  const errors: string[] = [];
  for (const [i, r] of rows.entries()) {
    const line = i + 2;
    const invoice = cell(r, columns.invoice);
    if (!invoice) { errors.push(`Row ${line}: missing Invoice Number / Order ID.`); continue; }
    const eid = normalizeEid(cell(r, columns.eid)) ;
    const authorId = cell(r, columns.authorId) || null;
    if (!eid && !authorId) { errors.push(`Row ${line} (${invoice}): missing Employee ID / Nuport Author ID.`); continue; }
    const createdAt = parseOrderDate(columns.createdAt ? r[columns.createdAt] : null);
    if (!createdAt) { errors.push(`Row ${line} (${invoice}): unreadable Order Created Date.`); continue; }
    const status = normalizeStatus(cell(r, columns.status));
    if (!status) { errors.push(`Row ${line} (${invoice}): missing Order Status.`); continue; }
    out.set(invoice, { invoice, eid: cell(r, columns.eid) ? eid : null, authorId, createdAt, status, subStatus: cell(r, columns.subStatus) || null });
  }
  return { rows: [...out.values()], errors };
}
