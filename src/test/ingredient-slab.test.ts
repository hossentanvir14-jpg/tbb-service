import { describe, expect, it } from "vitest";

import { INGREDIENT_SLAB_TITLE, ingredientRows } from "@/components/portal/PageContent";
import { getPage, pages, type SitePage } from "@/lib/site";

describe("ingredient explanation slab", () => {
  it("uses the requested heading", () => {
    expect(INGREDIENT_SLAB_TITLE).toBe("উপকরণের বিশ্লেষণ ও ব্যাখ্যা");
  });

  it("wraps only the rows after a product's fields, unchanged", () => {
    const row = { kind: "row" as const, columns: [[{ type: "p" as const, content: [{ t: "লাল চন্দন" }] }]] };
    const page: SitePage = { slug: "x", title: "x", pageTitle: "x", kind: "product", source: "", nodes: [{ kind: "fields", items: [] }, row] };
    expect(ingredientRows(page)).toEqual([row]);
    for (const p of pages.filter((x) => x.kind !== "product")) expect(ingredientRows(p)).toEqual([]);
  });

  it("TBB products keep their detailed ingredients as the 'উপকরণ (বিস্তারিত)' box, like the TBB portal", () => {
    for (const slug of ["night-cream", "fairness-pack", "body-cream"]) {
      const fields = getPage(slug)!.nodes[0];
      expect(fields?.kind === "fields" && fields.items.map((i) => i.label), slug).toContain("উপকরণ (বিস্তারিত)");
    }
  });
});
