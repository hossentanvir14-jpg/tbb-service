import { addressToEnglish, DISTRICT_PAIRS, titleAddress, transliterateUnknownAddressText } from "@/lib/address-language";
import type { AddressResult } from "@/lib/address-format";
import { lookupAdminArea } from "@/lib/bangladesh-admin";
import { isDeliveryInstruction, splitDeliveryNotes } from "@/lib/delivery-note";

/** Address plus the delivery instructions taken out of it (Additional Note). */
export type DeliveryAddressResult = AddressResult & { notes: string[] };
type AddressOptions = { dropPostOfficeDistrict?: boolean; districtFromThanaOnly?: boolean };

type Part = { text: string; rank: number; index: number };
const key = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");
const districts = new Set(DISTRICT_PAIRS.map(([en]) => key(en ?? "")));
const label = /^(district|zilla|zila|thana|upazila|upazilla|division|post\s*office|p\.?\s*o\.?|p\.?s\.?)\s*[:：-]?\s+/i;
const ranks: Record<string, number> = { district: 6, zilla: 6, zila: 6, thana: 5, upazila: 5, upazilla: 5, division: 7, postoffice: 4, po: 4, ps: 5 };

function partsFor(text: string): Part[] {
  const normalized = text
    .replace(/\bnear\s+by\b/gi, "Near")
    // "House-12" / "Road:5" → "House 12" / "Road 5"; block/sector identifiers keep their dash ("Sector-11").
    .replace(/\b(house|road|flat|holding)\s*[-:#]?\s*(?=\d)/gi, "$1 ")
    .replace(/\b(block|sector)(?:\s*[:#]\s*|\s+|(?=\d))(?=\d)/gi, "$1 ")
    .replace(/([\p{L}])(?=\d)/gu, "$1 ")
    // Separator junk ("--", "///", "\\", "..") splits components; a single "/" or "-"
    // inside a token such as "12/3" or "Mirpur-10" is kept.
    .replace(/\s*(?:[-–—_=~*]{2,}|\/{2,}|\\+|\.{2,}|[!?#*~]+(?=\s|,|$))\s*/g, ", ")
    .replace(/\s+[-–—\/]\s+|\s*[-–—]\s*(?=Bangladesh\b)|^\s*[-–—\/]+|[-–—\/]+\s*$/gim, ", ")
    .replace(/[;।|\n]+/g, ",")
    .replace(/\s+(?=(?:house|flat|road|village|post\s*office|thana|upazila|district|division)\s*[:#-]?\s*[\p{L}\d])/giu, ", ")
    .replace(/\s+/g, " ");
  const raw = normalized.split(/,+/).map((s) => s.trim().replace(/^[.:\s]+|[.:\s]+$/g, "")).filter(Boolean);
  const expanded: string[] = [];
  for (const piece of raw) {
    // A district at the end of a short location phrase is a safe separator;
    // never split customer instructions or landmarks into made-up components.
    const instruction = /\b(thekei|nibe|collect|call|deliver|product|near|beside|opposite|front|behind)\b/i.test(piece);
    const match = instruction ? null : piece.match(/^(.+?)\s+([A-Za-z]+)$/);
    if (match?.[1] && match[2] && !label.test(piece) && districts.has(key(match[2])) && !districts.has(key(piece))) {
      expanded.push(match[1], match[2]);
    } else expanded.push(piece);
  }
  return expanded.map((rawText, index) => {
    const match = rawText.match(label);
    let text = rawText;
    let rank = 2;
    if (match?.[1]) {
      rank = ranks[key(match[1])] ?? 2;
      text = rawText.slice(match[0].length);
      // Keep postal codes; remove only the redundant label, never the code.
    } else if (/^(house|flat|holding)\b/i.test(text)) rank = 0;
    else if (/^(road|rd|lane)\b/i.test(text)) rank = 1;
    else if (districts.has(key(text))) rank = 6;
    else if (/\b(sadar|sador|pallabi)$/i.test(text)) rank = 5;
    else if (/\b(para|mohalla)$/i.test(text)) rank = 3;
    else if (/^Bangladesh$/i.test(text)) rank = 8;
    const suffix = text.match(/^(.+?)\s+(district|division|thana|upazila)$/i);
    if (suffix?.[1] && suffix[2]) {
      text = suffix[1];
      rank = ranks[suffix[2].toLowerCase()] ?? rank;
    }
    // Remove adjacent repeated words, not meaningful partial phrases.
    text = text.replace(/\b([A-Za-z]+)(?:\s+\1\b)+/gi, "$1");
    // Official upazilas / metropolitan thanas sit in the Thana position.
    if (rank === 2 && lookupAdminArea(text)?.thana) rank = 5;
    return { text: text.trim(), rank, index };
  }).filter((part) => part.text);
}

/** Standalone UI pipeline. The legacy order-copy formatter is deliberately unchanged. */
export function formatDeliveryAddress(input: string, opts: AddressOptions = {}): DeliveryAddressResult {
  if (!input.trim()) return { text: "", issues: ["Please paste an address."], notes: [] };
  // Delivery instructions are never address parts: they go to the Additional Note.
  const split = splitDeliveryNotes(input.replace(/ঃ/g, ":"));
  if (!split.address.trim()) return { text: "", issues: ["No address found — please add the delivery address.", ...split.issues], notes: split.notes };
  const core = formatAddressParts(split.address, opts);
  return { text: core.text, issues: [...core.issues, ...split.issues], notes: split.notes };
}

/** Translate, clean and reorder address parts (no note splitting). Shared by the
 * Auto Address Formatter and the Order Copy Creator. District inference is verified. */
function formatAddressParts(address: string, opts: AddressOptions = {}): AddressResult {
  // "ঃ" (visarga) is typed as a colon in labels such as "জেলাঃ".
  const converted = transliterateUnknownAddressText(addressToEnglish(address));
  const english = converted.text;
  const unique = new Map<string, Part>();
  for (const part of partsFor(english)) {
    const previous = unique.get(key(part.text));
    if (!previous) unique.set(key(part.text), part);
    else if (part.rank > previous.rank) unique.set(key(part.text), { ...part, index: previous.index });
  }
  const issues: string[] = [];
  // A district the customer wrote is kept (placed last). A missing one is added only
  // when every recognised thana/upazila/area agrees on exactly one district.
  const hasDistrict = [...unique.values()].some((part) => part.rank === 6 || districts.has(key(part.text)));
  if (!hasDistrict) {
    const added = inferDistrict([...unique.values()], opts.districtFromThanaOnly ?? false);
    if (added) {
      unique.set(key(added.district), { text: added.district, rank: 6, index: Number.MAX_SAFE_INTEGER });
      issues.push(`District added automatically: ${added.district} (identified from ${titleAddress(added.from)}).`);
    } else issues.push("District not found — please verify the address.");
  }
  if (opts.dropPostOfficeDistrict) {
    // Order copy (unchanged behaviour): a post office named after a district already given is redundant.
    const given = new Set([...unique.values()].filter((p) => p.rank === 6).map((p) => key(p.text)));
    for (const [k, p] of unique) if (p.rank === 4 && given.has(key(p.text.replace(/\(?\s*\d{4}\s*\)?/g, "")))) unique.delete(k);
  }
  const parts = [...unique.values()].sort((a, b) => a.rank - b.rank || a.index - b.index);
  const junk = /^[\s,;:\/\\\-–—_=~*!?#]+|[\s,;:\/\\\-–—_=~*!?#]+$/g;
  const text = titleAddress(parts.map((part) => part.text.replace(junk, "")).filter(Boolean).join(", "));
  if (converted.uncertain.length) issues.push(`Please verify phonetic spellings or instructions: ${converted.uncertain.join(", ")}. These words were transliterated, not translated; the original address is shown above.`);
  return { text, issues };
}

/** Order-copy address: same cleanup as the Auto Address Formatter, but delivery
 * instructions stay in the address (original wording, at the end) so nothing is lost. */
export function formatOrderCopyAddress(input: string): string {
  const pieces = input.replace(/ঃ/g, ":").split(/[,;।\n]+/u).map((p) => p.trim()).filter(Boolean);
  const instructions = pieces.filter((p) => isDeliveryInstruction(p));
  const address = pieces.filter((p) => !isDeliveryInstruction(p)).join(", ");
  const text = address ? formatAddressParts(address, { dropPostOfficeDistrict: true }).text : "";
  return [text, ...instructions].filter(Boolean).join(", ");
}

/** Adds a district only when every recognised thana/area agrees on exactly one. */
function inferDistrict(parts: Part[], thanaOnly: boolean): { district: string; from: string } | null {
  let candidates: string[] | undefined;
  const from: string[] = [];
  for (const part of parts) {
    const hit = lookupAdminArea(part.text);
    if (!hit || (thanaOnly && !hit.thana)) continue;
    from.push(part.text);
    const previous: string[] = candidates ?? hit.districts;
    candidates = previous.filter((d) => hit.districts.includes(d));
  }
  const district = candidates?.length === 1 ? candidates[0] : undefined;
  return district ? { district, from: from.join(", ") } : null;
}

export function formatDeliveryAddresses(input: string, opts: AddressOptions = {}) {
  const rows: { original: string; result: DeliveryAddressResult }[] = [];
  for (const original of input.split(/\n/).map((line) => line.trim()).filter(Boolean)) {
    const result = formatDeliveryAddress(original, opts);
    const previous = rows[rows.length - 1];
    // A line holding only an instruction belongs to the address above it.
    if (!result.text && result.notes.length && previous) {
      previous.original += `\n${original}`;
      previous.result = { ...previous.result, notes: [...new Set([...previous.result.notes, ...result.notes])], issues: [...previous.result.issues, ...result.issues.filter((i) => !i.startsWith("No address found"))] };
    } else rows.push({ original, result });
  }
  return rows;
}
