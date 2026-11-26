/** Agent Performance Dashboard: LOB definitions, metric lists and safe calculations (shared by server, UI, export and tests). */

export const LOBS = ["Non-Voice", "Up-Sell", "Push-Sell"] as const;
export type Lob = (typeof LOBS)[number];

export type MetricKey =
  | "chats" | "missed" | "conversion" | "frt" | "aht"
  | "orders" | "cancelled" | "delivered" | "returnRate"
  | "upsaleAmount" | "approved" | "basketValue"
  | "quality" | "audits" | "performance";

export type Source = "iDesk 360" | "Nuport" | "Quality Audit Report" | "Pending formula";
export type Metric = { key: MetricKey; label: string; source: Source; format: "int" | "pct" | "duration" | "bdt" };

const m = (key: MetricKey, label: string, source: Source, format: Metric["format"] = "int"): Metric => ({ key, label, source, format });

/** Each LOB's metrics and where each one must come from. iDesk 360 is used for Non-Voice only. */
export const LOB_METRICS: Record<Lob, Metric[]> = {
  "Non-Voice": [
    m("chats", "Total Chat Count", "iDesk 360"), m("missed", "Missed Chats", "iDesk 360"), m("conversion", "Conversion Rate", "iDesk 360", "pct"),
    m("frt", "FRT", "iDesk 360", "duration"), m("aht", "AHT", "iDesk 360", "duration"),
    m("orders", "Total Order Count", "Nuport"), m("cancelled", "Cancelled Orders", "Nuport"), m("delivered", "Delivered Orders", "Nuport"), m("returnRate", "Return Rate", "Nuport", "pct"),
    m("quality", "Average Quality Score", "Quality Audit Report", "pct"), m("audits", "Current Month Audit Count", "Quality Audit Report"),
    m("performance", "Average Performance", "Pending formula", "pct"),
  ],
  "Up-Sell": [
    m("chats", "Total Chat Count", "Nuport"), m("missed", "Missed Chats", "Nuport"), m("conversion", "Conversion Rate", "Nuport", "pct"),
    m("frt", "FRT", "Nuport", "duration"), m("aht", "AHT", "Nuport", "duration"), m("orders", "Total Order Count", "Nuport"),
    m("upsaleAmount", "Upsale Amount", "Nuport", "bdt"), m("approved", "Approved Count", "Nuport"), m("basketValue", "Basket Value", "Nuport", "bdt"),
    m("quality", "Average Quality Score", "Quality Audit Report", "pct"), m("audits", "Current Month Audit Count", "Quality Audit Report"),
    m("performance", "Average Performance", "Pending formula", "pct"),
  ],
  "Push-Sell": [
    m("chats", "Total Chat Count", "Nuport"), m("missed", "Missed Chats", "Nuport"), m("conversion", "Conversion Rate", "Nuport", "pct"),
    m("frt", "FRT", "Nuport", "duration"), m("aht", "AHT", "Nuport", "duration"),
  ],
};

/** Excel columns per LOB, in the order the brief lists them. */
export const EXPORT_COLUMNS: Record<Lob, { key: "name" | "eid" | MetricKey; label: string }[]> = {
  "Non-Voice": [
    { key: "name", label: "Agent Name" }, { key: "eid", label: "EID" }, { key: "chats", label: "Chat Count" }, { key: "missed", label: "Missed Chats" },
    { key: "conversion", label: "Conversion Rate" }, { key: "frt", label: "FRT" }, { key: "aht", label: "AHT" }, { key: "orders", label: "Total Order Count" },
    { key: "cancelled", label: "Cancelled Orders" }, { key: "delivered", label: "Delivered Orders" }, { key: "returnRate", label: "Return Rate" },
    { key: "quality", label: "Average Quality Score" }, { key: "performance", label: "Average Performance" }, { key: "audits", label: "Monthly Audit Count" },
  ],
  "Up-Sell": [
    { key: "name", label: "Agent Name" }, { key: "eid", label: "EID" }, { key: "chats", label: "Chat Count" }, { key: "missed", label: "Missed Chats" },
    { key: "conversion", label: "Conversion Rate" }, { key: "frt", label: "FRT" }, { key: "aht", label: "AHT" }, { key: "orders", label: "Total Order Count" },
    { key: "upsaleAmount", label: "Upsale Amount" }, { key: "approved", label: "Approved Count" }, { key: "basketValue", label: "Basket Value" },
    { key: "quality", label: "Average Quality Score" }, { key: "performance", label: "Average Performance" }, { key: "audits", label: "Monthly Audit Count" },
  ],
  "Push-Sell": [
    { key: "name", label: "Agent Name" }, { key: "eid", label: "EID" }, { key: "chats", label: "Chat Count" }, { key: "missed", label: "Missed Chats" },
    { key: "conversion", label: "Conversion Rate" }, { key: "frt", label: "FRT" }, { key: "aht", label: "AHT" },
  ],
};

/** Basket Value = Upsale Amount / Approved Count; null (shown as N/A) when either is missing or Approved Count is 0. */
export function basketValue(upsaleAmount: number | null | undefined, approvedCount: number | null | undefined): number | null {
  if (upsaleAmount == null || approvedCount == null || !Number.isFinite(upsaleAmount) || !Number.isFinite(approvedCount) || approvedCount === 0) return null;
  return upsaleAmount / approvedCount;
}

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
  if (format === "pct") return `${v.toFixed(1)}%`;
  if (format === "bdt") return `৳${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (format === "duration") return `${Math.floor(v / 60)}m ${Math.round(v % 60)}s`;
  return v.toLocaleString("en-US");
}

/** Why each source has no numbers yet. Shown in the dashboard; nothing is ever replaced with zero. */
export type SourceState = { source: Source; status: "connected" | "unavailable" | "not_configured"; detail: string };
