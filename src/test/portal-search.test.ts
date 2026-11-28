import { describe, expect, it } from "vitest";

import { buildSearchIndex, categoryId, searchPortal } from "@/lib/portal-search";
import { home, pages } from "@/lib/site";

// Search runs over visible pages only; Push-Sell offers are hidden for TBB.
const index = buildSearchIndex(home, pages.filter((p) => !p.hidden && !p.deleted), []);
const keys = (q: string) => searchPortal(q, "all", "keyword", index).map((r) => r.key);

describe("Portal search", () => {
  it("indexes the TBB pages and the Products category, with no offers", () => {
    expect(index.filter((e) => e.type === "category").map((e) => e.title)).toEqual(["Products"]);
    expect(index.filter((e) => e.target.kind === "offer")).toHaveLength(0);
    expect(index.filter((e) => e.target.kind === "page")).toHaveLength(11);
  });

  it("finds content by Bangla, English and Banglish keywords", () => {
    expect(keys("ফেয়ারনেস প্যাক")).toContain("page-fairness-pack");
    expect(keys("night cream")).toContain("page-night-cream");
    expect(keys("glowpori")).toContain("page-body-cream");
    expect(keys("bkash")).toContain("page-payment-methods");
  });

  it("scopes limit results to one kind", () => {
    expect(searchPortal("cream", "faq", "keyword", index).every((r) => r.type === "faq")).toBe(true);
    expect(searchPortal("zzzzqq", "all", "keyword", index)).toEqual([]);
  });

  it("category results open the matching category section on the home page", () => {
    expect(categoryId("Products")).toBe("category-products");
    expect(searchPortal("Products", "category", "keyword", index)[0]?.target).toEqual({ kind: "category", id: "category-products" });
  });
});
