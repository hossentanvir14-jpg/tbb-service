import { BD_FEMALE_NAMES, BD_MALE_NAMES } from "@/content/bd-name-gender";

/**
 * Lookup over the Bangladesh name gender reference. Only the first meaningful
 * name (or an exact full name from the list) decides; a name found in both
 * lists, or a family name, gives no gender. Spelling keys let Bangla
 * transliterations and Banglish variants match the reference.
 */
export type Gender = "m" | "f";

/** Family names / honorific prefixes that must never decide gender alone. */
const NOT_A_FIRST_NAME = new Set(["kazi", "khandaker", "zaman", "hossain", "rahman", "alam", "islam", "ahmed", "khan", "akter", "khatun", "md", "mst", "mohammad", "muhammad"]);

/** Spelling-insensitive key: ph=f, z=j, v=b, w=o, no aspirate h, ee/oo merged, no doubled letters. */
export function nameKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    // Bangla initial ইয়া transliterates as "Iya": Iyasmin = Yasmin.
    .replace(/^iy(?=[aeiou])/, "y")
    .replace(/ph/g, "f")
    .replace(/z/g, "j")
    .replace(/v/g, "b")
    .replace(/w/g, "o")
    .replace(/q/g, "k")
    .replace(/([bcdgjkpstr])h/g, "$1")
    .replace(/ee/g, "i")
    .replace(/(oo|ou)/g, "u")
    .replace(/([aeiou])y(?=[aeiou])/g, "$1")
    .replace(/(.)\1+/g, "$1");
}

type Entry = { gender: Gender | "ambiguous"; spelling: string };
const FIRST = new Map<string, Entry>(); // key of a one-word name
const FULL = new Map<string, Gender | "ambiguous">(); // lowercased full name
const ANY_WORD = new Set<string>(); // key of every word in any reference name

function add(list: string, gender: Gender) {
  for (const raw of list.split(",")) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (!name) continue;
    const words = name.split(" ");
    for (const w of words) ANY_WORD.add(nameKey(w));
    if (words.length > 1) {
      const k = words.map(nameKey).join(" ");
      const prev = FULL.get(k);
      FULL.set(k, prev && prev !== gender ? "ambiguous" : gender);
      continue;
    }
    const k = nameKey(name);
    if (NOT_A_FIRST_NAME.has(name.toLowerCase())) continue;
    const prev = FIRST.get(k);
    if (!prev) FIRST.set(k, { gender, spelling: name });
    else if (prev.gender !== gender) prev.gender = "ambiguous";
  }
}
add(BD_MALE_NAMES, "m");
add(BD_FEMALE_NAMES, "f");

/** Reference spelling for a one-word name, when the reference knows it. */
export function referenceSpelling(word: string): string | null {
  return FIRST.get(nameKey(word))?.spelling ?? null;
}

/** Gender of an English-spelled name, or null when missing/ambiguous/unknown. */
export function genderFromReference(englishName: string): Gender | null {
  const words = englishName.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const full = FULL.get(words.map(nameKey).join(" "));
  if (full) return full === "ambiguous" ? null : full;
  const first = words.find((w) => !NOT_A_FIRST_NAME.has(w.toLowerCase().replace(/\.$/, "")));
  // A family name in first position (e.g. "Kazi") is skipped only when a given name follows.
  if (!first) return null;
  const hit = FIRST.get(nameKey(first));
  return hit && hit.gender !== "ambiguous" ? hit.gender : null;
}

/** True when the word occurs in any name of the reference list. */
export function isReferenceNameWord(word: string): boolean {
  return ANY_WORD.has(nameKey(word));
}

/** True when the words form a name from the reference: a listed given name
 * first, then only words that occur in listed names. */
export function isReferenceName(englishWords: string[]): boolean {
  const [first, ...rest] = englishWords;
  if (!first || englishWords.length > 4) return false;
  if (!FIRST.has(nameKey(first)) && !FULL.has(englishWords.map(nameKey).join(" "))) return false;
  return rest.every((w) => ANY_WORD.has(nameKey(w)));
}
