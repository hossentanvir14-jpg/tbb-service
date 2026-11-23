import { useRef, useState } from "react";
import { ImageOff, ImagePlus, ImageUp, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useCmsBundle } from "./CmsProvider";
import { useEditMode } from "./EditMode";
import { canManageImages } from "@/lib/access";
import { getAt, type CmsPath } from "@/lib/cms-patch";
import type { DocumentKey } from "@/lib/cms-model";
import { IMAGE_ACCEPT } from "@/lib/images";
import { uploadImage, uploadImages } from "@/lib/media-upload";
import { cn } from "@/lib/utils";

/**
 * True when the signed-in admin may manage pictures. Replace / Delete on existing pictures work without Edit Mode;
 * adding new pictures (requireEdit) stays inside Edit Mode.
 */
export function useCanManageImages(superOnly = false, requireEdit = true) {
  const { active, role } = useEditMode();
  return (active || !requireEdit) && canManageImages(role) && (!superOnly || role === "super_admin");
}

/** Shown where a picture was deleted, keeping the layout's shape. */
export function ImagePlaceholder({ className, label = "No image" }: { className?: string; label?: string }) {
  return (
    <div className={cn("grid aspect-square w-full place-items-center rounded-xl border border-dashed border-primary/30 bg-surface-green text-muted-foreground", className)}>
      <span className="flex flex-col items-center gap-1.5 text-xs font-medium"><ImageOff className="size-6 text-primary/60" />{label}</span>
    </div>
  );
}

/**
 * Replace / Delete over a portal picture, for Super Admin and Content Admin in Edit Mode.
 * Desktop: a dark translucent overlay fades in on hover. Touch screens: a small edit button opens the same actions.
 * Target: `imageKey` (assets entry), `sitePath` (a picture address stored in the site document) or `settingKey` (settings URL, e.g. hero).
 * Place inside a positioned (`relative`) parent with the `group/img` class.
 */
