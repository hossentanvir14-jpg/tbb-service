import { addressToEnglish, DISTRICT_PAIRS, normalizeAddressDigits, transliterateBanglaWord } from "@/lib/address-language";
import { ADMIN_AREAS } from "@/lib/bangladesh-admin";
import { formatCustomerName, isKnownName, isNameWord, isReferenceNamePiece, type FormattedName } from "@/lib/customer-name";
import { formatDeliveryAddress, formatDeliveryAddresses, type DeliveryAddressResult } from "@/lib/delivery-address";
import { isDeliveryInstruction, notesFromText } from "@/lib/delivery-note";

export type CustomerEntry = {
  original: string;
  name: FormattedName | null;
  address: DeliveryAddressResult | null;
  phone: string | null;
  /** Additional Note: delivery instructions, translated, never part of the address. */
  additionalNote: string[];
  notes: string[];
};

const SEP = String.raw`\s*(?:[:：ঃ\-–]\s*|$)`;
const PHONE_LABEL = new RegExp(String.raw`^\s*(?:phone(?:\s*(?:no|number))?|mobile(?:\s*(?:no|number))?|mob|cell|contact(?:\s*(?:no|number))?|number|ফোন(?:\s*নম্বর)?|মোবাইল(?:\s*নম্বর)?|নম্বর|নাম্বার)\.?${SEP}`, "iu");
const NAME_LABEL = new RegExp(String.raw`^\s*(?:customer(?:'s)?\s*name|name|নাম|কাস্টমারের\s*নাম|গ্রাহকের\s*নাম)${SEP}`, "iu");
const ADDRESS_LABEL = new RegExp(String.raw`^\s*(?:full\s*address|delivery\s*address|address|addr|ঠিকানা|পূর্ণ\s*ঠিকানা)${SEP}`, "iu");
const NOTE_LABEL = new RegExp(String.raw`^\s*(?:additional\s*note|delivery\s*note|special\s*note|note|instructions?|নোট|বিঃ\s*দ্রঃ|বি:\s*দ্র:|বিশেষ\s*দ্রষ্টব্য|নির্দেশনা)${SEP}`, "iu");
const LABEL_AHEAD = /[,;।]\s*(?=(?:phone|mobile|mob|cell|contact|name|address|note|ফোন|মোবাইল|নাম|ঠিকানা|নোট)\s*[:：ঃ])/giu;
/** Bangladesh mobile numbers only (01[3-9] + 8 digits), so house numbers and postcodes are never taken. */
const MOBILE = /(?<!\d)(?:\+?88[\s-]*)?0[\s-]*1[3-9](?:[\s-]*\d){8}(?!\d)/g;

type Field = "name" | "address" | "phone" | "note";

export const cleanPhone = (text: string) => normalizeAddressDigits(text).replace(/[^\d+]/g, "");

function labelOf(line: string): { field: Field; rest: string } | null {
  for (const [field, re] of [["phone", PHONE_LABEL], ["name", NAME_LABEL], ["address", ADDRESS_LABEL], ["note", NOTE_LABEL]] as const) {
    const m = line.match(re);
    if (m) return { field, rest: line.slice(m[0].length).trim() };
  }
  return null;
}

const trimPunct = (s: string) => s.replace(/^[\s,;।.:]+|[\s,;।.:]+$/gu, "");

const locationNames = [...new Set([
  ...DISTRICT_PAIRS.map(([english]) => english ?? ""),
  ...ADMIN_AREAS.map((area) => area.english),
])].filter(Boolean).sort((a, b) => b.length - a.length);
const escapePattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LOCATION = new RegExp(`(?<![\\p{L}\\d-])(?:${locationNames.map(escapePattern).join("|")})(?:[- ]\\d+[A-Za-z]?)?(?![\\p{L}\\d-])`, "giu");

/** Compact customer input only: expose verified location and numbered-field
 * boundaries before the existing ordering engine. Other delivery tools keep
 * their original pipeline; landmarks are never broken into inferred places. */
