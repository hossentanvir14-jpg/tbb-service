import { addressToEnglish, normalizeAddressDigits, titleAddress, transliterateUnknownAddressText } from "@/lib/address-language";

/**
 * Customer delivery instructions are not address parts. Pieces of an address that
 * contain an instruction (a request verb such as দিবেন / diben / call) are taken out
 * and translated into a natural English "Additional Note". Place names stay in the address.
 */

const L = String.raw`[\p{L}\p{M}]`;
/** Whole-word alternation that also works for Bangla (no \b in Bangla script). */
const w = (alts: string) => String.raw`(?<!${L})(?:${alts})(?!${L})`;
const re = (src: string) => new RegExp(src, "iu");

const DELIVER_VERB = "দিবেন|দেবেন|দিয়েন|দিয়েন|দিয়ো|দিও|দিবা|দিবে|দেবে|দিয়ে যাবেন|দিয়ে যাবেন|পাঠাবেন|পাঠিয়ে দিবেন|পৌঁছে দিবেন|ডেলিভারি দিবেন|ডেলিভারি করবেন|diben|deben|dien|diyen|dio|diyo|dibe|debe|diba|pathaben|pathiye diben|delivery diben|delivery korben|deliver|send";
const CALL_WORD = "ফোন|কল|phone|fone|fon|call";
const CALL_VERB = "দিবেন|দেবেন|দিয়েন|দিয়েন|দিও|করবেন|করুন|দিবা|কইরেন|diben|deben|dien|diyen|dio|korben|korun|koiren|diba";
const OTHER_VERB = "করবেন|korben|যাবেন|আসবেন|নিবেন|নিবে|নেবেন|নেবে|রাখবেন|রেখে|পেলে|থাকলে|jaben|asben|ashben|niben|nibe|neben|nebe|rakhben|rekhe|pele|thakle|please|urgent";

const INSTRUCTION = re(w([DELIVER_VERB, CALL_WORD, OTHER_VERB, "ডেলিভারি|delivery|জরুরি|জরুরী"].join("|")));
/** Pieces that clearly name a place even when a call/phone word appears (e.g. "Phone Market"). */
const PLACE_ONLY = re(w("market|মার্কেট|plaza|tower|road|রোড|house|বাড়ি|বাসা নং"));

const RULES: { re: RegExp; note: (m: RegExpMatchArray) => string }[] = [
  {
    re: re(String.raw`${w("বাসায়|বাসায়|বাসাতে|বাড়িতে|বাড়িতে|basay|bashay|basai|basae|barite|bari te|home")}\s*${w("না|na|not")}\s*${w("পেলে|থাকলে|pele|thakle|found")}(?:\s*${w(CALL_WORD)})?(?:\s*${w(CALL_VERB)})?`),
    note: () => "Please Call If Not Found at Home",
  },
  {
    re: re(String.raw`${w("আসার|আসবার|যাওয়ার|যাওয়ার|asar|ashar|jawar|jaowar|arriving|coming")}\s*${w("আগে|age|before")}(?:\s*${w("একটু|ektu")})?(?:\s*${w(CALL_WORD)})(?:\s*${w(CALL_VERB)})?`),
    note: () => "Please Call Before Arriving",
  },
  {
    re: re(String.raw`${w(CALL_WORD)}\s*${w("করে|দিয়ে|দিয়ে|দিয়া|kore|diye|diya|dia")}\s*${w("যাবেন|আসবেন|দিবেন|দেবেন|jaben|asben|ashben|diben|deben")}|${w("call|phone")}\s+${w("before|first")}(?:\s+${w("delivery|delivering|coming|arriving")})?`),
    note: () => "Please Call Before Delivery",
  },
  { re: re(String.raw`${w(CALL_WORD)}\s*${w(CALL_VERB)}|${w("please call|call me")}`), note: () => "Please Call" },
  {
    re: re(String.raw`(.*?)\s*${w("থেকেই|থেকে|thekei|theke|from")}\s*(?:${w("প্রোডাক্ট|পণ্য|পার্সেল|মাল|product|parcel")}\s*)?${w("নিবে|নিবেন|নেবে|নেবেন|নিয়ে নিবে|nibe|niben|nebe|neben|collect")}`),
    note: (m) => {
      const place = m[1]?.trim() ? titleAddress(transliterateUnknownAddressText(m[1]).text.trim()) : "";
      return place ? `Customer Will Collect the Product from ${place}` : "Customer Will Collect the Product";
    },
  },
  {
    re: re(String.raw`${w("দারোয়ানের|দারোয়ানের|দারোয়ান|দারোয়ান|গার্ডের|গার্ড|সিকিউরিটির|darwaner|daroyaner|darwan|daroyan|guard|security")}.*?${w("রেখে|রাখবেন|দিবেন|দেবেন|rekhe|rakhben|diben|deben|leave")}(?:\s*${w("যাবেন|দিবেন|jaben|diben")})?`),
    note: () => "Please Leave the Product with the Guard",
  },
];

