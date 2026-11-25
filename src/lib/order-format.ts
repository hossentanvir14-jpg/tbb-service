/**
 * Order Formatter: parses pasted Nuport/plain order text locally (no AI),
 * maps products to the official price list and computes totals deterministically.
 */

export const ORDER_PRODUCTS = [
  { name: "Majufol", price: 250 },
  { name: "Lip Balm", price: 550 },
  { name: "Secret Facepack", price: 380 },
  { name: "Secret Hairpack", price: 390 },
  { name: "Secret Dandruffpack", price: 450 },
  { name: "Secret Acnepack", price: 420 },
  { name: "Secret Pore Minimizer Pack", price: 430 },
  { name: "Secret Bodypack", price: 450 },
  { name: "Secret Hair Oil 100 ml", price: 800 },
  { name: "Melasma Pack", price: 650 },
  { name: "Melasma Cream", price: 850 },
  { name: "Night Cream", price: 950 },
  { name: "Hair Oil 250 ml", price: 1800 },
  { name: "Hair Oil 200 ml", price: 1500 },
  { name: "Shampoo", price: 750 },
  { name: "Acne Gel/Cream", price: 850 },
] as const;

export type ProductName = (typeof ORDER_PRODUCTS)[number]["name"];

export const ZONE_CHARGE = { dhaka: 70, special: 100, outside: 120 } as const;
export type Zone = keyof typeof ZONE_CHARGE;
export const SPECIAL_ZONES = ["Tongi", "Savar", "Gazipur", "Ashulia", "Narayanganj", "Keraniganj"];
const SPECIAL_RE = /tongi|টঙ্গী|টংগী|savar|সাভার|gazipur|গাজীপুর|ashulia|আশুলিয়া|narayan\s*ganj|নারায়ণগঞ্জ|নারায়নগঞ্জ|keraniganj|কেরানীগঞ্জ/i;
const DHAKA_RE = /dhaka|ঢাকা/i;
const DISTRICTS =
  "bagerhat bandarban barguna barishal barisal bhola bogura bogra brahmanbaria chandpur chapainawabganj chattogram chittagong chuadanga cox's bazar coxs bazar cumilla comilla dinajpur faridpur feni gaibandha gopalganj habiganj jamalpur jashore jessore jhalokati jhenaidah joypurhat khagrachhari khulna kishoreganj kurigram kushtia lakshmipur lalmonirhat madaripur magura manikganj meherpur moulvibazar munshiganj mymensingh naogaon narail narsingdi natore netrokona nilphamari noakhali pabna panchagarh patuakhali pirojpur rajbari rajshahi rangamati rangpur satkhira shariatpur sherpur sirajganj sunamganj sylhet tangail thakurgaon"
    .split(" ");
const DISTRICT_BN = /চট্টগ্রাম|সিলেট|খুলনা|রাজশাহী|বরিশাল|রংপুর|ময়মনসিংহ|কুমিল্লা|নোয়াখালী|ফেনী|বগুড়া|যশোর|কক্সবাজার|টাঙ্গাইল|নরসিংদী|মুন্সীগঞ্জ|মানিকগঞ্জ/;

/** Six special zones first, then Dhaka city, then any other named district. */
export function deliveryZone(address: string): Zone | null {
  if (SPECIAL_RE.test(address)) return "special";
  if (DHAKA_RE.test(address)) return "dhaka";
  const a = address.toLowerCase();
  if (DISTRICT_BN.test(address) || DISTRICTS.some((d) => new RegExp(`\\b${d}\\b`).test(a))) return "outside";
  return null;
}

// ---------- product mapping ----------
const ALIASES: [RegExp, ProductName][] = [
  [/majufol|মাজুফল/, "Majufol"],
  [/lipbalm|লিপবাম/, "Lip Balm"],
  [/facepack|ফেসপ্যাক|ফেইসপ্যাক/, "Secret Facepack"],
  [/dandruff|ড্যানড্রাফ|ডেনড্রাফ/, "Secret Dandruffpack"],
  [/hairpack|হেয়ারপ্যাক|হেয়ারপ্যাক|হেয়ারপ্যাক/, "Secret Hairpack"],
  [/acnepack|একনিপ্যাক|একনেপ্যাক|এ্যাকনিপ্যাক/, "Secret Acnepack"],
  [/pore|পোর/, "Secret Pore Minimizer Pack"],
  [/bodypack|বডিপ্যাক/, "Secret Bodypack"],
  [/melasmapack|মেলাসমাপ্যাক/, "Melasma Pack"],
  [/melasmacream|মেলাসমাক্রিম/, "Melasma Cream"],
  [/nightcream|নাইটক্রিম/, "Night Cream"],
  [/shampoo|শ্যাম্পু|শ্যাম্পো/, "Shampoo"],
  [/acne(gel|cream)|একনি(জেল|ক্রিম)/, "Acne Gel/Cream"],
];
const norm = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/[\s\-_.()]/g, "").replace(/^secret|^সিক্রেট/, "").replace(/secret|সিক্রেট/g, "");

