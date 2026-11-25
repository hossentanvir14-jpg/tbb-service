import { cn } from "@/lib/utils";
import type { PageNode, SitePage } from "@/lib/site";
import { Blocks } from "./RichText";
import { useCmsBundle } from "@/components/cms/CmsProvider";
import { InlineText } from "@/components/cms/InlineEdit";
import type { CmsPath } from "@/lib/cms-patch";
import { useEditMode } from "@/components/cms/EditMode";
import { AddImagesCard } from "@/components/cms/ImageControls";
import { AddProductCard } from "@/components/cms/AddProduct";
import { appendGalleryImages, fileStem, galleryCells, isFaqProductRow } from "@/lib/images";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Copy, MessageSquarePlus, MoreVertical, Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/cms/BlockEditor";
import { PinDialog, PinnedSlab } from "@/components/cms/PinControls";
import { moveNode, withPin } from "@/lib/pages";
import { questionAnswerBlocks } from "@/lib/cms-patch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductPictureGallery } from "./ProductPictureGallery";
import { faqMatches, faqSections } from "@/lib/faq";

/** Where a node lives in the site document, for on-page editing. */
export type Loc = { path: CmsPath; scope: string; title: string };

const GRID: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
};

function isGalleryColumn(col: PageNode & { kind: "row" }) {
  return col.columns.every((c) => c[0]?.type === "image");
}

/** FAQ product pictures: one standard, centred size on every FAQ page (no crop or stretch). */
const PRODUCT_IMG = "[&_[data-image-block]]:mx-auto [&_[data-image-block]]:w-full [&_[data-image-block]]:max-w-[17rem] [&_[data-img]]:mx-auto [&_[data-img]]:max-w-[17rem]";