const DAY: [string, string][] = [
  ["আগামীকাল|আগামী কাল|কালকে|কাল|agamikal|agami kal|kalke|kal|tomorrow", "Tomorrow"],
  ["পরশু|porshu|porsu|poshu", "the Day After Tomorrow"],
  ["আজকেই|আজকে|আজই|আজ|ajkei|ajke|aji|aj|today", "Today"],
  ["শনিবার|shonibar|sonibar|saturday", "on Saturday"],
  ["রবিবার|robibar|sunday", "on Sunday"],
  ["সোমবার|sombar|shombar|monday", "on Monday"],
  ["মঙ্গলবার|mongolbar|tuesday", "on Tuesday"],
  ["বুধবার|budhbar|wednesday", "on Wednesday"],
  ["বৃহস্পতিবার|brihospotibar|thursday", "on Thursday"],
  ["শুক্রবার|shukrobar|sukrobar|friday", "on Friday"],
];
const DAYPART: [string, string][] = [
  ["সকালে|সকাল|sokale|shokale|sokal|morning", "in the Morning"],
  ["দুপুরে|দুপুর|dupure|dupur|noon", "at Noon"],
  ["বিকালে|বিকেলে|বিকাল|বিকেল|bikale|bikele|bikal|bikel|afternoon", "in the Afternoon"],
  ["সন্ধ্যায়|সন্ধ্যায়|সন্ধ্যার|সন্ধ্যা|shondhay|sondhay|shondhar|sondhar|shondha|sondha|evening", "in the Evening"],
  ["রাতে|রাত|rate|raate|rat|night", "at Night"],
];
const MANNER: [string, string][] = [
  ["দ্রুত|তাড়াতাড়ি|তাড়াতাড়ি|জলদি|জরুরি|জরুরী|druto|taratari|jaldi|joldi|joruri|urgent|urgently|quickly|fast", "Quickly"],
];
const PLACE: [string, string][] = [
  ["অফিসে|office e|officee|offic e|office", "at the Office"],
  ["বাসায়|বাসায়|বাসাতে|basay|bashay|basai|home", "at Home"],
  ["দোকানে|dokane|shop", "at the Shop"],
];
const PRODUCT = re(w("প্রোডাক্ট|প্রোডাক্টটা|পণ্য|পার্সেল|পার্সেলটা|মাল|product|parcel|order|অর্ডার"));

const find = (text: string, list: [string, string][]) => list.find(([alts]) => re(w(alts)).test(text))?.[1];

