import type { Block, HomeData, SitePage } from "./site";

/** A customer question in the FAQ scripts starts with the "customer:" label used throughout the original pages. */
const QUESTION = /^\s*(কাষ্টমার|কাস্টমার|customer)\s*[ঃ:]/i;
const text = (b: Block) => ("content" in b ? b.content.map((s) => s.t).join("") : "");

export function contentStats(site: { home: HomeData; pages: SitePage[] }) {
  let sections = 0;
  let questions = 0;
  const count = (blocks: Block[], faq: boolean) => {
    sections += blocks.length;
    if (faq) questions += blocks.filter((b) => QUESTION.test(text(b))).length;
  };
  for (const p of site.pages) {
    sections += 1; // page title
    const faq = p.kind === "faq";
    for (const n of p.nodes) {
      if (n.kind === "row") n.columns.forEach((c) => count(c, faq));
      if (n.kind === "fields") n.items.forEach((i) => { sections += 1; count(i.blocks, faq); });
      if (n.kind === "table") n.rows.forEach((r) => r.forEach((c) => count(c, faq)));
    }
  }
  return { faqCategories: site.home.faqGroups.length, faqPages: site.pages.filter((p) => p.kind === "faq").length, faqQuestions: questions, editableSections: sections };
}
