import upazilaData from "@/content/bd-upazilas.json";

/**
 * Thana/upazila → district reference used to add a missing district only when
 * the match is unique. Official upazilas come from the BBS-coded list in
 * `src/content/bd-upazilas.json`; metropolitan thanas and well-known areas are
 * reviewed additions. `thana: true` entries are administrative units.
 */
export type AdminArea = { english: string; bangla: string[]; district: string; thana: boolean };

const METRO = `Dhaka|T|Adabor|আদাবর
Dhaka|T|Badda|বাড্ডা
Dhaka|T|Banani|বনানী
Dhaka|T|Bangshal|বংশাল
Dhaka|T|Bhashantek|ভাষানটেক
Dhaka|T|Bhatara|ভাটারা|Vatara
Dhaka|T|Cantonment|ক্যান্টনমেন্ট
Dhaka|T|Chawkbazar|চকবাজার
Dhaka|T|Dakshinkhan|দক্ষিণখান
Dhaka|T|Darus Salam|দারুস সালাম
Dhaka|T|Demra|ডেমরা
Dhaka|T|Dhanmondi|ধানমন্ডি
Dhaka|T|Gendaria|গেন্ডারিয়া
Dhaka|T|Gulshan|গুলশান
Dhaka|T|Hazaribagh|হাজারীবাগ
Dhaka|T|Hatirjheel|হাতিরঝিল
Dhaka|T|Jatrabari|যাত্রাবাড়ী
Dhaka|T|Kadamtali|কদমতলী
Dhaka|T|Kafrul|কাফরুল
Dhaka|T|Kalabagan|কলাবাগান
Dhaka|T|Kamrangirchar|কামরাঙ্গীরচর
Dhaka|T|Khilgaon|খিলগাঁও
Dhaka|T|Khilkhet|খিলক্ষেত
Dhaka|T|Lalbagh|লালবাগ
Dhaka|T|Mirpur|মিরপুর
Dhaka|T|Mohammadpur|মোহাম্মদপুর
Dhaka|T|Motijheel|মতিঝিল
Dhaka|T|Mugda|মুগদা
Dhaka|T|New Market|নিউ মার্কেট
Dhaka|T|Pallabi|পল্লবী
Dhaka|T|Paltan|পল্টন
Dhaka|T|Ramna|রমনা
Dhaka|T|Rampura|রামপুরা
Dhaka|T|Rupnagar|রূপনগর
Dhaka|T|Sabujbagh|সবুজবাগ
Dhaka|T|Shah Ali|শাহ আলী
Dhaka|T|Shahbagh|শাহবাগ
Dhaka|T|Shahjahanpur|শাহজাহানপুর
Dhaka|T|Sher-E-Bangla Nagar|শেরেবাংলা নগর
Dhaka|T|Shyampur|শ্যামপুর
Dhaka|T|Sutrapur|সূত্রাপুর
Dhaka|T|Tejgaon|তেজগাঁও
Dhaka|T|Turag|তুরাগ
Dhaka|T|Uttara|উত্তরা
Dhaka|T|Uttarkhan|উত্তরখান
Dhaka|T|Wari|ওয়ারী
Dhaka|T|Biman Bandar|বিমানবন্দর
Dhaka|A|Shyamoli|শ্যামলী
Dhaka|A|Kallyanpur|কল্যাণপুর
Dhaka|A|Agargaon|আগারগাঁও
Dhaka|A|Merul Badda|মেরুল বাড্ডা
Dhaka|A|Nikunja|নিকুঞ্জ
Dhaka|A|Niketan|নিকেতন
Dhaka|A|Mohakhali|মহাখালী
Dhaka|A|Gabtoli|গাবতলী
Dhaka|A|Karwan Bazar|কারওয়ান বাজার
Dhaka|A|Bosundhora|বসুন্ধরা|Bashundhara
Dhaka|A|Bosundhora Residential Area|বসুন্ধরা আবাসিক এলাকা
Dhaka|A|East Bosundhora|পূর্ব বসুন্ধরা
Dhaka|A|Farmgate|ফার্মগেট
Dhaka|A|Malibagh|মালিবাগ
Dhaka|A|Mogbazar|মগবাজার
Dhaka|A|Shantinagar|শান্তিনগর
Dhaka|A|Basabo|বাসাবো
Dhaka|A|Baridhara|বারিধারা
Dhaka|A|Kuril|কুড়িল
Dhaka|A|Banasree|বনশ্রী
Dhaka|A|Aftabnagar|আফতাবনগর
Dhaka|A|Dumni|ডুমনী
Dhaka|A|Ashulia|আশুলিয়া
Dhaka|A|Zinjira|জিঞ্জিরা
Dhaka|A|Hemayetpur|হেমায়েতপুর
Dhaka|A|Baipail|বাইপাইল
Gazipur|A|Tongi|টঙ্গী|টঙ্গি
Narayanganj|A|Fatullah|ফতুল্লা
Narayanganj|A|Siddhirganj|সিদ্ধিরগঞ্জ
Chattogram|T|Panchlaish|পাঁচলাইশ
Chattogram|T|Double Mooring|ডবলমুরিং
Chattogram|T|Halishahar|হালিশহর
Chattogram|T|Pahartali|পাহাড়তলী
Chattogram|T|Bayezid|বায়েজিদ
Chattogram|T|Chandgaon|চান্দগাঁও
Chattogram|T|Bakalia|বাকলিয়া
Chattogram|T|Khulshi|খুলশী
Chattogram|T|Patenga|পতেঙ্গা
Chattogram|A|Agrabad|আগ্রাবাদ`;

export const ADMIN_AREAS: AdminArea[] = [
  ...upazilaData.upazilas.map(([english = "", bangla = "", district = ""]) => ({ english, bangla: [bangla], district, thana: true })),
  ...METRO.split("\n").map((line) => {
    const [district = "", kind, english = "", ...variants] = line.split("|");
    return { english, bangla: variants, district, thana: kind === "T" };
  }),
];

const key = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");
const byName = new Map<string, { districts: Set<string>; thana: boolean }>();
for (const area of ADMIN_AREAS) {
  for (const name of [area.english, ...area.bangla.filter((v) => !/[\u0980-\u09FF]/u.test(v))]) {
    const entry = byName.get(key(name)) ?? { districts: new Set<string>(), thana: false };
    entry.districts.add(area.district);
    entry.thana ||= area.thana;
    byName.set(key(name), entry);
  }
}

/** Districts a place name belongs to; more than one means the name is ambiguous. */
export function lookupAdminArea(name: string): { districts: string[]; thana: boolean } | null {
  const plain = name.replace(/\s+\d+[A-Za-z]?$/, ""); // "Mirpur 10" → Mirpur
  const entry = byName.get(key(plain));
  return entry ? { districts: [...entry.districts], thana: entry.thana && plain === name } : null;
}

/** Bangla spelling → English name pairs for the translation dictionary. */
export const ADMIN_AREA_PAIRS: string[][] = ADMIN_AREAS.map((a) => [a.english, ...a.bangla]);
