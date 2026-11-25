import { describe, expect, it } from "vitest";
import { faqMatches, faqSections, faqText } from "@/lib/faq";
import type { Block } from "@/lib/site";

describe("FAQ grouping without changing stored blocks", () => {
  const prelude: Block = { type: "image", src: "product" };
  const q1: Block = { type: "p", content: [{ t: "কাস্টমার: দাম কত?" }] };
  const a1: Block = { type: "p", content: [{ t: "৩৮০ টাকা" }] };
  const q2: Block = { type: "p", content: [{ t: "২. কাষ্টমারঃ কতদিন?" }] };
  const a2: Block = { type: "p", content: [{ t: "২৫০ গ্রাম" }] };
  it("keeps questions, answers and prelude in their original order", () => {
    expect(faqSections([prelude, q1, a1, q2, a2])).toEqual({ prelude: [prelude], sections: [{ question: q1, answers: [a1] }, { question: q2, answers: [a2] }] });
  });
  it("searches answers as well as questions", () => {
    expect(faqMatches([q1, a1], "৩৮০")).toBe(true);
    expect(faqMatches([q2, a2], "৩৮০")).toBe(false);
  });
  it("produces complete copy text without image addresses", () => {
    expect(faqText([prelude, q1, a1])).toBe("কাস্টমার: দাম কত?\n\n৩৮০ টাকা");
  });
});