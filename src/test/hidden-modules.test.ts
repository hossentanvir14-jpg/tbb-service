import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";

import { routeTree } from "@/routeTree.gen";
import { MODULES } from "@/lib/modules";
import { buildSearchIndex } from "@/lib/portal-search";
import { home, pages } from "@/lib/site";
import { offers } from "@/lib/push-sell";

// TBB brief: Up-Sell Offer Campaign, Push-Sell Offer Campaign and Acne Free Consultancy are hidden, not deleted.
describe("hidden TBB modules", () => {
  it("all three modules are switched off", () => {
    expect(MODULES.upSellCampaign).toBe(false);
    expect(MODULES.pushSellCampaign).toBe(false);
    expect(MODULES.acneConsultancy).toBe(false);
  });

  it.each(["/special-offer-campaign", "/push-sell-offer-campaign", "/acne-free-consultancy", "/pkg-anti-acne-facewash"])(
    "%s still exists but sends visitors to Home",
    async (path) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
      expect(router.matchRoutes(path).at(-1)?.routeId).toBe(path);
      await router.navigate({ to: path });
      expect(router.state.location.pathname).toBe("/");
    },
  );

  it("their records are kept: Up-Sell page (hidden), all offers and the Home card entries", () => {
    expect(pages.find((p) => p.slug === "special-offer-campaign")?.hidden).toBe(true);
    expect(offers).toHaveLength(18);
    expect(home.special.href).toBe("/special-offer-campaign");
    expect(home.pushSellCampaign.href).toBe("/push-sell-offer-campaign");
    expect(home.acneConsultancy.href).toBe("/acne-free-consultancy");
  });

  it("search over visible content finds no offers and no hidden page", () => {
    const visible = pages.filter((p) => !p.hidden && !p.deleted);
    const index = buildSearchIndex(home, visible, []);
    expect(index.some((e) => e.target.kind === "offer")).toBe(false);
    expect(index.some((e) => e.target.kind === "page" && e.target.slug === "special-offer-campaign")).toBe(false);
  });
});
