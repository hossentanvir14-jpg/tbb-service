import { normalizeAddressDigits, transliterateBanglaWord } from "@/lib/address-language";
import { formatCustomerName, isKnownName, type FormattedName } from "@/lib/customer-name";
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
      if (!fields.name.length && !/\d/.test(piece) && isKnownName(piece.replace(/^(mr|mrs|ms|miss|dr)\.?\s+/i, ""))) {
        fields.name.push(piece);
        contact = true;
      } else rest.push(piece);
    }
    if (rest.length) fields.address.push(rest.join(", "));
  }
  if (!contact) return null;
  const nameText = fields.name.join(" ").trim();
  const addressText = fields.address.join(", ").trim();
  const phone = fields.phone.map(cleanPhone).filter(Boolean)[0] ?? null;
  const name = nameText ? formatCustomerName(nameText, (w) => capitalize(transliterateBanglaWord(w))) : null;
  const notes: string[] = [];
  if (name?.uncertainSpelling.length) notes.push(`Please verify the name spelling: ${name.uncertainSpelling.join(", ")} (transliterated).`);
  if (name && !name.title) notes.push("Title not detected — please choose Mr. or Ms.");
  if (fields.phone.length > 1) notes.push("More than one phone number was found; the first one is shown.");
  const address = addressText ? formatDeliveryAddress(addressText) : null;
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
  return formatDeliveryAddresses(input).map((row) => ({ kind: "address" as const, ...row }));
}
