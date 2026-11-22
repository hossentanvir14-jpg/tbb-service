import { cn } from "@/lib/utils";
import type { PageNode, SitePage } from "@/lib/site";
import { Blocks } from "./RichText";
import { useCmsBundle } from "@/components/cms/CmsProvider";
import { InlineText } from "@/components/cms/InlineEdit";
import type { CmsPath } from "@/lib/cms-patch";
import { useEditMode } from "@/components/cms/EditMode";
import { AddImagesCard } from "@/components/cms/ImageControls";
import { AddProductCard } from "@/components/cms/AddProduct";
import { appendGalleryImages, fileStem, galleryCells } from "@/lib/images";

/** Where a node lives in the site document, for on-page editing. */
type Loc = { path: CmsPath; scope: string; title: string };

const GRID: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
};

function isGalleryColumn(col: PageNode & { kind: "row" }) {
  return col.columns.every((c) => c[0]?.type === "image");
}

function Row({ node, copyable, loc, onAddImages }: { node: Extract<PageNode, { kind: "row" }>; copyable: boolean; loc?: Loc | undefined; /** Last gallery row: show "+ Add New Image". */ onAddImages?: ((imgs: { url: string; name: string }[]) => Promise<void>) | undefined }) {
  const n = Math.min(node.columns.length, 4);
  const gallery = isGalleryColumn(node);
  const single = node.columns.length === 1;
  return (
    <div className={cn("grid gap-4 md:gap-5", GRID[n])}>
      {node.columns.map((c, i) => (
        <div
          key={i}
          className={cn(
            c.length === 1 && c[0]?.type === "button"
              ? ""
              : single
              ? "rounded-2xl border border-border bg-card p-5 shadow-card md:p-7"
              : gallery
                ? "space-y-2 [&_p]:text-center [&_p]:text-sm"
                : "rounded-2xl border border-border bg-card p-5 shadow-card",
          )}
        >
          <Blocks blocks={c} copyable={copyable} addImages={!gallery} edit={loc && { path: [...loc.path, "columns", i], scope: loc.scope, label: loc.title }} />
        </div>
      ))}
      {gallery && onAddImages && <AddImagesCard folder="Gallery images" className="h-full" onAdd={onAddImages} />}
    </div>
  );
}

function Fields({ node, loc }: { node: Extract<PageNode, { kind: "fields" }>; loc?: Loc | undefined }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {node.items.map((it, i) => (
        <section
          key={i}
          className={cn(
            "overflow-hidden rounded-2xl border border-border bg-card shadow-card",
            i === 0 && "md:col-span-2 xl:col-span-3",
          )}
        >
          <h2 className="flex items-center gap-2 border-b border-border bg-primary-soft px-5 py-2.5 text-sm font-semibold tracking-wide text-secondary-foreground">
            <span className="size-1.5 rounded-full bg-gold" />
            {loc ? <InlineText path={[...loc.path, "items", i, "label"]} value={it.label} scope={loc.scope} label={`${loc.title} · section heading`} /> : it.label}
          </h2>
          <div className={cn("px-5 py-4", i === 0 && "text-lg font-medium")}>
            <Blocks blocks={it.blocks} edit={loc && { path: [...loc.path, "items", i, "blocks"], scope: loc.scope, label: `${loc.title} · ${it.label}` }} />
          </div>
        </section>
      ))}
    </div>
  );
}

