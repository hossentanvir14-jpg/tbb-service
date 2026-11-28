import type { Block, PageNode, SitePage } from "./site";

/** Picture types admins may upload (JPG, JPEG, PNG, WEBP). */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Reason a picture can't be uploaded, or null when it is fine. */
export function imageFileProblem(file: { type: string; size: number; name: string }): string | null {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const typeOk = (IMAGE_TYPES as readonly string[]).includes(file.type) || (!file.type && ["jpg", "jpeg", "png", "webp"].includes(ext));
  if (!typeOk) return `"${file.name}" is not a JPG, PNG or WEBP image`;
  if (file.size > MAX_IMAGE_BYTES) return `"${file.name}" is larger than 10 MB`;
  if (file.size === 0) return `"${file.name}" is empty`;
  return null;
}

/** A content image reference is either an assets-document key or a direct address of an uploaded file. */
export const isImageAddress = (src: string) => /^(\/|https?:\/\/)/i.test(src);

/** File name without extension, used as a starting caption for new gallery pictures. */
export const fileStem = (name: string) => name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "New image";

/** New gallery cells (picture + caption) appended to a gallery row. */
export const galleryCells = (images: { url: string; caption: string }[]): Block[][] =>
  images.map((i) => [{ type: "image", src: i.url }, { type: "p", content: [{ t: i.caption, b: 1 }] }]);

/** Page nodes with new gallery cells added after row `at`: fills that row up to 4, then adds rows of 4 right after it. */
export function appendGalleryImages(nodes: PageNode[], at: number, cells: Block[][]): PageNode[] {
  const row = nodes[at];
  if (!row || row.kind !== "row") return nodes;
  const all = [...row.columns, ...cells];
  const rows: PageNode[] = [];
  for (let i = 0; i < all.length; i += 4) rows.push({ ...row, columns: all.slice(i, i + 4) });
  return [...nodes.slice(0, at), ...rows, ...nodes.slice(at + 1)];
}

/** Page address from a product name; non-Latin names get a short unique suffix. */
export function productSlug(name: string, taken: string[], random = () => Math.random().toString(36).slice(2, 7)) {
  let base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  if (base.replace(/[^a-z]/g, "").length < 3) base = `product-${random()}`;
  let slug = base;
  for (let i = 2; taken.includes(slug); i++) slug = `${base}-${i}`;
  return slug;
}

export type NewProduct = {
  name: string;
  description: string;
  price: string;
  photo: string;
  extraPhotos: string[];
  hidden: boolean;
  slug: string;
};

const paras = (text: string): Block[] =>
  text.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((t) => ({ type: "p", content: [{ t }] }));

/** Product page in the same shape as the original product pages (fields first, so no ingredient slab). */
export function buildProductPage(p: NewProduct): SitePage {
  const name = p.name.trim();
  const items: { label: string; blocks: Block[] }[] = [{ label: "Product Name", blocks: paras(name) }];
  if (p.description.trim()) items.push({ label: "Product Description", blocks: paras(p.description) });
  const price = p.price.trim();
  if (price) items.push({ label: "দাম + পরিমাণ", blocks: paras(/^[\d০-৯.,]+$/.test(price) ? `মূল্য: ${price} টাকা` : price) });
  if (p.extraPhotos.length) items.push({ label: "Product Pictures", blocks: p.extraPhotos.map((src) => ({ type: "image", src })) });
  const nodes: PageNode[] = [{ kind: "fields", items }];
  return { slug: p.slug, title: name, pageTitle: name, kind: "product", source: "", ...(p.photo ? { photo: p.photo } : {}), nodes, ...(p.hidden ? { hidden: true } : {}), added: true } as SitePage;
}

/** Menu order: a page added through the portal sits right after the last original page of its kind (products first, as before). */
export function menuOrder<T extends { kind: string; added?: boolean; order?: number }>(pages: T[]): T[] {
  const added = pages.filter((p) => p.added);
  const out = pages.filter((p) => !p.added);
  for (const p of added) {
    let at = -1;
    out.forEach((x, i) => { if (x.kind === p.kind) at = i; });
    if (at < 0) out.push(p); else out.splice(at + 1, 0, p);
  }
  if(!pages.some(p=>p.order!==undefined))return out;
  const groups=new Map<string,T[]>();
  for(const page of out)groups.set(page.kind,[...(groups.get(page.kind)??[]),page]);
  for(const list of groups.values())list.sort((a,b)=>(a.order??out.indexOf(a))-(b.order??out.indexOf(b)));
  return out.map(p=>groups.get(p.kind)?.shift()??p);
}

/** FAQ pages: the first visible section holding a picture is the product picture row, shown at one standard smaller size. */
export function isFaqProductRow(page: Pick<SitePage, "kind" | "nodes">, node: PageNode): boolean {
  if (page.kind !== "faq" || node.kind !== "row") return false;
  const first = page.nodes.find((n) => !n.hidden);
  return first === node && node.columns.some((c) => c.some((b) => b.type === "image"));
}
