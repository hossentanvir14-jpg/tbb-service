import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, FilePlus2, FileQuestion, ImagePlus, LayoutList, Loader2, Pencil, Pin, PinOff, RotateCcw, Search, Settings2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { PAGE_ICONS, pageIcon } from "@/components/portal/kind-icons";
import { canArrangeHome, canCreatePage, canManagePages } from "@/lib/access";
import { IMAGE_ACCEPT, imageFileProblem } from "@/lib/images";
import { uploadImage } from "@/lib/media-upload";
import { categoryOptions, decodePlacement, encodePlacement, linksIn, PAGE_KIND_OPTIONS, pagePlacement, pageSlug, pinnedItems, withPin, type QA, type Section } from "@/lib/pages";
import { createPage, deletePage, duplicatePage, pageUpdates, placePage } from "@/lib/pages.functions";
import { KIND_LABEL, type HomeData, type PageKind, type SitePage } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useCmsBundle } from "./CmsProvider";
import { useEditMode } from "./EditMode";

const SELECT = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
type Site = { home: HomeData; pages: SitePage[] };
type FormMode = { mode: "create"; kind: PageKind } | { mode: "duplicate"; source: string } | { mode: "settings"; slug: string };

function useSite() { return useCmsBundle().site as unknown as Site; }
function useOpenInEditor() {
  const navigate = useNavigate();
  const { setActive } = useEditMode();
  return async (slug: string) => { await navigate({ to: "/$slug", params: { slug } }); setActive(true); };
}

/** "Manage Pages" and "+ Add FAQ Page" entries (Home page, admins with Add Content + Publish). */
export function ManagePagesEntry({ className }: { className: string }) {
  const { role, perms } = useEditMode();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormMode | null>(null);
  if (!canManagePages(role, perms)) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><LayoutList className="size-4" />Manage Pages</button>
      {canCreatePage(role, perms, "faq") && <button type="button" className={className} onClick={() => setForm({ mode: "create", kind: "faq" })}><FileQuestion className="size-4" /><span className="hidden sm:inline">+ Add FAQ Page</span><span className="sm:hidden">+ FAQ</span></button>}
      <ManagePagesSheet open={open} onOpenChange={setOpen} onForm={setForm} />
      {form && <PageFormDialog form={form} onClose={() => setForm(null)} />}
    </>
  );
}

export function ManagePagesSheet({ open, onOpenChange, onForm }: { open: boolean; onOpenChange: (v: boolean) => void; onForm: (f: FormMode) => void }) {
  const [tab, setTab] = useState<"pages" | "pinned">("pages");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle className="font-display text-xl text-primary">Manage Pages</SheetTitle>
          <SheetDescription>Create, copy, publish and arrange portal pages. Changes go live straight away.</SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex gap-1 rounded-xl bg-muted p-1" role="tablist">
          {(["pages", "pinned"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("flex-1 rounded-lg px-3 py-1.5 text-sm font-medium", tab === t ? "bg-card text-primary shadow-card" : "text-muted-foreground")}>
              {t === "pages" ? "Pages" : "Pinned content"}
            </button>
          ))}
        </div>
        <div className="mt-4">{open && (tab === "pages" ? <PagesTab onForm={(f) => onForm(f)} onDone={() => onOpenChange(false)} /> : <PinnedTab />)}</div>
      </SheetContent>
    </Sheet>
  );
}

