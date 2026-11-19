import { useRef, useState } from "react";
import { ImageUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useCmsBundle } from "./CmsProvider";
import { useEditMode } from "./EditMode";
import { canManageImages } from "@/lib/access";
import { cn } from "@/lib/utils";

const MAX = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/jpg,image/png,image/webp,image/gif";

/** Uploads an image into the private media library and returns its public (reference-gated) URL. */
async function uploadImage(file: File) {
  if (!ACCEPT.split(",").includes(file.type)) throw new Error("Please choose a JPG, PNG, WEBP or GIF image");
  if (file.size > MAX) throw new Error("Images must be 10 MB or smaller");
  const path = crypto.randomUUID() + "-" + file.name.replace(/[^a-z0-9._-]/gi, "_");
  const bmp = await createImageBitmap(file);
  const up = await supabase.storage.from("cms-media").upload(path, file, { contentType: file.type });
  if (up.error) throw up.error;
  const url = `/api/public/cms-media/${path}`;
  const { data: { user } } = await supabase.auth.getUser();
  const r = await supabase.from("cms_media").insert({ name: file.name, url, storage_path: path, width: bmp.width, height: bmp.height, size: file.size, mime_type: file.type, folder: "Replaced images", created_by: user?.id ?? null });
  bmp.close();
  if (r.error) throw r.error;
  return url;
}

/**
 * Replace / Delete buttons over a portal picture. Visible only to Super Admin and Content Admin in Edit Mode.
 * `imageKey` targets an entry of the assets document; `settingKey` targets a URL stored in settings (e.g. hero).
 * Place inside a positioned (`relative`) parent.
 */
export function ImageControls({ imageKey, settingKey, label, superOnly, placement = "top" }: { imageKey?: string; settingKey?: string; label: string; superOnly?: boolean; placement?: "top" | "bottom" }) {
  const { active, role, patch, hasPending } = useEditMode();
  const bundle = useCmsBundle();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!active || !canManageImages(role) || (superOnly && role !== "super_admin")) return null;
  const assets = bundle.assets as Record<string, Record<string, unknown>>;
  const settings = bundle.settings as Record<string, unknown>;
  const current = imageKey ? assets[imageKey] : settingKey ? settings[settingKey] : undefined;
  if (current === undefined) return null;

  async function apply(url: string, what: string) {
    if (hasPending()) { toast.error("Save or discard your text changes first"); return; }
    const value = imageKey ? { ...(current as object), url } : url;
    await patch({ key: imageKey ? "assets" : "settings", path: [imageKey ?? settingKey!], expected: current, value, scope: "image", label: `${what}: ${label}` });
  }
  async function onFile(file?: File) {
    if (!file) return;
    setBusy(true);
    const t = toast.loading("Uploading image…");
    try { await apply(await uploadImage(file), "Replaced image"); toast.success("Image replaced everywhere it is used", { id: t }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed — the previous image was kept", { id: t }); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function onDelete() {
    setBusy(true);
    try { await apply("", "Deleted image"); toast.success("Image deleted"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Delete failed"); }
    finally { setBusy(false); setConfirm(false); }
  }
  return (
    <div className={cn(
      "absolute end-2 z-20 flex max-w-[calc(100%-1rem)] flex-wrap justify-end gap-1.5 transition-opacity",
      placement === "bottom" ? "bottom-2" : "top-2",
      // Shown only while this picture is hovered or a control is focused; always shown on touch screens (no hover).
      !busy && !confirm && "pointer-events-none opacity-0 group-hover/img:pointer-events-auto group-hover/img:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100",
    )} onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      {/* stopPropagation: the wrapper's preventDefault would otherwise cancel the native file picker */}
      <input ref={input} type="file" accept={ACCEPT + ",.jpg,.jpeg,.png,.webp,.gif"} className="hidden" onClick={(e) => e.stopPropagation()} onChange={(e) => void onFile(e.target.files?.[0])} />
      <Button size="sm" variant="secondary" disabled={busy} title="Replace Image" className="h-8 shadow-card" onClick={() => input.current?.click()}>{busy ? <Loader2 className="animate-spin" /> : <ImageUp />}<span className="max-sm:sr-only">{busy ? "Uploading…" : "Replace Image"}</span></Button>
      <Button size="sm" variant="destructive" disabled={busy} title="Delete Image" className="h-8 shadow-card" onClick={() => setConfirm(true)}><Trash2 /><span className="max-sm:sr-only">Delete Image</span></Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this image?</AlertDialogTitle>
            <AlertDialogDescription>The picture will be removed from every place it appears in the portal, for all users. You can bring it back later from History.</AlertDialogDescription>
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
