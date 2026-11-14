import { describe, expect, it } from "vitest";

import { allLinks, getPage, home, imageUrl, pages } from "@/lib/site";

// The portal must keep the original Google Site's structure and content.
describe("Site content preserved from the original", () => {
  it("keeps the 31 original menu pages in order and adds one Acne FAQ", () => {
    expect(pages).toHaveLength(32);
    const original = pages.filter((p) => p.slug !== "acne-pack-faq");
    expect(original).toHaveLength(31);
    expect(original[0]?.title).toBe("সিক্রেট হেয়ার প্যাক");
    expect(original[15]?.title).toBe("Tag Definition");
    expect(original[30]?.title).toBe("Order On Hold Reason Guidelines for Up-Sell Team");
  });

  it("every internal link points to an existing page", () => {
    const internal = allLinks().filter((h) => h.startsWith("/") && h !== "/");
    expect(internal.length).toBeGreaterThan(0);
    for (const h of internal) expect(getPage(h.slice(1)), h).toBeDefined();
  });

  it("no link still points at the old Google Site pages", () => {
    expect(allLinks().filter((h) => h.includes("sites.google.com"))).toEqual([]);
  });

  it("keeps the homepage groups and contact numbers exactly", () => {
    expect(home.productGroups.map((g) => g.label)).toEqual(["Hair", "Face", "Body", "Lip & Maju"]);
    expect(home.faqGroups.map((g) => g.label)).toEqual(["Hair FAQ", "Face FAQ", "Body FAQ", "Lip & Maju FAQ"]);
    expect(home.contacts).toEqual([
      { label: "Bkash/ Nagad Payment Number", number: "01722866438" },
      { label: "Rocket Payment Number", number: "017228664383" },
      { label: "Outbound Helpline Number", number: "09643214972" },
      { label: "Inbound Hotline Number", number: "09643200900" },
    ]);
  });

  it("keeps the secret hair pack price", () => {
    const text = JSON.stringify(getPage("secret-hair-pack"));
    expect(text).toContain("মূল্য: ৩৯০");
    expect(text).toContain("পরিমান: ২৫০ গ্রাম");
  });

  it("every product page photo and gallery image is available", () => {
    for (const p of pages.filter((x) => x.photo)) expect(imageUrl(p.photo!), p.slug).toBeTruthy();
    expect(pages.filter((p) => p.kind === "product").every((p) => p.photo)).toBe(true);
  });

  it("homepage no longer has the Delivery Charge button", () => {
    expect(home.resources.map((r) => r.label)).not.toContain("Paikarighor Delivery Charge");
  });

  it("Delivery Partner Check sits above Up-Sell Offer Campaign and keeps its old URL", () => {
    const keys = Object.keys(home);
    expect(keys.indexOf("courierCheck")).toBe(keys.indexOf("special") - 1);
    expect(home.courierCheck).toEqual({ label: "Delivery Partner Check", href: "/delivery-courier-check" });
    expect(JSON.stringify(home)).not.toContain("Delivery Courier Check");
  });

  it("Up-Sell Break Portal card comes right after Push-Sell Break Portal with the exact URL", () => {
    const keys = Object.keys(home);
    expect(keys.indexOf("upSellBreakPortal")).toBe(keys.indexOf("breakPortal") + 1);
    expect(home.upSellBreakPortal).toEqual({ label: "Up-Sell Break Portal", href: "https://upsale-break-portal.lovable.app/" });
  });

  it("Push-Sell Break Portal card comes right after Acne Free Consultancy with the exact URL", () => {
    const keys = Object.keys(home);
    expect(keys.indexOf("breakPortal")).toBe(keys.indexOf("acneConsultancy") + 1);
    expect(home.breakPortal).toEqual({ label: "Push-Sell Break Portal", href: "https://pushsell-break-portal.lovable.app/" });
  });

  it("keeps every portal link card destination", () => {
    expect(home.resources.map((r) => r.href)).toEqual([
      "/up-sell-call-sop",
      "/non-voice-sop",
      "https://docs.google.com/document/d/1Hn7RfxXzMmfaclP4eX_9bGe6D1NZ8klQ39Gn6oAnteI/edit?tab=t.q5p2ngmxafy",
      "/order-on-hold-reason-guidelines-for-up-sell-team",
      "/all-portal-link",
      "/paikarighor-product-picture",
      "/voice-faq",
      "/return-parcel-adjustment-guideline",
      "/non-voice-order-cancel-guideline",
      "/non-voice-order-cancel-guideline",
      "https://paikarighor.com/",
    ]);
  });
});
