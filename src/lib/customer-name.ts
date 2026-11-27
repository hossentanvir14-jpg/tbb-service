/**
 * Customer name cleanup and conservative Mr./Ms. detection. A title is added
 * only when a reviewed name list identifies the gender; otherwise the agent
 * chooses. Names are never shortened.
 */
import { genderFromReference, isReferenceName, isReferenceNameWord, referenceSpelling } from "@/lib/name-gender";

export type Title = "Mr." | "Ms." | "Mrs." | "Miss" | "Dr." | "";
export type FormattedName = { title: Title; name: string; detected: boolean; uncertainSpelling: string[] };

/** English|Bangla variants…  — m = male, f = female, - = either/surname. */
const NAMES = `m|Tanvir|তানভীর|তানভির|Tanveer
m|Rahim|রহিম
m|Karim|করিম
m|Hasan|হাসান|Hassan
m|Mahmud|মাহমুদ|Mahmood
m|Rafiq|রফিক|Rafique
m|Shakil|শাকিল
m|Sohel|সোহেল
m|Rubel|রুবেল
m|Sumon|সুমন
m|Rakib|রাকিব
m|Sabbir|সাব্বির
m|Shafiq|শফিক
m|Jahid|জাহিদ|Zahid
m|Nayeem|নাঈম|নাইম|Naim
m|Arif|আরিফ
m|Imran|ইমরান
m|Kamal|কামাল
m|Jamal|জামাল
m|Faruk|ফারুক|Faruque|Farooq
m|Masud|মাসুদ
m|Rana|রানা
m|Habib|হাবিব
m|Mamun|মামুন
m|Mizan|মিজান
m|Monir|মনির
m|Nasir|নাসির
m|Sajib|সজীব|সজিব|Sojib
m|Riaz|রিয়াজ
m|Shuvo|শুভ|Subho
m|Tuhin|তুহিন
m|Rasel|রাসেল|Russell
m|Saiful|সাইফুল
m|Ariful|আরিফুল
m|Mehedi|মেহেদী|মেহেদি
m|Mahfuz|মাহফুজ
m|Anwar|আনোয়ার
m|Abdul|আব্দুল|আবদুল
m|Abdullah|আব্দুল্লাহ
m|Ashraf|আশরাফ
m|Jubayer|জুবায়ের|Zubair
m|Sakib|সাকিব|Shakib
m|Fahim|ফাহিম
m|Tamim|তামিম
m|Nahid|নাহিদ
m|Robin|রবিন
m|Rony|রনি
m|Shahid|শহীদ|শহিদ
m|Selim|সেলিম
m|Rashed|রাশেদ
m|Shamim|শামীম
m|Alamgir|আলমগীর
m|Jahangir|জাহাঙ্গীর
m|Mostafa|মোস্তফা|Mustafa
m|Kawsar|কাওসার|Kausar
m|Hridoy|হৃদয়|Hridoy
m|Sagor|সাগর
m|Shawon|শাওন
m|Milon|মিলন
m|Babu|বাবু
m|Hanif|হানিফ
m|Omar|ওমর
m|Ali|আলী|আলি
m|Uddin|উদ্দিন|উদ্দীন
m|Ullah|উল্লাহ
m|Mia|মিয়া|মিঞা|Miah|Miya
m|Md.|মোঃ|মো.|মো:|মোহাম্মদ|Md|Mohammad|Mohammed|Muhammad
f|Sadia|সাদিয়া
f|Arisha|আরিশা
f|Fatema|ফাতেমা|ফাতেমা|Fatima
f|Ayesha|আয়েশা|Aisha
f|Nusrat|নুসরাত
f|Sumaiya|সুমাইয়া|Sumaya
f|Tania|তানিয়া
f|Jannatul|জান্নাতুল
f|Sharmin|শারমিন
f|Nasrin|নাসরিন
f|Rokeya|রোকেয়া
f|Shirin|শিরিন
f|Taslima|তাসলিমা
f|Farzana|ফারজানা
f|Mim|মিম|মীম
f|Riya|রিয়া
f|Puja|পূজা
f|Lima|লিমা
f|Sonia|সোনিয়া
f|Rima|রিমা
f|Sabina|সাবিনা
f|Salma|সালমা
f|Nazma|নাজমা
f|Rehana|রেহানা
f|Mariam|মরিয়ম|Moriom|Maryam
f|Khadija|খাদিজা
f|Halima|হালিমা
f|Anika|আনিকা
f|Tasnim|তাসনিম
f|Afroza|আফরোজা
f|Ruma|রুমা
f|Rupa|রুপা
f|Shampa|শম্পা
f|Mitu|মিতু
f|Liza|লিজা
f|Rubina|রুবিনা
f|Tamanna|তামান্না
f|Sathi|সাথী|Shathi
f|Munni|মুন্নী|মুন্নি
f|Asma|আসমা
f|Rabeya|রাবেয়া
f|Kulsum|কুলসুম
f|Jesmin|জেসমিন|Jasmine
f|Laila|লাইলা|Laily
f|Mahmuda|মাহমুদা
f|Shila|শিলা
f|Nadia|নাদিয়া
f|Ankhi|আঁখি|Akhi|আখি
f|Israt|ইসরাত
f|Shanta|শান্তা
f|Mousumi|মৌসুমী
f|Tahmina|তাহমিনা
f|Sabrina|সাবরিনা
f|Lamia|লামিয়া
f|Sanjida|সানজিদা
f|Nafisa|নাফিসা
f|Raisa|রাইসা
f|Faria|ফারিয়া
f|Tanjila|তানজিলা
f|Akter|আক্তার|আখতার|Akhter|Aktar
f|Khatun|খাতুন
f|Begum|বেগম
f|Sultana|সুলতানা
f|Nahar|নাহার
f|Parvin|পারভীন|পারভিন|Parveen
f|Khanam|খানম
f|Jannat|জান্নাত
f|Mst.|মোছাঃ|মোছা.|মোসাম্মৎ|মোসাম্মত|Mst|Mosammat
-|Hossain|হোসেন|হোসাইন|হুসাইন|Hossen|Hussain
-|Islam|ইসলাম
-|Rahman|রহমান
-|Ahmed|আহমেদ|আহমদ
-|Sarkar|সরকার
-|Chowdhury|চৌধুরী
-|Sheikh|শেখ
-|Khan|খান
-|Mondal|মন্ডল|মণ্ডল
-|Alam|আলম
-|Haque|হক|Hoque
-|Karim|করিম
-|Kabir|কবির
-|Mollah|মোল্লা|Molla
-|Talukder|তালুকদার
-|Bhuiyan|ভূঁইয়া|ভূইয়া
-|Das|দাস
-|Roy|রায়
-|Saha|সাহা`;

