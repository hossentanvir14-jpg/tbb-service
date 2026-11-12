import { describe, expect, it } from "vitest";

import { categoryId, searchIndex, searchPortal } from "@/lib/portal-search";

const keys = (q: string, ...a: Parameters<typeof searchPortal> extends [string, ...infer R] ? R : never) =>
  searchPortal(q, ...a).map((r) => r.key);

describe("Portal search", () => {
  it("indexes all pages, the four product categories and all 18 offers", () => {
    expect(searchIndex.filter((e) => e.type === "category").map((e) => e.title)).toEqual(["Hair", "Face", "Body", "Lip & Maju"]);
    expect(searchIndex.filter((e) => e.target.kind === "offer")).toHaveLength(18);
    expect(searchIndex.filter((e) => e.target.kind === "page")).toHaveLength(32);
  });

  it("finds content by Bangla, English and Banglish keywords", () => {
    expect(keys("মেলাজমা")).toContain("page-melasma-remover-pack");
    expect(keys("lip balm")).toContain("page-secret-lip-balm");
    expect(keys("majufol")).toContain("page-majufol-pack");
    expect(keys("Glow & Radiance")).toContain("offer-01");
  });

  it("scopes limit results to one kind", () => {
    expect(searchPortal("hair", "category").map((r) => r.title)).toEqual(["Hair"]);
    expect(searchPortal("hair", "faq").every((r) => r.type === "faq")).toBe(true);
    expect(searchPortal("night cream", "offer").every((r) => r.type === "offer")).toBe(true);
    expect(keys("night cream", "offer")).toContain("offer-01");
    expect(searchPortal("zzzzqq")).toEqual([]);
  });

  it("category results open the matching category section on the home page", () => {
    expect(categoryId("Lip & Maju")).toBe("category-lip-maju");
    expect(searchPortal("Lip & Maju", "category")[0]?.target).toEqual({ kind: "category", id: "category-lip-maju" });
  });
});
