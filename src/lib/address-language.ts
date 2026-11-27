import Sanscript from "@indic-transliteration/sanscript";
import { BANGLADESH_LOCALITIES } from "@/lib/bangladesh-localities";
import { ADMIN_AREA_PAIRS } from "@/lib/bangladesh-admin";

/** Conservative English vocabulary: never infer missing administrative locations. */

export const DISTRICT_PAIRS = `Bagerhat|বাগেরহাট
Bandarban|বান্দরবান
Barguna|বরগুনা
Barishal|বরিশাল
Bhola|ভোলা
Bogura|বগুড়া
Brahmanbaria|ব্রাহ্মণবাড়িয়া
Chandpur|চাঁদপুর
Chapainawabganj|চাঁপাইনবাবগঞ্জ
Chattogram|চট্টগ্রাম
Chuadanga|চুয়াডাঙ্গা
Cox's Bazar|কক্সবাজার
Cumilla|কুমিল্লা
Dhaka|ঢাকা
Dinajpur|দিনাজপুর
Faridpur|ফরিদপুর
Feni|ফেনী
Gaibandha|গাইবান্ধা
Gazipur|গাজীপুর
Gopalganj|গোপালগঞ্জ
Habiganj|হবিগঞ্জ
Jamalpur|জামালপুর
Jashore|যশোর
Jhalokati|ঝালকাঠি
Jhenaidah|ঝিনাইদহ
Joypurhat|জয়পুরহাট
Khagrachhari|খাগড়াছড়ি
Khulna|খুলনা
Kishoreganj|কিশোরগঞ্জ
Kurigram|কুড়িগ্রাম
Kushtia|কুষ্টিয়া
Lakshmipur|লক্ষ্মীপুর
Lalmonirhat|লালমনিরহাট
Madaripur|মাদারীপুর
Magura|মাগুরা
Manikganj|মানিকগঞ্জ
Meherpur|মেহেরপুর
Moulvibazar|মৌলভীবাজার
Munshiganj|মুন্সীগঞ্জ
Mymensingh|ময়মনসিংহ
Naogaon|নওগাঁ
Narail|নড়াইল
Narayanganj|নারায়ণগঞ্জ
Narsingdi|নরসিংদী
Natore|নাটোর
Netrokona|নেত্রকোনা
Nilphamari|নীলফামারী
Noakhali|নোয়াখালী
Pabna|পাবনা
Panchagarh|পঞ্চগড়
Patuakhali|পটুয়াখালী
Pirojpur|পিরোজপুর
Rajbari|রাজবাড়ী
Rajshahi|রাজশাহী
Rangamati|রাঙ্গামাটি
Rangpur|রংপুর
Satkhira|সাতক্ষীরা
Shariatpur|শরীয়তপুর
Sherpur|শেরপুর
Sirajganj|সিরাজগঞ্জ
Sunamganj|সুনামগঞ্জ
Sylhet|সিলেট
Tangail|টাঙ্গাইল
Thakurgaon|ঠাকুরগাঁও`.split("\n").map((line) => line.split("|"));

const VOCABULARY = `House|বাড়ি|বাড়ি|বাসা
Flat|ফ্ল্যাট
Road|রোড|সড়ক
Lane|লেন
Holding|হোল্ডিং
Village|গ্রাম
Area|এলাকা
Para|পাড়া|পাড়া
Mohalla|মহল্লা
Post Office|ডাকঘর|পোস্ট অফিস
Thana|থানা
Upazila|উপজেলা
District|জেলা
Division|বিভাগ
Mirpur|মিরপুর
Pallabi|পল্লবী
Sonargaon|সোনারগাঁও
Sadar|সদর|sador
Bangladesh|বাংলাদেশ
Uttara|উত্তরা
Dhanmondi|ধানমন্ডি
Gulshan|গুলশান
Banani|বনানী
Mohammadpur|মোহাম্মদপুর
Savar|সাভার
Ashulia|আশুলিয়া
Keraniganj|কেরানীগঞ্জ
Tongi|টঙ্গী
Daulatkhan|দৌলতখান
Ghior|ঘিওর
Kalibari|কালীবাড়ি
Uttar|উত্তর
Dakshin|দক্ষিণ
Purba|পূর্ব
Paschim|পশ্চিম
Mosque|মসজিদ
Jame Mosque|জামে মসজিদ
Bazar|বাজার
Market|মার্কেট
Primary School|প্রাথমিক বিদ্যালয়
School|স্কুল|বিদ্যালয়
College|কলেজ
Madrasa|মাদ্রাসা|মাদরাসা
Bank|ব্যাংক|ব্যাঙ্ক
Bridge|ব্রিজ|সেতু
Office|অফিস
Pharmacy|ফার্মেসি|ফার্মেসী
Union|ইউনিয়ন
Hospital|হাসপাতাল
Bus Stand|বাস স্ট্যান্ড|বাসস্ট্যান্ড
Fire Service|ফায়ার সার্ভিস|ফায়ার সার্ভিস
Building|ভবন|বিল্ডিং
Near|কাছে|নিকটে
In Front Of|সামনে
Behind|পেছনে|পিছনে
Beside|পাশে
Opposite|বিপরীতে
Mor|মোড়|মোড়
Will Collect The Product From Here|থেকেই প্রোডাক্ট নিবে
Will Collect The Product From|থেকে পণ্য নিবে
Please Call|ফোন করুন
Gate|গেট
Floor|তলা
Block|ব্লক
Sector|সেক্টর`.split("\n").map((line) => line.split("|"));

