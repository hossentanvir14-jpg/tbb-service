import { describe, expect, it } from "vitest";
import { blocksToHtml, htmlToBlocks } from "@/components/cms/InlineEdit";
import { validateDocument } from "@/lib/cms-model";
import { defaults } from "@/lib/cms-defaults";
import { stepFontSize } from "@/lib/rich-format";
import { buildNewPage, duplicatePage, moveNode, pinnedItems, withPin } from "@/lib/pages";
import { menuOrder } from "@/lib/images";
import { canCreatePage, canManagePages } from "@/lib/access";
import type { Block, PageNode, SitePage } from "@/lib/site";

const roundTrip = (blocks: Block[]) => {
  const el = document.createElement("div");
  el.innerHTML = blocksToHtml(blocks, () => undefined);
  return htmlToBlocks(el);
};

describe("Word-style formatting is saved", () => {
  it("italic, underline, strikethrough, font, size, colour and highlight survive the editor", () => {
    const blocks: Block[] = [{ type: "p", content: [{ t: "সাধারণ " }, { t: "বিশেষ", b: 1, i: 1, u: 1, s: 1, f: "hind-siliguri", z: 24, fg: "#c2410c", bg: "#fff59d" }] }];
    expect(roundTrip(blocks)).toEqual(blocks);
  });
  it("alignment, line spacing, space after and indent survive the editor", () => {
    const blocks: Block[] = [
      { type: "p", content: [{ t: "Centered" }], align: "center", lh: 1.5, sa: 1, ind: 2 },
      { type: "h2", content: [{ t: "Heading" }], align: "right" },
      { type: "li", list: "ul", level: 2, content: [{ t: "Item" }], align: "justify", lh: 2 },
    ];
    expect(roundTrip(blocks)).toEqual(blocks);
  });
  it("colours the browser copies while joining paragraphs are not saved as formatting", () => {
    const el = document.createElement("div");
    el.innerHTML = '<p>এক <span style="color: rgb(7, 59, 43); font-size: 16px;">দুই</span></p>';
    expect(htmlToBlocks(el)).toEqual([{ type: "p", content: [{ t: "এক দুই" }] }]);
  });
  it("rejects unsafe colours and sizes outside 8–96", () => {
    const site = structuredClone(defaults.site) as unknown as { pages: SitePage[] };
    const col = (site.pages[0]!.nodes[0] as Extract<PageNode, { kind: "fields" }>).items[0]!.blocks;
    col[0] = { type: "p", content: [{ t: "x", fg: "red;background:url(x)" }] };
    expect(() => validateDocument("site", site)).toThrow();
    col[0] = { type: "p", content: [{ t: "x", z: 200 }] };
    expect(() => validateDocument("site", site)).toThrow();
    col[0] = { type: "p", content: [{ t: "x", z: 20, fg: "#087a55" }] };
    expect(() => validateDocument("site", site)).not.toThrow();
  });
  it("font size grows and shrinks to the next standard size", () => {
    expect(stepFontSize(16, 1)).toBe(18);
    expect(stepFontSize(16, -1)).toBe(14);
    expect(stepFontSize(17, 1)).toBe(18);
  });
});

const src: SitePage = {
  slug: "hairpack-faq", title: "Hairpack FAQ", pageTitle: "Hairpack FAQ", kind: "faq", source: "x", photo: "24-01",
  nodes: [
    { kind: "row", columns: [[{ type: "image", src: "18-01" }, { type: "p", content: [{ t: "Q", b: 1, c: "red" }] }]], pin: { where: "home", priority: 1 } },
    { kind: "row", columns: [[{ type: "p", content: [{ t: "A" }] }]] },
  ],
};