export type ProductMatch = { product: ProductName } | { gift: true } | { unclear: true } | null;

export function mapProduct(raw: string): ProductMatch {
  const s = raw.normalize("NFC");
  if (/gift|গিফট|ফ্রি|free|100\s*(gm|g\b|গ্রাম)/i.test(s)) return { gift: true };
  const n = norm(s);
  if (!n) return null;
  if (/hairoil|হেয়ারঅয়েল|হেয়ারওয়েল|হেয়ারঅয়েল|oil|অয়েল|অয়েল/.test(n)) {
    if (/250/.test(n)) return { product: "Hair Oil 250 ml" };
    if (/200/.test(n)) return { product: "Hair Oil 200 ml" };
    if (/100/.test(n)) return { product: "Secret Hair Oil 100 ml" };
    return { unclear: true };
  }
  for (const [re, p] of ALIASES) if (re.test(n)) return { product: p };
  return null;
}

// ---------- parsing ----------
export type Parsed = {
  orderId: string;
  name: string;
  phone: string;
  address: string;
  products: { name: ProductName; qty: number }[];
  gifts: string[];
  unclear: string[];
  deliveryFee: number | null;
  discount: number;
};

const PHONE_RE = /(?:\+?88)?0?1[3-9]\d{2}[\s-]?\d{6}/;
const num = (s: string) => {
  const m = s.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  return m ? Math.abs(Math.round(Number(m[0]))) : null;
};
const clean = (s: string) =>
  s.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/<img[^>]*>/gi, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim();

