import Sanscript from "@indic-transliteration/sanscript";
import { BANGLADESH_LOCALITIES } from "@/lib/bangladesh-localities";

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
Market|বাজার|মার্কেট
School|স্কুল|বিদ্যালয়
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
Munshigonj|Munshiganj`.split("\n").map((line) => line.split("|"));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function normalizeAddressDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)));
}

/** Translate known words/phrases; the caller flags unknown phonetic spellings. */
export function addressToEnglish(input: string): string {
  let text = normalizeAddressDigits(input.normalize("NFC"));
  const replacements: [string, string][] = [];
  for (const [english, ...variants] of [...BANGLADESH_LOCALITIES, ...DISTRICT_PAIRS, ...VOCABULARY]) {
    if (!english) continue;
    for (const variant of variants) if (/[\u0980-\u09FF]/u.test(variant)) replacements.push([variant, english]);
  }
  for (const [alias, canonical] of ALIASES) if (alias && canonical) replacements.push([alias, canonical]);
  // One pass: a named market/union must never be partly translated again.
  const ordered = replacements.sort((a, b) => b[0].length - a[0].length);
  const targets = new Map(ordered.map(([from, to]) => [from.normalize("NFC").toLowerCase(), to]));
  const pattern = ordered.map(([from]) => escape(from.normalize("NFC"))).join("|");
  return text.replace(new RegExp(`(?<![\\p{L}\\p{M}])(?:${pattern})(?![\\p{L}\\p{M}])`, "giu"), (match) => targets.get(match.toLowerCase()) ?? match);
}

/** Script conversion only, not a claim to know an unfamiliar name or instruction's meaning. */
export function transliterateUnknownAddressText(input: string): { text: string; uncertain: string[] } {
  const uncertain: string[] = [];
  // Apply the locality dictionary here too, so direct callers cannot bypass it.
  const text = addressToEnglish(input).replace(/[\u0980-\u09FF]+/gu, (word) => {
    // Bengali's inherent vowel is commonly 'o', not Sanskrit 'a'; a final
    // consonant normally has no vowel. Explicit vowel signs and conjuncts stay.
    // Common locality suffixes attach without an extra vowel (Komol-pur,
    // not Komolo-pur); this is phonetic only and does not translate the name.
    const prepared = word.replace(/অ/g, "ও").replace(/([ক-হড়ঢ়য়])(?=(?:পুর|নগর|গঞ্জ)$)/gu, "$1্");
    const phonetic = prepared.replace(/([ক-হড়ঢ়য়])(?=[ক-হড়ঢ়য়]|$)/gu,
      (consonant, _group, offset: number) => consonant + (offset + consonant.length === prepared.length ? "্" : "ো"));
    const latin = Sanscript.t(phonetic, "bengali", "iast")
      .replace(/[śṣ]/g, "sh")
      .replace(/v/g, "b")
      .replace(/c/g, "ch")
      .normalize("NFD").replace(/\p{M}/gu, "");
    uncertain.push(titleAddress(latin));
    return latin;
  });
  return { text, uncertain: [...new Set(uncertain)] };
}

export function titleAddress(text: string): string {
  const abbreviations = new Set(["PO", "PS", "RD", "H", "R", "PLC", "BD", "DC"]);
  return text.replace(/[A-Za-z]+/g, (word) => abbreviations.has(word.toUpperCase()) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}