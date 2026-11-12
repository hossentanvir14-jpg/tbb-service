import { describe, expect, it } from "vitest";

import { offerCopyText } from "@/components/offers/OfferCard";
import { offers as pushSellOffers } from "@/lib/push-sell";
import { getPage, home, pageText, pages } from "@/lib/site";
import { searchUpSell, upSellHeading, upSellOffers, upSellTitle } from "@/lib/up-sell";

describe("Up-Sell Offer Campaign", () => {
  it("is named Up-Sell Offer Campaign at the same URL, separate from the 18-offer Push-Sell Offer Campaign", () => {
    expect(home.special).toEqual({ label: "Up-Sell Offer Campaign", href: "/special-offer-campaign" });
    expect(upSellTitle).toBe("Up-Sell Offer Campaign");
    expect(getPage("special-offer-campaign")?.pageTitle).toBe("Up-Sell Offer Campaign");
    expect(home.pushSellCampaign).toEqual({ label: "Push-Sell Offer Campaign", href: "/push-sell-offer-campaign" });
    expect(JSON.stringify({ home, pages })).not.toContain("Special Offer Campaign");
    expect(JSON.stringify({ home, pages })).not.toContain("Up-Sell অফার ক্যাম্পেইন");
    expect(pages.some((p) => p.title === "Push-Sell Offer Campaign")).toBe(false);
  });

  it("keeps its own four offers and prices, not the Push-Sell records", () => {
    expect(upSellHeading).toBe("বিশেষ কম্বো অফার");
    const nfc = (v?: string) => v?.normalize("NFC");
    expect(upSellOffers.map((o) => [nfc(o.name), o.regular, o.final, o.benefit])).toEqual([
      ["Face Pack + Night Cream", undefined, "১,৩৩০ টাকা", "ফ্রি ডেলিভারি"],
      ["Melasma Remover Pack + PKG Melasma Cream", undefined, "১,৫০০ টাকা", "ফ্রি ডেলিভারি অথবা ফ্রি লিপ বাম"],
      ["সিক্রেট একনি প্যাক + Acne Gel Cream", "১,৩৪০ টাকা", "১,২৭০ টাকা", undefined],
      [nfc("সিক্রেট হেয়ার প্যাক + সিক্রেট হেয়ার অয়েল (২০০ মি.লি.)"), "১,৯৮০ টাকা", "১,৮৯০ টাকা", undefined],
    ]);
    expect(upSellOffers.map((o) => o.finalLabel)).toEqual(["মূল্য", "মূল্য", "বিশেষ মূল্য", "বিশেষ মূল্য"]);
    const pushNames = new Set(pushSellOffers.map((o) => o.name));
    expect(upSellOffers.some((o) => pushNames.has(o.name))).toBe(false);
  });

  it("labels discount, free delivery and free gift", () => {
    expect(upSellOffers.map((o) => o.types)).toEqual([
      ["Free Delivery"],
      ["Free Delivery", "Free Gift"],
      ["Discount"],
      ["Discount"],
    ]);
  });

  it("finds offers from English, Banglish and Bangla words", () => {
    const ids = (q: string, s?: Parameters<typeof searchUpSell>[1]) => searchUpSell(q, s).map((o) => o.id);
    expect(ids("night cream", "product")).toEqual(["upsell-01"]);
    expect(ids("hair oil")).toEqual(["upsell-04"]);
    expect(ids("একনি")).toEqual(["upsell-03"]);
    expect(ids("Free Delivery", "type")).toEqual(["upsell-01", "upsell-02"]);
    expect(ids("Discount", "type")).toEqual(["upsell-03", "upsell-04"]);
    expect(ids("zzzz")).toEqual([]);
  });

  it("copies the offer details exactly as stored", () => {
    expect(offerCopyText(upSellOffers[2]!)).toBe(
      "সিক্রেট একনি প্যাক + Acne Gel Cream\nরেগুলার মূল্য: ১,৩৪০ টাকা\nবিশেষ মূল্য: ১,২৭০ টাকা",
    );
    expect(offerCopyText(upSellOffers[0]!)).toBe("Face Pack + Night Cream\nমূল্য: ১,৩৩০ টাকা\nসুবিধা: ফ্রি ডেলিভারি");
  });
});

describe("Outbound Helpline Number", () => {
  it("is 09643214972 everywhere and the old number is gone; other numbers unchanged", () => {
    expect(home.contacts.find((c) => /Outbound/.test(c.label))?.number).toBe("09643214972");
    expect(JSON.stringify({ home, pages })).not.toContain("09643214945");
    expect(pageText(getPage("closing-guideline-nv")!)).toContain("09643214972");
    expect(home.contacts.find((c) => /Inbound/.test(c.label))?.number).toBe("09643200900");
  });
});
