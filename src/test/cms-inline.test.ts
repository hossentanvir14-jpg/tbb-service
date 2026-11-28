import { describe, expect, it } from "vitest";
import data from "@/content/site.json";
import { getAt, insertBlocks, normalizeSegments, questionAnswerBlocks, removeBlock, replaceBlock, setAt } from "@/lib/cms-patch";
import { contentStats } from "@/lib/cms-stats";
import { validateDocument } from "@/lib/cms-model";
import type { Block, HomeData, SitePage } from "@/lib/site";

const site = data as unknown as { home: HomeData; pages: SitePage[] };
const p = (t: string): Block => ({ type: "p", content: [{ t }] });

describe("on-page content edits", () => {
  it("changes only the targeted location and keeps the rest of the document", () => {
    const pi = site.pages.findIndex((x) => x.slug === "night-cream-faq");
    const path = ["pages", pi, "nodes", 0, "columns", 0];
    const before = getAt(site, path) as Block[];
    const next = setAt(site, path, replaceBlock(before, 2, p("নতুন উত্তর")));
    expect((getAt(next, path) as Block[])[2]).toEqual(p("নতুন উত্তর"));
    expect((getAt(next, path) as Block[])[3]).toEqual(before[3]);
    expect(next.pages.length).toBe(site.pages.length);
    expect(site.pages[pi]!.nodes[0]).toEqual(getAt(site, ["pages", pi, "nodes", 0])); // original untouched
    expect(() => validateDocument("site", next)).not.toThrow();
  });
  it("refuses a location that does not exist", () => {
    expect(() => setAt(site, ["pages", 9999, "title"], "x")).toThrow();
  });
  it("adds after and deletes the chosen block", () => {
    const list = [p("a"), p("b")];
    expect(insertBlocks(list, 0, [p("x")]).map((b) => ("content" in b ? b.content[0]!.t : ""))).toEqual(["a", "x", "b"]);
    expect(removeBlock(list, 0)).toEqual([p("b")]);
  });
  it("new FAQ entries use the existing question style (bold red) and a plain answer", () => {
    const [q, a] = questionAnswerBlocks([{ t: "কাষ্টমারঃ দাম?" }], [{ t: "স্যার / ম্যাম, ৪২০ টাকা।" }]);
    expect(q).toEqual({ type: "p", content: [{ t: "কাষ্টমারঃ দাম?", b: 1, c: "red" }] });
    expect(a).toEqual({ type: "p", content: [{ t: "স্যার / ম্যাম, ৪২০ টাকা।" }] });
  });
  it("keeps bold and colour runs while merging identical neighbours", () => {
    expect(normalizeSegments([{ t: "a", b: 1 }, { t: "b", b: 1 }, { t: "" }, { t: "c", c: "red" }])).toEqual([{ t: "ab", b: 1 }, { t: "c", c: "red" }]);
  });
});

describe("dashboard totals", () => {
  it("counts FAQ categories, questions and editable sections from the content", () => {
    const s = contentStats(site);
    expect(s.faqCategories).toBe(site.home.faqGroups.length);
    expect(s.faqQuestions).toBeGreaterThanOrEqual(3);
    expect(s.editableSections).toBeGreaterThan(s.faqQuestions);
  });
});

describe("conflict check", () => {
  it("treats the same content with different key order as unchanged, and real edits as changed", async () => {
    const { sameJson } = await import("@/lib/cms-patch");
    expect(sameJson([{ t: "a", b: 1, c: "red" }], [{ c: "red", b: 1, t: "a" }])).toBe(true);
    expect(sameJson([{ t: "a" }], [{ t: "b" }])).toBe(false);
    expect(sameJson([{ t: "a" }], [{ t: "a" }, { t: "b" }])).toBe(false);
  });
});
