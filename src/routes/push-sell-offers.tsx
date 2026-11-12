import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { useState } from "react";

import { TypeBadges } from "@/components/offers/OfferCard";
import { OfferPageHeader, revealOffer } from "@/components/offers/OfferPageHeader";
import { OfferSearchDialog } from "@/components/offers/OfferSearchDialog";
import { cn } from "@/lib/utils";
import { offers } from "@/lib/push-sell";
import { home, SITE_NAME } from "@/lib/site";

const TITLE = `${home.pushSellOffer.label} — ${SITE_NAME}`;
const DESC = "Quick list of every Push-Sell offer: products, offer benefit and final price at a glance.";

export const Route = createFileRoute("/push-sell-offers")({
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
  component: PushSellOfferPage,
});

/** Compact view of the same 18 offer records used by the campaign page. */
function PushSellOfferPage() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  return (
    <article className="pb-16">
      <OfferPageHeader title={home.pushSellOffer.label} count={offers.length} onSearch={() => setSearchOpen(true)} />
      <div className="animate-rise mx-auto max-w-6xl space-y-3 px-5 pt-8 md:px-10">
        {offers.map((o) => (
          <div
            key={o.id}
            id={o.id}
            className={cn(
              "grid scroll-mt-24 gap-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-card transition-all hover:border-primary/45 hover:shadow-lift md:grid-cols-[1.1fr_1.4fr_auto] md:items-center md:gap-5 md:px-5",
              highlight === o.id && "border-primary ring-2 ring-primary/40",
            )}
          >
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold leading-snug text-primary">{o.name}</p>
              {o.nameBn && <p className="text-sm text-muted-foreground">{o.nameBn}</p>}
              {o.details.map((d) => (
                <p key={d.label} className="mt-1 text-sm">
                  <span className="text-muted-foreground">{d.label}: </span>
                  {d.value}
                </p>
              ))}
            </div>
            <div className="min-w-0">
              <p className="flex items-start gap-1.5 font-medium leading-snug text-secondary-foreground">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                {o.benefit}
              </p>
              <TypeBadges offer={o} className="mt-2" />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl bg-forest px-4 py-2.5 text-primary-foreground md:min-w-[10rem] md:flex-col md:items-end md:gap-0">
              <span className="text-xs text-sidebar-muted">{o.final ? (o.finalLabel ?? "Final Price") : "Price"}</span>
              <span className="font-display text-xl font-bold text-gold">{o.final ?? "Not specified"}</span>
              {o.regular && <span className="text-xs text-sidebar-muted">Regular Price {o.regular}</span>}
            </div>
          </div>
        ))}
        <Link
          to="/push-sell-offer-campaign"
          className="group !mt-8 flex items-center justify-between gap-4 rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift"
        >
          <span className="font-display text-2xl font-semibold">{home.pushSellCampaign.label}</span>
          <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
        </Link>
      </div>
      <OfferSearchDialog open={searchOpen} onOpenChange={setSearchOpen} onPick={(id) => revealOffer(id, setHighlight)} />
    </article>
  );
}