type NameInfo = { english: string; gender: "m" | "f" | "-" };
const LOOKUP = new Map<string, NameInfo>();
for (const line of NAMES.split("\n")) {
  const [gender = "-", english = "", ...variants] = line.split("|");
  for (const v of [english, ...variants]) {
    const k = v.normalize("NFC").toLowerCase().replace(/[.:ঃ]$/u, "");
    if (!LOOKUP.has(k)) LOOKUP.set(k, { english, gender: gender as NameInfo["gender"] });
  }
}
const lookup = (word: string) => LOOKUP.get(word.normalize("NFC").toLowerCase().replace(/[.:ঃ]$/u, ""));

/** Name particles ("Abdullah Al Mamun", "Bin", "Uddin"); never decide gender. */
const PARTICLES = new Map<string, string>([["al", "Al"], ["আল", "Al"], ["el", "El"], ["bin", "Bin"], ["বিন", "Bin"], ["binte", "Binte"], ["বিনতে", "Binte"], ["ud", "Ud"], ["uddin", "Uddin"], ["উদ্দিন", "Uddin"], ["উদ্দীন", "Uddin"], ["ul", "Ul"]]);
const particle = (word: string) => PARTICLES.get(word.normalize("NFC").toLowerCase());

/** A word that can continue a customer's name: a reviewed name, a particle or a
 * word from the Bangladesh reference names (Bangla via `transliterate`). */
