import { segmentsText, type Block } from "./site";

export function isFaqQuestion(block: Block): boolean {
  return block.type !== "image" && block.type !== "button" && /^(?:[০-৯0-9]+[.)।]\s*)?(?:কাস্টমার|কাষ্টমার|Customer|Example Question)/i.test(segmentsText(block.content).trim());
}

export function faqSections(blocks: Block[]) {
  const sections: { question: Block; answers: Block[] }[] = [];
  const prelude: Block[] = [];
  for (const block of blocks) {
    if (isFaqQuestion(block)) sections.push({ question: block, answers: [] });
    else {
      const last = sections.at(-1);
      if (last) last.answers.push(block);
      else prelude.push(block);
    }
  }
  return { prelude, sections };
}

export function faqText(blocks: Block[]): string {
  return blocks.map((b) => b.type === "image" ? "" : b.type === "button" ? b.label : segmentsText(b.content)).filter(Boolean).join("\n\n");
}

export function faqMatches(blocks: Block[], query: string): boolean {
  return faqText(blocks).normalize("NFKC").toLocaleLowerCase().includes(query.trim().normalize("NFKC").toLocaleLowerCase());
}