const ALIASES = `Barisal|Barishal
Bogra|Bogura
Chittagong|Chattogram
Comilla|Cumilla
Jessore|Jashore
Chapai Nawabganj|Chapainawabganj
Coxsbazar|Cox's Bazar
Narayangonj|Narayanganj
Munshigonj|Munshiganj
Munsigonj|Munshiganj
Jela|District
Zela|District
Zilla|District
Jilla|District
Zila|District
Jila|District
Thana Name|Thana
Upozila|Upazila
Upojela|Upazila
Upazilla|Upazila
Bibhag|Division
Bivag|Division
Gram|Village
Gaon|Village
Dakghor|Post Office
Dakghar|Post Office
Uniyon|Union
Mosjid|Mosque`.split("\n").map((line) => line.split("|"));

/** Latin words the address vocabulary already understands (never spelling-flagged). */
export const ADDRESS_VOCABULARY_WORDS: readonly string[] = [...VOCABULARY, ...ALIASES].flatMap((row) => row.filter((v) => !/[\u0980-\u09FF]/u.test(v)));
/** Old/English place spellings with their official spelling (e.g. Chittagong → Chattogram). */
export const LEGACY_PLACE_ALIASES: readonly (readonly [string, string])[] = ALIASES
  .filter(([alias, canonical]) => alias && canonical && [...DISTRICT_PAIRS, ...BANGLADESH_LOCALITIES].some(([english]) => english === canonical))
  .map(([alias = "", canonical = ""]) => [alias, canonical] as const);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function normalizeAddressDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)));
}

/** Translate known words/phrases; the caller flags unknown phonetic spellings. */
export function addressToEnglish(input: string): string {
  const text = moveDirectionalWords(normalizeAddressDigits(input.normalize("NFC")));
  return text.replace(REPLACER, (match) => TARGETS.get(match.toLowerCase()) ?? match);
}

const { REPLACER, TARGETS } = (() => {
  const replacements: [string, string][] = [];
  for (const [english, ...variants] of [...BANGLADESH_LOCALITIES, ...DISTRICT_PAIRS, ...ADMIN_AREA_PAIRS, ...VOCABULARY]) {
    if (!english) continue;
    for (const variant of variants) if (/[\u0980-\u09FF]/u.test(variant)) replacements.push([variant, english]);
  }
  for (const [alias, canonical] of ALIASES) if (alias && canonical) replacements.push([alias, canonical]);
  // One pass: a named market/union must never be partly translated again.
  const ordered = replacements.sort((a, b) => b[0].length - a[0].length);
  // First listed spelling wins: reviewed localities, then districts, upazilas, vocabulary.
  const targets = new Map<string, string>();
  for (const [from, to] of ordered) if (!targets.has(from.normalize("NFC").toLowerCase())) targets.set(from.normalize("NFC").toLowerCase(), to);
  const pattern = [...new Set(ordered.map(([from]) => escape(from.normalize("NFC"))))].join("|");
  return { TARGETS: targets, REPLACER: new RegExp(`(?<![\\p{L}\\p{M}])(?:${pattern})(?![\\p{L}\\p{M}])`, "giu") };
})();

/** Bangla/Banglish postpositions follow the landmark ("ব্যাংকের পাশে"); English puts
 * them first ("Near … Bank"). Longest phrases first so পিছনে never becomes Beside. */
const DIRECTIONS: [string, string][] = [
  ["উত্তর পাশে|uttor pashe|uttor pase", "North Side Of"],
  ["দক্ষিণ পাশে|dokkhin pashe|dakshin pashe", "South Side Of"],
  ["পূর্ব পাশে|purbo pashe|purba pashe", "East Side Of"],
  ["পশ্চিম পাশে|poschim pashe|paschim pashe", "West Side Of"],
  ["বিপরীত পাশে|বিপরীতে|biporit pashe|biporite|biporit", "Opposite"],
  ["ঠিক পাশে|একদম পাশে|thik pashe|ekdom pashe", "Beside"],
  ["পিছনে|পেছনে|পিছে|pichone|pechone|pichhone|pisone|pechhone", "Behind"],
  ["সামনে|samne|shamne|samnay|shamney", "In Front Of"],
  ["সংলগ্ন|songlogno|shonglogno", "Adjacent To"],
  ["পাশে|কাছে|নিকটে|pashe|pase|pashei|kache|kase|kachei", "Near"],
];
const DIRECTION_RE = new RegExp(`(?<![\\p{L}\\p{M}])(${DIRECTIONS.map(([v]) => v).join("|")})(?![\\p{L}\\p{M}])`, "iu");
const DIRECTION_OF = new Map(DIRECTIONS.flatMap(([v, en]) => v.split("|").map((w) => [w.toLowerCase(), en] as const)));
const ENGLISH_NOUNS = /(bank|school|mosque|masjid|mosjid|market|bazar|hospital|bridge|madrasa|college|office|pump|mor|more|stand|tower|mandir|clinic|pharmacy|store|shop|house|bari)er$/i;

