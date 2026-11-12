import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgePercent } from "lucide-react";
import { useState } from "react";

import { OfferCard } from "@/components/offers/OfferCard";
import { OfferPageHeader, revealOffer } from "@/components/offers/OfferPageHeader";
import { OfferSearchDialog } from "@/components/offers/OfferSearchDialog";
import { offers } from "@/lib/push-sell";
import { home, SITE_NAME } from "@/lib/site";

const TITLE = `${home.pushSellCampaign.label} — ${SITE_NAME}`;
const DESC = "All 18 Push-Sell combo offers with products, offer benefits, regular and final prices for the পাইকারিঘর service team.";

export const Route = createFileRoute("/push-sell-offer-campaign")({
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
  component: CampaignPage,
});

function CampaignPage() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  return (
    <article className="pb-16">
      <OfferPageHeader title={home.pushSellCampaign.label} count={offers.length} onSearch={() => setSearchOpen(true)} />
      <div className="animate-rise mx-auto max-w-6xl px-5 pt-8 md:px-10">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((o) => (
            <OfferCard key={o.id} offer={o} highlighted={highlight === o.id} />
          ))}
        </div>
        <Link
          to="/push-sell-offers"
          className="group mt-8 flex items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary-soft/70 p-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift"
        >
          <span className="flex items-center gap-3 font-display text-2xl font-semibold text-secondary-foreground">
            <span className="grid size-11 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground">
              <BadgePercent className="size-5" />
            </span>
            {home.pushSellOffer.label}
          </span>
          <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
        </Link>
      </div>
      <OfferSearchDialog open={searchOpen} onOpenChange={setSearchOpen} onPick={(id) => revealOffer(id, setHighlight)} />
    </article>
  );
}
