import defaults from "@/content/delivery-config.json";

import {
  applyHianList,
  checkOrderRows,
  classifyAddress,
  entryNames,
  hianLookalikes,
  isTooVague,
  mentions,
  normalizeAddress,
  OUTSIDE_DISTRICTS,
  PATHAO_AREAS,
  partnerCourier,
  stripRoadNames,
  type BulkRow,
  type CourierResult,
} from "./courier";

/**
 * Official Paikarighor delivery charges. One central config (CMS document
 * "delivery", falling back to src/content/delivery-config.json) feeds the
 * Delivery Partner Check, the bulk check and the Delivery Charges page.
 * The charge category never depends on which courier delivers.
 */

export type ChargeCategory = "inside" | "suburb" | "outside";
export type CategoryInfo = { label: string; short: string; charge: string; time: string; bn: string };
export type DeliveryNotice = { title: string; body: string; listTitle: string; thanas: string[]; link: string };
export type DeliveryConfig = {
  title: string;
  categories: Record<ChargeCategory, CategoryInfo>;
  northAreas: string[];
  southAreas: string[];
  suburbAreas: string[];
  otherNote: string;
  hianThanas: string[];
  /** Delivery time for anything HIAN Select delivers (Pathao keeps the category times). */
  hianTime: string;
  notice: DeliveryNotice;
};

export const DEFAULT_DELIVERY = defaults as DeliveryConfig;
export const CATEGORY_ORDER: ChargeCategory[] = ["inside", "suburb", "outside"];

const strList = (v: unknown, fb: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : fb);
const str = (v: unknown, fb: string) => (typeof v === "string" ? v : fb);

