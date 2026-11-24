import { describe, expect, it } from "vitest";
import { isFaqProductRow } from "@/lib/images";
import type { PageNode } from "@/lib/site";

const pics: PageNode = { kind: "row", columns: [[{ type: "image", src: "18-01" }], [{ type: "image", src: "18-02" }]] };
const text: PageNode = { kind: "row", columns: [[{ type: "p", content: [{ t: "কাষ্টমারঃ দাম কতো?" }] }]] };

describe("FAQ product picture size", () => {
  it("applies to the top picture row of an FAQ page", () => {
    expect(isFaqProductRow({ kind: "faq", nodes: [pics, text] }, pics)).toBe(true);
  });
  it("does not apply to later pictures or other page kinds", () => {
    const later: PageNode = { kind: "row", columns: [[{ type: "image", src: "x" }]] };
    expect(isFaqProductRow({ kind: "faq", nodes: [pics, text, later] }, later)).toBe(false);
    expect(isFaqProductRow({ kind: "product", nodes: [pics] }, pics)).toBe(false);
  });
  it("skips FAQ pages whose first section has no picture", () => {
    expect(isFaqProductRow({ kind: "faq", nodes: [text, pics] }, text)).toBe(false);
  });
});

describe("pinned FAQ product picture", () => {
  it("keeps the standard size when the picture row is pinned", () => {
    const pinned: PageNode = { ...pics, pin: { where: "home", priority: 1 } };
    expect(isFaqProductRow({ kind: "faq", nodes: [pinned, text] }, pinned)).toBe(true);
  });
});