function separateCompactAddress(input: string): string {
  return addressToEnglish(input).split(/[,;।\n]+/u).flatMap((chunk) => {
    const numbered = chunk.replace(/\b(house|holding|flat|road|rd|lane)\s*[:#-]?\s*(\d+(?:[/-]\d+)?[A-Za-z]?)\b/gi, ", $1 $2, ");
    return numbered.split(",").map((piece) => {
      const text = piece.trim();
      if (/\b(house|holding|flat|road|rd|lane|district|zilla|thana|upazila|division|post\s*office|near|beside|opposite|front|behind|school|bank|mosque|hospital)\b/i.test(text)) return text;
      const matches = [...text.matchAll(LOCATION)];
      // A lone embedded place in a landmark is not an address boundary.
      if (matches.length < 2 && matches[0]?.index !== 0) return text;
      return text.replace(LOCATION, (place) => `, ${place}, `);
    });
  }).join(", ").replace(/\s*,\s*(?:,\s*)*/g, ", ").replace(/^,\s*|,\s*$/g, "");
}

/** Reviewed leading names can be separated from a space-only address without
 * treating an unknown word as part of the customer's name. */
const ADDRESS_WORD = /^(house|holding|flat|road|rd|lane|village|vill|gram|post|thana|upazila|district|sector|block|para|bazar|market|near|beside|opposite|behind|বাড়ি|বাসা|রোড|গ্রাম|ফ্ল্যাট|হোল্ডিং|সেক্টর|ব্লক|বাজার|থানা|জেলা)$/iu;
const isPlaceWord = (word: string) => {
  const english = addressToEnglish(word).trim();
  LOCATION.lastIndex = 0;
  return new RegExp(`^(?:${LOCATION.source})$`, "iu").test(english);
};
/** True where a name may end: end of the piece, a known place, a number or an address word. */
const nameBoundary = (word: string | undefined) => !word || /\d/.test(normalizeAddressDigits(word)) || ADDRESS_WORD.test(word) || isPlaceWord(word);

function leadingName(piece: string): { name: string; rest: string } | null {
  const words = piece.split(/\s+/);
  for (let count = Math.min(words.length, 5); count > 0; count--) {
    const candidate = words.slice(0, count).join(" ");
    if (!isKnownName(candidate)) continue;
    // Long names ("Abdullah Al Mamun"): continue over name words, but only when
    // the name then clearly ends (place, number, address word or end of piece).
    let end = count;
    while (end < words.length && end < 6 && isNameWord(words[end] ?? "", transliterateBanglaWord) && !isPlaceWord(words[end] ?? "")) end++;
    if (end > count && !nameBoundary(words[end])) end = count;
    return { name: words.slice(0, end).join(" "), rest: words.slice(end).join(" ") };
  }
  // Names from the Bangladesh reference list count only as a whole piece, so a
  // place such as "Shapla Chattar" is never split.
  if (isReferenceNamePiece(piece, transliterateBanglaWord)) return { name: piece, rest: "" };
  return null;
}

/** In a customer entry, a bare house number written right before the road
 * ("12/3, Road 111") is the house: "House 12/3, Road 111". */
function labelHouseNumber(address: string): string {
  const pieces = address.split(/\s*,\s*/);
  return pieces.map((piece, i) => (
    /^\d+(?:[/-]\d+)*[A-Za-z]?$/.test(piece) && /^(?:road|rd|রোড|সড়ক)(?=[\s.:#-]|\d|$)/iu.test(pieces[i + 1] ?? "") ? `House ${piece}` : piece
  )).join(", ");
}

/** Name, address and phone together (labelled or not) become one customer entry. */
export function parseCustomerEntry(input: string): CustomerEntry | null {
  const lines = input.replace(LABEL_AHEAD, "\n").split(/\n/).map((l) => l.trim());
  const fields: Record<Field, string[]> = { name: [], address: [], phone: [], note: [] };
  let current: Field | null = null;
  let contact = false;
  for (const raw of lines) {
    if (!raw) continue;
    const label = labelOf(raw);
    let line = raw;
    if (label) {
      contact = true;
      current = label.field;
      line = label.rest;
      if (!line) continue;
    }
    if (current === "phone" && label) { fields.phone.push(line); continue; }
    if (current === "note") { fields.note.push(line); continue; }
    // Any mobile number found in a line is taken out as the phone.
    line = normalizeAddressDigits(line).replace(MOBILE, (m) => { fields.phone.push(m); contact = true; return ""; });
    const pieces = line.split(/[,;।]/).map(trimPunct).filter((piece) => {
      if (!piece) return false;
      // Instructions in a name line still belong to the Additional Note; the
      // address formatter takes them out of address lines itself.
      if (current !== "address" && isDeliveryInstruction(piece)) { fields.note.push(piece); return false; }
      return true;
    });
    if (!pieces.length) continue;
    if (current === "name" && label) { fields.name.push(pieces.join(" ")); continue; }
    if (current === "address") { fields.address.push(pieces.join(", ")); continue; }
    if (current === "name") { fields.name.push(pieces.join(" ")); continue; }
    const rest: string[] = [];
    for (const piece of pieces) {
      const prefix = !fields.name.length ? leadingName(piece.replace(/^(mr|mrs|ms|miss|dr)\.?\s+/i, "")) : null;
      if (prefix) {
        const explicitTitle = piece.match(/^(mr|mrs|ms|miss|dr)\.?\s+/i)?.[0] ?? "";
        fields.name.push(explicitTitle + prefix.name);
        if (prefix.rest) rest.push(prefix.rest);
        contact = true;
      } else rest.push(piece);
    }
    if (rest.length) fields.address.push(rest.join(", "));
  }
  if (!contact) return null;
  const nameText = fields.name.join(" ").trim();
  const addressText = fields.address.join(", ").trim();
  // +8801XXXXXXXXX / 8801XXXXXXXXX become 01XXXXXXXXX. Several different numbers are
  // all shown (never one picked silently) so the agent decides.
  const phones = [...new Set(fields.phone.map(cleanPhone).map((p) => p.replace(/^\+?88(?=01\d{9}$)/, "")).filter(Boolean))];
  const phone = phones.length ? phones.join(" / ") : null;
  const name = nameText ? formatCustomerName(nameText, (w) => capitalize(transliterateBanglaWord(w))) : null;
  const notes: string[] = [];
  if (name?.uncertainSpelling.length) notes.push(`Please verify the name spelling: ${name.uncertainSpelling.join(", ")} (transliterated).`);
  if (name && !name.title) notes.push("Title not detected — please choose Mr. or Ms.");
  if (phones.length > 1) notes.push("More than one phone number was found; please confirm which one to use.");
  const address = addressText ? formatDeliveryAddress(separateCompactAddress(labelHouseNumber(addressText)), { districtFromThanaOnly: true }) : null;
  const labelled = notesFromText(fields.note.join("\n"));
  notes.push(...labelled.issues);
  const additionalNote = [...new Set([...(address?.notes ?? []), ...labelled.notes])];
  return { original: input.trim(), name, address, phone, additionalNote, notes };
}

const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

export type FormatterRow =
  | { kind: "address"; original: string; result: DeliveryAddressResult }
  | { kind: "contact"; entry: CustomerEntry };

/** One customer entry when a name/phone/label is present, otherwise one address per line. */
export function formatFormatterInput(input: string): FormatterRow[] {
  const entry = parseCustomerEntry(input);
  if (entry) return [{ kind: "contact", entry }];
  return formatDeliveryAddresses(input.split("\n").map(separateCompactAddress).join("\n"), { districtFromThanaOnly: true }).map((row) => ({ kind: "address" as const, ...row }));
}