export function ImageControls({ imageKey, sitePath, settingKey, docTarget, label, superOnly, variant = "overlay" }: { imageKey?: string; sitePath?: CmsPath; settingKey?: string; docTarget?: { key: DocumentKey; path: CmsPath }; label: string; superOnly?: boolean; variant?: "overlay" | "bar"; placement?: "top" | "bottom" }) {
  const { patch, hasPending } = useEditMode();
  const allowed = useCanManageImages(superOnly, false);
  const bundle = useCmsBundle();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [open, setOpen] = useState(false);
  if (!allowed) return null;
  const assets = bundle.assets as Record<string, Record<string, unknown>>;
  const settings = bundle.settings as Record<string, unknown>;
  let target: { key: DocumentKey; path: CmsPath; current: unknown; entry: boolean } | null = null;
  if (imageKey && assets[imageKey] !== undefined) target = { key: "assets", path: [imageKey], current: assets[imageKey], entry: true };
  else if (sitePath && typeof getAt(bundle.site, sitePath) === "string") target = { key: "site", path: sitePath, current: getAt(bundle.site, sitePath), entry: false };
  else if (settingKey && settings[settingKey] !== undefined) target = { key: "settings", path: [settingKey], current: settings[settingKey], entry: false };
  else if (docTarget && typeof getAt(bundle[docTarget.key], docTarget.path) === "string") target = { key: docTarget.key, path: docTarget.path, current: getAt(bundle[docTarget.key], docTarget.path), entry: false };
  if (!target) return null;
  const t = target;

  async function apply(url: string, what: string) {
    const value = t.entry ? { ...(t.current as object), url } : url;
    await patch({ key: t.key, path: t.path, expected: t.current, value, scope: "image", label: `${what}: ${label}` });
  }
  function pick() {
    if (hasPending()) { toast.error("Save or discard your text changes first"); return; }
    input.current?.click();
  }
  async function onFile(file?: File) {
    if (!file) return;
    setBusy(true);
    const id = toast.loading("Uploading image…");
    try { await apply(await uploadImage(file, "Replaced images"), "Replaced image"); toast.success("Image replaced", { id }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed — the previous image was kept", { id }); }
    finally { setBusy(false); setOpen(false); if (input.current) input.current.value = ""; }
  }
  async function onDelete() {
    if (hasPending()) { toast.error("Save or discard your text changes first"); setConfirm(false); return; }
    setBusy(true);
    try { await apply("", "Deleted image"); toast.success("Image deleted — the page content was kept"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Delete failed"); }
    finally { setBusy(false); setConfirm(false); setOpen(false); }
  }
  const hasImage = t.entry ? !!(t.current as { url?: string }).url : !!t.current;
  const actions = (compact: boolean) => (
    <>
      <Button size="sm" variant="secondary" disabled={busy} title="Replace Image" className={cn("h-9 gap-1.5 bg-card/95 text-foreground shadow-card hover:bg-card", compact && "h-8")} onClick={pick}>
        {busy ? <Loader2 className="animate-spin" /> : <ImageUp />}{busy ? "Uploading…" : hasImage ? "Replace" : "Add Image"}
      </Button>
      {hasImage && (
        <Button size="sm" variant="destructive" disabled={busy} title="Delete Image" className={cn("h-9 gap-1.5 shadow-card", compact && "h-8")} onClick={() => setConfirm(true)}>
          <Trash2 />Delete
        </Button>
      )}
    </>
  );
  return (
    <div className="contents" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      {/* stopPropagation: the wrapper's preventDefault would otherwise cancel the native file picker */}
      <input ref={input} type="file" accept={IMAGE_ACCEPT} className="hidden" onClick={(e) => e.stopPropagation()} onChange={(e) => void onFile(e.target.files?.[0])} />
      {variant === "overlay" ? (
        <div className={cn(
          "pointer-events-none absolute inset-0 z-20 flex flex-wrap items-center justify-center gap-2 rounded-[inherit] bg-forest/55 p-2 opacity-0 [@media(hover:none)]:pt-12 transition-opacity duration-300",
          "[@media(hover:hover)]:group-hover/img:pointer-events-auto [@media(hover:hover)]:group-hover/img:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100",
          (busy || confirm) && "pointer-events-auto opacity-100",
          open && "[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100",
        )}>
          {actions(false)}
        </div>
      ) : (
        <div className={cn(
          "absolute bottom-3 end-3 z-20 flex gap-1.5 transition-opacity duration-300",
          "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/img:opacity-100 focus-within:opacity-100",
          (busy || confirm) && "opacity-100",
          !open && "[@media(hover:none)]:hidden",
        )}>
          {actions(true)}
        </div>
      )}
      {/* Touch screens have no hover: a small edit button toggles the actions. */}
      <button type="button" aria-label={open ? "Close picture actions" : `Edit picture: ${label}`} onClick={() => setOpen((v) => !v)}
        className={cn("absolute z-30 hidden size-9 place-items-center rounded-full bg-card/95 text-primary shadow-lift ring-1 ring-primary/30 [@media(hover:none)]:grid", variant === "bar" && open ? "bottom-14 end-3" : variant === "bar" ? "bottom-3 end-3" : "end-2 top-2")}>
        {open ? <X className="size-4" /> : <Pencil className="size-4" />}
      </button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this image?</AlertDialogTitle>
            <AlertDialogDescription>Only the picture is removed — the product and its text stay. A placeholder is shown until a new image is added, and you can bring it back from History.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); void onDelete(); }}>Delete Image</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Premium "+ Add New …" card shown to authorized admins at the end of an image or product section. */
export function AddNewCard({ title, description, onClick, busy, busyText, icon: Icon = Plus, className }: { title: string; description: string; onClick: () => void; busy?: boolean; busyText?: string | undefined; icon?: typeof Plus; className?: string | undefined }) {
  return (
    <button type="button" onClick={onClick} disabled={busy}
      className={cn("group flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/35 bg-surface-green/70 p-5 text-center transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/70 hover:bg-primary-soft hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-80", className)}>
      <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-card transition-transform duration-300 group-hover:scale-110">
        {busy ? <Loader2 className="size-5 animate-spin" /> : <Icon className="size-5" />}
      </span>
      <span className="font-display text-base font-semibold text-primary">{busy ? busyText ?? "Uploading…" : title}</span>
      <span className="text-xs text-muted-foreground">{description}</span>
    </button>
  );
}

/** "+ Add New Image": picks one or more pictures, uploads them and hands their addresses to `onAdd`. */
export function AddImagesCard({ onAdd, multiple = true, folder, className }: { onAdd: (images: { url: string; name: string }[]) => Promise<void>; multiple?: boolean; folder: string; className?: string | undefined }) {
  const { hasPending } = useEditMode();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  if (!useCanManageImages()) return null;
  async function onFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (!files.length) return;
    const id = toast.loading(`Uploading ${files.length} image${files.length > 1 ? "s" : ""}…`);
    try {
      const urls = await uploadImages(files, folder, (d, n) => setProgress(n > 1 ? `Uploading ${Math.min(d + 1, n)} of ${n}…` : "Uploading…"));
      setProgress("Saving…");
      await onAdd(urls.map((url, i) => ({ url, name: files[i]!.name })));
      toast.success(`${urls.length} image${urls.length > 1 ? "s" : ""} added`, { id });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed", { id }); }
    finally { setProgress(null); }
  }
  return (
    <>
      <input ref={input} type="file" accept={IMAGE_ACCEPT} multiple={multiple} className="hidden" onChange={(e) => void onFiles(e.target.files)} />
      <AddNewCard icon={ImagePlus} title="+ Add New Image" description={multiple ? "JPG, PNG or WEBP · select one or more" : "JPG, PNG or WEBP"} busy={!!progress} busyText={progress ?? undefined} className={className}
        onClick={() => { if (hasPending()) { toast.error("Save or discard your text changes first"); return; } input.current?.click(); }} />
    </>
  );
}
