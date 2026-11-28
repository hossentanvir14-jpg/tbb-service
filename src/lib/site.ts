import data from "@/content/site.json";

/**
 * All portal content comes from src/content/site.json — a word-for-word copy of the
 * TBB (Tasneem Beauty Box) Service Portal pages, copied from the TBB portal. Edit text there, never in components.
 */

export type Tone = "red" | "green" | "blue" | "violet" | "maroon";
export type FontKey = "inter" | "arial" | "roboto" | "poppins" | "manrope" | "noto-bengali" | "hind-siliguri";
/**
 * An inline run of text: t = text, b = bold, c = original colour tone, h = link target;
 * added Word-style formatting: i italic, u underline, s strikethrough, f font, z size (px), fg text colour, bg highlight.
 */
export type Segment = { t: string; b?: number; c?: Tone; h?: string; i?: number; u?: number; s?: number; f?: FontKey; z?: number; fg?: string; bg?: string };
export type Align = "left" | "center" | "right" | "justify";
/** Paragraph formatting: alignment, line spacing, space after (rem) and indent level. */
export type ParaFormat = { align?: Align; lh?: number; sa?: number; ind?: number };
export type Block =
  | ({ type: "p" | "h1" | "h2" | "h3"; content: Segment[] } & ParaFormat)
  | ({ type: "li"; content: Segment[]; list: "ul" | "ol"; level: number } & Omit<ParaFormat, "ind">)
  | { type: "image"; src: string; category?: string; imageType?: "Single Product" | "Combo"; imageName?: string; sourceIndex?: number }
  | { type: "button"; label: string; href: string };
/** Pinned section: shown first with the campaign-style highlight, on its own page or on Home. */
export type Pin = { where: "page" | "home"; priority: number; title?: string; cta?: string; href?: string };
type NodeMeta = { pin?: Pin; hidden?: boolean };
export type PageNode =
  | ({ kind: "row"; columns: Block[][] } & NodeMeta)
  | ({ kind: "fields"; items: { label: string; blocks: Block[] }[] } & NodeMeta)
  | ({ kind: "table"; header: string[]; rows: Block[][][] } & NodeMeta);
export type PageKind = "product" | "faq" | "sop" | "guideline" | "offer" | "resource" | "gallery";
export type SitePage = {
  slug: string;
  /** Label used in the original menu. */
  title: string;
  /** Title shown in the original browser tab. */
  pageTitle: string;
  kind: PageKind;
  source: string;
  photo?: string;
  nodes: PageNode[];
  hidden?: boolean;
  /** Page created through the portal (menu places it after the original pages of its kind). */
  added?: boolean;
  /** Short page description (search engines, header subtitle). */
  description?: string;
  /** Icon name from PAGE_ICONS; default comes from the page kind. */
  icon?: string;
  /** Soft-deleted through Manage Pages (kept so it can be restored). */
  deleted?: boolean;
  /** Slug of the page this one was duplicated from. */
  copiedFrom?: string;
  /** Display ordering without moving history-addressed page records. */
  order?: number;
};
export type LinkItem = { label: string; href: string };
export type HomeData = {
  productGroups: { label: string; links: LinkItem[] }[];
  faqGroups: { label: string; links: LinkItem[] }[];
  resources: LinkItem[];
  /** Delivery Partner Check band shown above Special Offer Campaign (URL kept as /delivery-courier-check). */
  courierCheck: LinkItem;
  special: LinkItem;
  /** External Push-Sell Break Portal card shown right below Acne Free Consultancy. */
  breakPortal: LinkItem;
  /** External Up-Sell Break Portal card shown right below Push-Sell Break Portal. */
  upSellBreakPortal: LinkItem;
  /** Acne Free Consultancy call journey card, right below Push-Sell Break Portal. */
  acneConsultancy: LinkItem;
  /** Push-Sell Offer Campaign (all 18 offers), shown right below the Up-Sell Offer Campaign. */
  pushSellCampaign: LinkItem;
  contacts: { label: string; number: string }[];
  source: string;
};

const site = data as unknown as { home: HomeData; pages: SitePage[] };

export const SITE_NAME = "TBB Service Portal";
export const home = site.home;
/** Pages in the exact order of the original navigation menu. */
export const pages = site.pages;

export function getPage(slug: string): SitePage | undefined {
  return pages.find((p) => p.slug === slug);
}

export function isInternal(href: string) {
  return href.startsWith("/");
}

const imageModules = import.meta.glob<{ url: string }>("../assets/site/*.asset.json", {
  eager: true,
  import: "default",
});
const images: Record<string, string> = {};
for (const [path, mod] of Object.entries(imageModules)) {
  const key = path.split("/").pop()!.replace(/\.(webp|png|jpg)\.asset\.json$/, "");
  images[key] = mod.url;
}
export function imageUrl(key: string): string | undefined {
  return images[key];
}
export const logoUrl = images["site-logo"];

export const KIND_LABEL: Record<PageKind, string> = {
  product: "Product",
  faq: "FAQ",
  sop: "SOP",
  guideline: "Guideline",
  offer: "Offer",
  resource: "Tools",
  gallery: "Pictures",
};

export function segmentsText(segs: Segment[]) {
  return segs.map((s) => s.t).join("");
}

function blockText(b: Block): string {
  if (b.type === "image") return "";
  if (b.type === "button") return b.label;
  return segmentsText(b.content);
}

/** Plain text of a page, in reading order, for search. */
export function pageText(p: SitePage): string {
  const out: string[] = [p.title];
  for (const n of p.nodes) {
    if (n.kind === "row") n.columns.forEach((c) => c.forEach((b) => out.push(blockText(b))));
    if (n.kind === "fields")
      n.items.forEach((i) => {
        out.push(i.label);
        i.blocks.forEach((b) => out.push(blockText(b)));
      });
    if (n.kind === "table") {
      out.push(n.header.join(" "));
      n.rows.forEach((r) => r.forEach((c) => c.forEach((b) => out.push(blockText(b)))));
    }
  }
  return out.filter(Boolean).join("\n");
}

/** Every link target used anywhere in the content (for integrity tests). */
export function allLinks(): string[] {
  const out: string[] = [];
  const fromBlocks = (bs: Block[]) =>
    bs.forEach((b) => {
      if (b.type === "button") out.push(b.href);
      if (b.type !== "image" && b.type !== "button") b.content.forEach((s) => s.h && out.push(s.h));
    });
  for (const p of pages)
    for (const n of p.nodes) {
      if (n.kind === "row") n.columns.forEach(fromBlocks);
      if (n.kind === "fields") n.items.forEach((i) => fromBlocks(i.blocks));
      if (n.kind === "table") n.rows.forEach((r) => r.forEach(fromBlocks));
    }
  home.productGroups.concat(home.faqGroups).forEach((g) => g.links.forEach((l) => out.push(l.href)));
  home.resources.forEach((l) => out.push(l.href));
  out.push(home.special.href, home.breakPortal.href, home.upSellBreakPortal.href);
  return out;
}
