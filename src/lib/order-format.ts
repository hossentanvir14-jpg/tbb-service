import { formatOrderCopyAddress } from "@/lib/delivery-address";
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

export const ZONE_CHARGE = { dhaka: 50, special: 80, outside: 100 } as const;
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

export type ProductMatch = { product: ProductName } | { gift: string } | { unclear: true } | null;

/** Known Nuport SKU codes (normalized: lowercase, no spaces/dashes). */
const SKUS: Record<string, ProductMatch> = {
  pkgmrp: { product: "Melasma Pack" },
  pkgagc: { product: "Acne Gel/Cream" },
  hairpack: { product: "Secret Hairpack" },
  hairp100gm: { gift: "Gift Hairpack" },
  acnepack: { product: "Secret Acnepack" },
  facepack: { product: "Secret Facepack" },
  dandruffpack: { product: "Secret Dandruffpack" },
  bodypack: { product: "Secret Bodypack" },
  hairoil100ml: { product: "Secret Hair Oil 100 ml" },
  ho100ml: { product: "Secret Hair Oil 100 ml" },
  facep100gm: { gift: "Gift Facepack" },
};

const GIFT_WORD = /gift|গিফট|ফ্রি|free/i;
const GIFT_SIZE = /100\s*(gm|g\b|গ্রাম)/i;

