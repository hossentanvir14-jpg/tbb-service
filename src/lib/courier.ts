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
  /** Always one of the two partners — there is no "unrecognised" outcome. */
  courier: Courier;
  reason: string;
  sources: CourierSource[];
  /** How the place was found: portal area rules, AI web search, the map geocoder, or not at all. */
  via?: "rules" | "ai" | "map" | "none";
  /** Extra place text from the lookup (district, map address) — used for the charge category only. */
  geo?: string;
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
/** True when the normalized address contains `term` as a whole word/phrase. */
export function mentions(normalized: string, term: string) {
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
export const stripRoadNames = (t: string) =>
  t.replace(/[\p{L}\p{M}]+\s*(road|highway|rd|রোড|মহাসড়ক|হাইওয়ে|সড়ক)/gu, " ");

/** Hian sub-area names that contain a district word (e.g. "Rana Bhola" in Turag) — removed before the district check. */
let districtLookalikes: string[] | null = null;
export function hianLookalikes() {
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
    if ([z.en, z.bn, ...z.aliases].some((a) => mentions(t, a)))
      return {
        area: z.bn,
        thana: z.thana,
        courier: "Pathao",
        reason: `${z.bn} এলাকা ${z.thana} থানার আওতাভুক্ত — নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।`,
      };

  for (const z of PATHAO_FIRST)
    if (mentions(t, z.en) || mentions(t, z.bn))
      return { area: z.bn, thana: z.bn, courier: "Pathao", reason: `${z.bn} এলাকায় Pathao Courier সেবা দেয়।` };

  let noRoads = stripRoadNames(t);
  for (const term of hianLookalikes()) if (mentions(noRoads, term)) noRoads = noRoads.split(term).join(" ");
  for (const z of OUTSIDE_DISTRICTS)
    if ([z.en, z.bn, ...z.aliases].some((a) => mentions(noRoads, a)))
      return {
        area: z.bn,
        thana: null,
        courier: "Pathao",
        reason: `${z.bn} জেলা ঢাকা/গাজীপুরের বাইরে — নির্ধারিত ১৯টি থানার কোনোটি নয়, তাই Pathao Courier।`,
      };

  for (const z of HIAN_THANAS)
    if (mentions(t, z.bn) || mentions(t, `${z.bn} থানা`) || z.aliases.some((a) => mentions(t, a)))
      return {
        area: z.bn,
        thana: z.bn,
        courier: "Hian Courier",
        reason: `${z.bn} থানা HIAN Select-এর নির্ধারিত ১৯টি থানার অন্তর্ভুক্ত।`,
      };

  let best: { z: HianThana; s: SubArea; len: number } | null = null;
  for (const z of HIAN_THANAS)
    for (const s of z.subAreas)
      for (const term of [s.bn, s.bn.split(" (")[0] ?? s.bn, ...s.aliases]) {
        const len = normalizeAddress(term).length;
        if (mentions(t, term) && (!best || len > best.len)) best = { z, s, len };
      }
  if (best) {
    const area = best.s.bn.split(" (")[0] ?? best.s.bn;
    return {
      area,
      thana: best.z.bn,
      courier: "Hian Courier",
      reason: `${area} এলাকাটি ${best.z.bn} থানার আওতাভুক্ত, যা HIAN Select সেবা দেয়।${best.s.partial ? " (আংশিক এলাকা — নির্দিষ্ট ঠিকানা যাচাই করে নিন।)" : ""}`,
    };
  }

  for (const z of PATHAO_AREAS)
    if (mentions(t, z.en) || mentions(t, z.bn))
      return { area: z.bn, thana: null, courier: "Pathao", reason: `${z.bn} নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।` };

  if (/(^|\s)tongi($|\s)/.test(t) || address.includes("টঙ্গী"))
    return {
      area: "টঙ্গী",
      thana: "টঙ্গী পূর্ব / টঙ্গী পশ্চিম",
      courier: "Hian Courier",
      reason: "টঙ্গী এলাকা টঙ্গী পূর্ব ও পশ্চিম থানার আওতাভুক্ত — দুটিই HIAN Select-এর।",
    };
  if (/(^|\s)uttara($|\s)/.test(t) || address.includes("উত্তরা"))
    return {
      area: "উত্তরা",
      thana: "উত্তরা পূর্ব / উত্তরা পশ্চিম",
      courier: "Hian Courier",
      reason: "উত্তরা এলাকা উত্তরা পূর্ব ও পশ্চিম থানার আওতাভুক্ত — দুটিই HIAN Select-এর।",
    };
  if (/(^|\s)nikunj[ao]($|\s)/.test(t) || address.includes("নিকুঞ্জ"))
    return {
      area: "নিকুঞ্জ",
      thana: "খিলক্ষেত",
      courier: "Hian Courier",
      reason: "নিকুঞ্জ ১ ও ২ খিলক্ষেত থানার আওতাভুক্ত, যা HIAN Select-এর।",
    };
  return fuzzyHian(t);
}

/** Edit distance, capped — used to accept common typing mistakes in English/Banglish names. */
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

type FuzzyTerm = { term: string; thana: HianThana; area: string };
let fuzzyTerms: FuzzyTerm[] | null = null;
function hianFuzzyTerms() {
  if (fuzzyTerms) return fuzzyTerms;
  const out: FuzzyTerm[] = [];
  const add = (raw: string, thana: HianThana, area: string) => {
    const term = normalizeAddress(raw).replace(/ police station$/, "");
    if (/^[a-z ]+$/.test(term) && term.replace(/ /g, "").length >= 5) out.push({ term, thana, area });
  };
  for (const z of HIAN_THANAS) {
    for (const a of [z.en, ...z.aliases]) add(a, z, z.bn);
    for (const sub of z.subAreas) for (const a of [sub.en, ...sub.aliases]) add(a, z, sub.bn.split(" (")[0] ?? sub.bn);
  }
  // Area names shared by two HIAN thanas (handled as special cases above).
  const pick = (en: string) => HIAN_THANAS.find((z) => z.en.toLowerCase().startsWith(en));
  for (const [term, en, area] of [["uttara", "uttara east", "উত্তরা"], ["tongi", "tongi east", "টঙ্গী"], ["nikunja", "khilkhet", "নিকুঞ্জ"]] as const) {
    const z = pick(en);
    if (z) out.push({ term, thana: z, area });
  }
  return (fuzzyTerms = out);
}

/** Last rule pass: Hian area/thana names written with a small spelling mistake (e.g. "Uttra", "Khilkhet"). */
function fuzzyHian(t: string): Omit<CourierResult, "sources"> | null {
  const words = t.split(" ").filter(Boolean);
  const grams = new Set<string>();
  for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= words.length; i++) grams.add(words.slice(i, i + n).join(" "));
  let best: { f: FuzzyTerm; d: number } | null = null;
  for (const f of hianFuzzyTerms()) {
    const len = f.term.replace(/ /g, "").length;
    const max = len >= 8 ? 2 : 1;
    for (const g of grams) {
      if (g[0] !== f.term[0] || !/^[a-z ]+$/.test(g)) continue;
      const d = editDistance(g.replace(/ /g, ""), f.term.replace(/ /g, ""), max);
      if (d <= max && (!best || d < best.d)) best = { f, d };
    }
  }
  if (!best) return null;
  const { area, thana } = best.f;
  return {
    area,
    thana: thana.bn,
    courier: "Hian Courier",
    reason: `${area} এলাকাটি ${thana.bn} থানার আওতাভুক্ত, যা HIAN Select-এর নির্ধারিত ১৯টি থানার অন্তর্ভুক্ত।`,
  };
}

