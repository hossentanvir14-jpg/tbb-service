import { describe, expect, it } from "vitest";

import { allLinks, getPage, home, imageUrl, pages } from "@/lib/site";

// The portal must keep the original Google Site's structure and content.
describe("Site content preserved from the original", () => {
  it("keeps all 31 menu pages in the original menu order", () => {
    expect(pages).toHaveLength(31);
    expect(pages[0]?.title).toBe("সিক্রেট হেয়ার প্যাক");
    expect(pages[15]?.title).toBe("Tag Definition");
    expect(pages[30]?.title).toBe("Order On Hold Reason Guidelines for Up-Sell Team");
  });

  it("every internal link points to an existing page", () => {
    const internal = allLinks().filter((h) => h.startsWith("/") && h !== "/" && h !== "/break-portal");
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
      { label: "Outbound Helpline Number", number: "09643214945" },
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

  it("Break Portal sits above Special Offer Campaign and shows the live break portal", () => {
    const keys = Object.keys(home);
    expect(keys.indexOf("breakPortal")).toBe(keys.indexOf("special") - 1);
    expect(home.breakPortal).toEqual({
      label: "Break Portal",
      href: "/break-portal",
      embed: "https://pushsell-break-portal.lovable.app/",
    });
  });
});
