/** AI Order Formatter: official prices, delivery zones and deterministic totals. AI only extracts fields. */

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
export const PRODUCT_NAMES = ORDER_PRODUCTS.map((p) => p.name) as ProductName[];

export const ZONE_CHARGE = { dhaka: 70, special: 100, outside: 120 } as const;
export type Zone = keyof typeof ZONE_CHARGE;
export const SPECIAL_ZONES = ["Tongi", "Savar", "Gazipur", "Ashulia", "Narayanganj", "Keraniganj"];
const SPECIAL_RE = [/tongi|টঙ্গী|টংগী/i, /savar|সাভার/i, /gazipur|গাজীপুর/i, /ashulia|আশুলিয়া/i, /narayan\s*ganj|নারায়ণগঞ্জ|নারায়নগঞ্জ/i, /keraniganj|কেরানীগঞ্জ/i];

/** The six special zones always win over the AI's zone guess. */
export function deliveryZone(address: string, aiZone: Zone | "unknown"): Zone | null {
  if (SPECIAL_RE.some((r) => r.test(address))) return "special";
  if (aiZone === "special") return null; // AI says special but none of the six named: unclear
  return aiZone === "unknown" ? null : aiZone;
}

export type Extracted = {
  orderId: string;
  name: string;
  phone: string;
  address: string;
  zone: Zone | "unknown";
  products: { name: string; qty: number }[];
  gifts: string[];
  unclearProducts: string[];
  discount: number;
};

const cap = (s: string) => s.replace(/^\s*(\S)/, (m) => m.toUpperCase());

export type FormatResult = { text: string; total: number | null; issues: string[] };

export function formatOrder(x: Extracted): FormatResult {
  const issues: string[] = [];
  const lines: string[] = [];
  const id = x.orderId.replace(/^\s*order\s*id\s*#?\s*/i, "").trim();
  if (id) lines.push(`Order ID#${id}`);
  const name = x.name.trim(), phone = x.phone.trim(), address = x.address.replace(/\s*\n\s*/g, ", ").trim();
  lines.push(name ? cap(name) : "Missing: Customer Name");
  lines.push(phone || "Missing: Phone");
  lines.push(address ? cap(address) : "Missing: Address");

  const items: { name: ProductName; price: number }[] = [];
  const counts: string[] = [];
  for (const p of ORDER_PRODUCTS) {
    const qty = x.products.filter((o) => o.name === p.name).reduce((a, o) => a + Math.max(1, Math.floor(o.qty || 1)), 0);
    if (!qty) continue;
    counts.push(qty > 1 ? `${p.name} x${qty}` : p.name);
    for (let i = 0; i < qty; i++) items.push(p);
  }
  for (const o of x.products) if (!PRODUCT_NAMES.includes(o.name as ProductName)) x.unclearProducts.push(o.name);
  const gifts = x.gifts.filter(Boolean).map((g) => `${cap(g)} (Free Gift)`);
  if (counts.length || gifts.length) lines.push([...counts, ...gifts].join(" + "));
  else lines.push("Missing: Product List");
  for (const u of x.unclearProducts) issues.push(`Please confirm the product "${u}" — it is not in the official price list.`);

  const zone = address ? deliveryZone(address, x.zone) : null;
  if (address && !zone) issues.push("Please confirm the delivery area — it could not be identified from the address.");
  if (!name || !phone || !address || !items.length || issues.length || zone === null)
    return { text: lines.join("\n"), total: null, issues };

  const charge = ZONE_CHARGE[zone];
  const discount = Math.max(0, Math.round(x.discount || 0));
  const total = items.reduce((a, p) => a + p.price, 0) + charge - discount;
  lines.push(`${items.map((p) => p.price).join(" + ")} + delivery cost ${charge} tk${discount ? ` - discount ${discount} tk` : ""}`);
  lines.push(`Total: ${total} tk`);
  return { text: lines.join("\n"), total, issues };
}