export function mapProduct(raw: string): ProductMatch {
  const s = decode(raw).normalize("NFC");
  const sku = SKUS[s.toLowerCase().replace(/[\s\-_.]/g, "")];
  if (sku) return sku;
  // A gift is named as one ("Gift", "Free") or is a 100 gm pack that is not a "Secret" product.
  if (GIFT_WORD.test(s) || (GIFT_SIZE.test(s) && !/secret|সিক্রেট/i.test(s))) return { gift: giftName(s) };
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

/** "100 gm hairpack gift" -> "Gift Hairpack" (listed, never priced). */
function giftName(raw: string): string {
  const rest = raw.replace(/gift|গিফট|free|ফ্রি|item|100\s*(gm|g\b|গ্রাম)/gi, " ").replace(/[()]/g, " ").trim();
  const m = rest ? mapProduct(rest) : null;
  return m && "product" in m ? `Gift ${m.product.replace(/^Secret /, "")}` : "Gift Item";
}

/** Decodes HTML entities and backslash escapes from copied page text. */
export function decode(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\([|*_#\[\]()`>-])/g, "$1");
}

/** Page words that are never customer details. */
const NOISE = /^(orders?|dashboard|details|logs|order\s*overview|billing|shipping|billing\s*(&|and)?\s*shipping|payments?\s*history|associated\s*costs?|attachments?|messenger|pathao|delivery\s*operations|customer\s*(and|&)\s*locations?|locations?|products?|summary|overview|edit|print|back|actions?)$/i;

// ---------- parsing ----------
export type Parsed = {
  orderId: string;
  name: string;
  phone: string;
  address: string;
  /** Nuport's own order status, shown beside (never inside) the preserved order-copy text. */
  orderStatus: string | null;
  /** price = actual unit price from Nuport (after product-level discount); absent = official price list. */
  products: { name: ProductName; qty: number; price?: number }[];
  gifts: string[];
  unclear: string[];
  deliveryFee: number | null;
  /** Nuport confirmed free delivery (fee 0): no charge is added and no zone charge is guessed. */
  deliveryFree?: boolean;
  discount: number;
  /** Set only for orders loaded from Nuport: exact names and financial values, never recalculated. */
  nuport?: NuportFinance;
};

export type NuportFinance = {
  items: { name: string; qty: number; price: number | null; gift: boolean }[];
  totalAmount: number | null;
  deliveryFee: number | null;
  discount: number | null;
  advance: number | null;
  receivable: number | null;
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
  const p: Parsed = { orderId: "", name: "", phone: "", address: "", orderStatus: null, products: [], gifts: [], unclear: [], deliveryFee: null, discount: 0 };
  const lines = decode(input.replace(/\r/g, "").replace(/\\n/g, "\n")).split("\n");
  const pkg = input.match(/\bPKG-\d+\b/i);
  if (pkg) p.orderId = pkg[0].toUpperCase();

  const addProduct = (raw: string, qty: number) => {
    const m = mapProduct(raw);
    if (!m) return false;
    if ("product" in m) {
      const ex = p.products.find((x) => x.name === m.product);
      if (ex) ex.qty += qty; else p.products.push({ name: m.product, qty });
    } else if ("gift" in m) p.gifts.push(qty > 1 ? `${m.gift} × ${qty}` : m.gift);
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
        if (l === "fee") p.deliveryFee = num(row[row.length - 1]!) || p.deliveryFee;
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
        if (kl === "fee") p.deliveryFee = num(v) || p.deliveryFee;
        if (kl === "discount") p.discount = num(v) ?? 0;
        i = j;
        continue;
      }
      const name = r[pi] ?? "";
      const qty = qi >= 0 ? num(r[qi] ?? "") || 1 : 1;
      const sku = si >= 0 ? clean(r[si] ?? "") : "";
      if (!clean(name) && !sku) continue;
      if (!(sku && SKUS[sku.toLowerCase().replace(/[\s\-_.]/g, "")] && addProduct(sku, qty)) && !addProduct(name, qty) && !(sku && addProduct(sku, qty)))
        p.unclear.push(clean(name) || sku);
      i = j;
    }
  }

  // 2) "Label: value" lines and heading-then-value blocks.
  let pending: { raw: string; sku: string } | null = null;
  let pendingQty: number | null = null;
  const flush = () => {
    if (!pending) return;
    const q = pendingQty ?? 1;
    const known = pending.sku && SKUS[pending.sku.toLowerCase().replace(/[\s\-_.]/g, "")];
    if (!(known && addProduct(pending.sku, q)) && !(pending.raw && addProduct(pending.raw, q)) && !(pending.sku && addProduct(pending.sku, q)))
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
      while (j < lines.length && (!clean(lines[j]!) || NOISE.test(clean(lines[j]!).replace(/[:：]\s*$/, "")))) j++;
      if (j < lines.length && !labelOf(clean(lines[j]!).replace(/[:：].*$/, ""))) { value = clean(lines[j]!); i = j; }
    }
    if (!label) { if (!NOISE.test(text.replace(/[:：]\s*$/, ""))) unlabelled.push(text); continue; }
    if (label !== "ignore" && !value) {
      // "Drop-off Location: Billing" style: take the next real line
      let j = i + 1;
      while (j < lines.length && (!clean(lines[j]!) || NOISE.test(clean(lines[j]!).replace(/[:：]\s*$/, "")))) j++;
      if (j < lines.length && !labelOf(clean(lines[j]!).replace(/[:：].*$/, ""))) { value = clean(lines[j]!); i = j; }
    }
    if (NOISE.test(value)) value = "";
    switch (label) {
      case "order": if (!p.orderId) p.orderId = value.replace(/^#/, "").trim(); break;
      case "name": if (!p.name && value && !PHONE_RE.test(value)) p.name = value; else if (!p.phone && PHONE_RE.test(value)) p.phone = value.match(PHONE_RE)![0]; break;
      case "phone": if (!p.phone) p.phone = (value.match(PHONE_RE)?.[0] ?? value).trim(); break;
      case "address": if (!p.address) p.address = value; break;
      case "product": flush(); pending = { raw: value, sku: "" }; break;
      case "sku": if (pending) pending.sku = value; else { pending = { raw: "", sku: value }; } break;
      case "qty": pendingQty = num(value) || 1; break;
      case "fee": { const f = num(value); if (f) p.deliveryFee = f; break; }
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

const isPlace = (part: string) => {
  const t = part.replace(/^(district|zilla|জেলা)\s*[:：]?\s*/i, "").trim().toLowerCase();
  return t === "dhaka" || t === "ঢাকা" || SPECIAL_RE.test(t) && t.split(" ").length <= 2 || DISTRICTS.includes(t) || DISTRICT_BN.test(t) && t.split(" ").length === 1;
};
/** Moves a district that sits in the middle of the address to the end. */
export function districtLast(address: string): string {
  const parts = address.split(/\s*,\s*/).filter(Boolean);
  if (parts.length < 2 || isPlace(parts[parts.length - 1]!)) return parts.join(", ") || address;
  const i = parts.findIndex(isPlace);
  if (i < 0) return parts.join(", ");
  const [d] = parts.splice(i, 1);
  return [...parts, d].join(", ");
}

/** Order-copy address: the Auto Address Formatter's cleanup (translation, symbol
 * removal, area → thana → district order, never adds a district). */
export function cleanAddress(a: string): string {
  const t = formatOrderCopyAddress(a);
  return t || a.trim();
}

export type FormatResult = { text: string; total: number | null; issues: string[] };

export function formatOrder(p: Parsed): FormatResult {
  if (p.nuport) return formatNuportOrder(p, p.nuport);
  const issues: string[] = [];
  const lines: string[] = [];
  const id = p.orderId.replace(/^\s*order\s*id\s*#?\s*/i, "").trim();
  lines.push(id ? `Order ID#${id}` : "Missing: Order ID");
  const name = p.name.trim(), phone = p.phone.trim();
  const address = cleanAddress(p.address.replace(/\s*\n\s*/g, ", ").replace(/\s+/g, " ").trim());
  lines.push(name ? `Name: ${formatName(name)}` : "Missing: Name");
  lines.push(phone ? `Phone: ${phone}` : "Missing: Phone");
  lines.push(address ? `Full address: ${cap(address)}` : "Missing: Address");

  // Official list order; same product at the same price merges, a different actual price stays separate.
  const items: { name: ProductName; price: number; qty: number }[] = [];
  for (const o of ORDER_PRODUCTS)
    for (const x of p.products.filter((y) => y.name === o.name)) {
      const price = x.price ?? o.price, qty = Math.max(1, Math.floor(x.qty));
      const ex = items.find((i) => i.name === o.name && i.price === price);
      if (ex) ex.qty += qty; else items.push({ name: o.name, price, qty });
    }
  const listed = [...items.map((o) => (o.qty > 1 ? `${o.name} × ${o.qty}` : o.name)), ...p.gifts];
  lines.push(listed.length ? `Product list: ${listed.join(", ")}` : "Missing: Product List");
  for (const u of p.unclear) issues.push(`Please confirm the product "${u}" — it could not be matched to the official price list.`);

  let charge: number | null = p.deliveryFree ? 0 : p.deliveryFee;
  if (charge === null && address) {
    const z = deliveryZone(address);
    if (z) charge = ZONE_CHARGE[z];
    else issues.push("Please confirm the delivery area — it could not be identified from the address, and no Delivery Fee was found.");
  }
  if (!id || !name || !phone || !address || !items.length || issues.length || charge === null)
    return { text: lines.join("\n"), total: null, issues };

  const discount = Math.max(0, Math.round(p.discount || 0));
  const total = items.reduce((a, o) => a + o.price * o.qty, 0) + charge - discount;
  const delivery = p.deliveryFree ? "" : ` + delivery cost ${charge} TK`;
  lines.push(`(${items.map((o) => (o.qty > 1 ? `${o.price} × ${o.qty}` : `${o.price}`)).join(" + ")}${delivery}${discount ? ` – discount ${discount} TK` : ""})${p.deliveryFree ? " Delivery Charge Free" : ""}`);
  lines.push(`Total: ${total} TK`);
  return { text: lines.join("\n"), total, issues };
}

const GIFT_NAME = /gift|free|গিফট|ফ্রি/i;
const listPos = (name: string) => {
  const m = mapProduct(name);
  const i = m && "product" in m ? ORDER_PRODUCTS.findIndex((o) => o.name === m.product) : -1;
  return i < 0 ? ORDER_PRODUCTS.length : i;
};

const BENGALI = /[\u0980-\u09FF]/;
/** Nuport name for the order copy: leading "PKG" removed; Bengali names become the standard English name (null = no English match). */
export function nuportDisplayName(raw: string): string | null {
  const n = raw.trim().replace(/^PKG(?:[\s\-_:]+|(?=[A-Z][a-z]))/, "").trim() || raw.trim();
  if (!BENGALI.test(n)) return n;
  const m = mapProduct(n);
  return m && "product" in m ? m.product : m && "gift" in m && m.gift !== "Gift Item" ? m.gift : null;
}

/** Nuport order: names exactly as Nuport stores them, every amount exactly as Nuport reports it. */
function formatNuportOrder(p: Parsed, f: NuportFinance): FormatResult {
  const issues: string[] = [];
  const lines: string[] = [];
  const id = p.orderId.trim();
  lines.push(id ? `Order ID#${id}` : "Missing: Order ID");
  const name = p.name.trim(), phone = p.phone.trim();
  const address = cleanAddress(p.address.replace(/\s*\n\s*/g, ", ").replace(/\s+/g, " ").trim());
  lines.push(name ? `Name: ${formatName(name)}` : "Missing: Name");
  lines.push(phone ? `Phone: ${phone}` : "Missing: Phone");
  lines.push(address ? `Full address: ${cap(address)}` : "Missing: Address");

  // Paid items in official list order (stable for unknown names), gifts last; names never rewritten.
  const paid = f.items.filter((i) => !i.gift).map((i, k) => ({ ...i, k })).sort((a, b) => listPos(a.name) - listPos(b.name) || a.k - b.k);
  const gifts = f.items.filter((i) => i.gift);
  const label = (i: { name: string; qty: number }) => {
    const shown = nuportDisplayName(i.name);
    if (shown === null) { issues.push(`Please confirm the product "${i.name}" — no standard English name was found for it.`); return ""; }
    return i.qty > 1 ? `${shown} × ${i.qty}` : shown;
  };
  const listed = [...paid, ...gifts].map(label).filter(Boolean);
  lines.push(listed.length ? `Product list: ${listed.join(", ")}` : "Missing: Product List");

  const missing: string[] = [];
  if (paid.some((i) => i.price === null)) missing.push("product price");
  if (f.deliveryFee === null) missing.push("Delivery Fee");
  if (f.discount === null) missing.push("Discount");
  if (f.receivable === null) missing.push("Total Receivable");
  if (missing.length) issues.push(`Nuport did not return a clear ${missing.join(", ")} for this order, so no total is shown. Please check the order in Nuport.`);
  if (!id || !name || !phone || !address || !listed.length || issues.length) return { text: lines.join("\n"), total: null, issues };

  const parts = paid.map((i) => (i.qty > 1 ? `${i.price} × ${i.qty}` : `${i.price}`)).join(" + ");
  const fee = f.deliveryFee!, discount = f.discount!, advance = f.advance ?? 0;
  lines.push(`(${parts || "0"}${fee > 0 ? ` + delivery cost ${fee} TK` : ""}${discount ? ` – discount ${discount} TK` : ""}${advance ? ` – advance payment ${advance} TK` : ""})${fee === 0 ? " Delivery Charge Free" : ""}`);
  lines.push(`Total: ${f.receivable} TK`);
  return { text: lines.join("\n"), total: f.receivable, issues };
}

export const generateOrderText = (input: string) => formatOrder(parseOrder(input));

// ---------- Nuport API order -> Parsed (no guessing: only fields Nuport returns) ----------
type R = Record<string, unknown>;
const ob = (v: unknown): R | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as R) : null);
const st = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const amt = (v: unknown): number => { const n = Number(st(v).replace(/,/g, "")); return Number.isFinite(n) ? Math.abs(Math.round(n)) : 0; };

/** Nuport delivery fee only: Free flag or 0 → 0; positive → exact; missing or Free-with-charge → null (error). */
export function nuportFee(charge: number | null, free: unknown): number | null {
  if (free === true) return charge === null || charge === 0 ? 0 : null;
  return charge;
}

export function parsedFromNuport(raw: unknown): Parsed {
  const o = ob(raw) ?? {};
  const dist = ob(o["distributor"]), loc = ob(o["location"]);
  // Nuport Customer Address only. Administrative Area fields and location.label
  // must never append to, complete, or replace an incomplete customer address.
  const customerAddress = loc?.["address"];
  const p: Parsed = {
    orderId: st(o["shortId"]) || st(o["internalId"]).replace(/^PKG-/i, ""),
    name: st(dist?.["name"]) || st(loc?.["contactPerson"]),
    phone: st(dist?.["phone"]) || st(loc?.["phone"]),
    address: typeof customerAddress === "string" ? customerAddress.trim() : "",
    orderStatus: st(o["status"]) || null,
    products: [], gifts: [], unclear: [],
    deliveryFee: amt(o["deliveryCharge"]) > 0 ? amt(o["deliveryCharge"]) : null,
    deliveryFree: amt(o["deliveryCharge"]) === 0 && (o["isDeliveryFree"] === true || st(o["deliveryCharge"]) !== ""),
    discount: 0,
  };
  const phone = p.phone.replace(/[^\d]/g, "").replace(/^88/, "");
  if (phone) p.phone = phone;
  for (const it of Array.isArray(o["salesOrderItems"]) ? (o["salesOrderItems"] as unknown[]) : []) {
    const i = ob(it); if (!i) continue;
    const prod = ob(i["product"]);
    const name = st(prod?.["name"]), sku = st(prod?.["sku"]);
    const qty = Math.max(1, Math.floor(amt(i["quantity"]) || 1));
    // Actual unit price after this product's own discount; order discount is separate.
    const unit = st(i["price"]) !== "" ? Math.max(0, amt(i["price"]) - Math.round(amt(i["discountAmount"]) / qty)) : undefined;
    const bySku = sku ? mapProduct(sku) : null;
    const m = bySku && !("unclear" in bySku) ? bySku : name ? mapProduct(name) : null;
    if (m && "product" in m) p.products.push(unit !== undefined && unit > 0 ? { name: m.product, qty, price: unit } : { name: m.product, qty });
    else if (m && "gift" in m) for (let k = 0; k < qty; k++) p.gifts.push(m.gift);
    else p.unclear.push(name || sku || "Unnamed item");
  }
  p.discount = amt(o["discountAmount"]); // order-level only; advance payment and associated costs ignored
  const exact = (v: unknown): number | null => {
    const t = st(v).replace(/,/g, "");
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  };
  const items: NuportFinance["items"] = [];
  for (const it of Array.isArray(o["salesOrderItems"]) ? (o["salesOrderItems"] as unknown[]) : []) {
    const i = ob(it); if (!i) continue;
    const nm = st(ob(i["product"])?.["name"]) || "Unnamed item";
    items.push({ name: nm, qty: Math.max(1, Math.floor(amt(i["quantity"]) || 1)), price: exact(i["price"]), gift: GIFT_NAME.test(nm) });
  }
  p.nuport = {
    items,
    totalAmount: exact(o["totalAmount"]),
    deliveryFee: nuportFee(exact(o["deliveryCharge"]), o["isDeliveryFree"]),
    discount: exact(o["discountAmount"]),
    advance: exact(o["distributorAdvancePayment"]),
    receivable: exact(o["totalDueAmount"]),
  };
  return p;
}