function Table({ node, loc }: { node: Extract<PageNode, { kind: "table" }>; loc?: Loc | undefined }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <table className="w-full border-collapse text-left">
        <thead className="hidden bg-forest text-primary-foreground md:table-header-group">
          <tr>
            {node.header.map((h, i) => (
              <th key={i} className="px-4 py-3 text-sm font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {node.rows.map((r, i) => (
            <tr key={i} className="block border-t border-border first:border-t-0 even:bg-muted/50 md:table-row">
              {node.header.map((h, j) => (
                <td key={j} className="block px-4 py-1.5 align-top md:table-cell md:py-3">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground md:hidden">{h}</span>
                  {r[j] ? <Blocks blocks={r[j]} edit={loc && { path: [...loc.path, "rows", i, j], scope: loc.scope, label: `${loc.title} · ${h}` }} /> : <span className="text-muted-foreground">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const INGREDIENT_SLAB_TITLE = "উপকরণের বিশ্লেষণ ও ব্যাখ্যা";

/** On product pages, every row after the product fields is an ingredient explanation. */
export function ingredientRows(page: SitePage) {
  if (page.kind !== "product") return [];
  const at = page.nodes.findIndex((n) => n.kind === "fields");
  return at < 0 ? [] : page.nodes.slice(at + 1).filter((n) => n.kind === "row");
}

function IngredientSlab({ rows, locOf }: { rows: Extract<PageNode, { kind: "row" }>[]; locOf: (n: PageNode) => Loc | undefined }) {
  return (
    <section
      aria-labelledby="ingredient-slab"
      className="rounded-3xl border border-primary/25 bg-primary-soft/60 p-4 shadow-card ring-1 ring-gold/15 ring-inset md:p-7"
    >
      <h2 id="ingredient-slab" className="mb-5 flex items-center gap-3 font-display text-xl font-semibold text-secondary-foreground md:text-2xl">
        <span className="h-7 w-1.5 rounded-full bg-gold-gradient" />
        {INGREDIENT_SLAB_TITLE}
      </h2>
      <div className="space-y-4 md:space-y-5">
        {rows.map((n, i) => (
          <Row key={i} node={n} copyable={false} loc={locOf(n)} />
        ))}
      </div>
    </section>
  );
}

export function PageContent({ page }: { page: SitePage }) {
  const site = useCmsBundle().site as unknown as { pages: SitePage[] };
  const pageIndex = site.pages.findIndex((p) => p.slug === page.slug);
  const original = page.nodes;
  // Node positions refer to the stored page (before hidden nodes are filtered out).
  const locOf = (n: PageNode): Loc | undefined => {
    const at = original.indexOf(n);
    return pageIndex < 0 || at < 0 ? undefined : { path: ["pages", pageIndex, "nodes", at], scope: page.slug, title: page.title };
  };
  page = { ...page, nodes: page.nodes.filter(n => !(n as PageNode & { hidden?: boolean }).hidden) };
  const copyable = ["faq", "sop", "guideline", "offer"].includes(page.kind);
  const ingredients = ingredientRows(page);
  const nodes = page.nodes.filter((n) => !ingredients.includes(n as Extract<PageNode, { kind: "row" }>));
  const galleries = nodes.filter((n): n is Extract<PageNode, { kind: "row" }> => n.kind === "row" && isGalleryColumn(n));
  const lastGallery = galleries[galleries.length - 1];
  const { patch } = useEditMode();
  // A row holds at most 4 pictures: fill the last gallery row, then continue in new rows right after it.
  const addToGallery = async (imgs: { url: string; name: string }[]) => {
    const at = lastGallery ? original.indexOf(lastGallery) : -1;
    if (pageIndex < 0 || at < 0 || !lastGallery) throw new Error("Reload the page and try again");
    const value = appendGalleryImages(original, at, galleryCells(imgs.map((x) => ({ url: x.url, caption: fileStem(x.name) }))));
    await patch({ path: ["pages", pageIndex, "nodes"], expected: original, value, scope: page.slug, label: `Added ${imgs.length} image${imgs.length > 1 ? "s" : ""}: ${page.title}` });
  };
  return (
    <div className="space-y-6">
      {nodes.map((n, i) => {
        if (n.kind === "fields") return <Fields key={i} node={n} loc={locOf(n)} />;
        if (n.kind === "table") return <Table key={i} node={n} loc={locOf(n)} />;
        return <Row key={i} node={n} copyable={copyable} loc={locOf(n)} onAddImages={n === lastGallery ? addToGallery : undefined} />;
      })}
      {ingredients.length > 0 && <IngredientSlab rows={ingredients} locOf={locOf} />}
      {page.kind === "gallery" && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><AddProductCard /></div>}
    </div>
  );
}
