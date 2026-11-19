import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useEditMode, type BlockListEdit } from "./EditMode";
import { canManageImages } from "@/lib/access";
import { normalizeLinkUrl } from "@/lib/links";
import type { Block } from "@/lib/site";
import { ResourceButton } from "@/components/portal/RichText";

type Btn = Extract<Block, { type: "button" }>;

/** Edit Mode: a column of link buttons with Edit beside each and Add link below (Super/Content Admin only). */
export function LinkColumn({ blocks, edit }: { blocks: Btn[]; edit: BlockListEdit }) {
  const { role, patch, hasPending } = useEditMode();
  const [open, setOpen] = useState<number | "new" | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const allowed = canManageImages(role);
  function start(i: number | "new") {
    const b = i === "new" ? undefined : blocks[i];
    setName(b?.label ?? ""); setUrl(b?.href ?? ""); setOpen(i);
  }
  async function save(next: Btn[], what: string) {
    if (hasPending()) { toast.error("Save or discard your text changes first"); return; }
    setBusy(true);
    try {
      await patch({ path: edit.path, expected: blocks, value: next, scope: edit.scope, label: `${what} · ${edit.label}` });
      toast.success(`${what} — live now`); setOpen(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Saving failed — the link was not changed"); }
    finally { setBusy(false); }
  }
  function onSave() {
    const label = name.trim(); const href = normalizeLinkUrl(url);
    if (!label) { toast.error("Enter a portal name"); return; }
    if (!href) { toast.error("Enter a valid URL, for example https://example.com"); return; }
    const item: Btn = { type: "button", label, href };
    void save(open === "new" ? [...blocks, item] : blocks.map((b, i) => (i === open ? item : b)), open === "new" ? "Added link" : "Edited link");
  }
  function onDelete() {
    if (typeof open !== "number" || !confirm(`Delete the link “${blocks[open]?.label}”?`)) return;
    void save(blocks.filter((_, i) => i !== open), "Deleted link");
  }
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <div key={i} className="relative">
          <ResourceButton label={b.label} href={b.href} />
          {allowed && <Button size="icon" variant="secondary" aria-label={`Edit link ${b.label}`} title="Edit link" className="absolute -end-2 -top-2 size-7 shadow-card" onClick={() => start(i)}><Pencil /></Button>}
        </div>
      ))}
      {allowed && <Button size="sm" variant="outline" className="border-dashed" onClick={() => start("new")}><Plus />Add link</Button>}
      <Dialog open={open !== null} onOpenChange={(v) => !v && !busy && setOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{open === "new" ? "Add portal link" : "Edit portal link"}</DialogTitle>
            <DialogDescription>Saving publishes the link for everyone straight away.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(); }}>
            <div className="space-y-1.5"><Label htmlFor="link-name">Portal Name</Label><Input id="link-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></div>
            <div className="space-y-1.5"><Label htmlFor="link-url">Portal URL</Label><Input id="link-url" inputMode="url" value={url} placeholder="https://" onChange={(e) => setUrl(e.target.value)} /></div>
            <DialogFooter className="gap-2 sm:justify-between">
              {typeof open === "number" ? <Button type="button" variant="destructive" disabled={busy} onClick={onDelete}>Delete link</Button> : <span />}
              <div className="flex gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
