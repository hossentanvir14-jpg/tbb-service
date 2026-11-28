import { describe, expect, it } from "vitest";
import data from "@/content/site.json";
import { htmlToSegments, segmentsToHtml } from "@/components/cms/BlockEditor";
import { normalizeSegments } from "@/lib/cms-patch";
import type { Block, SitePage } from "@/lib/site";

function roundTrip(segs: { t: string; b?: number; c?: string; h?: string }[]) {
  const el = document.createElement("div");
  el.innerHTML = segmentsToHtml(segs as never);
  return htmlToSegments(el);
}

describe("editor keeps existing formatting when saved unchanged", () => {
  it("bold red question, links and line breaks survive", () => {
    expect(roundTrip([{ t: "কাষ্টমারঃ দাম কতো?", b: 1, c: "red" }])).toEqual([{ t: "কাষ্টমারঃ দাম কতো?", b: 1, c: "red" }]);
    expect(roundTrip([{ t: "প্রথম লাইন\nদ্বিতীয় লাইন" }, { t: "লিংক", h: "/acne-pack-faq" }])).toEqual([{ t: "প্রথম লাইন\nদ্বিতীয় লাইন" }, { t: "লিংক", h: "/acne-pack-faq" }]);
  });
  it("every text block of the Night Cream FAQ round-trips", () => {
    const page = (data as unknown as { pages: SitePage[] }).pages.find((p) => p.slug === "night-cream-faq")!;
    const blocks = page.nodes.flatMap((n) => (n.kind === "row" ? n.columns.flat() : [])).filter((b): b is Extract<Block, { content: unknown }> => "content" in b);
    for (const b of blocks) {
      const expected = normalizeSegments(b.content);
      expected[expected.length - 1]!.t = expected[expected.length - 1]!.t.replace(/\n+$/, "");
      expect(roundTrip(b.content)).toEqual(normalizeSegments(expected));
    }
  });
});
