import defaults from "@/content/referral-campaign.json";

/** Employee Referral Campaign settings (CMS document "referral", falling back to src/content/referral-campaign.json). */
export type ReferralConfig = typeof defaults;
export const DEFAULT_REFERRAL = defaults as ReferralConfig;

export const REFERRAL_STATUSES = ["pending", "interview_scheduled", "selected", "training", "certified", "rejected"] as const;
export type ReferralStatus = typeof REFERRAL_STATUSES[number];
export const STATUS_LABELS: Record<ReferralStatus, string> = {
  pending: "Pending",
  interview_scheduled: "Interview Scheduled",
  selected: "Selected",
  training: "Training in Progress",
  certified: "Certified",
  rejected: "Rejected",
};
export const WEEK_DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

const str = (v: unknown, f: string) => (typeof v === "string" ? v : f);
const list = (v: unknown, f: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : f);
const bool = (v: unknown, f: boolean) => (typeof v === "boolean" ? v : f);

export function normalizeReferral(raw: unknown): ReferralConfig {
  const d = DEFAULT_REFERRAL;
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out = { ...d } as Record<string, unknown>;
  for (const [k, v] of Object.entries(d)) {
    if (typeof v === "string") out[k] = str(r[k], v);
    else if (typeof v === "boolean") out[k] = bool(r[k], v);
    else if (k === "steps") out[k] = Array.isArray(r[k]) ? (r[k] as unknown[]).filter((s): s is { title: string; body: string } => !!s && typeof s === "object" && typeof (s as { title?: unknown }).title === "string" && typeof (s as { body?: unknown }).body === "string") : v;
    else out[k] = list(r[k], v as string[]);
  }
  return out as ReferralConfig;
}

/** Whole taka amount from an editable text value ("৳2,000" → 2000); 0 when not a number. */
export function amount(v: string): number {
  const n = Number(String(v).replace(/[৳,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}
export const taka = (n: number) => `৳${n.toLocaleString("en-US")}`;

export function rules(cfg: Pick<ReferralConfig, "rewardAmount" | "bonusAmount" | "target">) {
  return { reward: amount(cfg.rewardAmount), bonus: amount(cfg.bonusAmount), target: Math.max(1, amount(cfg.target)) };
}

/** Earnings for `count` successful referrals in one calendar month. */
export function monthlyEarnings(count: number, r: { reward: number; bonus: number; target: number }) {
  const n = Math.max(0, Math.floor(count));
  const individual = n * r.reward;
  const bonus = n >= r.target ? r.bonus : 0;
  return { count: n, individual, bonus, total: individual + bonus };
}

/** Rows of the earnings table: 1, 5, target − 1 and target (deduplicated, ascending). */
export function earningsRows(r: { reward: number; bonus: number; target: number }) {
  const counts = [...new Set([1, 5, r.target - 1, r.target].filter((n) => n >= 1 && n <= r.target))].sort((a, b) => a - b);
  return counts.map((n) => monthlyEarnings(n, r));
}

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whether visitors see the campaign today: enabled and within the optional start/end dates (inclusive). */
export function isCampaignLive(cfg: Pick<ReferralConfig, "enabled" | "startDate" | "endDate">, today = dayKey()) {
  if (!cfg.enabled) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(cfg.startDate) && today < cfg.startDate) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(cfg.endDate) && today > cfg.endDate) return false;
  return true;
}

export const POPUP_STORAGE_KEY = "pkg-referral-popup-dismissed";
/** The daily announcement shows once per calendar day until dismissed. */
export function shouldShowPopup(cfg: Pick<ReferralConfig, "enabled" | "startDate" | "endDate" | "showPopup">, dismissedOn: string | null, today = dayKey()) {
  return cfg.showPopup && isCampaignLive(cfg, today) && dismissedOn !== today;
}

/** Bangladeshi mobile number in 01XXXXXXXXX form, or null. Used as the duplicate-candidate key. */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("880")) d = d.slice(2);
  else if (d.startsWith("88")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("1")) d = `0${d}`;
  return /^01[3-9]\d{8}$/.test(d) ? d : null;
}

export type ReferralRecord = {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_lob: string;
  candidate_name: string;
  candidate_phone: string;
  status: ReferralStatus;
  certification_date: string | null;
  reward_amount: number | null;
  payment_status: "unpaid" | "paid";
};

export type MonthlySummary = {
  month: string;
  employeeId: string;
  employeeName: string;
  employeeLob: string;
  successful: number;
  individual: number;
  bonus: number;
  total: number;
  bonusEligible: boolean;
  paid: number;
};

/**
 * Monthly reward per employee: only certified referrals with a certification date count, grouped by
 * the calendar month of that date; a candidate phone number counts once.
 */
export function summarizeReferrals(records: ReferralRecord[], r: { reward: number; bonus: number; target: number }): MonthlySummary[] {
  const seen = new Set<string>();
  const groups = new Map<string, MonthlySummary>();
  const sorted = [...records].sort((a, b) => String(a.certification_date).localeCompare(String(b.certification_date)));
  for (const rec of sorted) {
    if (rec.status !== "certified" || !rec.certification_date) continue;
    const phone = normalizePhone(rec.candidate_phone) ?? rec.candidate_phone;
    if (seen.has(phone)) continue;
    seen.add(phone);
    const month = rec.certification_date.slice(0, 7);
    const id = rec.employee_id.trim().toUpperCase();
    const key = `${month}|${id}`;
    const g = groups.get(key) ?? { month, employeeId: rec.employee_id.trim(), employeeName: rec.employee_name, employeeLob: rec.employee_lob, successful: 0, individual: 0, bonus: 0, total: 0, bonusEligible: false, paid: 0 };
    g.successful += 1;
    g.individual += rec.reward_amount ?? r.reward;
    if (rec.payment_status === "paid") g.paid += 1;
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => {
      const bonusEligible = g.successful >= r.target;
      const bonus = bonusEligible ? r.bonus : 0;
      return { ...g, bonusEligible, bonus, total: g.individual + bonus };
    })
    .sort((a, b) => b.month.localeCompare(a.month) || b.total - a.total);
}
