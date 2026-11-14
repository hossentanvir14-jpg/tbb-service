import { getPage, segmentsText, type Block, type SitePage } from "@/lib/site";
import { searchIn, type Offer, type OfferType, type SearchScope } from "@/lib/push-sell";

/**
 * Offers of the renamed Up-Sell campaign (titled "Up-Sell Offer Campaign") are read straight from the original
 * "special-offer-campaign" page in site.json (one row = one offer), so the original
 * text stays the only source. Labels and values are shown exactly as stored.
 */
export const UP_SELL_SLUG = "special-offer-campaign";
const page = getPage(UP_SELL_SLUG);

export const upSellTitle = page?.title ?? "Up-Sell Offer Campaign";

// English/Banglish words for the Bangla product words, used only for search matching.
// Patterns are matched on NFC text so "য়" typed either way still matches.
const KEYWORDS: [RegExp, string][] = [
  [/সিক্রেট/, "secret"],
  [/হেয়ার/, "hair chul"],
  [/প্যাক/, "pack"],
  [/অয়েল/, "oil tel"],
  [/একনি/, "acne brone"],
  [/ফ্রি/, "free"],
  [/ডেলিভারি/, "delivery"],
  [/লিপ বাম/, "lip balm lipbam"],
  [/Melasma/i, "melasma mesta"],
  [/Night Cream/i, "night cream"],
];

function lines(blocks: Block[]) {
  return blocks
    .flatMap((b) => (b.type === "p" ? segmentsText(b.content).split("\n") : []))
    .map((l) => l.trim())
    .filter(Boolean);
}

let heading: string | undefined;

function parseRow(blocks: Block[], i: number): Offer {
  const names: string[] = [];
  for (const b of blocks)
    if (b.type === "p") {
      const first = b.content.find((s) => s.t.trim());
      if (first?.c === "green") names.push(first.t.trim());
    }
  // The first row also carries the page heading before the combo name.
  if (names.length > 1 && i === 0) heading = names.shift();
  const offer: Offer = { id: `upsell-${String(i + 1).padStart(2, "0")}`, name: names[0] ?? "", details: [] };
  for (const line of lines(blocks)) {
    const m = line.match(/^(.+?):\s*(.+)$/);
    if (!m) continue;
    const label = m[1];
    const value = m[2];
    if(!label || !value) continue;
    const key = label.replace(/\s+/g, "");
    if (key === "সুবিধা") {
      offer.benefit = value;
      offer.benefitLabel = label;
    }
    else if (key === "রেগুলারমূল্য") {
      offer.regular = value;
      offer.regularLabel = label;
    } else if (key === "মূল্য" || key === "বিশেষমূল্য") {
      offer.final = value;
      offer.finalLabel = label;
    } else offer.details.push({ label, value });
  }
  const text = `${offer.name} ${offer.benefit ?? ""}`.normalize("NFC");
  offer.keywords = KEYWORDS.filter(([re]) => new RegExp(re.source.normalize("NFC"), re.flags).test(text)).map(([, w]) => w).join(" ");
  const types: OfferType[] = [];
  if (offer.regular && offer.final && offer.regular !== offer.final) types.push("Discount");
  if (/ফ্রি ডেলিভারি|free delivery/i.test(offer.benefit ?? "")) types.push("Free Delivery");
  if (/ফ্রি লিপ বাম|free lip balm/i.test(offer.benefit ?? "")) types.push("Free Gift");
  offer.types = types;
  return offer;
}

export function parseUpSell(page: SitePage | undefined) {
 heading = undefined;
 const offers: Offer[] = (page?.nodes ?? [])
  .filter((n) => n.kind === "row")
  .filter(n => !(n as typeof n & { hidden?: boolean }).hidden)
  .map((n, i) => parseRow(n.columns.flat(), i));
 return { offers, heading };
}
const original = parseUpSell(page);
export const upSellOffers = original.offers;

/** Bold green paragraph that opens the page (shown above the offers), e.g. "বিশেষ কম্বো অফার". */
export const upSellHeading = original.heading;

export function searchUpSell(query: string, scope: SearchScope = "all") {
  return searchIn(upSellOffers, query, scope);
}
