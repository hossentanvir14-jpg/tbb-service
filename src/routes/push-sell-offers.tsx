import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * The separate Push-Sell Offer view was removed; Push-Sell Offer Campaign is the only offer
 * section. Old bookmarks of this URL land on the campaign page.
 */
export const Route = createFileRoute("/push-sell-offers")({
  beforeLoad: () => {
    throw redirect({ to: "/push-sell-offer-campaign", replace: true });
  },
});