function Row({ node, copyable, loc, onAddImages, product = false }: { node: Extract<PageNode, { kind: "row" }>; copyable: boolean; loc?: Loc | undefined; /** Last gallery row: show "+ Add New Image". */ onAddImages?: ((imgs: { url: string; name: string }[]) => Promise<void>) | undefined; /** FAQ product picture row. */ product?: boolean }) {
  const n = Math.min(node.columns.length, 4);
  const gallery = isGalleryColumn(node);
  const single = node.columns.length === 1;
  return (
    <div className={cn("grid gap-4 md:gap-5", product && gallery ? cn("mx-auto w-full gap-3 md:gap-4", n === 1 ? "max-w-[17rem]" : "max-w-xl", n > 1 && "grid-cols-2") : GRID[n], product && PRODUCT_IMG)}>
      {node.columns.map((c, i) => (
        <div
          key={i}
          className={cn(
            c.length === 1 && c[0]?.type === "button"
              ? ""
              : single && !(product && gallery)
              ? "rounded-2xl border border-border bg-card p-5 shadow-card md:p-7"
              : gallery
                ? "space-y-2 [&_p]:text-center [&_p]:text-sm"
                : "rounded-2xl border border-border bg-card p-5 shadow-card",
          )}
        >
          <Blocks blocks={c} copyable={copyable} addImages={!gallery} edit={loc && { path: [...loc.path, "columns", i], scope: loc.scope, label: loc.title }} />
          {gallery && c[0]?.type === "image" && c[0].category !== undefined && <p className="text-xs text-muted-foreground">
            {loc ? <InlineText path={[...loc.path, "columns", i, 0, "category"]} value={c[0].category} scope={loc.scope} label="Picture category" /> : c[0].category} · {c[0].imageType}
          </p>}
          {gallery && c[0]?.type === "image" && c[0].imageName !== undefined && <p className="break-all text-xs text-muted-foreground">
            {loc ? <InlineText path={[...loc.path, "columns", i, 0, "imageName"]} value={c[0].imageName} scope={loc.scope} label="Image name" /> : c[0].imageName}
          </p>}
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

function IngredientSlab({ rows, locOf, wrap }: { rows: Extract<PageNode, { kind: "row" }>[]; locOf: (n: PageNode) => Loc | undefined; wrap: (n: PageNode, child: ReactNode, key: number) => ReactNode }) {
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
          wrap(n, <Row node={n} copyable={false} loc={locOf(n)} />, i)
        ))}
      </div>
    </section>
  );
}

/** One stored section rendered in its normal layout. */
export function NodeView({ node, loc, copyable, onAddImages, product = false }: { node: PageNode; loc?: Loc | undefined; copyable: boolean; onAddImages?: ((imgs: { url: string; name: string }[]) => Promise<void>) | undefined; product?: boolean }) {
  if (node.kind === "fields") return <Fields node={node} loc={loc} />;
  if (node.kind === "table") return <Table node={node} loc={loc} />;
  return <Row node={node} copyable={copyable} loc={loc} onAddImages={onAddImages} product={product} />;
}

/**
 * Edit Mode: while the cursor is inside a section, the toolbar offers Pin to Top, Move up / down and Remove.
 * Structural changes first save typed text, then work on the latest stored sections.
 */
export function SectionShell({ page, pageIndex, nodeIndex, node, count, children }: { page: SitePage; pageIndex: number; nodeIndex: number; node: PageNode; count: number; children: ReactNode }) {
  const { active, setCurrent, patch, latest, flush } = useEditMode();
  const [pinOpen, setPinOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  if (!active || pageIndex < 0 || nodeIndex < 0) return <>{children}</>;
  const nodesPath = ["pages", pageIndex, "nodes"];
  const fresh = () => latest("site", nodesPath) as PageNode[] | undefined;
  const move = async (dir: -1 | 1) => {
    if (!(await flush())) return;
    const nodes = fresh();
    if (!nodes) return;
    try {
      await patch({ path: nodesPath, expected: nodes, value: moveNode(nodes, nodeIndex, dir), scope: page.slug, label: `Moved section ${nodeIndex + 1} ${dir < 0 ? "up" : "down"}: ${page.title}` });
      setCurrent(null);
      toast.success("Section moved");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not move the section"); }
  };
  const duplicate = async () => {
    if (!(await flush())) return;
    const nodes = fresh();
    const cur = nodes?.[nodeIndex];
    if (!nodes || !cur) return;
    try {
      const copy = withPin(structuredClone(cur), null);
      await patch({ path: nodesPath, expected: nodes, value: [...nodes.slice(0, nodeIndex + 1), copy, ...nodes.slice(nodeIndex + 1)], scope: page.slug, label: `Duplicated section ${nodeIndex + 1}: ${page.title}` });
      toast.success("Section duplicated below");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not duplicate the section"); }
  };
  const unpin = async () => {
    if (!(await flush())) return;
    const cur = latest("site", [...nodesPath, nodeIndex]) as PageNode | undefined;
    if (!cur) return;
    try {
      await patch({ path: [...nodesPath, nodeIndex], expected: cur, value: withPin(cur, null), scope: page.slug, label: `Unpinned: ${page.title} · section ${nodeIndex + 1}` });
      toast.success("Unpinned — back in its original place");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not unpin"); }
  };
  const editContent = () => { (box.current?.querySelector<HTMLElement>("[data-inline-edit],[contenteditable='true']"))?.focus(); };
  const items: { icon: typeof Pin; label: string; run: () => void; danger?: boolean }[] = [
    { icon: Pin, label: node.pin ? "Pin settings" : "Pin to Top", run: () => setPinOpen(true) },
    ...(node.pin ? [{ icon: PinOff, label: "Unpin", run: () => void unpin() }] : []),
    { icon: Pencil, label: "Edit Content", run: editContent },
    { icon: Copy, label: "Duplicate Content", run: () => void duplicate() },
    ...(nodeIndex > 0 ? [{ icon: ArrowUp, label: "Move Content Up", run: () => void move(-1) }] : []),
    ...(nodeIndex < count - 1 ? [{ icon: ArrowDown, label: "Move Content Down", run: () => void move(1) }] : []),
    { icon: Trash2, label: "Delete Content", run: () => setDel(true), danger: true },
  ];
  const label = node.pin ? `Section ${nodeIndex + 1} · pinned` : `Section ${nodeIndex + 1}`;
  return (
    <div ref={box} className={cn("relative rounded-2xl", node.pin && "ring-1 ring-primary/30")}
      onContextMenu={(e) => {
        // Pictures keep their own controls; everything else in the section opens the section menu.
        if ((e.target as HTMLElement).closest("[data-img], img, [role='dialog']")) return;
        e.preventDefault();
        setMenu({ x: Math.min(e.clientX, window.innerWidth - 230), y: Math.min(e.clientY, window.innerHeight - 320) });
      }}
      onFocus={() => setCurrent({
        label, pinned: !!node.pin,
        onPin: () => setPinOpen(true),
        ...(nodeIndex > 0 ? { onMoveUp: () => void move(-1) } : {}),
        ...(nodeIndex < count - 1 ? { onMoveDown: () => void move(1) } : {}),
        onDelete: () => setDel(true),
      })}>
      {children}
      <button type="button" aria-label={`Section ${nodeIndex + 1} actions`} className="absolute end-1 top-1 z-20 hidden size-8 place-items-center rounded-full bg-card/95 text-primary shadow-card ring-1 ring-primary/30 [@media(hover:none)]:grid"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ x: Math.max(8, r.right - 220), y: r.bottom + 4 }); }}>
        <MoreVertical className="size-4" />
      </button>
      {menu && <SectionMenu x={menu.x} y={menu.y} items={items} onClose={() => setMenu(null)} />}
      <PinDialog open={pinOpen} pin={node.pin} pageTitle={page.title} onClose={() => setPinOpen(false)} onSave={async (pin) => {
        if (!(await flush())) return;
        const cur = latest("site", [...nodesPath, nodeIndex]) as PageNode | undefined;
        if (!cur) throw new Error("Reload the page and try again");
        await patch({ path: [...nodesPath, nodeIndex], expected: cur, value: withPin(cur, pin), scope: page.slug, label: `${pin ? (cur.pin ? "Changed pin" : "Pinned to top") : "Unpinned"}: ${page.title} · section ${nodeIndex + 1}` });
        toast.success(pin ? (pin.where === "home" ? "Pinned on the Home page" : "Pinned to the top of this page") : "Unpinned — back in its original place");
        setPinOpen(false);
        setCurrent(null);
      }} />
      <ConfirmDelete open={del} text={`Section ${nodeIndex + 1} of ${page.title}`} onCancel={() => setDel(false)} onConfirm={async () => {
        if (!(await flush())) return;
        const nodes = fresh();
        if (!nodes) return;
        await patch({ path: nodesPath, expected: nodes, value: nodes.filter((_, i) => i !== nodeIndex), scope: page.slug, label: `Removed section ${nodeIndex + 1}: ${page.title}` });
        toast.success("Section removed");
        setDel(false);
        setCurrent(null);
      }} />
    </div>
  );
}

/** Custom right-click menu next to the cursor; closes on outside click, scroll or Esc. */
function SectionMenu({ x, y, items, onClose }: { x: number; y: number; items: { icon: typeof Pin; label: string; run: () => void; danger?: boolean }[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", onClose, true);
    ref.current?.querySelector("button")?.focus();
    return () => { document.removeEventListener("pointerdown", down, true); document.removeEventListener("keydown", key); window.removeEventListener("scroll", onClose, true); };
  }, [onClose]);
  return (
    <div ref={ref} role="menu" aria-label="Content actions" style={{ left: x, top: y }} className="fixed z-[70] w-56 rounded-xl border border-primary/25 bg-popover p-1.5 text-popover-foreground shadow-lift">
      {items.map((it) => (
        <button key={it.label} type="button" role="menuitem" onClick={() => { onClose(); it.run(); }}
          className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-none hover:bg-primary-soft focus-visible:bg-primary-soft", it.danger && "text-destructive hover:bg-destructive/10")}>
          <it.icon className="size-4" />{it.label}
        </button>
      ))}
    </div>
  );
}

/** Edit Mode: add a text section, a question & answer section or pictures at the end of the page. */
function AddSectionBar({ page, pageIndex }: { page: SitePage; pageIndex: number }) {
  const { active, patch, latest, flush } = useEditMode();
  if (!active || pageIndex < 0) return null;
  const add = async (made: PageNode, what: string) => {
    if (!(await flush())) return;
    const nodes = latest("site", ["pages", pageIndex, "nodes"]) as PageNode[] | undefined;
    if (!nodes) return;
    try {
      await patch({ path: ["pages", pageIndex, "nodes"], expected: nodes, value: [...nodes, made], scope: page.slug, label: `Added ${what}: ${page.title}` });
      toast.success(`${what[0]!.toUpperCase()}${what.slice(1)} added at the end of the page`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not add the section"); }
  };
  const btn = "inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary/50 bg-card px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-primary/30 bg-surface-green/60 p-3">
      <span className="me-1 text-sm font-semibold text-secondary-foreground">Add to this page:</span>
      <button type="button" className={btn} onClick={() => void add({ kind: "row", columns: [[{ type: "p", content: [{ t: "নতুন লেখা" }] }]] }, "text section")}><Plus className="size-4" />Text section</button>
      <button type="button" className={btn} onClick={() => void add({ kind: "row", columns: [questionAnswerBlocks([{ t: "কাষ্টমারঃ " }], [{ t: "উত্তর" }])] }, "question & answer section")}><MessageSquarePlus className="size-4" />Q&amp;A section</button>
      <AddImagesCard folder="Section images" className="min-h-0 w-auto flex-row px-3 py-2 [&>span:last-child]:hidden"
        onAdd={async (imgs) => add({ kind: "row", columns: [imgs.map((x) => ({ type: "image" as const, src: x.url }))] }, `${imgs.length} picture${imgs.length > 1 ? "s" : ""}`)} />
    </div>
  );
}

export function PageContent({ page }: { page: SitePage }) {
  const [faqQuery, setFaqQuery] = useState("");
  const site = useCmsBundle().site as unknown as { pages: SitePage[] };
  const pageIndex = site.pages.findIndex((p) => p.slug === page.slug);
  const original = page.nodes;
  // Node positions refer to the stored page (before hidden nodes are filtered out).
  const locOf = (n: PageNode): Loc | undefined => {
    const at = original.indexOf(n);
    return pageIndex < 0 || at < 0 ? undefined : { path: ["pages", pageIndex, "nodes", at], scope: page.slug, title: page.title };
  };
  const visibleNodes = page.nodes.filter((n) => !n.hidden);
  // Product picture row is judged on the stored order, so pinning it keeps the standard size.
  const stored = { kind: page.kind, nodes: original };
  const pinned = visibleNodes.filter((n) => n.pin?.where === "page").sort((a, b) => a.pin!.priority - b.pin!.priority);
  const rest = visibleNodes.filter((n) => !pinned.includes(n));
  page = { ...page, nodes: rest };
  const copyable = ["faq", "sop", "guideline", "offer"].includes(page.kind);
  const ingredients = ingredientRows(page);
  const nodes = page.nodes.filter((n) => !ingredients.includes(n as Extract<PageNode, { kind: "row" }>));
  const galleries = nodes.filter((n): n is Extract<PageNode, { kind: "row" }> => n.kind === "row" && isGalleryColumn(n));
  const lastGallery = galleries[galleries.length - 1];
  const { patch, active } = useEditMode();
  // A row holds at most 4 pictures: fill the last gallery row, then continue in new rows right after it.
  const addToGallery = async (imgs: { url: string; name: string }[]) => {
    const at = lastGallery ? original.indexOf(lastGallery) : -1;
    if (pageIndex < 0 || at < 0 || !lastGallery) throw new Error("Reload the page and try again");
    const value = appendGalleryImages(original, at, galleryCells(imgs.map((x) => ({ url: x.url, caption: fileStem(x.name) }))));
    await patch({ path: ["pages", pageIndex, "nodes"], expected: original, value, scope: page.slug, label: `Added ${imgs.length} image${imgs.length > 1 ? "s" : ""}: ${page.title}` });
  };
  const shell = (n: PageNode, child: ReactNode, key: number | string) => (
    <SectionShell key={key} page={page} pageIndex={pageIndex} nodeIndex={original.indexOf(n)} node={n} count={original.length}>{child}</SectionShell>
  );
  return (
    <div className={cn("space-y-6", page.slug === "face-pack-faq" && "[&_[data-image-block]]:aspect-square [&_[data-image-block]>img]:h-full [&_[data-image-block]>img]:w-full [&_[data-image-block]>img]:object-contain [&_[data-image-block]>img]:hover:scale-100 [&_[data-img]]:aspect-square [&_[data-img]>img]:h-full [&_[data-img]>img]:w-full [&_[data-img]>img]:object-contain")}>
      {page.kind === "faq" && !active && <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Search FAQ" placeholder="Search questions and answers…" className="min-w-48 flex-1" value={faqQuery} onChange={(e) => setFaqQuery(e.target.value)} />
        {faqQuery && <Button variant="ghost" size="sm" onClick={() => setFaqQuery("")}>Clear</Button>}
      </div>}
      {pinned.map((n, i) => shell(n, (
        <PinnedSlab title={n.pin!.title || page.title} cta={n.pin!.cta ? { label: n.pin!.cta, href: n.pin!.href || `/${page.slug}` } : undefined}>
          <NodeView node={n} loc={locOf(n)} copyable={copyable} product={isFaqProductRow(stored, n)} />
        </PinnedSlab>
      ), `pin${i}`))}
      {page.kind === "gallery" && !active ? <ProductPictureGallery nodes={nodes} locOf={locOf} /> : nodes.map((n, i) => {
        // FAQ pages render exactly like the Return Parcel Adjustment Guideline (master): one sheet per row, line copy.
        // Searching only narrows the lines shown inside that same sheet.
        if (page.kind === "faq" && !active && faqQuery.trim() && n.kind === "row" && n.columns.some((c) => faqSections(c).sections.length > 0)) {
          const columns = n.columns.map((c) => { const { prelude, sections } = faqSections(c); return [...(faqMatches(prelude, faqQuery) ? prelude : []), ...sections.filter((s) => faqMatches([s.question, ...s.answers], faqQuery)).flatMap((s) => [s.question, ...s.answers])]; }).filter((c) => c.length > 0);
          return columns.length ? <NodeView key={i} node={{ ...n, columns }} copyable={copyable} /> : null;
        }
        return shell(n, <NodeView node={n} loc={locOf(n)} copyable={copyable} onAddImages={n === lastGallery ? addToGallery : undefined} product={isFaqProductRow(stored, n)} />, i);
      })}
      {page.kind === "faq" && faqQuery && !nodes.some((n) => n.kind === "row" && n.columns.some((c) => faqSections(c).sections.some((s) => faqMatches([s.question, ...s.answers], faqQuery)))) && <p className="text-center text-muted-foreground">No matching questions.</p>}
      {ingredients.length > 0 && <IngredientSlab rows={ingredients} locOf={locOf} wrap={shell} />}
      {page.kind === "gallery" && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><AddProductCard /></div>}
      <AddSectionBar page={page} pageIndex={pageIndex} />
    </div>
  );
}
