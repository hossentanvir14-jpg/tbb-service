import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { offers, offerTypes, searchOffers } from "@/lib/push-sell";
import { home } from "@/lib/site";
import { routeTree } from "@/routeTree.gen";

describe("Push-Sell offers", () => {
  it("keeps all 18 offers in the PDF order", () => {
    expect(offers).toHaveLength(18);
    expect(offers[0]?.name).toBe("Glow & Radiance Set");
    expect(offers[0]?.nameBn).toBe("গ্লো ও রেডিয়েন্স সেট");
    expect(offers[17]?.name).toBe("Hair Care");
    expect(new Set(offers.map((o) => o.id)).size).toBe(18);
  });

  it("keeps the source prices exactly, without correcting them", () => {
    expect([offers[0]?.regular, offers[0]?.final]).toEqual(["1,330 TK", "1,200 TK"]);
    expect([offers[1]?.regular, offers[1]?.final]).toEqual(["1,500 TK", "1,350 TK"]);
    // Offer 07 shows 999 TK in the benefit and 1,000 TK as final price.
    expect(offers[6]?.benefit).toBe("Only 999 TK + Free Delivery");
    expect(offers[6]?.final).toBe("1,000 TK");
    expect(offers[11]?.details).toContainEqual({ label: "Price Calculation", value: "390 + 850 = 1,240 TK" });
    expect(offers[13]?.final).toBe("1,200 TK+");
  });

  it("does not invent prices the source leaves out", () => {
    for (const i of [7, 8, 14]) {
      expect(offers[i]?.regular, offers[i]?.id).toBeUndefined();
      expect(offers[i]?.final, offers[i]?.id).toBeUndefined();
    }
  });

  it("labels free delivery, free gifts and discounts from the benefit text", () => {
    expect(offerTypes(offers[2]!)).toEqual(["Free Delivery", "Free Gift"]);
    expect(offerTypes(offers[7]!)).toEqual(["Free Gift"]);
    expect(offerTypes(offers[17]!)).toEqual(["Discount", "Free Gift"]);
  });

  it("search finds offers by product, combo name and offer type", () => {
    expect(searchOffers("night cream", "product").map((o) => o.id)).toEqual(["offer-01", "offer-09", "offer-15"]);
    expect(searchOffers("Acne Solution", "combo").map((o) => o.id)).toEqual(["offer-06"]);
    expect(searchOffers("মেলাজমা", "combo").map((o) => o.id)).toEqual(["offer-02"]);
    expect(searchOffers("free gift", "type")).toHaveLength(4);
    expect(searchOffers("zzzz")).toEqual([]);
  });
});

describe("Homepage card order", () => {
  it("Push-Sell Offer Campaign sits right below Up-Sell Offer Campaign; other cards keep their order", () => {
    const keys = Object.keys(home);
    const at = keys.indexOf("special");
    expect(keys.slice(at - 1, at + 4)).toEqual(["courierCheck", "special", "pushSellCampaign", "acneConsultancy", "breakPortal"]);
    expect(keys).not.toContain("pushSellOffer");
    expect(home.acneConsultancy.href).toBe("/acne-free-consultancy");
  });

  it("the 18-offer page exists and the old Push-Sell Offer URL redirects to it", async () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes(home.pushSellCampaign.href).at(-1)?.routeId).toBe("/push-sell-offer-campaign");
    await router.navigate({ to: "/push-sell-offers" });
    expect(router.state.location.pathname).toBe("/push-sell-offer-campaign");
  });
});
