import data from "@/content/push-sell-offers.json";

/**
 * The 18 Push-Sell offers live in src/content/push-sell-offers.json (official source:
 * "Push-Sell Offer List(1).pdf"). Both the campaign page and the Push-Sell Offer view read
 * these same records; never copy them elsewhere.
 */
export type OfferDetail = { label: string; value: string };
export type Offer = {
  id: string;
  name: string;
  nameBn?: string;
  details: OfferDetail[];
  benefit: string;
  regular?: string;
  final?: string;
  /** Overrides the "Final Price" label when the source uses a different one. */
  finalLabel?: string;
};
export type OfferType = "Discount" | "Free Delivery" | "Free Gift";
export type SearchScope = "all" | "product" | "combo" | "type";

export const offers = (data as { offers: Offer[] }).offers;

/** Offer types read from the benefit text, never typed in by hand. */
export function offerTypes(o: Offer): OfferType[] {
  const t: OfferType[] = [];
  if (/discount/i.test(o.benefit)) t.push("Discount");
  if (/free delivery/i.test(o.benefit)) t.push("Free Delivery");
  if (/free (lip balm|\d+ gram pack)/i.test(o.benefit)) t.push("Free Gift");
  return t;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, "");

function productText(o: Offer) {
  return o.details.filter((d) => /product/i.test(d.label)).map((d) => d.value).join(" ") || o.name;
}

/** Matches product names, combo names and offer keywords; spacing and punctuation are ignored. */
export function searchOffers(query: string, scope: SearchScope = "all"): Offer[] {
  const words = query.split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return [];
  return offers.filter((o) => {
    const fields: Record<Exclude<SearchScope, "all">, string> = {
      product: productText(o),
      combo: `${o.name} ${o.nameBn ?? ""}`,
      type: `${offerTypes(o).join(" ")} ${o.benefit}`,
    };
    const hay = norm(
      scope === "all"
        ? [fields.combo, o.details.map((d) => d.value).join(" "), fields.type, o.regular, o.final].join(" ")
        : fields[scope],
    );
    return words.every((w) => hay.includes(w));
  });
}
