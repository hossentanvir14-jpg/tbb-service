import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * The separate Push-Sell Offer view was removed; Push-Sell Offer Campaign is the only offer
 * section. Old bookmarks of this URL land on the campaign page.
 */
export const Route = createFileRoute("/push-sell-offers")({
  head: () => ({ meta: [{title:"Push-Sell offers — Paikarighor Admin Portal"},{name:"description",content:"Continue to the Push-Sell Offer Campaign."},{property:"og:title",content:"Push-Sell offers — Paikarighor Admin Portal"},{property:"og:description",content:"The portal's Push-Sell Offer Campaign."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}] }),
  beforeLoad: () => {
    throw redirect({ to: "/push-sell-offer-campaign", replace: true });
  },
});
