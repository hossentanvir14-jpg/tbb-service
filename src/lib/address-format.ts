/**
 * Auto Address Formatter: deterministic Bangladeshi address cleanup (no AI).
 * Removes labels/duplicates and orders parts House → Road → Area/landmarks → Post Office → Thana → District → Division.
 * Never invents a part; flags missing district for verification.
 */
const DISTRICTS_EN =
  "bagerhat bandarban barguna barishal barisal bhola bogura bogra brahmanbaria chandpur chapainawabganj chattogram chittagong chuadanga coxsbazar cumilla comilla dhaka dinajpur faridpur feni gaibandha gazipur gopalganj habiganj jamalpur jashore jessore jhalokati jhalokathi jhenaidah joypurhat khagrachhari khagrachari khulna kishoreganj kurigram kushtia lakshmipur laxmipur lalmonirhat madaripur magura manikganj meherpur moulvibazar maulvibazar munshiganj mymensingh naogaon narail narayanganj narsingdi natore netrokona nilphamari noakhali pabna panchagarh patuakhali pirojpur rajbari rajshahi rangamati rangpur satkhira shariatpur sherpur sirajganj sunamganj sylhet tangail thakurgaon"
    .split(" ");
const DISTRICTS_BN =
  "বাগেরহাট বান্দরবান বরগুনা বরিশাল ভোলা বগুড়া ব্রাহ্মণবাড়িয়া চাঁদপুর চাঁপাইনবাবগঞ্জ চট্টগ্রাম চুয়াডাঙ্গা কক্সবাজার কুমিল্লা ঢাকা দিনাজপুর ফরিদপুর ফেনী গাইবান্ধা গাজীপুর গোপালগঞ্জ হবিগঞ্জ জামালপুর যশোর ঝালকাঠি ঝিনাইদহ জয়পুরহাট খাগড়াছড়ি খুলনা কিশোরগঞ্জ কুড়িগ্রাম কুষ্টিয়া লক্ষ্মীপুর লালমনিরহাট মাদারীপুর মাগুরা মানিকগঞ্জ মেহেরপুর মৌলভীবাজার মুন্সীগঞ্জ মুন্সিগঞ্জ ময়মনসিংহ নওগাঁ নড়াইল নারায়ণগঞ্জ নারায়নগঞ্জ নরসিংদী নাটোর নেত্রকোনা নীলফামারী নোয়াখালী পাবনা পঞ্চগড় পটুয়াখালী পিরোজপুর রাজবাড়ী রাজশাহী রাঙ্গামাটি রংপুর সাতক্ষীরা শরীয়তপুর শেরপুর সিরাজগঞ্জ সুনামগঞ্জ সিলেট টাঙ্গাইল ঠাকুরগাঁও"
    .split(" ");

type Kind = "house" | "road" | "area" | "post" | "thana" | "district" | "division";
const RANK: Record<Kind, number> = { house: 0, road: 1, area: 2, post: 3, thana: 4, district: 5, division: 6 };

const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const isDistrict = (s: string) => DISTRICTS_EN.includes(key(s)) || DISTRICTS_BN.includes(s.replace(/\s+/g, ""));
const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s.\-–:]+|[\s.\-–:]+$/g, "").trim();
const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function classify(raw: string): { text: string; kind: Kind } | null {
  let t = tidy(raw.replace(/\(\s*\d{4}\s*\)/g, "").replace(/\b\d{4}\b(?=\s*$)/, ""));
  if (!t) return null;
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^(?:district|zilla|zila|জেলা)\s*[:：-]?\s*(.+)$/i))) return { text: tidy(m[1]!), kind: "district" };
  if ((m = t.match(/^(.+?)\s+(?:district|zilla|zila|জেলা)$/i))) return { text: tidy(m[1]!), kind: "district" };
  if ((m = t.match(/^(?:division|বিভাগ)\s*[:：-]?\s*(.+)$/i)) || (m = t.match(/^(.+?)\s+(?:division|বিভাগ)$/i)))
    return { text: tidy(m[1]!), kind: "division" };
  if ((m = t.match(/^(?:thana|upazila|upazilla|ps|p\.s\.?|থানা|উপজেলা)\s*[:：-]?\s*(.+)$/i))) return { text: tidy(m[1]!), kind: "thana" };
  if ((m = t.match(/^(.+?)\s+(?:thana|upazila|upazilla|থানা|উপজেলা)$/i))) return { text: tidy(m[1]!), kind: "thana" };
  if ((m = t.match(/^(?:post\s*office|p\.?\s*o\.?|ডাকঘর|পোস্ট\s*অফিস)\s*[:：-]?\s*(.+)$/i))) return { text: tidy(m[1]!), kind: "post" };
  t = t.replace(/^near\s*by\b/i, "Near");
  if (/^(house|flat|h\s*#|h-?\s*\d|holding|বাসা|বাড়ি|ফ্ল্যাট)/i.test(t)) return { text: t, kind: "house" };
  if (/^(road|rd\b|r\s*#|lane|সড়ক|রোড)/i.test(t)) return { text: t, kind: "road" };
  if (isDistrict(t)) return { text: t, kind: "district" };
  if (/\bsadar$|সদর$/i.test(t)) return { text: t, kind: "thana" };
  return { text: t, kind: "area" };
}

export type AddressResult = { text: string; issues: string[] };

export function formatAddress(input: string): AddressResult {
  const pieces = input.split(/\s*(?:,|\n|;|।)\s*/).map((p) => classify(p)).filter((p): p is { text: string; kind: Kind } => !!p && !!p.text);
  const byKey = new Map<string, { text: string; kind: Kind; order: number }>();
  pieces.forEach((p, order) => {
    const k = key(p.text);
    const prev = byKey.get(k);
    if (!prev) return void byKey.set(k, { ...p, order });
    // Duplicate: keep the more specific role and the tighter spelling (fewest spaces).
    const kind = RANK[p.kind] > RANK[prev.kind] && p.kind !== "area" ? p.kind : prev.kind;
    const text = (p.text.split(" ").length < prev.text.split(" ").length) ? p.text : prev.text;
    byKey.set(k, { text, kind, order: prev.order });
  });
  const list = [...byKey.values()];
  // Drop a post office equal to the district, and parts fully repeated inside a longer part (e.g. "Bhola" when "Bhola District" already kept).
  const districtKeys = new Set(list.filter((p) => p.kind === "district").map((p) => key(p.text)));
  const kept = list.filter((p) => !(p.kind === "post" && districtKeys.has(key(p.text))));
  kept.sort((a, b) => (a.kind === "area" && b.kind === "area") || a.kind === b.kind ? a.order - b.order : RANK[a.kind] - RANK[b.kind]);
  const issues: string[] = [];
  if (!kept.length) return { text: "", issues: ["Please paste an address."] };
  if (!districtKeys.size) issues.push("District not found — please verify the address.");
  return { text: kept.map((p) => capFirst(p.text)).join(", "), issues };
}
