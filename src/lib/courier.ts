import zones from "@/content/courier-zones.json";

/**
 * Delivery Courier Check — decides Hian Courier vs Pathao for an address.
 * Zone data (19 Hian thanas with their areas, and known Pathao areas) lives in
 * src/content/courier-zones.json; this file only holds the matching rules.
 */

export type Courier = "Hian Courier" | "Pathao";
export type SubArea = { en: string; bn: string; partial: boolean; aliases: string[] };
export type HianThana = { en: string; bn: string; aliases: string[]; subAreas: SubArea[] };
export type Place = { en: string; bn: string };
export type CourierSource = { title: string; url: string };
export type CourierResult = {
  area: string;
  thana: string | null;
  courier: Courier | null;
  reason: string;
  sources: CourierSource[];
};

export const HIAN_THANAS = zones.hianThanas as HianThana[];
export const PATHAO_AREAS = zones.pathaoAreas as Place[];
/** Districts other than Dhaka and Gazipur — the 19 Hian thanas lie only inside those two. */
export const OUTSIDE_DISTRICTS = zones.outsideDistricts as (Place & { aliases: string[] })[];

/** Areas outside Dhaka city that Pathao serves even though they look nearby. */
const PATHAO_FIRST: Place[] = [
  { en: "Ashulia", bn: "আশুলিয়া" },
  { en: "Savar", bn: "সাভার" },
];

/**
 * Localities whose thana is fixed and outside the 19 Hian thanas — checked before
 * the Hian lists because maps often place them in a neighbouring Hian thana
 * (Agargaon is under Sher-e-Bangla Nagar, not Kafrul).
 */
const PATHAO_LOCALITIES: (Place & { thana: string; aliases: string[] })[] = [
  { en: "Agargaon", bn: "আগারগাঁও", thana: "শেরেবাংলা নগর", aliases: ["agargao", "agargaw", "agargoan", "agar gaon", "আগারগাও", "আগারগাঁ"] },
  {
    en: "Sher-e-Bangla Nagar",
    bn: "শেরেবাংলা নগর",
    thana: "শেরেবাংলা নগর",
    aliases: ["sher e bangla nagar", "sher e bangla", "shere bangla nagar", "sherebangla nagar", "শের-ই-বাংলা নগর", "শেরে বাংলা নগর"],
  },
];

