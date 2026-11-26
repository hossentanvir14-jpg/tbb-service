/** Up-Sell Agent Performance Dashboard: metric list, Nuport data gaps and safe calculations (shared by server, UI, export and tests). */

/** This dashboard covers one LOB only. */
export const LOB = "Up-Sell" as const;
export type Lob = typeof LOB;

export type MetricKey = "assigned" | "approved" | "hold" | "pending" | "cancelled" | "upsellCount" | "upsaleAmount" | "basketValue";
export type Metric = { key: MetricKey; label: string; summaryLabel: string; format: "int" | "bdt"; hint: string };

export const METRICS: Metric[] = [
  { key: "assigned", label: "Assigned Calls", summaryLabel: "Total Assigned Calls", format: "int", hint: "Calls assigned to the agent" },
  { key: "approved", label: "Approved", summaryLabel: "Total Approved", format: "int", hint: "Calls approved by the agent" },
  { key: "hold", label: "Hold", summaryLabel: "Total Hold", format: "int", hint: "Calls currently on hold" },
  { key: "pending", label: "Pending", summaryLabel: "Total Pending", format: "int", hint: "Calls pending action" },
  { key: "cancelled", label: "Cancelled", summaryLabel: "Total Cancelled", format: "int", hint: "Calls cancelled" },
  { key: "upsellCount", label: "Upsell Count", summaryLabel: "Total Upsell Count", format: "int", hint: "Successful upsell transactions" },
  { key: "upsaleAmount", label: "Upsale Amount", summaryLabel: "Total Upsale Amount", format: "bdt", hint: "Approved upsale amount, no delivery charge" },
  { key: "basketValue", label: "Basket Value", summaryLabel: "Average Basket Value", format: "bdt", hint: "Upsale Amount ÷ Approved Count" },
];

export type AgentMetrics = Record<Exclude<MetricKey, "basketValue">, number | null>;
export const EMPTY_METRICS: AgentMetrics = { assigned: null, approved: null, hold: null, pending: null, cancelled: null, upsellCount: null, upsaleAmount: null };

/**
 * What the existing Nuport API (api.nuport.io/integration) can and can't supply, checked against real responses.
 * Shown on the dashboard so no number is ever faked.
 */
export const NUPORT_GAPS: { metric: string; available: string; missing: string }[] = [
  { metric: "Agent Name, Employee ID", available: "GET /users → name, internalId (EID).", missing: "Nothing — used for the EID search." },
  { metric: "LOB", available: "—", missing: "No LOB field on Nuport users." },
  { metric: "Assigned Calls", available: "Order field assignedUserId exists.", missing: "No call records; assignedUserId is empty on every order checked; no endpoint lists orders by date or by agent." },
  { metric: "Approved, Hold, Pending, Cancelled", available: "Per order: status (APPROVED, ON_HOLD, PENDING, CANCELLED…) with approvedAt, onHoldAt, cancelledAt.", missing: "Orders can only be read one invoice at a time or per customer phone — no list by date or agent, so per-agent counts can't be built." },
  { metric: "Upsell Count, Upsale Amount", available: "—", missing: "No upsell flag and no upsale amount field on Nuport orders." },
];

/** Basket Value = Upsale Amount / Approved Count; null (N/A) when either is missing or Approved Count is 0. Delivery charge is never part of it. */
export function basketValue(upsaleAmount: number | null | undefined, approvedCount: number | null | undefined): number | null {
  if (upsaleAmount == null || approvedCount == null || !Number.isFinite(upsaleAmount) || !Number.isFinite(approvedCount) || approvedCount === 0) return null;
  return upsaleAmount / approvedCount;
}

const sum = (rows: AgentMetrics[], k: keyof AgentMetrics): number | null => {
  const vals = rows.map((r) => r[k]).filter((v): v is number => v != null && Number.isFinite(v));
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
};

/** Dashboard summary: totals per metric; Average Basket Value = Total Upsale Amount / Total Approved (never an average of agents' basket values). */
export function summarize(rows: AgentMetrics[]): Record<MetricKey, number | null> {
  const t: AgentMetrics = { assigned: sum(rows, "assigned"), approved: sum(rows, "approved"), hold: sum(rows, "hold"), pending: sum(rows, "pending"), cancelled: sum(rows, "cancelled"), upsellCount: sum(rows, "upsellCount"), upsaleAmount: sum(rows, "upsaleAmount") };
  return { ...t, basketValue: basketValue(t.upsaleAmount, t.approved) };
}

/** Excel columns, in the order the brief lists them. */
export const EXPORT_COLUMNS: { key: "name" | "eid" | MetricKey; label: string; format: "text" | "int" | "bdt" }[] = [
  { key: "name", label: "Agent Name", format: "text" }, { key: "eid", label: "Employee ID", format: "text" },
  { key: "assigned", label: "Assigned Calls", format: "int" }, { key: "approved", label: "Approved Calls", format: "int" },
  { key: "hold", label: "Hold Calls", format: "int" }, { key: "pending", label: "Pending Calls", format: "int" },
  { key: "cancelled", label: "Cancelled Calls", format: "int" }, { key: "upsellCount", label: "Upsell Count", format: "int" },
  { key: "upsaleAmount", label: "Upsale Amount", format: "bdt" }, { key: "basketValue", label: "Basket Value", format: "bdt" },
];

/** Excel number formats: whole numbers with separators, BDT with 2 decimals. */
export const EXCEL_FORMAT = { int: "#,##0", bdt: '"৳"#,##0.00' } as const;

/** Employee ID as typed → canonical form (digits/letters only, no spaces). Null when it can't be an EID. */
export function normalizeEid(input: string): string | null {
  const s = input.trim().replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9-]{1,20}$/.test(s) ? s : null;
}

export type DirectoryUser = { internalId?: string | null; name?: string | null };

/** Exact EID match only — never partial, never by name. More than one record with the same EID is reported, not guessed. */
export function matchEid(users: DirectoryUser[], eid: string): { kind: "found"; name: string; eid: string } | { kind: "none" } | { kind: "duplicate"; count: number } {
  const want = normalizeEid(eid);
  if (!want) return { kind: "none" };
  const hits = users.filter((u) => u.internalId != null && normalizeEid(String(u.internalId)) === want);
  if (!hits.length) return { kind: "none" };
  const names = new Set(hits.map((h) => (h.name ?? "").trim()));
  if (hits.length > 1 && names.size > 1) return { kind: "duplicate", count: hits.length };
  // Nuport often stores names as "1951,Name"; drop that leading EID so the name reads cleanly.
  const name = (hits[0]!.name ?? "").trim().replace(new RegExp(`^${want}\\s*[,\\-–:]\\s*`, "i"), "");
  return { kind: "found", name: name || "Unknown", eid: want };
}

export type Period = { kind: "daily" | "weekly" | "monthly" | "custom"; from: string; to: string };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Date range for a period preset, ending today (Dhaka time is UTC+6). */
export function periodRange(kind: Exclude<Period["kind"], "custom">, now = new Date()): Period {
  const local = new Date(now.getTime() + 6 * 3600_000);
  const to = iso(local);
  const start = new Date(local);
  if (kind === "weekly") start.setUTCDate(start.getUTCDate() - 6);
  if (kind === "monthly") start.setUTCDate(1);
  return { kind, from: iso(start), to };
}

export function formatMetric(v: number | null | undefined, format: Metric["format"]): string {
  if (v == null || !Number.isFinite(v)) return "N/A";
  if (format === "bdt") return `৳${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return v.toLocaleString("en-US");
}
