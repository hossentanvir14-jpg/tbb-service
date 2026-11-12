import { describe, expect, it } from "vitest";

import { INGREDIENT_SLAB_TITLE, ingredientRows } from "@/components/portal/PageContent";
import { getPage, pages } from "@/lib/site";

describe("ingredient explanation slab", () => {
  it("uses the requested heading", () => {
    expect(INGREDIENT_SLAB_TITLE).toBe("উপকরণের বিশ্লেষণ ও ব্যাখ্যা");
  });

  it("covers ingredient explanations in Face, Body, Hair and Lip & Maju products", () => {
    for (const slug of ["secret-acne-pack", "secret-body-pack", "secret-hair-pack", "secret-lip-balm"])
      expect(ingredientRows(getPage(slug)!).length, slug).toBeGreaterThan(0);
  });

  it("only wraps existing rows, never changes them, and never applies to non-product pages", () => {
    const acne = getPage("secret-acne-pack")!;
    const rows = ingredientRows(acne);
    expect(rows.every((r) => acne.nodes.includes(r))).toBe(true);
    expect(JSON.stringify(rows)).toContain("মুলতানি মাটি");
    for (const p of pages.filter((x) => x.kind !== "product")) expect(ingredientRows(p)).toEqual([]);
  });
});
