import { questionAnswerBlocks } from "./cms-patch";
import { productSlug } from "./images";
import type { Block, HomeData, PageKind, PageNode, Pin, SitePage } from "./site";

export const PAGE_KIND_OPTIONS: { kind: PageKind; label: string }[] = [
  { kind: "faq", label: "FAQ" }, { kind: "product", label: "Product" }, { kind: "sop", label: "SOP" }, { kind: "guideline", label: "Guideline" },
  { kind: "offer", label: "Offer" }, { kind: "resource", label: "Tools / Links" }, { kind: "gallery", label: "Pictures" },
];
/** Icons admins can pick for a page (names map to icons in kind-icons.ts). */
export const PAGE_ICON_NAMES = ["auto", "help", "leaf", "scroll", "book", "badge", "link", "images", "sparkles", "heart", "star", "shield", "phone", "truck", "gift", "message"] as const;
export type PageIconName = typeof PAGE_ICON_NAMES[number];

/** Where a page is listed on Home. "none" = menu only. */
export type Section = "productGroups" | "faqGroups" | "resources" | "none" | "newFaqGroup" | "newProductGroup";
export type Placement = { section: Section; index: number };
export function encodePlacement(p: Placement) { return p.section === "productGroups" || p.section === "faqGroups" ? `${p.section}:${p.index}` : p.section; }
export function decodePlacement(v: string): Placement {
  const [section, i] = v.split(":");
  return { section: (section ?? "none") as Section, index: Number(i) || 0 };
}
export function categoryOptions(home: HomeData): { value: string; label: string }[] {
  return [
    ...home.faqGroups.map((g, i) => ({ value: `faqGroups:${i}`, label: `FAQ › ${g.label}` })),
    ...home.productGroups.map((g, i) => ({ value: `productGroups:${i}`, label: `Products › ${g.label}` })),
    { value: "resources", label: "Portal links (Home)" },
    { value: "none", label: "Menu only — not listed on Home" },
  ];
}
/** The Home list holding a link to the page, with the link's position. */
export function pagePlacement(home: HomeData, slug: string): (Placement & { position: number; label: string }) | null {
  const href = `/${slug}`;
  for (const section of ["productGroups", "faqGroups"] as const)
    for (const [index, g] of home[section].entries()) {
      const position = g.links.findIndex((l) => l.href === href);
      if (position >= 0) return { section, index, position, label: g.label };
    }
  const position = home.resources.findIndex((l) => l.href === href);
  return position >= 0 ? { section: "resources", index: 0, position, label: "Portal links" } : null;
}
export function linksIn(home: HomeData, p: Placement): number {
  if (p.section === "productGroups" || p.section === "faqGroups") return home[p.section][p.index]?.links.length ?? 0;
  return p.section === "resources" ? home.resources.length : 0;
}

export function pageSlug(title: string, taken: string[]) { return productSlug(title, taken).replace(/^product-/, "page-"); }

export type QA = { q: string; a: string };
export type NewPage = { title: string; slug: string; kind: PageKind; description: string; photo: string; icon: string; hidden: boolean; qa: QA[] };
const para = (text: string): Block => ({ type: "p", content: [{ t: text }] });

/** A new page: FAQ pages get their question & answer pairs in the existing FAQ format; others start with one empty section to type in. */
export function buildNewPage(p: NewPage): SitePage {
  const title = p.title.trim();
  const pairs = p.qa.filter((x) => x.q.trim() || x.a.trim());
  const blocks: Block[] = pairs.length
    ? pairs.flatMap((x) => questionAnswerBlocks([{ t: x.q.trim().startsWith("কাষ্টমার") ? x.q.trim() : `কাষ্টমারঃ ${x.q.trim()}` }], [{ t: x.a.trim() }]))
    : [para(p.kind === "faq" ? "কাষ্টমারঃ " : title)];
  const nodes: PageNode[] = [{ kind: "row", columns: [blocks] }];
  return {
    slug: p.slug, title, pageTitle: title, kind: p.kind, source: "", nodes, added: true,
    ...(p.description.trim() ? { description: p.description.trim() } : {}),
    ...(p.photo ? { photo: p.photo } : {}),
    ...(p.icon && p.icon !== "auto" ? { icon: p.icon } : {}),
    ...(p.hidden ? { hidden: true } : {}),
  };
}

/**
 * Independent copy of a page: same sections, formatting, Q&A and pictures, its own address.
 * Shared picture keys are turned into the picture's address, so replacing a picture in the copy never changes the original.
 * Pins are not copied (the copy would otherwise appear twice in highlighted places).
 */
export function duplicatePage(src: SitePage, opts: { title: string; slug: string; description: string; hidden: boolean }, assetUrl: (key: string) => string | undefined): SitePage {
  const resolve = (k: string) => (/^(\/|https?:\/\/)/i.test(k) || !k ? k : assetUrl(k) ?? k);
  const nodes = (JSON.parse(JSON.stringify(src.nodes)) as PageNode[]).map((n) => {
    const { pin: _pin, ...rest } = n;
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        if (o["type"] === "image" && typeof o["src"] === "string") return { ...o, src: resolve(o["src"]) };
        return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, walk(x)]));
      }
      return v;
    };
    return walk(rest) as PageNode;
  });
  const { deleted: _d, hidden: _h, description: _desc, ...base } = src;
  const title = opts.title.trim();
  return {
    ...base, slug: opts.slug, title, pageTitle: title, source: "", nodes, added: true, copiedFrom: src.slug,
    ...(src.photo ? { photo: resolve(src.photo) } : {}),
    ...(opts.description.trim() ? { description: opts.description.trim() } : src.description ? { description: src.description } : {}),
    ...(opts.hidden ? { hidden: true } : {}),
  };
}

/* ---------- Pin to Top ---------- */

export type PinnedItem = { page: SitePage; pageIndex: number; node: PageNode; nodeIndex: number; pin: Pin };
/** Pinned sections for one place, highest priority (1) first; hidden / deleted pages never show. */
export function pinnedItems(pages: SitePage[], where: Pin["where"], slug?: string): PinnedItem[] {
  const out: PinnedItem[] = [];
  pages.forEach((page, pageIndex) => {
    if (page.hidden || page.deleted || (slug && page.slug !== slug)) return;
    page.nodes.forEach((node, nodeIndex) => {
      if (node.pin && node.pin.where === where && !node.hidden) out.push({ page, pageIndex, node, nodeIndex, pin: node.pin });
    });
  });
  return out.sort((a, b) => a.pin.priority - b.pin.priority || a.pageIndex - b.pageIndex || a.nodeIndex - b.nodeIndex);
}
/** Node with a new pin (or without one), leaving its content untouched. */
export function withPin(node: PageNode, pin: Pin | null): PageNode {
  const { pin: _old, ...rest } = node;
  if (!pin) return rest as PageNode;
  const clean: Pin = { where: pin.where, priority: Math.max(1, Math.min(999, Math.round(pin.priority) || 1)) };
  if (pin.title?.trim()) clean.title = pin.title.trim();
  if (pin.cta?.trim()) clean.cta = pin.cta.trim();
  if (pin.href?.trim()) clean.href = pin.href.trim();
  return { ...rest, pin: clean } as PageNode;
}
/** Moves one section up or down within the page's sections. */
export function moveNode(nodes: PageNode[], index: number, dir: -1 | 1): PageNode[] {
  const to = index + dir;
  if (index < 0 || index >= nodes.length || to < 0 || to >= nodes.length) return nodes;
  const copy = nodes.slice();
  [copy[index], copy[to]] = [copy[to]!, copy[index]!];
  return copy;
}
