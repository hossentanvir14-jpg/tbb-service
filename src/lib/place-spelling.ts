/**
 * "Did you mean …?" suggestions for misspelt Bangladesh place names, like a
 * search engine's spelling hint. Only suggests; the caller decides whether to
 * replace a word. Places come from the reviewed district, upazila/thana and
 * locality lists, so no place is ever invented.
 */
import { ADDRESS_VOCABULARY_WORDS, DISTRICT_PAIRS, LEGACY_PLACE_ALIASES } from "@/lib/address-language";
import { ADMIN_AREAS } from "@/lib/bangladesh-admin";
import { BANGLADESH_LOCALITIES } from "@/lib/bangladesh-localities";
import { isKnownName } from "@/lib/customer-name";
import { isReferenceNameWord } from "@/lib/name-gender";

export type SpellingSuggestion = { word: string; suggestion: string; start: number; end: number };

/** Sound-alike key: Motejeel ≈ Motijheel, Maimonshing ≈ Mymensingh. */
export function placeKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/ph/g, "f")
    .replace(/z/g, "j")
    .replace(/v/g, "b")
    .replace(/q/g, "k")
    .replace(/([bcdgjkpstr])h/g, "$1")
    .replace(/ee|ea|ie/g, "i")
    .replace(/oo|ou/g, "u")
    .replace(/ai|ay|ei|ey/g, "i")
    .replace(/y/g, "i")
    .replace(/gonj/g, "ganj")
    .replace(/(.)\1+/g, "$1");
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

const PLACES = [...new Set([
  ...DISTRICT_PAIRS.map(([english]) => english ?? ""),
  ...ADMIN_AREAS.map((a) => a.english),
  ...BANGLADESH_LOCALITIES.map(([english]) => english ?? ""),
])].filter((p) => p && /^[A-Za-z'-]+$/.test(p));

const BY_KEY = new Map<string, Set<string>>();
for (const place of PLACES) {
  const k = placeKey(place);
  if (!BY_KEY.has(k)) BY_KEY.set(k, new Set());
  BY_KEY.get(k)!.add(place);
}
const ALIAS = new Map(LEGACY_PLACE_ALIASES.map(([alias, canonical]) => [alias.toLowerCase(), canonical]));
// Old spellings are candidates too (Jessor ≈ Jessore → Jashore).
for (const [alias, canonical] of LEGACY_PLACE_ALIASES) {
  const k = placeKey(alias);
  if (!BY_KEY.has(k)) BY_KEY.set(k, new Set());
  BY_KEY.get(k)!.add(canonical);
}
const KEYS = [...BY_KEY.keys()];

/** Words that are never flagged: every word of a known place, vocabulary and common address English. */
const KNOWN = new Set<string>([
  ...[...DISTRICT_PAIRS, ...BANGLADESH_LOCALITIES, ...ADMIN_AREAS.map((a) => [a.english, ...a.bangla])].flat(),
  ...ADDRESS_VOCABULARY_WORDS,
].flatMap((p) => (p ?? "").toLowerCase().split(/[^a-z']+/)).filter(Boolean));
for (const w of `house holding flat floor road lane street avenue village vill post office thana upazila district division union ward sector block section para mohalla bazar market near beside opposite behind front side school college university madrasa mosque masjid mandir temple hospital clinic pharmacy bank bridge station stand bus rail tower plaza mall shop store building apartment residential area east west north south middle new old main sadar city town cantonment model colony garden gate mor more chowrasta chattar office please call customer delivery home with from will collect product the of and to in at by for near number phone mobile name address note`.split(/\s+/)) KNOWN.add(w);

const maxDistance = (key: string) => (key.length >= 8 ? 2 : 1);

/** The one place a misspelt word most likely means, or null when unsure or ambiguous. */
export function suggestPlace(word: string): string | null {
  const lower = word.toLowerCase();
  const alias = ALIAS.get(lower);
  if (alias) return alias;
  if (word.length < 5 || !/^[A-Za-z]+$/.test(word) || KNOWN.has(lower)) return null;
  if (isKnownName(word) || isReferenceNameWord(word)) return null;
  const key = placeKey(word);
  let best: string[] = [];
  let bestD = Infinity;
  for (const k of KEYS) {
    if (Math.abs(k.length - key.length) > 2) continue;
    const d = distance(key, k);
    if (d > maxDistance(k) || d > bestD) continue;
    const places = [...BY_KEY.get(k)!];
    if (d < bestD) { bestD = d; best = places; } else best.push(...places);
  }
  const unique = [...new Set(best)];
  // Two equally close places: too uncertain to suggest.
  if (unique.length !== 1) return null;
  const place = unique[0]!;
  return place.toLowerCase() === lower ? null : place;
}

/** Every Latin-script word in the text with a confident place-name suggestion. */
export function spellingSuggestions(text: string): SpellingSuggestion[] {
  const out: SpellingSuggestion[] = [];
  for (const m of text.matchAll(/[A-Za-z]+/g)) {
    const suggestion = suggestPlace(m[0]);
    if (suggestion) out.push({ word: m[0], suggestion, start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  return out;
}

/** Replaces only the one flagged word; everything else stays as typed. */
export function applySuggestion(text: string, s: SpellingSuggestion): string {
  if (text.slice(s.start, s.end) !== s.word) return text;
  return text.slice(0, s.start) + s.suggestion + text.slice(s.end);
}