describe("page duplication", () => {
  const copy = duplicatePage(src, { title: "Hairpack FAQ 2", slug: "hairpack-faq-2", description: "", hidden: true }, (k) => `https://cdn.test/${k}.webp`);
  it("gets its own address and title and starts as chosen status", () => {
    expect(copy.slug).toBe("hairpack-faq-2");
    expect(copy.title).toBe("Hairpack FAQ 2");
    expect(copy.hidden).toBe(true);
    expect(copy.copiedFrom).toBe("hairpack-faq");
  });
  it("is independent: shared pictures become their own addresses and editing the copy leaves the original", () => {
    const first = (copy.nodes[0] as Extract<PageNode, { kind: "row" }>).columns[0]!;
    expect(first[0]).toEqual({ type: "image", src: "https://cdn.test/18-01.webp" });
    expect(copy.photo).toBe("https://cdn.test/24-01.webp");
    (first[1] as { content: { t: string }[] }).content[0]!.t = "changed";
    expect((src.nodes[0] as Extract<PageNode, { kind: "row" }>).columns[0]![1]).toEqual({ type: "p", content: [{ t: "Q", b: 1, c: "red" }] });
  });
  it("keeps sections, formatting and order but not pins", () => {
    expect(copy.nodes).toHaveLength(2);
    expect(copy.nodes[0]!.pin).toBeUndefined();
    expect(copy.nodes[1]).toEqual(src.nodes[1]);
  });
});

describe("new FAQ pages", () => {
  it("store each question in the existing FAQ format (bold red question, plain answer)", () => {
    const p = buildNewPage({ title: "Lotion FAQ", slug: "lotion-faq", kind: "faq", description: "", photo: "", icon: "auto", hidden: false, qa: [{ q: "দাম কত?", a: "৫৫০ টাকা" }] });
    expect((p.nodes[0] as Extract<PageNode, { kind: "row" }>).columns[0]).toEqual([
      { type: "p", content: [{ t: "কাষ্টমারঃ দাম কত?", b: 1, c: "red" }] },
      { type: "p", content: [{ t: "৫৫০ টাকা" }] },
    ]);
    expect(p.added).toBe(true);
  });
  it("appear in the menu right after the other FAQ pages", () => {
    const order = menuOrder([{ kind: "faq", s: 1 }, { kind: "sop", s: 2 }, { kind: "faq", s: 3, added: true }] as { kind: string; s: number; added?: boolean }[]);
    expect(order.map((x) => x.s)).toEqual([1, 3, 2]);
  });
});

describe("Pin to Top", () => {
  const pages: SitePage[] = [
    { ...src, nodes: [{ ...src.nodes[1]!, pin: { where: "home", priority: 2 } }, { ...src.nodes[1]!, pin: { where: "home", priority: 1 } }] },
    { ...src, slug: "draft", hidden: true, nodes: [{ ...src.nodes[1]!, pin: { where: "home", priority: 1 } }] },
  ];
  it("shows pinned sections by priority and never from draft pages", () => {
    const items = pinnedItems(pages, "home");
    expect(items.map((i) => i.nodeIndex)).toEqual([1, 0]);
    expect(items.every((i) => i.page.slug === "hairpack-faq")).toBe(true);
  });
  it("unpinning gives back the section exactly as it was", () => {
    const plain = src.nodes[1]!;
    expect(withPin(withPin(plain, { where: "page", priority: 3, title: "", cta: "" }), null)).toEqual(plain);
    expect(withPin(plain, { where: "page", priority: 3, title: " ", cta: "" }).pin).toEqual({ where: "page", priority: 3 });
  });
  it("moving a section swaps it with its neighbour", () => {
    expect(moveNode(src.nodes, 1, -1)).toEqual([src.nodes[1], src.nodes[0]]);
    expect(moveNode(src.nodes, 0, -1)).toEqual(src.nodes);
  });
});

describe("page management permissions", () => {
  it("needs Add Content and Publish; FAQ pages also need Edit FAQs", () => {
    expect(canManagePages("editor", ["edit_faq"])).toBe(false);
    expect(canCreatePage("content_admin", ["add_content", "publish", "edit_product"], "faq")).toBe(false);
    expect(canCreatePage("content_admin", ["add_content", "publish", "edit_faq"], "faq")).toBe(true);
    expect(canCreatePage("super_admin", [], "sop")).toBe(true);
    expect(canManagePages("viewer", ["add_content", "publish"])).toBe(false);
  });
});
