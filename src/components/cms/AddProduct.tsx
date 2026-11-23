import { mediaUrl } from "@/lib/media-url";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, Loader2, PackagePlus, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCmsBundle } from "./CmsProvider";
import { useEditMode } from "./EditMode";
import { AddNewCard } from "./ImageControls";
import { canAddProduct } from "@/lib/access";
import { IMAGE_ACCEPT, imageFileProblem, productSlug } from "@/lib/images";
import { uploadImage, uploadImages } from "@/lib/media-upload";
import { addProduct } from "@/lib/products.functions";
import type { HomeData, SitePage } from "@/lib/site";

const SELECT = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Preview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  return (
    <div className="relative size-20 overflow-hidden rounded-lg border border-border bg-muted">
      {url && <img src={mediaUrl(url)} alt={file.name} className="size-full object-cover" />}
      <button type="button" aria-label={`Remove ${file.name}`} onClick={onRemove} className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-card/95 shadow-card"><X className="size-3.5" /></button>
    </div>
  );
}

/** "+ Add New Product" card plus its creation form; visible only to admins allowed to add products. */
export function AddProductCard({ defaultGroup = 0, className }: { defaultGroup?: number; className?: string | undefined }) {
  const { active, role, perms, hasPending } = useEditMode();
  const [open, setOpen] = useState(false);
  if (!active || !canAddProduct(role, perms)) return null;
  return (
    <>
      <AddNewCard icon={PackagePlus} title="+ Add New Product" description="Create a product page with photos, price and category" className={className}
        onClick={() => { if (hasPending()) { toast.error("Save or discard your text changes first"); return; } setOpen(true); }} />
      {open && <AddProductDialog open={open} onOpenChange={setOpen} defaultGroup={defaultGroup} />}
    </>
  );
}

function AddProductDialog({ open, onOpenChange, defaultGroup }: { open: boolean; onOpenChange: (v: boolean) => void; defaultGroup: number }) {
  const site = useCmsBundle().site as unknown as { home: HomeData; pages: SitePage[] };
  const groups = site.home.productGroups;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const save = useServerFn(addProduct);
  const [name, setName] = useState("");
  const [group, setGroup] = useState(Math.min(defaultGroup, groups.length - 1));
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [extra, setExtra] = useState<File[]>([]);
  const [hidden, setHidden] = useState(false);
  const count = groups[group]?.links.length ?? 0;
  const [order, setOrder] = useState(count + 1);
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const taken = site.pages.map((p) => p.slug);
  useEffect(() => { setOrder(count + 1); }, [group, count]);
  useEffect(() => { if (!slugEdited) setSlug(name.trim() ? productSlug(name, taken) : ""); }, [name, slugEdited]); // eslint-disable-line react-hooks/exhaustive-deps

  function addFiles(list: FileList | null, single: boolean) {
    const files = Array.from(list ?? []);
    for (const f of files) { const p = imageFileProblem(f); if (p) { toast.error(p); return; } }
    if (single) setPhoto(files[0] ?? null); else setExtra((x) => [...x, ...files].slice(0, 20));
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast.error("Product name is required"); return; }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { toast.error("Page address may use only a–z, 0–9 and dashes"); return; }
    if (taken.includes(slug)) { toast.error("A page with this address already exists"); return; }
    try {
      setBusy("Uploading product image…");
      const photoUrl = photo ? await uploadImage(photo, "Product images") : "";
      const extraUrls = extra.length ? await uploadImages(extra, "Product images", (d, n) => setBusy(`Uploading picture ${Math.min(d + 1, n)} of ${n}…`)) : [];
      setBusy("Saving product…");
      const r = await save({ data: { name: name.trim(), description, price, photo: photoUrl, extraPhotos: extraUrls, hidden, slug, groupIndex: group, position: Math.max(0, Math.min(order - 1, count)) } });
      await qc.invalidateQueries({ queryKey: ["cms"] });
      toast.success(hidden ? "Product saved (hidden from visitors)" : "Product added", hidden ? {} : { action: { label: "Open", onClick: () => void navigate({ to: "/$slug", params: { slug: r.slug } }) } });
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the product");
    } finally { setBusy(null); }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-primary"><PackagePlus className="size-5" />Add New Product</DialogTitle>
          <DialogDescription>The product page goes live right away and is listed in its category on the Home page.</DialogDescription>
        </DialogHeader>
        <form id="add-product" onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ap-name">Product Name *</Label><Input id="ap-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="ap-cat">Product Category</Label>
              <select id="ap-cat" className={SELECT} value={group} onChange={(e) => setGroup(Number(e.target.value))}>{groups.map((g, i) => <option key={i} value={i}>{g.label}</option>)}</select></div>
            <div className="space-y-1.5"><Label htmlFor="ap-price">Product Price</Label><Input id="ap-price" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 390" maxLength={200} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="ap-desc">Product Description</Label><Textarea id="ap-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} /></div>
          <div className="space-y-1.5">
            <Label>Product Image</Label>
            <div className="flex flex-wrap items-center gap-3">
              {photo && <Preview file={photo} onRemove={() => setPhoto(null)} />}
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/40 bg-surface-green px-3 text-sm font-medium text-primary hover:bg-primary-soft">
                <ImagePlus className="size-4" />{photo ? "Change image" : "Choose image"}
                <input type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={(e) => { addFiles(e.target.files, true); e.target.value = ""; }} />
              </label>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Additional Product Images</Label>
            <div className="flex flex-wrap items-center gap-3">
              {extra.map((f, i) => <Preview key={i + f.name} file={f} onRemove={() => setExtra((x) => x.filter((_, j) => j !== i))} />)}
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/40 bg-surface-green px-3 text-sm font-medium text-primary hover:bg-primary-soft">
                <ImagePlus className="size-4" />Add images
                <input type="file" accept={IMAGE_ACCEPT} multiple className="hidden" onChange={(e) => { addFiles(e.target.files, false); e.target.value = ""; }} />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">JPG, PNG or WEBP, up to 10 MB each.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="ap-status">Product Status</Label>
              <select id="ap-status" className={SELECT} value={hidden ? "hidden" : "active"} onChange={(e) => setHidden(e.target.value === "hidden")}>
                <option value="active">Active — visible to everyone</option><option value="hidden">Hidden — saved, not shown</option>
              </select></div>
            <div className="space-y-1.5"><Label htmlFor="ap-order">Display Order</Label>
              <Input id="ap-order" type="number" min={1} max={count + 1} value={order} onChange={(e) => setOrder(Number(e.target.value) || 1)} />
              <p className="text-xs text-muted-foreground">Position in {groups[group]?.label} (1–{count + 1}).</p></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="ap-slug">Page Address</Label>
            <div className="flex items-center rounded-md border border-input bg-muted/50 ps-3 text-sm text-muted-foreground">/<Input id="ap-slug" value={slug} onChange={(e) => { setSlugEdited(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); }} className="border-0 bg-transparent ps-0.5 shadow-none focus-visible:ring-0" maxLength={80} /></div></div>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={!!busy} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="add-product" disabled={!!busy}>{busy ? <><Loader2 className="animate-spin" />{busy}</> : "Save Product"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
