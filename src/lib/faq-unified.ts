import { pageText, type PageNode, type SitePage } from "./site";

export function faqPages(pages: SitePage[], preview = false) {
  return pages.filter(p => p.kind === "faq" && !p.deleted && (preview || !p.hidden)).sort((a,b) => (a.order ?? pages.indexOf(a)) - (b.order ?? pages.indexOf(b)));
}
export function nodeText(node: PageNode) {
  const page: SitePage = {slug:"",title:"",pageTitle:"",kind:"faq",source:"",nodes:[node]};
  return pageText(page);
}
export function faqHeading(node: PageNode, index: number) {
  return nodeText(node).split("\n").find(t => t.trim()) ?? `Section ${index + 1}`;
}
export function faqNodeMatches(node: PageNode, query: string) {
  const text = nodeText(node).normalize("NFC").toLocaleLowerCase();
  return query.trim().normalize("NFC").toLocaleLowerCase().split(/\s+/).every(word => text.includes(word));
}