function clock(text: string): string | undefined {
  const m = text.match(/(\d{1,2})\s*(?:টার|টায়|টায়|টা|tar|tay|ta|o'?clock|pm|am)(?![\p{L}\p{M}])\s*(পরে|পর|আগে|pore|por|age|after|before)?/iu);
  if (!m?.[1]) return undefined;
  const when = m[2] ? (/পর|pore|por|after/iu.test(m[2]) ? "After" : "Before") : "at";
  return `${when} ${m[1]} O'Clock`;
}

function deliverNote(text: string): string | null {
  if (!re(w(DELIVER_VERB)).test(text) && !find(text, MANNER)) return null;
  const parts = ["Please Deliver"];
  if (PRODUCT.test(text)) parts.push("the Product");
  const place = find(text, PLACE);
  if (place) parts.push(place);
  const manner = find(text, MANNER);
  if (manner) parts.push(manner);
  const day = find(text, DAY);
  if (day) parts.push(day);
  const part = find(text, DAYPART);
  if (part) parts.push(part);
  const time = clock(text);
  if (time) parts.push(time);
  return parts.join(" ");
}

export function isDeliveryInstruction(piece: string): boolean {
  const text = normalizeAddressDigits(piece.normalize("NFC"));
  if (!INSTRUCTION.test(text)) return false;
  // "Phone Market, Road 3" is a place, unless a request verb is also present.
  return !(PLACE_ONLY.test(text) && !re(w(`${DELIVER_VERB}|${CALL_VERB}|${OTHER_VERB}`)).test(text));
}

/** Translates one instruction; returns its notes and, when not understood, the original wording to verify. */
export function translateInstruction(piece: string): { notes: string[]; unknown: string | null } {
  let text = normalizeAddressDigits(piece.normalize("NFC")).replace(/[.!।]+$/u, "").trim();
  const notes: string[] = [];
  for (const rule of RULES) {
    const m = text.match(rule.re);
    if (!m) continue;
    notes.push(rule.note(m));
    text = (text.slice(0, m.index) + " " + text.slice((m.index ?? 0) + m[0].length)).trim();
  }
  const deliver = deliverNote(text);
  if (deliver) notes.push(deliver);
  if (notes.length) return { notes: [...new Set(notes)], unknown: null };
  // Plain English instructions are kept as written; unknown Bangla is never transliterated.
  if (!/[\u0980-\u09FF]/u.test(piece)) return { notes: [titleAddress(piece.trim().replace(/\s+/g, " "))], unknown: null };
  return { notes: [piece.trim()], unknown: piece.trim() };
}

export type NoteSplit = { address: string; notes: string[]; issues: string[] };

/** Takes delivery instructions out of an address; the remaining pieces are the address. */
export function splitDeliveryNotes(input: string): NoteSplit {
  const keep: string[] = [];
  const notes: string[] = [];
  const unknown: string[] = [];
  for (const raw of input.split(/[,;।\n]+/u)) {
    const piece = raw.trim();
    if (!piece) continue;
    if (!isDeliveryInstruction(piece)) { keep.push(piece); continue; }
    const result = translateInstruction(piece);
    notes.push(...result.notes);
    if (result.unknown) unknown.push(result.unknown);
  }
  const issues = unknown.length ? [`Please verify this note — it could not be translated automatically: ${unknown.join("; ")}.`] : [];
  return { address: keep.join(", "), notes: [...new Set(notes)], issues };
}

/** Labelled "Note:" text: every piece is a note, never an address part. */
export function notesFromText(input: string): NoteSplit {
  const notes: string[] = [];
  const unknown: string[] = [];
  for (const raw of input.split(/[,;।\n]+/u)) {
    const piece = raw.trim();
    if (!piece) continue;
    const result = isDeliveryInstruction(piece) ? translateInstruction(piece) : { notes: [titleAddress(addressToEnglish(piece))], unknown: /[\u0980-\u09FF]/u.test(piece) ? piece : null };
    notes.push(...result.notes);
    if (result.unknown) unknown.push(result.unknown);
  }
  const issues = unknown.length ? [`Please verify this note — it could not be translated automatically: ${unknown.join("; ")}.`] : [];
  return { address: "", notes: [...new Set(notes)], issues };
}
