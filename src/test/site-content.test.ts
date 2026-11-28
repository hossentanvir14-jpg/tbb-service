import { describe, expect, it } from "vitest";

import source from "@/content/tbb-source.json";
import { allLinks, getPage, home, imageUrl, pages, pageText, type SitePage } from "@/lib/site";

type SourcePage = { slug: string; title: string; body: string; product: Record<string, unknown> | null; gallery: { label: string }[] | null };
const src = (source as { pages: SourcePage[] }).pages;
const visible = pages.filter((p) => !p.hidden && !p.deleted);
const ENTITIES: Record<string, string> = { "&nbsp;": " ", "&gt;": ">", "&lt;": "<", "&quot;": '"', "&#39;": "'", "&amp;": "&" };
const squash = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&(nbsp|gt|lt|quot|#39|amp);/g, (m) => ENTITIES[m] ?? m).replace(/\s+/g, "");

// The portal shows the TBB Service Portal's pages word for word (brief: replace all PKG products and FAQs).
describe("TBB content", () => {
  it("shows exactly the 11 TBB pages in the TBB order", () => {
    expect(visible.map((p) => p.slug)).toEqual([
      "night-cream", "fairness-pack", "body-cream",
      "night-cream-faq", "body-cream-faq", "fairness-pack-faq",
      "up-sell-call-journey", "tag-disposition", "hold-cancel-guidelines",
      "product-pictures", "payment-methods",
    ]);
    for (const p of visible) expect(p.title).toBe(src.find((s) => s.slug === p.slug)?.title);
  });

  it("every FAQ and guide keeps the TBB text word for word", () => {
    for (const s of src.filter((x) => x.body)) {
      const page = getPage(s.slug) as SitePage;
      expect(squash(pageText(page).slice(page.title.length)), s.slug).toBe(squash(s.body));
    }
  });

  it("every product keeps the TBB name, prices, usage and ingredients word for word", () => {
    for (const s of src.filter((x) => x.product)) {
      const pr = s.product as Record<string, string[] | string>;
      const want = [pr["name"], ...(["forWhom", "benefits", "price", "usage", "ingredients", "ingredientGroups"] as const).flatMap((k) => (pr[k] as string[]) ?? [])].join("");
      const page = getPage(s.slug) as SitePage;
      const got = page.nodes.flatMap((n) => (n.kind === "fields" ? n.items.flatMap((i) => i.blocks) : [])).map((b) => ("content" in b ? b.content.map((c) => c.t).join("") : "")).join("");
      expect(squash(got), s.slug).toBe(squash(want));
    }
    expect(JSON.stringify(getPage("night-cream"))).toContain("ডিস্কাউন্ট প্রাইস মাত্র ৫৮০ টাকা");
    expect(JSON.stringify(getPage("fairness-pack"))).toContain("৩৫% ডিস্কাউন্ট এ পাবে ৫২০ টাকা");
    expect(JSON.stringify(getPage("body-cream"))).toContain("অফার মূল্য ৮৫০ টাকা।");
  });

  it("each product shows its own TBB picture, and the picture page has all 4 TBB pictures", () => {
    expect(visible.filter((p) => p.kind === "product").map((p) => p.photo)).toEqual(["tbb-night-cream", "tbb-fairness-pack", "tbb-body-cream"]);
    for (const p of visible.filter((x) => x.photo)) expect(imageUrl(p.photo!), p.slug).toBeTruthy();
    const gallery = getPage("product-pictures")!;
    const cells = gallery.nodes.flatMap((n) => (n.kind === "row" ? n.columns : []));
    expect(cells.map((c) => (c[0]?.type === "image" ? c[0].src : ""))).toEqual(["tbb-night-cream", "tbb-body-cream", "tbb-fairness-pack", "tbb-duo"]);
    for (const c of cells) expect(imageUrl(c[0]?.type === "image" ? c[0].src : "")).toBeTruthy();
  });

  it("no PKG product, FAQ or brand text is left in the visible pages or Home", () => {
    const text = visible.map(pageText).join("\n") + JSON.stringify({ g: home.productGroups, f: home.faqGroups, r: home.resources, c: home.contacts });
    for (const word of ["PKG", "পাইকারিঘর", "Paikarighor", "paikarighor", "সিক্রেট", "Secret"]) expect(text, word).not.toContain(word);
  });

  it("Home groups follow the TBB categories and show TBB payment and hotline numbers", () => {
    expect(home.productGroups.map((g) => g.label)).toEqual(["Products"]);
    expect(home.faqGroups.map((g) => g.label)).toEqual(["FAQ"]);
    expect(home.contacts).toEqual([
      { label: "bKash · Nagad · Rocket", number: "01722-866438" },
      { label: "Hotline", number: "09643214954" },
    ]);
  });

  it("every internal link points to an existing page", () => {
    const internal = allLinks().filter((h) => h.startsWith("/") && h !== "/");
    expect(internal.length).toBeGreaterThan(0);
    for (const h of internal) expect(getPage(h.slice(1)), h).toBeDefined();
  });

  it("Delivery Partner Check keeps its name and old URL", () => {
    expect(home.courierCheck).toEqual({ label: "Delivery Partner Check", href: "/delivery-courier-check" });
  });
});
