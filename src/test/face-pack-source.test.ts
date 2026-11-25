import { describe, expect, it } from "vitest";
import imported from "@/content/november-picture-import.json";
import { faqSections } from "@/lib/faq";
import type { Block } from "@/lib/site";
import indoor from "@/assets/site/face-pack-faq/indoor.png.asset.json";
import outdoor from "@/assets/site/face-pack-faq/outdoor.png.asset.json";

describe("exact-source Face Pack FAQ model", () => {
  const row = imported.facePage.nodes[1];
  const blocks = row?.kind === "row" && "columns" in row ? row.columns[0] as Block[] | undefined : undefined;
  it("groups all 14 customer Q&A and the example prompts with the shared FAQ model", () => {
    expect(blocks).toHaveLength(50);
    const sections = faqSections(blocks ?? []).sections;
    expect(sections).toHaveLength(15);
    expect(sections.every((s) => s.answers.length > 0)).toBe(true);
    expect(blocks?.filter((b) => b.type === "li")).toHaveLength(5);
  });
  it("preserves every original block in order when grouped for reading", () => {
    const grouped = faqSections(blocks ?? []);
    const restored = [...grouped.prelude, ...grouped.sections.flatMap((s) => [s.question, ...s.answers])];
    expect(restored).toHaveLength(50);
    for (const [index, block] of restored.entries()) expect(block).toBe(blocks?.[index]);
  });
  it("keeps both original source images in opening-row order without substitutes", () => {
    expect(imported.facePage.nodes).toHaveLength(2);
    expect(imported.facePage.nodes.every((n) => n.kind === "row")).toBe(true);
    const first = imported.facePage.nodes[0];
    expect(first && "columns" in first ? first.columns[0]?.[0]?.type : undefined).toBe("image");
    const images = first && "columns" in first ? first.columns.flat() : [];
    expect(images).toEqual([{ type: "image", src: indoor.url }, { type: "image", src: outdoor.url }]);
  });
});