function PagesTab({ onForm, onDone }: { onForm: (f: FormMode) => void; onDone: () => void }) {
  const site = useSite();
  const { role, perms, patch } = useEditMode();
  const qc = useQueryClient();
  const updatesFn = useServerFn(pageUpdates);
  const delFn = useServerFn(deletePage);
  const openInEditor = useOpenInEditor();
  const updates = useQuery({ queryKey: ["cms", "page-updates"], queryFn: () => updatesFn(), retry: false });
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | PageKind>("all");
  const [showDeleted, setShowDeleted] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [del, setDel] = useState<SitePage | null>(null);
  const [dupPick, setDupPick] = useState(false);
  const list = site.pages.map((p, i) => ({ p, i })).filter(({ p }) => (showDeleted ? p.deleted : !p.deleted) && (kind === "all" || p.kind === kind) && `${p.title} ${p.slug}`.toLowerCase().includes(q.toLowerCase()));
  async function run(slug: string, work: () => Promise<unknown>, ok: string) {
    setBusy(slug);
    try { await work(); await qc.invalidateQueries({ queryKey: ["cms"] }); toast.success(ok); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Action failed"); }
    finally { setBusy(null); }
  }
  const toggleStatus = (p: SitePage, i: number) => run(p.slug, async () => {
    const { hidden: _h, ...rest } = p;
    await patch({ path: ["pages", i], expected: p, value: p.hidden ? rest : { ...p, hidden: true }, scope: p.slug, label: `${p.hidden ? "Published" : "Unpublished"} page: ${p.title}` });
  }, p.hidden ? "Page published" : "Page unpublished — saved as Draft");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onForm({ mode: "create", kind: "faq" })}><FilePlus2 />Create New Page</Button>
        <Button variant="outline" onClick={() => setDupPick(true)}><Copy />Duplicate Existing Page</Button>
        {canCreatePage(role, perms, "faq") && <Button variant="outline" onClick={() => onForm({ mode: "create", kind: "faq" })}><FileQuestion />+ Add FAQ Page</Button>}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-md border border-input bg-background px-3"><Search className="size-4 text-muted-foreground" /><input aria-label="Search pages" className="h-10 flex-1 bg-transparent text-sm outline-none" placeholder="Search pages" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <select aria-label="Page type" className={cn(SELECT, "w-auto")} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="all">All types</option>{PAGE_KIND_OPTIONS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
        </select>
        <Button variant={showDeleted ? "default" : "ghost"} size="sm" className="h-10" onClick={() => setShowDeleted(!showDeleted)}><Trash2 />{showDeleted ? "Showing deleted" : "Deleted pages"}</Button>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {list.map(({ p, i }) => {
          const place = pagePlacement(site.home, p.slug);
          const Icon = pageIcon(p);
          const when = updates.data?.[p.slug];
          return (
            <li key={p.slug} className="flex flex-col gap-1.5 p-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Icon className="size-4" /></span>
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.title}</p>
                  <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    <span>{KIND_LABEL[p.kind]}{place ? ` · ${place.label}` : " · Menu only"}</span>
                    <span className="font-mono">/{p.slug}</span>
                    <span>{when ? `Updated ${new Date(when).toLocaleDateString()}` : "Original content"}</span>
                  </p>
                </div>
                <span className={cn("ms-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", p.deleted ? "bg-destructive/10 text-destructive" : p.hidden ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary")}>
                  {p.deleted ? "Deleted" : p.hidden ? "Draft" : "Published"}
                </span>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                {busy === p.slug ? <Loader2 className="m-2 size-4 animate-spin text-primary" /> : p.deleted ? (
                  <Button size="sm" variant="outline" onClick={() => void run(p.slug, () => delFn({ data: { slug: p.slug, restore: true } }), "Page restored as Draft")}><RotateCcw />Restore</Button>
                ) : (
                  <>
                    <Button size="sm" variant="ghost" title="Edit page" onClick={() => { onDone(); void openInEditor(p.slug); }}><Pencil />Edit</Button>
                    <Button size="sm" variant="ghost" title="Duplicate page" onClick={() => onForm({ mode: "duplicate", source: p.slug })}><Copy /><span className="sr-only md:not-sr-only">Duplicate</span></Button>
                    <Button size="sm" variant="ghost" title="Page settings" onClick={() => onForm({ mode: "settings", slug: p.slug })}><Settings2 /><span className="sr-only md:not-sr-only">Settings</span></Button>
                    <Button size="sm" variant="ghost" title={p.hidden ? "Publish" : "Unpublish"} onClick={() => void toggleStatus(p, i)}>{p.hidden ? <Eye /> : <EyeOff />}<span className="sr-only md:not-sr-only">{p.hidden ? "Publish" : "Unpublish"}</span></Button>
                    {p.slug !== "special-offer-campaign" && <Button size="sm" variant="ghost" className="text-destructive" title="Delete page" onClick={() => setDel(p)}><Trash2 /><span className="sr-only">Delete</span></Button>}
                  </>
                )}
              </div>
            </li>
          );
        })}
        {!list.length && <li className="p-6 text-center text-sm text-muted-foreground">No pages found.</li>}
      </ul>
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{del?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>The page disappears from the portal and its Home link is removed. Its content is kept, so you can restore it later under Deleted pages.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const p = del; setDel(null); if (p) void run(p.slug, () => delFn({ data: { slug: p.slug, restore: false } }), "Page deleted"); }}>Delete page</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={dupPick} onOpenChange={setDupPick}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Duplicate which page?</DialogTitle><DialogDescription>The copy gets its own address and content; editing it never changes the original.</DialogDescription></DialogHeader>
          <select aria-label="Page to copy" className={SELECT} defaultValue="" onChange={(e) => { if (e.target.value) { setDupPick(false); onForm({ mode: "duplicate", source: e.target.value }); } }}>
            <option value="" disabled>Choose a page…</option>
            {site.pages.filter((p) => !p.deleted).map((p) => <option key={p.slug} value={p.slug}>{p.title} ({KIND_LABEL[p.kind]})</option>)}
          </select>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PinnedTab() {
  const site = useSite();
  const { patch } = useEditMode();
  const openInEditor = useOpenInEditor();
  const items = [...pinnedItems(site.pages, "home"), ...pinnedItems(site.pages, "page")];
  const [busy, setBusy] = useState(false);
  async function update(it: (typeof items)[number], pin: Parameters<typeof withPin>[1], label: string) {
    setBusy(true);
    try { await patch({ path: ["pages", it.pageIndex, "nodes", it.nodeIndex], expected: it.node, value: withPin(it.node, pin), scope: it.page.slug, label: `${label}: ${it.page.title}` }); toast.success(label); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Action failed"); } finally { setBusy(false); }
  }
  if (!items.length) return <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nothing is pinned. In Edit Mode, click inside a section and press <b>Pin to Top</b>.</p>;
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={`${it.page.slug}-${it.nodeIndex}`} className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-surface-green/60 p-3">
          <Pin className="size-4 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{it.pin.title || it.page.title}</p>
            <p className="text-xs text-muted-foreground">{it.pin.where === "home" ? "Home page" : `Top of ${it.page.title}`} · priority {it.pin.priority} · section {it.nodeIndex + 1}</p>
          </div>
          <Button size="icon" variant="ghost" disabled={busy || it.pin.priority <= 1} title="Show earlier" onClick={() => void update(it, { ...it.pin, priority: it.pin.priority - 1 }, "Pin priority changed")}><ArrowUp /></Button>
          <Button size="icon" variant="ghost" disabled={busy} title="Show later" onClick={() => void update(it, { ...it.pin, priority: it.pin.priority + 1 }, "Pin priority changed")}><ArrowDown /></Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void update(it, { ...it.pin, where: it.pin.where === "home" ? "page" : "home" }, "Pin location changed")}>{it.pin.where === "home" ? "Move to page" : "Show on Home"}</Button>
          <Button size="sm" variant="ghost" onClick={() => void openInEditor(it.page.slug)}><Pencil />Edit</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void update(it, null, "Unpinned")}><PinOff />Unpin</Button>
        </li>
      ))}
    </ul>
  );
}

