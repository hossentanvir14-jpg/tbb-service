import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { OfferCard } from "@/components/offers/OfferCard";
import { OfferPageHeader, revealOffer } from "@/components/offers/OfferPageHeader";
import { OfferSearchDialog, type OfferSearchConfig } from "@/components/offers/OfferSearchDialog";
import { SITE_NAME } from "@/lib/site";
import { searchUpSell, upSellHeading, upSellOffers, upSellTitle, parseUpSell } from "@/lib/up-sell";
import { useSiteContent } from "@/components/cms/CmsProvider";
import { searchIn } from "@/lib/push-sell";

const TITLE = `${upSellTitle} — ${SITE_NAME}`;
const DESC = "Up-Sell combo offers with prices and offer benefits for the পাইকারিঘর service team, with offer search and copy.";

// English-only search interface; offer content is shown exactly as stored.
const UP_SELL_SEARCH: OfferSearchConfig = {
  search: searchUpSell,
  scopes: [
    { value: "all", label: "Search Offers" },
    { value: "product", label: "Search by Product Name" },
    { value: "combo", label: "Search by Offer Name" },
    { value: "type", label: "Search by Offer Type" },
  ],
  placeholder: "Search offers, products or keywords...",
  description: "Search the Up-Sell offers by product, offer name or offer type.",
  hint: "Type a product name, offer name, offer type or keyword to see matching offers.",
  emptyHint: "Try another product name, offer name or offer type.",
};

export const Route = createFileRoute("/special-offer-campaign")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UpSellCampaignPage,
});

function UpSellCampaignPage() {
  const { getPage } = useSiteContent();
  const page = getPage("special-offer-campaign");
  const { offers: upSellOffers, heading: upSellHeading } = parseUpSell(page);
  const upSellTitle = page?.title ?? "Up-Sell Offer Campaign";
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const hash = useLocation({ select: (l) => l.hash });
  useEffect(() => {
    if (hash && upSellOffers.some((o) => o.id === hash)) revealOffer(hash, setHighlight);
  }, [hash]);
  return (
    <article className="pb-16">
      <OfferPageHeader title={upSellTitle} count={upSellOffers.length} onSearch={() => setSearchOpen(true)} />
      <div className="animate-rise mx-auto max-w-6xl px-5 pt-8 md:px-10">
        {upSellHeading && (
          <h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-semibold text-tone-green">
            <span aria-hidden className="h-6 w-1 rounded-full bg-gold-gradient" />
            {upSellHeading}
          </h2>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {upSellOffers.map((o) => (
            <OfferCard key={o.id} offer={o} highlighted={highlight === o.id} copyable />
          ))}
        </div>
      </div>
      <OfferSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onPick={(id) => revealOffer(id, setHighlight)}
        config={{...UP_SELL_SEARCH, search:(q,s)=>searchIn(upSellOffers,q,s)}}
      />
    </article>
  );
}
