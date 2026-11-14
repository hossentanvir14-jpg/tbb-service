import { offers, offerTypes, type Offer } from "@/lib/push-sell";
import { home, KIND_LABEL, pages, pageText, type PageKind, type HomeData, type SitePage } from "@/lib/site";

/**
 * One search index over the whole portal: pages (products, FAQs, SOPs, guidelines…),
 * the four product categories and the 18 Push-Sell offers. Interface labels are English;
 * indexed content stays exactly as stored, plus slug/English words so Banglish queries match.
 */
export type SearchType = "product" | "category" | "faq" | "offer" | "page";
export type SearchScope = "all" | "product" | "category" | "faq" | "offer";
export type SearchMode = "keyword" | "name";
export type SearchTarget =
  | { kind: "page"; slug: string }
  | { kind: "category"; id: string }
  | { kind: "offer"; id: string };
export type SearchEntry = {
  key: string;
  type: SearchType;
  /** English label for the result badge. */
  badge: string;
  title: string;
  /** Searchable names: title plus English/Banglish words. */
  names: string;
  text: string;
  target: SearchTarget;
};

export const SCOPE_LABEL: Record<SearchScope, string> = {
  all: "Search Everything",
  product: "Search Products",
  category: "Search Categories",
  faq: "Search FAQs",
  offer: "Search Offers",
};

export function categoryId(label: string) {
  return "category-" + label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const typeOf = (k: PageKind): SearchType => (k === "product" ? "product" : k === "faq" ? "faq" : k === "offer" ? "offer" : "page");
const slugWords = (slug: string) => slug.replace(/-/g, " ");

export function buildSearchIndex(home: HomeData, pages: SitePage[], offers: Offer[]): SearchEntry[] { return [
  ...home.productGroups.map((g) => ({
    key: categoryId(g.label),
    type: "category" as const,
    badge: "Category",
    title: g.label,
    names: `${g.label} category`,
    text: g.links.map((l) => `${l.label} ${slugWords(l.href.slice(1))}`).join(" "),
    target: { kind: "category" as const, id: categoryId(g.label) },
  })),
  ...pages.map((p) => ({
    key: `page-${p.slug}`,
    type: typeOf(p.kind),
    badge: KIND_LABEL[p.kind],
    title: p.title,
    names: `${p.title} ${p.pageTitle} ${slugWords(p.slug)}`,
    text: pageText(p).replace(/\s+/g, " "),
    target: { kind: "page" as const, slug: p.slug },
  })),
  ...offers.map((o) => ({
    key: o.id,
    type: "offer" as const,
    badge: "Push-Sell Offer",
    title: o.name,
    names: `${o.name} ${o.nameBn ?? ""}`,
    text: [o.details.map((d) => `${d.label}: ${d.value}`).join(" · "), o.benefit, offerTypes(o).join(" "), o.final ?? ""].join(" · "),
    target: { kind: "offer" as const, id: o.id },
  })),
]; }
export const searchIndex = buildSearchIndex(home, pages, offers);

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, " ").replace(/\s+/g, " ").trim();
const squash = (s: string) => norm(s).replace(/ /g, "");

export type SearchHit = SearchEntry & { score: number };

/** Every query word must appear (spacing/punctuation ignored); name matches rank first. */
export function searchPortal(query: string, scope: SearchScope = "all", mode: SearchMode = "keyword", index: SearchEntry[] = searchIndex): SearchHit[] {
  const words = norm(query).split(" ").filter(Boolean).map(squash);
  const pool = index.filter((e) => scope === "all" || e.type === scope);
  if (!words.length) return pool.map((e) => ({ ...e, score: 0 }));
  return pool
    .map((e) => {
      const names = squash(e.names);
      const inName = words.every((w) => names.includes(w));
      const inText = mode === "keyword" && words.every((w) => names.includes(w) || squash(e.text).includes(w));
      return { ...e, score: inName ? 2 : inText ? 1 : 0 };
    })
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Short excerpt around the first query word, for result previews. */
export function snippet(text: string, query: string) {
  const q = norm(query).split(" ")[0];
  if (!q) return null;
  const at = text.toLowerCase().indexOf(q);
  if (at < 0) return null;
  const start = Math.max(0, at - 50);
  const end = Math.min(text.length, at + q.length + 70);
  return {
    pre: (start > 0 ? "…" : "") + text.slice(start, at),
    hit: text.slice(at, at + q.length),
    post: text.slice(at + q.length, end) + (end < text.length ? "…" : ""),
  };
}
