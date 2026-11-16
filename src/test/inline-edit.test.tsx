import { describe, expect, it } from "vitest";
import data from "@/content/site.json";
import { blocksToHtml, htmlToBlocks } from "@/components/cms/InlineEdit";
import { normalizeSegments, sameJson } from "@/lib/cms-patch";
import type { Block, SitePage } from "@/lib/site";

const pages = (data as unknown as { pages: SitePage[] }).pages;
function columns(p: SitePage): Block[][] {
  return p.nodes.flatMap((n) => (n.kind === "row" ? n.columns : n.kind === "fields" ? n.items.map((i) => i.blocks) : n.rows.flat()));
}
function roundTrip(blocks: Block[]) {
  const el = document.createElement("div");
  el.innerHTML = blocksToHtml(blocks, (k) => `https://img.test/${k}`);
  return htmlToBlocks(el);
}
/** What a column looks like after saving it unchanged: empty paragraphs dropped, formatting runs merged. */
function expected(blocks: Block[]) {
  return blocks
    .filter((b) => !("content" in b) || b.content.some((s) => s.t.trim()))
    .map((b) => {
      if (!("content" in b)) return b;
      const c = normalizeSegments(b.content);
      c[c.length - 1]!.t = c[c.length - 1]!.t.replace(/\n+$/, "");
      return { ...b, content: normalizeSegments(c) };
    });
}

describe("direct editing keeps stored content when saved unchanged", () => {
  it("every column of every page round-trips through the document editor", () => {
    let checked = 0;
    for (const p of pages) for (const col of columns(p)) {
      expect(sameJson(roundTrip(col), expected(col)), `${p.slug}`).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });
  it("typing Enter inside the editor gives a new paragraph", () => {
    const el = document.createElement("div");
    el.innerHTML = "<p>কাষ্টমারঃ দাম কতো?</p><p>৫৫০ টাকা</p><ul><li data-level=\"1\">এক</li><li>দুই</li></ul>";
    expect(htmlToBlocks(el)).toEqual([
      { type: "p", content: [{ t: "কাষ্টমারঃ দাম কতো?" }] },
      { type: "p", content: [{ t: "৫৫০ টাকা" }] },
      { type: "li", list: "ul", level: 1, content: [{ t: "এক" }] },
      { type: "li", list: "ul", level: 1, content: [{ t: "দুই" }] },
    ]);
  });
});
