import { describe, expect, it } from "vitest";
import { getPage, home, imageUrl, pages, pageText } from "@/lib/site";

describe("Acne Pack FAQ addition", () => {
  it("adds exactly one FAQ under the existing Face FAQ category", () => {
    expect(pages.filter((p) => p.slug === "acne-pack-faq")).toHaveLength(1);
    expect(home.faqGroups.filter((g) => g.label === "Face FAQ")).toHaveLength(1);
    expect(home.faqGroups.find((g) => g.label === "Face FAQ")?.links).toEqual([
      { label: "Melasma Pack FAQ", href: "/melasma-remover-pack-faq" },
      { label: "Acne Pack FAQ", href: "/acne-pack-faq" },
    ]);
  });

  it("uses the existing FAQ model with every source block and both photos", () => {
    const page = getPage("acne-pack-faq");
    expect(page?.kind).toBe("faq");
    expect(page?.source).toBe("https://sites.google.com/view/paikarighorfaq/home/acne-pack-faq");
    expect(page?.nodes.map((n) => n.kind)).toEqual(getPage("hairpack-faq")?.nodes.map((n) => n.kind));
    const text = page?.nodes[1];
    expect(text?.kind === "row" ? text.columns[0]?.length : 0).toBe(38);
    expect(imageUrl("acne-faq-1")).toBeTruthy();
    expect(imageUrl("acne-faq-2")).toBeTruthy();
  });

  it("preserves the source price of ৪২০ টাকা", () => {
    const page = getPage("acne-pack-faq");
    expect(page ? pageText(page) : "").toContain("ম্যাম, আমাদের একনি প্যাক এর দাম মাত্র ৪২০ টাকা।");
  });
});