type Label = "order" | "name" | "phone" | "address" | "product" | "sku" | "qty" | "fee" | "discount" | "ignore";
const LABELS: [RegExp, Label][] = [
  [/^(nuport\s*)?(order\s*(id|no|number)|invoice(\s*(id|no))?)\s*#?$/i, "order"],
  [/^(customer(\s*name)?|name|full\s*name)$/i, "name"],
  [/^(customer\s*)?(phone|mobile|contact)(\s*(no|number))?$/i, "phone"],
  [/^(drop[\s-]*off(\s*location)?|shipping(\s*address)?|delivery\s*address|address)$/i, "address"],
  [/^(product(\s*name)?|item|products)$/i, "product"],
  [/^sku$/i, "sku"],
  [/^(requested\s*)?(qty|quantity)$/i, "qty"],
  [/^(nuport\s*)?delivery\s*(fee|charge|cost)$/i, "fee"],
  [/^discount$/i, "discount"],
  [/^(source|assignee|creation\s*date|shipping\s*date|delivery\s*type|delivery\s*partner|pick\s*up(\s*location)?|pickup(\s*location)?|payment\s*history|associated\s*costs?|courier\s*delivery\s*cost|cod\s*cost|purchase\s*cost|internal\s*notes?|notes?|advance(\s*payment)?|total(\s*receivable)?|paid|due|sub\s*total|price|unit\s*price|status)$/i, "ignore"],
];
const labelOf = (s: string): Label | null => {
  const t = clean(s).replace(/[:：]\s*$/, "").trim();
  for (const [re, l] of LABELS) if (re.test(t)) return l;
  return null;
};

export function parseOrder(input: string): Parsed {
  const p: Parsed = { orderId: "", name: "", phone: "", address: "", products: [], gifts: [], unclear: [], deliveryFee: null, discount: 0 };
  const lines = input.replace(/\r/g, "").split("\n");
  const pkg = input.match(/\bPKG-\d+\b/i);
  if (pkg) p.orderId = pkg[0].toUpperCase();

  const addProduct = (raw: string, qty: number) => {
    const m = mapProduct(raw);
    if (!m) return false;
    if ("product" in m) {
      const ex = p.products.find((x) => x.name === m.product);
      if (ex) ex.qty += qty; else p.products.push({ name: m.product, qty });
    } else if ("gift" in m) p.gifts.push(clean(raw));
    else p.unclear.push(clean(raw));
    return true;
  };

  // 1) Markdown / tab tables with a product column.
  const consumed = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    const row = splitRow(lines[i]!);
    if (!row) continue;
    const h = row.map((c) => clean(c).toLowerCase());
    const pi = h.findIndex((c) => /product\s*name|^product$|^item$/.test(c));
    if (pi < 0) {
      // two-column key | value rows (e.g. "| Delivery Fee | 120 |")
      if (row.length >= 2) {
        const l = labelOf(row[0]!);
        if (l === "fee") p.deliveryFee = num(row[row.length - 1]!) ?? p.deliveryFee;
        if (l === "discount") p.discount = num(row[row.length - 1]!) ?? 0;
        if (l) consumed.add(i);
      }
      continue;
    }
    const si = h.findIndex((c) => /^sku$/.test(c));
    const qi = h.findIndex((c) => /requested\s*qty|^qty$|quantity/.test(c));
    consumed.add(i);
    for (let j = i + 1; j < lines.length; j++) {
      const r = splitRow(lines[j]!);
      if (!r) break;
      consumed.add(j);
      if (r.every((c) => /^[\s:-]*$/.test(c))) continue;
      const kl = labelOf(r[0] ?? "") ?? (r.length < h.length ? labelOf(r.find((c) => clean(c)) ?? "") : null);
      if (kl) {
        const v = r[r.length - 1] ?? "";
        if (kl === "fee") p.deliveryFee = num(v) ?? p.deliveryFee;
        if (kl === "discount") p.discount = num(v) ?? 0;
        i = j;
        continue;
      }
      const name = r[pi] ?? "";
      const qty = qi >= 0 ? num(r[qi] ?? "") || 1 : 1;
      if (!addProduct(name, qty) && si >= 0) addProduct(r[si] ?? "", qty) || p.unclear.push(clean(name));
      i = j;
    }
  }

  // 2) "Label: value" lines and heading-then-value blocks.
  let pending: { raw: string; sku: string } | null = null;
  let pendingQty: number | null = null;
  const flush = () => {
    if (!pending) return;
    if (!addProduct(pending.raw, pendingQty ?? 1) && !(pending.sku && addProduct(pending.sku, pendingQty ?? 1)))
      p.unclear.push(clean(pending.raw || pending.sku));
    pending = null;
    pendingQty = null;
  };
  const unlabelled: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (consumed.has(i)) continue;
    const raw = lines[i]!;
    const text = clean(raw);
    if (!text) continue;
    let label: Label | null = null;
    let value = "";
    const kv = text.match(/^([^:：]{2,40})[:：]\s*(.*)$/);
    if (kv && (label = labelOf(kv[1]!))) value = kv[2]!.trim();
    else if ((label = labelOf(text))) {
      // heading: value is the next non-empty line
      let j = i + 1;
      while (j < lines.length && !clean(lines[j]!)) j++;
      if (j < lines.length && !labelOf(clean(lines[j]!).replace(/[:：].*$/, ""))) { value = clean(lines[j]!); i = j; }
    }
    if (!label) { unlabelled.push(text); continue; }
    switch (label) {
      case "order": if (!p.orderId) p.orderId = value.replace(/^#/, "").trim(); break;
      case "name": if (!p.name && value && !PHONE_RE.test(value)) p.name = value; else if (!p.phone && PHONE_RE.test(value)) p.phone = value.match(PHONE_RE)![0]; break;
      case "phone": if (!p.phone) p.phone = (value.match(PHONE_RE)?.[0] ?? value).trim(); break;
      case "address": if (!p.address) p.address = value; break;
      case "product": flush(); pending = { raw: value, sku: "" }; break;
      case "sku": if (pending) pending.sku = value; else { pending = { raw: "", sku: value }; } break;
      case "qty": pendingQty = num(value) || 1; break;
      case "fee": p.deliveryFee = num(value); break;
      case "discount": p.discount = num(value) ?? 0; break;
    }
  }
  flush();

  // 3) Plain, unlabelled order (old style): id, name, phone, address, products in any order.
  for (const t of unlabelled) {
    const id = t.match(/^order\s*id\s*#?\s*:?\s*([\w-]+)/i);
    if (id) { if (!p.orderId) p.orderId = id[1]!; continue; }
    if (!p.phone && PHONE_RE.test(t) && t.replace(/[\d\s+\-]/g, "").length < 3) { p.phone = t.match(PHONE_RE)![0]; continue; }
    const parts = t.split(/\s*[+,&]\s*|\s+and\s+/i).filter(Boolean);
    if (p.products.length === 0 && parts.length && parts.every((x) => mapProduct(x.replace(/[x×]\s*\d+$/i, "")))) {
      for (const x of parts) addProduct(x.replace(/[x×]\s*\d+$/i, ""), num(x.match(/[x×]\s*(\d+)$/i)?.[1] ?? "") || 1);
      continue;
    }
    if (!p.address && (deliveryZone(t) || /,/.test(t))) { p.address = t; continue; }
    if (!p.name && /^[\p{L} .'-]{2,60}$/u.test(t)) p.name = t;
  }
  return p;
}

function splitRow(line: string): string[] | null {
  const t = line.trim();
  if (t.startsWith("|") && t.endsWith("|") && t.length > 2) return t.slice(1, -1).split("|").map((c) => c.trim());
  if (t.includes("\t")) return t.split("\t").map((c) => c.trim());
  return null;
}

// ---------- output ----------
const cap = (s: string) => s.replace(/^\s*(\S)/, (m) => m.toUpperCase());
/** "ms.saiba newaz" -> "Ms. Saiba Newaz"; Bangla names unchanged. */
export const formatName = (s: string) =>
  s.trim().replace(/^(mrs|mr|ms|md|dr)\.\s*/i, (m, t: string) => `${t}. `).replace(/\s+/g, " ")
    .replace(/(^|\s)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());

/** "100 gm hairpack gift" -> "Gift Hairpack" (listed, never priced). */
function giftName(raw: string): string {
  const rest = raw.replace(/gift|গিফট|free|ফ্রি|100\s*(gm|g\b|গ্রাম)/gi, " ").trim();
  const m = rest ? mapProduct(rest) : null;
  return m && "product" in m ? `Gift ${m.product.replace(/^Secret /, "")}` : "Gift";
}

export type FormatResult = { text: string; total: number | null; issues: string[] };

export function formatOrder(p: Parsed): FormatResult {
  const issues: string[] = [];
  const lines: string[] = [];
  const id = p.orderId.replace(/^\s*order\s*id\s*#?\s*/i, "").trim();
  lines.push(id ? `Order id#${id}` : "Missing: Order ID");
  const name = p.name.trim(), phone = p.phone.trim();
  const address = p.address.replace(/\s*\n\s*/g, ", ").replace(/\s+/g, " ").trim();
  lines.push(name ? `Customer Name: ${formatName(name)}` : "Missing: Customer Name");
  lines.push(phone ? `Phone: ${phone}` : "Missing: Phone");
  lines.push(address ? `Full address: ${cap(address)}` : "Missing: Address");

  const items = ORDER_PRODUCTS.map((o) => ({ ...o, qty: p.products.filter((x) => x.name === o.name).reduce((a, x) => a + Math.max(1, Math.floor(x.qty)), 0) })).filter((o) => o.qty);
  const listed = [...items.map((o) => (o.qty > 1 ? `${o.name} × ${o.qty}` : o.name)), ...p.gifts.map(giftName)];
  lines.push(listed.length ? `Product list: ${listed.join(", ")}` : "Missing: Product List");
  for (const u of p.unclear) issues.push(`Please confirm the product "${u}" — it could not be matched to the official price list.`);

  let charge: number | null = p.deliveryFee;
  if (charge === null && address) {
    const z = deliveryZone(address);
    if (z) charge = ZONE_CHARGE[z];
    else issues.push("Please confirm the delivery area — it could not be identified from the address, and no Delivery Fee was found.");
  }
  if (!id || !name || !phone || !address || !items.length || issues.length || charge === null)
    return { text: lines.join("\n"), total: null, issues };

  const discount = Math.max(0, Math.round(p.discount || 0));
  const total = items.reduce((a, o) => a + o.price * o.qty, 0) + charge - discount;
  lines.push(`(${items.map((o) => (o.qty > 1 ? `${o.price} × ${o.qty}` : `${o.price}`)).join(" + ")} + delivery cost ${charge} TK${discount ? ` – discount ${discount} TK` : ""})`);
  lines.push(`Total: ${total} TK`);
  return { text: lines.join("\n"), total, issues };
}

export const generateOrderText = (input: string) => formatOrder(parseOrder(input));
