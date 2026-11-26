import { addressToBangla, addressToEnglish, DISTRICT_PAIRS, titleAddress, type AddressLanguage } from "@/lib/address-language";
import type { AddressResult } from "@/lib/address-format";

type Part = { text: string; rank: number; index: number };
const key = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");
const districts = new Set(DISTRICT_PAIRS.map(([en]) => key(en ?? "")));
const label = /^(district|zilla|zila|thana|upazila|upazilla|division|post\s*office|p\.?\s*o\.?|p\.?s\.?)\s*[:：-]?\s+/i;
const ranks: Record<string, number> = { district: 6, zilla: 6, zila: 6, thana: 5, upazila: 5, upazilla: 5, division: 7, postoffice: 4, po: 4, ps: 5 };

function partsFor(text: string): Part[] {
  const normalized = text
    .replace(/\bnear\s+by\b/gi, "Near")
    .replace(/\b(house|road|flat|holding|block|sector)\s*[-:#]?\s*(?=\d)/gi, "$1 ")
    .replace(/([\p{L}])(?=\d)/gu, "$1 ")
    .replace(/\s+[-–—]\s+|\s*[-–—]\s*(?=Bangladesh\b)/gi, ", ")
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
    return { text: text.trim(), rank, index };
  }).filter((part) => part.text);
}

/** Standalone UI pipeline. The legacy order-copy formatter is deliberately unchanged. */
export function formatDeliveryAddress(input: string, language: AddressLanguage = "english"): AddressResult {
  if (!input.trim()) return { text: "", issues: ["Please paste an address."] };
  const target = language === "auto" ? (/[\u0980-\u09FF]/u.test(input) ? "bangla" : "english") : language;
  const english = addressToEnglish(input);
  const unique = new Map<string, Part>();
  for (const part of partsFor(english)) {
    const previous = unique.get(key(part.text));
    if (!previous) unique.set(key(part.text), part);
    else if (part.rank > previous.rank) unique.set(key(part.text), { ...part, index: previous.index });
  }
  const parts = [...unique.values()].sort((a, b) => a.rank - b.rank || a.index - b.index);
  const formatted = titleAddress(parts.map((part) => part.text).join(", "));
  const text = target === "bangla" ? addressToBangla(formatted) : formatted;
  const issues: string[] = [];
  if (!parts.some((part) => part.rank === 6 || districts.has(key(part.text)))) issues.push("District not found — please verify the address.");
  const unknown = target === "english" ? text.match(/[\u0980-\u09FF]+/gu) : text.match(/[A-Za-z]+(?:\s+[A-Za-z]+)*/g);
  if (unknown?.length) issues.push(`Please verify untranslated names or instructions: ${[...new Set(unknown)].join(", ")}. Original wording retained.`);
  return { text, issues };
}

export function formatDeliveryAddresses(input: string, language: AddressLanguage = "english") {
  return input.split(/\n/).map((line) => line.trim()).filter(Boolean).map((original) => ({ original, result: formatDeliveryAddress(original, language) }));
}