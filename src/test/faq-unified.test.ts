import { describe,expect,it } from "vitest";
import { pages,pageText } from "@/lib/site";
import { faqNodeMatches,faqPages,nodeText } from "@/lib/faq-unified";
import { contentStats } from "@/lib/cms-stats";
import { home } from "@/lib/site";

describe("unified TBB FAQ data",()=>{
 it("includes all three original FAQ categories and all 39 original sections without changing text",()=>{
  const categories=faqPages(pages);
  expect(categories.map(p=>p.slug)).toEqual(["night-cream-faq","body-cream-faq","fairness-pack-faq"]);
  expect(categories.reduce((n,p)=>n+p.nodes.length,0)).toBe(39);
  for(const page of categories)expect(page.nodes.map(nodeText).join("\n").trim()).toBe(pageText(page).slice(page.title.length).trim());
 });
 it("finds text from answers, not only question headings",()=>{
  const section=pages.find(p=>p.slug==="night-cream-faq")?.nodes[0];
  if(!section)throw new Error("Missing Night Cream FAQ");
  expect(faqNodeMatches(section,"৫৮০ টাকা")).toBe(true);
  expect(faqNodeMatches(section,"nonexistent-answer")).toBe(false);
 });
 it("omits unpublished and deleted categories from public viewing but includes unpublished in preview",()=>{
  const base=pages.find(p=>p.kind==="faq");if(!base)throw new Error("Missing FAQ");
  const input=[{...base,hidden:true},{...base,slug:"deleted-faq",deleted:true}];
  expect(faqPages(input)).toEqual([]);expect(faqPages(input,true).map(p=>p.slug)).toEqual([base.slug]);
 });
 it("reports three products, three FAQ categories, 39 sections, and all 32 original tags",()=>{
  const stats=contentStats({home,pages});expect(stats.products).toBe(3);expect(stats.faqCategories).toBe(3);expect(stats.faqEntries).toBe(39);expect(stats.tags).toBe(32);
 });
});