export const PATHAO_DEFAULT_REASON = "নির্ধারিত ১৯টি HIAN Select থানার কোনোটিতে মেলেনি, তাই Pathao।";

/** Result when no rule names an HIAN Select thana — every address outside the 19 thanas is Pathao. */
export const pathaoDefault = (address: string): Omit<CourierResult, "sources"> => ({
  area: address.replace(/\s+/g, " ").trim(),
  thana: null,
  courier: "Pathao",
  reason: PATHAO_DEFAULT_REASON,
});

/** Always returns HIAN (Hian Courier) or Pathao — rules first, Pathao when no HIAN thana is named. */
export function classifyAddress(address: string): Omit<CourierResult, "sources"> {
  return matchAddress(address) ?? pathaoDefault(address);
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
  /** Recommended courier — always HIAN (Hian Courier) or Pathao. */
  expected: Courier;
  thana: string | null;
  /** Delivery Partner matches the recommendation; null only when the file has no partner column. */
  match: boolean | null;
};

const findColumn = (cols: string[], re: RegExp) => cols.find((c) => re.test(c.replace(/^\uFEFF+/, "").trim()));

/**
 * Checks every order row: the recommended courier comes from the address rules;
 * addresses naming none of the 19 HIAN thanas are Pathao.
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
    const m = classifyAddress(address);
    const expected = m.courier;
    return {
      invoice: invoiceCol ? String(row[invoiceCol] ?? "") : "",
      address,
      partner,
      expected,
      thana: m.thana,
      match: partnerCol ? partnerCourier(partner) === expected : null,
    };
  });
}

/** Name parts of a config entry written as "English | বাংলা | other spelling". */
export function entryNames(entry: string) {
  return entry.split("|").map((x) => x.trim()).filter(Boolean);
}

function isSameThana(name: string, z: HianThana) {
  const n = normalizeAddress(name).replace(/ police station$/, "");
  if (!n) return false;
  return [z.bn, z.en, z.en.replace(/ Police Station$/i, ""), ...z.aliases].some((x) => normalizeAddress(x).replace(/ police station$/, "") === n);
}

/**
 * Applies the admin-managed HIAN Select police station list to a rule result:
 * a thana removed from the list becomes Pathao, and a thana added to the list
 * (one the zone data does not know) becomes HIAN when the address names it.
 */
export function applyHianList<T extends Omit<CourierResult, "sources">>(r: T, text: string, list?: string[]): T {
  if (!list) return r;
  const active = HIAN_THANAS.filter((z) => list.some((e) => entryNames(e).some((n) => isSameThana(n, z))));
  if (r.courier === "Hian Courier") {
    const named = thanasInResult(r);
    if (named.length && !named.some((z) => active.includes(z)))
      return { ...r, courier: "Pathao", reason: `${r.thana ?? r.area} থানা এখন HIAN Select তালিকায় নেই, তাই Pathao।` };
    return r;
  }
  const t = normalizeAddress(text);
  for (const e of list) {
    const names = entryNames(e);
    if (HIAN_THANAS.some((z) => names.some((n) => isSameThana(n, z)))) continue;
    if (names.some((n) => mentions(t, n))) {
      const bn = names[1] ?? names[0] ?? e;
      return { ...r, thana: bn, courier: "Hian Courier", reason: `${bn} থানা HIAN Select-এর তালিকাভুক্ত।` };
    }
  }
  return r;
}