/** Fills any missing or malformed part of a stored config from the official defaults. */
export function normalizeDelivery(raw: unknown): DeliveryConfig {
  const d = DEFAULT_DELIVERY;
  const o = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const cats = (o["categories"] ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const cat = (k: ChargeCategory): CategoryInfo => {
    const c = cats[k] ?? {};
    const f = d.categories[k];
    return { label: str(c["label"], f.label), short: str(c["short"], f.short), charge: str(c["charge"], f.charge), time: str(c["time"], f.time), bn: str(c["bn"], f.bn) };
  };
  const n = (o["notice"] ?? {}) as Record<string, unknown>;
  return {
    title: str(o["title"], d.title),
    categories: { inside: cat("inside"), suburb: cat("suburb"), outside: cat("outside") },
    northAreas: strList(o["northAreas"], d.northAreas),
    southAreas: strList(o["southAreas"], d.southAreas),
    suburbAreas: strList(o["suburbAreas"], d.suburbAreas),
    otherNote: str(o["otherNote"], d.otherNote),
    hianThanas: strList(o["hianThanas"], d.hianThanas),
    hianTime: str(o["hianTime"], d.hianTime).trim() || d.hianTime,
    notice: {
      title: str(n["title"], d.notice.title),
      body: str(n["body"], d.notice.body),
      listTitle: str(n["listTitle"], d.notice.listTitle),
      thanas: strList(n["thanas"], d.notice.thanas),
      link: str(n["link"], d.notice.link),
    },
  };
}

/** "৳70" from a stored "70" (already-prefixed values are kept). */
export const formatCharge = (c: string) => (/^\s*৳/.test(c) ? c.trim() : `৳${c.trim()}`);

export type DeliveryInfo = {
  status: "verified" | "needs_info";
  category: ChargeCategory | null;
  charge: string | null;
  time: string | null;
  categoryLabel: string | null;
  categoryBn: string | null;
  /** Official list entry that decided the category (English name). */
  matched: string | null;
  district: string | null;
  note: string;
};

/** Districts of the listed suburbs (others default to Dhaka). */
const SUBURB_DISTRICT: Record<string, string> = {
  tongi: "Gazipur", gazipur: "Gazipur", konabari: "Gazipur", kaliakair: "Gazipur",
  rupganj: "Narayanganj", purbachal: "Narayanganj", kanchan: "Narayanganj", araihazar: "Narayanganj",
  sonargaon: "Narayanganj", narayanganj: "Narayanganj", siddhirganj: "Narayanganj", bandar: "Narayanganj",
};

const DHAKA_REGION = ["dhaka", "ঢাকা", "gazipur", "গাজীপুর", "narayanganj", "নারায়ণগঞ্জ", "dhaka north city", "dhaka south city"];

function bestEntry(t: string, entries: string[]) {
  let best: { entry: string; len: number } | null = null;
  for (const e of entries)
    for (const n of entryNames(e)) {
      const len = normalizeAddress(n).length;
      if (len && mentions(t, n) && (!best || len > best.len)) best = { entry: e, len };
    }
  return best;
}

const VAGUE_NOTE = "ঠিকানাটি যথেষ্ট নির্দিষ্ট নয় — এলাকা ও থানার নাম সহ পূর্ণ ঠিকানা দিন।";
const UNLISTED_NOTE = "এই এলাকাটি অফিসিয়াল ডেলিভারি চার্জ তালিকায় নেই — চার্জ নিশ্চিত করতে অ্যাডমিনকে জানান।";

const needsInfo = (note: string, district: string | null = null): DeliveryInfo => ({
  status: "needs_info", category: null, charge: null, time: null, categoryLabel: null, categoryBn: null, matched: null, district, note,
});

/**
 * Charge category for a place description (address plus any thana/area/district
 * the courier lookup found). Order: another district → Outside Dhaka;
 * otherwise the longest official suburb / metro list name decides.
 */
export function deliveryFor(text: string, cfg: DeliveryConfig, dhakaPlace = false): DeliveryInfo {
  const done = (category: ChargeCategory, matched: string | null, district: string | null, note: string): DeliveryInfo => {
    const c = cfg.categories[category];
    return { status: "verified", category, charge: formatCharge(c.charge), time: c.time, categoryLabel: c.label, categoryBn: c.bn, matched, district, note };
  };
  if (!text.trim() || isTooVague(text)) return needsInfo(VAGUE_NOTE);

  let t = stripRoadNames(normalizeAddress(text));
  for (const term of hianLookalikes()) if (mentions(t, term)) t = t.split(term).join(" ");

  // A named district outside Dhaka / Gazipur / Narayanganj (unless that district is itself a listed suburb).
  const suburbNames = cfg.suburbAreas.flatMap(entryNames).map(normalizeAddress);
  for (const d of OUTSIDE_DISTRICTS) {
    const names = [d.en, d.bn, ...d.aliases];
    if (names.some((n) => suburbNames.includes(normalizeAddress(n)))) continue;
    if (names.some((n) => mentions(t, n))) return done("outside", d.en, d.en, `${d.bn} জেলা ঢাকা মেট্রো ও সাবার্ব তালিকার বাইরে।`);
  }

  const sub = bestEntry(t, cfg.suburbAreas);
  const metro = bestEntry(t, [...cfg.northAreas, ...cfg.southAreas]);
  if (sub && (!metro || sub.len >= metro.len)) {
    const name = entryNames(sub.entry)[0] ?? sub.entry;
    const district = /gazipur|গাজীপুর/i.test(t) ? "Gazipur" : /narayanganj|নারায়ণগঞ্জ/i.test(t) ? "Narayanganj" : SUBURB_DISTRICT[name.toLowerCase()] ?? "Dhaka";
    return done("suburb", name, district, `${name} ঢাকার সাব এরিয়া তালিকার অন্তর্ভুক্ত।`);
  }
  if (metro) {
    const name = entryNames(metro.entry)[0] ?? metro.entry;
    return done("inside", name, "Dhaka", `${name} ঢাকা মেট্রো সিটি তালিকার অন্তর্ভুক্ত।`);
  }
  if (dhakaPlace || DHAKA_REGION.some((w) => mentions(t, w)) || PATHAO_AREAS.some((a) => mentions(t, a.en) || mentions(t, a.bn)))
    return needsInfo(UNLISTED_NOTE, "Dhaka");
  return needsInfo(VAGUE_NOTE);
}

/** Place text for the charge check: the typed address plus what the courier rules/lookup found. */
export const placeText = (address: string, r: Pick<CourierResult, "area" | "thana" | "geo">) =>
  [address, r.area, r.thana ?? "", r.geo ?? ""].join(", ");

/** Charge for a courier result: HIAN Select thanas and named Dhaka thanas are known Dhaka-region places. */
export const deliveryForResult = (address: string, r: Pick<CourierResult, "area" | "thana" | "geo" | "courier">, cfg: DeliveryConfig): DeliveryInfo => {
  const hian = r.courier === "Hian Courier";
  const d = deliveryFor(placeText(address, r), cfg, hian || (r.thana !== null && !r.geo));
  // HIAN Select always delivers within its own maximum time; Pathao keeps the category time.
  return hian ? { ...d, time: cfg.hianTime } : d;
};

export type DeliveryResult = CourierResult & { delivery: DeliveryInfo };

/** Instant rules-only check (no AI) — used by the Delivery Charges page lookup. */
export function quickDeliveryCheck(address: string, cfg: DeliveryConfig): Omit<DeliveryResult, "sources"> & { known: boolean } {
  const base = classifyAddress(address);
  const r = applyHianList(base, address, cfg.hianThanas);
  const delivery = deliveryForResult(address, r, cfg);
  return { ...r, delivery, known: delivery.status === "verified" || r.courier === "Hian Courier" };
}

export type DeliveryRow = BulkRow & { charge: string | null; time: string | null; category: ChargeCategory | null };

/** Bulk order check with the same central config: courier and charge per row. */
export function checkDeliveryRows(rows: Record<string, unknown>[], cfg: DeliveryConfig): DeliveryRow[] | null {
  const base = checkOrderRows(rows);
  if (!base) return null;
  return base.map((row) => {
    const c = classifyAddress(row.address);
    const r = applyHianList(c, row.address, cfg.hianThanas);
    const d = deliveryForResult(row.address, r, cfg);
    const expected = r.courier;
    return {
      ...row,
      expected,
      thana: r.thana,
      match: row.match === null ? null : partnerCourier(row.partner) === expected,
      charge: d.charge,
      time: d.time,
      category: d.category,
    };
  });
}
