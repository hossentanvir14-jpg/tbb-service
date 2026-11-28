import { createFileRoute, useLocation, redirect } from "@tanstack/react-router";
import { moduleOn } from "@/lib/modules";
import { useEffect, useState } from "react";

import { OfferCard } from "@/components/offers/OfferCard";
import { OfferPageHeader, revealOffer } from "@/components/offers/OfferPageHeader";
import { OfferSearchDialog } from "@/components/offers/OfferSearchDialog";
import { offers } from "@/lib/push-sell";
import { home, SITE_NAME } from "@/lib/site";
import { useCmsBundle, usePushSell, useSiteContent } from "@/components/cms/CmsProvider";
import { AddToList, EditableItem } from "@/components/cms/Editable";
import { InlineText } from "@/components/cms/InlineEdit";
import type { Offer } from "@/lib/push-sell";

const SCOPE = "push-sell-offer-campaign";
const offerTemplate = (list: Offer[]) => () => {
  const n = Math.max(0, ...list.map((o) => Number(o.id.replace(/\D/g, "")) || 0)) + 1;
  return [{ label: "Offer", value: { id: `offer-${String(n).padStart(2, "0")}`, name: "", nameBn: "", details: [{ label: "Products", value: "" }], benefit: "", regular: "", final: "" } }];
};
import { searchIn } from "@/lib/push-sell";

const TITLE = `${home.pushSellCampaign.label} — ${SITE_NAME}`;
const DESC = "All 18 Push-Sell combo offers with products, offer benefits, regular and final prices for the service team.";

export const Route = createFileRoute("/push-sell-offer-campaign")({
  // Hidden module (src/lib/modules.ts): kept, but visitors are sent to Home.
  beforeLoad: () => {
    if (!moduleOn("pushSellCampaign")) throw redirect({ to: "/", replace: true });
  },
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
  const { offers } = usePushSell();
  const { home } = useSiteContent();
  const rawOffers = (useCmsBundle()["push-sell"] as unknown as { offers: Offer[] }).offers;
  const rawLabel = (useCmsBundle().site as unknown as { home: { pushSellCampaign: { label: string } } }).home.pushSellCampaign;
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  // Portal search links to a single offer as /push-sell-offer-campaign#offer-NN.
  const hash = useLocation({ select: (l) => l.hash });
  useEffect(() => {
    if (hash && offers.some((o) => o.id === hash)) revealOffer(hash, setHighlight);
  }, [hash]);
  return (
    <article className="pb-16">
      <OfferPageHeader title={home.pushSellCampaign.label} titleNode={<InlineText path={["home", "pushSellCampaign", "label"]} value={rawLabel.label} scope={SCOPE} label="Campaign name" />} count={offers.length} onSearch={() => setSearchOpen(true)} />
      <div className="animate-rise mx-auto max-w-6xl px-5 pt-8 md:px-10">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((o) => (
            <EditableItem key={o.id} docKey="push-sell" listPath={["offers"]} list={rawOffers} index={rawOffers.indexOf(o)} scope={SCOPE} label={`Offer ${o.name}`} templates={offerTemplate(rawOffers)}>
              <OfferCard offer={o} highlighted={highlight === o.id} copyable edit={{ docKey: "push-sell", path: ["offers", rawOffers.indexOf(o)], scope: SCOPE }} />
            </EditableItem>
          ))}
        </div>
        {!offers.length && <AddToList docKey="push-sell" listPath={["offers"]} list={rawOffers} scope={SCOPE} label="Offer" templates={offerTemplate(rawOffers)} />}
      </div>
      <OfferSearchDialog open={searchOpen} onOpenChange={setSearchOpen} onPick={(id) => revealOffer(id, setHighlight)} config={{search:(q,s)=>searchIn(offers,q,s),scopes:[{value:"all",label:"Search Offers"},{value:"product",label:"Search by Product Name"},{value:"combo",label:"Search by Offer Name"},{value:"type",label:"Search by Offer Type"}],placeholder:"Search offers, products or keywords...",description:"Search Push-Sell offers",hint:"",emptyHint:"Try another product name or offer type."}} />
    </article>
  );
}