/** Create / duplicate / settings form for one page. */
export function PageFormDialog({ form, onClose }: { form: FormMode; onClose: () => void }) {
  const site = useSite();
  const { role, perms, patch } = useEditMode();
  const qc = useQueryClient();
  const openInEditor = useOpenInEditor();
  const createFn = useServerFn(createPage), dupFn = useServerFn(duplicatePage), placeFn = useServerFn(placePage);
  const existing = form.mode === "settings" ? site.pages.find((p) => p.slug === form.slug) : form.mode === "duplicate" ? site.pages.find((p) => p.slug === form.source) : undefined;
  const existingIndex = existing ? site.pages.indexOf(existing) : -1;
  const taken = useMemo(() => site.pages.map((p) => p.slug), [site.pages]);
  const currentPlace = form.mode === "settings" && existing ? pagePlacement(site.home, existing.slug) : null;
  const srcPlace = form.mode === "duplicate" && existing ? pagePlacement(site.home, existing.slug) : null;
  const initialCat = currentPlace ?? srcPlace;
  const [kind, setKind] = useState<PageKind>(form.mode === "create" ? form.kind : existing?.kind ?? "faq");
  const [title, setTitle] = useState(form.mode === "settings" ? existing?.title ?? "" : form.mode === "duplicate" ? `${existing?.title ?? ""} (copy)` : "");
  const [slug, setSlug] = useState(form.mode === "settings" ? existing?.slug ?? "" : "");
  const [slugEdited, setSlugEdited] = useState(form.mode === "settings");
  const defaultCat = initialCat ? encodePlacement(initialCat) : form.mode === "create" ? (kind === "product" ? "productGroups:0" : kind === "faq" ? "faqGroups:0" : "none") : "none";
  const [cat, setCat] = useState(defaultCat);
  const [newGroup, setNewGroup] = useState("");
  const placement = decodePlacement(cat);
  const count = linksIn(site.home, placement) - (currentPlace && encodePlacement(currentPlace) === cat ? 1 : 0);
  const [order, setOrder] = useState(currentPlace ? currentPlace.position + 1 : count + 1);
  const [description, setDescription] = useState(existing?.description ?? "");
  const [icon, setIcon] = useState(existing?.icon ?? "auto");
  const [hidden, setHidden] = useState(form.mode === "settings" ? !!existing?.hidden : false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [qa, setQa] = useState<QA[]>([{ q: "", a: "" }]);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (!slugEdited) setSlug(title.trim() ? pageSlug(title, taken) : ""); }, [title, slugEdited, taken]);
  useEffect(() => { if (!currentPlace || encodePlacement(currentPlace) !== cat) setOrder(count + 1); }, [cat]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrange = canArrangeHome(role, perms);
  const options = categoryOptions(site.home);
  const heading = form.mode === "create" ? (kind === "faq" ? "Add FAQ Page" : "Create New Page") : form.mode === "duplicate" ? `Duplicate “${existing?.title ?? ""}”` : `Page settings · ${existing?.title ?? ""}`;
  const slugTaken = form.mode !== "settings" && taken.includes(slug);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { toast.error("Page title is required"); return; }
    if (form.mode !== "settings" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { toast.error("Page address may use only a–z, 0–9 and dashes"); return; }
    if (slugTaken) { toast.error("A page with this address already exists"); return; }
    if ((placement.section === "newFaqGroup" || placement.section === "newProductGroup") && !newGroup.trim()) { toast.error("Type the new category name"); return; }
    const place = { section: placement.section as Section, groupIndex: placement.index, position: Math.max(0, Math.min(order - 1, count)), newGroup: newGroup.trim() };
    try {
      let photoUrl = "";
      if (photo) { setBusy("Uploading featured image…"); photoUrl = await uploadImage(photo, "Page images"); }
      if (form.mode === "create") {
        setBusy("Creating page…");
        const r = await createFn({ data: { title: title.trim(), slug, kind, description, photo: photoUrl, icon, hidden, qa: kind === "faq" ? qa : [], ...place } });
        await qc.invalidateQueries({ queryKey: ["cms"] });
        toast.success(hidden ? "Page created as Draft — opening the editor" : "Page created — opening the editor");
        onClose();
        await openInEditor(r.slug);
      } else if (form.mode === "duplicate" && existing) {
        setBusy("Copying page…");
        const r = await dupFn({ data: { source: existing.slug, title: title.trim(), slug, description, hidden, ...place } });
        await qc.invalidateQueries({ queryKey: ["cms"] });
        toast.success("Independent copy created — opening the editor");
        onClose();
        await openInEditor(r.slug);
      } else if (existing) {
        setBusy("Saving…");
        const next: SitePage = { ...existing, title: title.trim() };
        if (description.trim()) next.description = description.trim(); else delete next.description;
        if (icon && icon !== "auto") next.icon = icon; else delete next.icon;
        if (hidden) next.hidden = true; else delete next.hidden;
        if (photoUrl) next.photo = photoUrl; else if (removePhoto) next.photo = "";
        if (JSON.stringify(next) !== JSON.stringify(existing))
          await patch({ path: ["pages", existingIndex], expected: existing, value: next, scope: existing.slug, label: `Page settings changed: ${next.title}` });
        const moved = encodePlacement(placement) !== (currentPlace ? encodePlacement(currentPlace) : "none") || (currentPlace && currentPlace.position !== place.position) || place.section.startsWith("new");
        if (moved) await placeFn({ data: { slug: existing.slug, ...place } });
        await qc.invalidateQueries({ queryKey: ["cms"] });
        toast.success("Page settings saved");
        onClose();
      }
    } catch (err) { toast.error(err instanceof Error ? err.message : "Saving failed"); }
    finally { setBusy(null); }
  }
  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-primary">{heading}</DialogTitle>
          <DialogDescription>{form.mode === "duplicate" ? "Copies every section, Q&A, picture, formatting and the description. The copy is fully independent." : form.mode === "create" ? "The page is saved straight away and opens in the editor." : "Changes go live straight away."}</DialogDescription>
        </DialogHeader>
        <form id="page-form" onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="pf-title">{form.mode === "duplicate" ? "New Page Title" : "Page Title"} *</Label><Input id="pf-title" value={title} maxLength={200} required autoFocus onChange={(e) => setTitle(e.target.value)} /></div>
            {form.mode !== "settings" && (
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="pf-slug">URL Slug</Label>
                <div className={cn("flex items-center rounded-md border bg-muted/50 ps-3 text-sm text-muted-foreground", slugTaken ? "border-destructive" : "border-input")}>/<Input id="pf-slug" value={slug} maxLength={80} className="border-0 bg-transparent ps-0.5 shadow-none focus-visible:ring-0" onChange={(e) => { setSlugEdited(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); }} /></div>
                {slugTaken && <p className="text-xs text-destructive">This address is already used by another page.</p>}</div>
            )}
            {form.mode === "create" && (
              <div className="space-y-1.5"><Label htmlFor="pf-kind">Page Type</Label>
                <select id="pf-kind" className={SELECT} value={kind} onChange={(e) => setKind(e.target.value as PageKind)}>{PAGE_KIND_OPTIONS.filter((k) => canCreatePage(role, perms, k.kind)).map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}</select></div>
            )}
            <div className="space-y-1.5"><Label htmlFor="pf-cat">Destination Category</Label>
              <select id="pf-cat" className={SELECT} value={cat} disabled={form.mode === "settings" && !arrange} onChange={(e) => setCat(e.target.value)}>
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                {arrange && <option value="newFaqGroup">+ New FAQ category…</option>}
                {arrange && <option value="newProductGroup">+ New product category…</option>}
              </select></div>
            {placement.section.startsWith("new") && <div className="space-y-1.5"><Label htmlFor="pf-newcat">New category name</Label><Input id="pf-newcat" value={newGroup} maxLength={100} onChange={(e) => setNewGroup(e.target.value)} placeholder="e.g. Body FAQ" /></div>}
            {placement.section !== "none" && (
              <div className="space-y-1.5"><Label htmlFor="pf-order">Display Order</Label>
                <Input id="pf-order" type="number" min={1} max={count + 1} value={order} onChange={(e) => setOrder(Number(e.target.value) || 1)} />
                <p className="text-xs text-muted-foreground">Position in the category (1–{count + 1}).</p></div>
            )}
            <div className="space-y-1.5"><Label htmlFor="pf-status">Page Status</Label>
              <select id="pf-status" className={SELECT} value={hidden ? "draft" : "published"} onChange={(e) => setHidden(e.target.value === "draft")}>
                <option value="published">Published — visible to everyone</option><option value="draft">Draft — only admins can see it</option>
              </select></div>
            {form.mode !== "duplicate" && (
              <div className="space-y-1.5"><Label htmlFor="pf-icon">Page Icon</Label>
                <select id="pf-icon" className={SELECT} value={icon} onChange={(e) => setIcon(e.target.value)}>
                  <option value="auto">Automatic (by page type)</option>
                  {Object.entries(PAGE_ICONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select></div>
            )}
          </div>
          <div className="space-y-1.5"><Label htmlFor="pf-desc">Page Description</Label><Textarea id="pf-desc" rows={2} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short summary shown under the title and in search results" /></div>
          {form.mode !== "duplicate" && (
            <div className="space-y-1.5"><Label>Featured Image</Label>
              <div className="flex flex-wrap items-center gap-3">
                {photo && <span className="inline-flex items-center gap-2 rounded-md bg-muted px-2 py-1 text-xs">{photo.name}<button type="button" aria-label="Remove image" onClick={() => setPhoto(null)}><X className="size-3.5" /></button></span>}
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/40 bg-surface-green px-3 text-sm font-medium text-primary hover:bg-primary-soft">
                  <ImagePlus className="size-4" />{photo ? "Change image" : "Choose image"}
                  <input type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const p = imageFileProblem(f); if (p) toast.error(p); else { setPhoto(f); setRemovePhoto(false); } }} />
                </label>
                {form.mode === "settings" && existing?.photo && !photo && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} />Remove current image</label>}
              </div></div>
          )}
          {form.mode === "create" && kind === "faq" && (
            <fieldset className="space-y-3 rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-semibold">Questions &amp; answers</legend>
              {qa.map((x, i) => (
                <div key={i} className="space-y-2 rounded-lg bg-surface-green/60 p-3">
                  <div className="flex items-center gap-1">
                    <span className="me-auto text-xs font-semibold text-muted-foreground">Question {i + 1}</span>
                    <Button type="button" size="icon" variant="ghost" className="size-7" disabled={i === 0} aria-label="Move up" onClick={() => setQa((l) => { const c = l.slice(); [c[i - 1], c[i]] = [c[i]!, c[i - 1]!]; return c; })}><ArrowUp /></Button>
                    <Button type="button" size="icon" variant="ghost" className="size-7" disabled={i === qa.length - 1} aria-label="Move down" onClick={() => setQa((l) => { const c = l.slice(); [c[i + 1], c[i]] = [c[i]!, c[i + 1]!]; return c; })}><ArrowDown /></Button>
                    <Button type="button" size="icon" variant="ghost" className="size-7" disabled={qa.length === 1} aria-label="Remove question" onClick={() => setQa((l) => l.filter((_, k) => k !== i))}><X /></Button>
                  </div>
                  <Input aria-label={`Question ${i + 1}`} placeholder="কাষ্টমারঃ …" value={x.q} onChange={(e) => setQa((l) => l.map((o, k) => (k === i ? { ...o, q: e.target.value } : o)))} />
                  <Textarea aria-label={`Answer ${i + 1}`} rows={2} placeholder="Answer" value={x.a} onChange={(e) => setQa((l) => l.map((o, k) => (k === i ? { ...o, a: e.target.value } : o)))} />
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => setQa((l) => [...l, { q: "", a: "" }])}>+ Add question</Button>
              <p className="text-xs text-muted-foreground">Pictures and formatting can be added in the editor after the page opens.</p>
            </fieldset>
          )}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={!!busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" form="page-form" disabled={!!busy || slugTaken}>{busy ? <><Loader2 className="animate-spin" />{busy}</> : form.mode === "settings" ? "Save settings" : form.mode === "duplicate" ? "Duplicate page" : "Create page"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