function stripPossessive(phrase: string): string {
  const p = phrase.replace(/[\s-]+(?:এর|er|r)$/iu, "");
  if (p !== phrase) return p;
  return p
    .replace(/য়ের$/u, "য়")
    .replace(/(\p{L})ের$/u, "$1")
    .replace(/এর$/u, "")
    .replace(/([\u09BE-\u09CC])র$/u, "$1")
    .replace(ENGLISH_NOUNS, "$1");
}

export function moveDirectionalWords(text: string): string {
  return text.split(/([,;।\n]+)/).map((part) => {
    const m = part.match(DIRECTION_RE);
    if (!m?.[1] || m.index === undefined) return part;
    const before = part.slice(0, m.index).trim();
    if (!before) return part;
    const after = part.slice(m.index + m[1].length).trim();
    const lead = part.match(/^\s*/)?.[0] ?? "";
    return `${lead}${DIRECTION_OF.get(m[1].toLowerCase())} ${stripPossessive(before)}${after ? ` ${after}` : ""}`;
  }).join("");
}

/** Script conversion only, not a claim to know an unfamiliar name or instruction's meaning. */
export function transliterateUnknownAddressText(input: string): { text: string; uncertain: string[] } {
  const uncertain: string[] = [];
  // Apply the locality dictionary here too, so direct callers cannot bypass it.
  const text = addressToEnglish(input).replace(/[\u0980-\u09FF]+/gu, (word) => {
    const latin = transliterateBanglaWord(word);
    uncertain.push(titleAddress(latin));
    return latin;
  });
  return { text, uncertain: [...new Set(uncertain)] };
}

const CONSONANT = /[\u0995-\u09B9\u09DC-\u09DF]/u;
const VOWEL_SIGN = /[\u09BE-\u09CC\u09D7]/u;
const INDEPENDENT_VOWEL = /[\u0985-\u0994]/u;

/**
 * Bengali (not Sanskrit) phonetics: the inherent vowel is "o", it is dropped at
 * the end of a word and in common medial positions (কলকাতা → Kolkata, তালতলা →
 * Taltola, ডুমনী → Dumni), and locality suffixes attach directly (Komol-pur).
 */
export function transliterateBanglaWord(word: string): string {
  // Bengali য sounds like "j" and য় like "y"; Sanscript reads both as Sanskrit "ya".
  const prepared = word.normalize("NFD").replace(/(?<!্)য(?!\u09BC)/gu, "জ").replace(/য\u09BC/gu, "য").replace(/অ/g, "ও").replace(/([\u0995-\u09B9\u09DC-\u09DF]\u09BC?)(?=(?:পুর|নগর|গঞ্জ)$)/u, "$1্");
  const chars = [...prepared];
  // Group into consonant units (consonant + optional nukta) and other characters.
  const units: { c: string; consonant: boolean }[] = [];
  for (const ch of chars) {
    if (ch === "\u09BC" && units.length) units[units.length - 1]!.c += ch;
    else units.push({ c: ch, consonant: CONSONANT.test(ch) });
  }
  const inherent = (i: number) => {
    const u = units[i];
    const next = units[i + 1];
    return !!u?.consonant && !(next && (next.c === "্" || VOWEL_SIGN.test(next.c)));
  };
  let out = "";
  let prevDeleted = false;
  units.forEach((u, i) => {
    out += u.c;
    if (!inherent(i)) {
      if (u.consonant) prevDeleted = false;
      if (u.c === "্") prevDeleted = true;
      return;
    }
    const next = units[i + 1];
    const prev = units[i - 1];
    let drop: boolean;
    if (i === 0) drop = false;
    else if (!next) drop = true;
    else if (!next.consonant) drop = false;
    else if (prevDeleted) drop = false;
    else if (units[i + 2] && VOWEL_SIGN.test(units[i + 2]!.c)) drop = true;
    else drop = !!prev && (VOWEL_SIGN.test(prev.c) || INDEPENDENT_VOWEL.test(prev.c)) && inherent(i + 1);
    out += drop ? "্" : "ো";
    prevDeleted = drop;
  });
  return Sanscript.t(out.normalize("NFC"), "bengali", "iast")
    .replace(/ṅg/g, "ng").replace(/[ṅṃ]/g, "ng")
    .replace(/[śṣ]/g, "sh")
    .replace(/v/g, "b")
    .replace(/c/g, "ch")
    .replace(/au/g, "ou")
    .normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/iya$/, "ia")
    .replace(/gonj$/, "ganj")
    .toLowerCase();
}

export function titleAddress(text: string): string {
  const abbreviations = new Set(["PO", "PS", "RD", "H", "R", "PLC", "BD", "DC"]);
  return text.replace(/[A-Za-z]+/g, (word) => abbreviations.has(word.toUpperCase()) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}