export function normalizeAddress(s: string) {
  return s
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[,/\\#@()[\]_:;.'"\-।]+/g, " ")
    .replace(/\bsec\b/g, "sector")
    .replace(/\brd\b/g, "road")
    .replace(/\bps\b/g, "police station")
    .replace(/\bthana\b/g, "police station")
    .replace(/\s+/g, " ")
    .trim();
}

const patternCache = new Map<string, RegExp | null>();
function termPattern(term: string) {
  const t = normalizeAddress(term);
  if (!t) return null;
  const body = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*");
  return new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${body}($|[^\\p{L}\\p{M}\\p{N}])`, "u");
}
function has(normalized: string, term: string) {
  let p = patternCache.get(term);
  if (p === undefined) {
    p = termPattern(term);
    patternCache.set(term, p);
  }
  return p ? p.test(normalized) : false;
}

/** Words that name only a city/country, never a thana — an address made only of these can't be placed. */
const GENERIC_WORDS = new Set([
  "dhaka", "ঢাকা", "bangladesh", "বাংলাদেশ", "city", "সিটি", "district", "জেলা", "division", "বিভাগ",
  "sadar", "সদর", "town", "শহর", "metropolitan", "মহানগর",
]);

/** True when the address names only Dhaka / Bangladesh (or a postcode) and no area or thana. */
export function isTooVague(address: string) {
  const words = normalizeAddress(address).split(" ").filter(Boolean);
  return words.every((w) => GENERIC_WORDS.has(w) || /^[0-9০-৯]+$/.test(w));
}

/** Removes "<district> road/highway" phrases — e.g. Dhaka–Mymensingh Highway runs through Uttara. */
const stripRoadNames = (t: string) =>
  t.replace(/[\p{L}\p{M}]+\s*(road|highway|rd|রোড|মহাসড়ক|হাইওয়ে|সড়ক)/gu, " ");

/** Hian sub-area names that contain a district word (e.g. "Rana Bhola" in Turag) — removed before the district check. */
let districtLookalikes: string[] | null = null;
function hianLookalikes() {
  if (districtLookalikes) return districtLookalikes;
  const words = new Set(OUTSIDE_DISTRICTS.flatMap((d) => [d.en, d.bn, ...d.aliases].map(normalizeAddress)));
  districtLookalikes = HIAN_THANAS.flatMap((z) => z.subAreas.flatMap((s) => [s.en, s.bn, ...s.aliases]))
    .map(normalizeAddress)
    .filter((term) => term.includes(" ") && term.split(" ").some((w) => words.has(w)));
  return districtLookalikes;
}

/** Instant rule-based check. Returns null when the address matches no known area. */
export function matchAddress(address: string): Omit<CourierResult, "sources"> | null {
  const t = normalizeAddress(address);
  if (!t || isTooVague(address)) return null;

  for (const z of PATHAO_LOCALITIES)
    if ([z.en, z.bn, ...z.aliases].some((a) => has(t, a)))
      return {
        area: z.bn,
        thana: z.thana,
        courier: "Pathao",
        reason: `${z.bn} এলাকা ${z.thana} থানার আওতাভুক্ত — নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।`,
      };

  for (const z of PATHAO_FIRST)
    if (has(t, z.en) || has(t, z.bn))
      return { area: z.bn, thana: z.bn, courier: "Pathao", reason: `${z.bn} এলাকায় Pathao Courier সেবা দেয়।` };

  let noRoads = stripRoadNames(t);
  for (const term of hianLookalikes()) if (has(noRoads, term)) noRoads = noRoads.split(term).join(" ");
  for (const z of OUTSIDE_DISTRICTS)
    if ([z.en, z.bn, ...z.aliases].some((a) => has(noRoads, a)))
      return {
        area: z.bn,
        thana: null,
        courier: "Pathao",
        reason: `${z.bn} জেলা ঢাকা/গাজীপুরের বাইরে — নির্ধারিত ১৯টি থানার কোনোটি নয়, তাই Pathao Courier।`,
      };

  for (const z of HIAN_THANAS)
    if (has(t, z.bn) || has(t, `${z.bn} থানা`) || z.aliases.some((a) => has(t, a)))
      return {
        area: z.bn,
        thana: z.bn,
        courier: "Hian Courier",
        reason: `${z.bn} থানা হিয়ান কুরিয়ারের নির্ধারিত ১৯টি থানার অন্তর্ভুক্ত।`,
      };

  let best: { z: HianThana; s: SubArea; len: number } | null = null;
  for (const z of HIAN_THANAS)
    for (const s of z.subAreas)
      for (const term of [s.bn, s.bn.split(" (")[0] ?? s.bn, ...s.aliases]) {
        const len = normalizeAddress(term).length;
        if (has(t, term) && (!best || len > best.len)) best = { z, s, len };
      }
  if (best) {
    const area = best.s.bn.split(" (")[0] ?? best.s.bn;
    return {
      area,
      thana: best.z.bn,
      courier: "Hian Courier",
      reason: `${area} এলাকাটি ${best.z.bn} থানার আওতাভুক্ত, যা হিয়ান কুরিয়ার সেবা দেয়।${best.s.partial ? " (আংশিক এলাকা — নির্দিষ্ট ঠিকানা যাচাই করে নিন।)" : ""}`,
    };
  }

  for (const z of PATHAO_AREAS)
    if (has(t, z.en) || has(t, z.bn))
      return { area: z.bn, thana: null, courier: "Pathao", reason: `${z.bn} নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।` };

  if (/(^|\s)tongi($|\s)/.test(t) || address.includes("টঙ্গী"))
    return {
      area: "টঙ্গী",
      thana: "টঙ্গী পূর্ব / টঙ্গী পশ্চিম",
      courier: "Hian Courier",
      reason: "টঙ্গী এলাকা টঙ্গী পূর্ব ও পশ্চিম থানার আওতাভুক্ত — দুটিই হিয়ান কুরিয়ারের।",
    };
  if (/(^|\s)uttara($|\s)/.test(t) || address.includes("উত্তরা"))
    return {
      area: "উত্তরা",
      thana: "উত্তরা পূর্ব / উত্তরা পশ্চিম",
      courier: "Hian Courier",
      reason: "উত্তরা এলাকা উত্তরা পূর্ব ও পশ্চিম থানার আওতাভুক্ত — দুটিই হিয়ান কুরিয়ারের।",
    };
  if (/(^|\s)nikunj[ao]($|\s)/.test(t) || address.includes("নিকুঞ্জ"))
    return {
      area: "নিকুঞ্জ",
      thana: "খিলক্ষেত",
      courier: "Hian Courier",
      reason: "নিকুঞ্জ ১ ও ২ খিলক্ষেত থানার আওতাভুক্ত, যা হিয়ান কুরিয়ারের।",
    };
  return null;
}

/** Hian thanas named in a result, for the "এলাকাসমূহ" explanation box. */
export function thanasInResult(r: Pick<CourierResult, "area" | "thana">) {
  const t = `${r.thana ?? ""} ${r.area ?? ""}`.toLowerCase();
  return HIAN_THANAS.filter(
    (z) => t.includes(z.bn) || t.includes(z.en.toLowerCase().replace(" police station", "")),
  );
}

export function findHianThana(name: string) {
  const n = name.trim().toLowerCase();
  if (!n) return undefined;
  return HIAN_THANAS.find((z) => z.en.toLowerCase() === n || z.bn === name.trim());
}

/** Courier written in an order's Delivery Partner column. */
export function partnerCourier(partner: string): Courier | null {
  if (/hian|হিয়ান/i.test(partner)) return "Hian Courier";
  if (/pathao|পাঠাও/i.test(partner)) return "Pathao";
  return null;
}

export type BulkRow = {
  invoice: string;
  address: string;
  /** Empty when the file has no Delivery Partner column. */
  partner: string;
  /** Recommended courier; null = address not recognised, needs verification. */
  expected: Courier | null;
  thana: string | null;
  /** Delivery Partner matches the recommendation; null when unrecognised or no partner column. */
  match: boolean | null;
};

const findColumn = (cols: string[], re: RegExp) => cols.find((c) => re.test(c.replace(/^\uFEFF+/, "").trim()));

/**
 * Checks every order row: the recommended courier comes from the address rules;
 * addresses the rules can't place are flagged for verification (never guessed).
 * When a Delivery Partner column exists it is compared with the recommendation.
 * Returns null when no Customer Address column is found.
 */
export function checkOrderRows(rows: Record<string, unknown>[]): BulkRow[] | null {
  const cols = Object.keys(rows[0] ?? {});
  const addrCol = findColumn(cols, /^customer\s*address$|^address$|ঠিকানা/i);
  if (!addrCol) return null;
  const partnerCol = findColumn(cols, /^delivery\s*partner$|^courier$/i);
  const invoiceCol = findColumn(cols, /^invoice$/i);
  return rows.map((row) => {
    const address = String(row[addrCol] ?? "").replace(/\s+/g, " ").trim();
    const partner = partnerCol ? String(row[partnerCol] ?? "").trim() : "";
    const m = address ? matchAddress(address) : null;
    const expected = m?.courier ?? null;
    return {
      invoice: invoiceCol ? String(row[invoiceCol] ?? "") : "",
      address,
      partner,
      expected,
      thana: m?.thana ?? null,
      match: expected && partnerCol ? partnerCourier(partner) === expected : null,
    };
  });
}