export function isNameWord(word: string, transliterate: (word: string) => string): boolean {
  if (/\d/.test(word)) return false;
  if (lookup(word) || particle(word)) return true;
  return isReferenceNameWord(/[\u0980-\u09FF]/u.test(word) ? transliterate(word) : word);
}

/** True when every word is a reviewed name; used to spot unlabeled names. */
export function isKnownName(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 5 && words.every((w) => lookup(w));
}

/** A whole comma-separated piece that is a name from the Bangladesh reference
 * list (Bangla words via `transliterate`); never a leading word of a longer piece. */
export function isReferenceNamePiece(text: string, transliterate: (word: string) => string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const english = words.map((w) => lookup(w)?.english ?? (/[\u0980-\u09FF]/u.test(w) ? transliterate(w) : w));
  return words.every((w) => !/\d/.test(w)) && isReferenceName(english);
}

const TITLE = /^(mr|mrs|ms|miss|dr|জনাব|বেগম|মিসেস|মিস|ডাঃ|ডা\.)[.:ঃ]?\s+/iu;
const TITLE_MAP: Record<string, Title> = { mr: "Mr.", "জনাব": "Mr.", mrs: "Mrs.", "মিসেস": "Mrs.", ms: "Ms.", miss: "Miss", "মিস": "Miss", dr: "Dr.", "ডাঃ": "Dr.", "ডা.": "Dr." };

export function formatCustomerName(input: string, transliterate: (word: string) => string): FormattedName {
  let text = input.normalize("NFC").replace(/\s+/g, " ").trim();
  let title: Title = "";
  const t = text.match(TITLE);
  if (t?.[1]) {
    title = TITLE_MAP[t[1].toLowerCase()] ?? "";
    text = text.slice(t[0].length);
  }
  const uncertainSpelling: string[] = [];
  const genders: ("m" | "f")[] = [];
  const words = text.split(" ").filter(Boolean).map((word, i) => {
    const info = lookup(word);
    if (info) {
      if (info.gender !== "-") genders.push(info.gender);
      // The first-name decides; surnames only help when the first name is unknown.
      if (i === 0 && info.gender !== "-") genders.unshift(info.gender);
      return info.english;
    }
    const p = particle(word);
    if (p) return p;
    if (/[\u0980-\u09FF]/u.test(word)) {
      const latin = transliterate(word);
      // The reference list's spelling replaces only a phonetic transliteration.
      const known = referenceSpelling(latin);
      if (known) return known;
      uncertainSpelling.push(latin);
      return latin;
    }
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
  // "মোঃ/Md." and "মোছাঃ/Mst." abbreviations become the Mr./Ms. title itself
  // (মোঃ আব্দুল্লাহ আল মামুন → Mr. Abdullah Al Mamun); full spellings stay.
  const originalWords = text.split(" ").filter(Boolean);
  const abbreviated = originalWords.length > 1 && /^(?:md|mst|মোঃ|মো|মোছাঃ|মোছা)[.:ঃ]?$/iu.test(originalWords[0] ?? "");
  const name = (abbreviated ? words.slice(1) : words).join(" ");
  if (title) return { title, name: words.join(" "), detected: true, uncertainSpelling };
  const first = genders[0];
  const conflict = genders.some((g) => g !== first);
  // Mst./Md. markers are decisive; otherwise the first identified name, unless the
  // name mixes signals without a known first name.
  const firstWordKnown = !!lookup(text.split(" ")[0] ?? "") && lookup(text.split(" ")[0] ?? "")?.gender !== "-";
  // Bangladesh reference list: a recognised first name outranks family-name signals.
  const reference = firstWordKnown ? null : genderFromReference(name);
  if (reference) return { title: reference === "m" ? "Mr." : "Ms.", name, detected: true, uncertainSpelling };
  if (first && (firstWordKnown || !conflict)) return { title: first === "m" ? "Mr." : "Ms.", name, detected: true, uncertainSpelling };
  return { title: "", name: words.join(" "), detected: false, uncertainSpelling };
}

export const withTitle = (title: Title, name: string) => [title, name].filter(Boolean).join(" ");
