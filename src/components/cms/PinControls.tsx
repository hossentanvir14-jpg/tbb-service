import { useState, type ReactNode } from "react";
import { ArrowUpRight, Pin } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SmartLink } from "@/components/portal/RichText";
import type { Pin as PinT } from "@/lib/site";
import { cn } from "@/lib/utils";

const SELECT = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

/** Campaign-style highlighted frame for pinned content (glow stops when the device asks for reduced motion). */
export function PinnedSlab({ title, cta, children, className, from }: { title: ReactNode; cta?: { label: string; href: string } | undefined; children: ReactNode; className?: string; from?: string | undefined }) {
  return (
    <section className={cn("pinned-slab overflow-hidden rounded-3xl border-2 border-primary/50 bg-card", className)} aria-label="Pinned">
      <header className="flex flex-wrap items-center gap-3 bg-gradient-to-r from-sidebar via-forest to-primary px-5 py-3 text-primary-foreground">
        <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-sidebar-highlight/20 text-sidebar-highlight">
          <Pin className="size-4" />
          <span aria-hidden className="pinned-dot absolute -end-0.5 -top-0.5 size-2.5 rounded-full bg-sidebar-highlight" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-sidebar-highlight">Pinned{from ? ` · ${from}` : ""}</p>
          <h2 className="font-display text-lg font-bold leading-snug md:text-xl">{title}</h2>
        </div>
        {cta && (
          <SmartLink href={cta.href} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary-foreground px-3.5 py-2 text-sm font-bold text-primary shadow-card transition-transform hover:-translate-y-0.5">
            {cta.label}<ArrowUpRight className="size-4" />
          </SmartLink>
        )}
      </header>
      <div className="bg-primary-soft/40 p-4 md:p-6">{children}</div>
    </section>
  );
}

/** Pin to Top settings for one section: where it shows, its priority, optional heading and button. */
export function PinDialog({ open, pin, pageTitle, onClose, onSave }: { open: boolean; pin: PinT | undefined; pageTitle: string; onClose: () => void; onSave: (pin: PinT | null) => Promise<void> }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">{open && <Body pin={pin} pageTitle={pageTitle} onClose={onClose} onSave={onSave} />}</DialogContent>
    </Dialog>
  );
}
function Body({ pin, pageTitle, onClose, onSave }: { pin: PinT | undefined; pageTitle: string; onClose: () => void; onSave: (pin: PinT | null) => Promise<void> }) {
  const [where, setWhere] = useState<PinT["where"]>(pin?.where ?? "page");
  const [priority, setPriority] = useState(pin?.priority ?? 1);
  const [title, setTitle] = useState(pin?.title ?? "");
  const [cta, setCta] = useState(pin?.cta ?? "");
  const [href, setHref] = useState(pin?.href ?? "");
  const [busy, setBusy] = useState(false);
  async function run(next: PinT | null) {
    if (next?.href && !/^(https?:\/\/|\/|tel:|mailto:)/i.test(next.href)) { toast.error("Button link must start with https://, / , tel: or mailto:"); return; }
    setBusy(true);
    try { await onSave(next); } catch (e) { toast.error(e instanceof Error ? e.message : "Saving failed"); } finally { setBusy(false); }
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-primary"><Pin className="size-5" />{pin ? "Pinned section" : "Pin to Top"}</DialogTitle>
        <DialogDescription>The section moves to a highlighted spot at the top. Its content stays the same and goes back to its place when unpinned.</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="pin-where">Show it</Label>
          <select id="pin-where" className={SELECT} value={where} onChange={(e) => setWhere(e.target.value as PinT["where"])}>
            <option value="page">At the top of this page ({pageTitle})</option>
            <option value="home">On the Home page</option>
          </select></div>
        <div className="space-y-1.5"><Label htmlFor="pin-pr">Display priority</Label>
          <Input id="pin-pr" type="number" min={1} max={999} value={priority} onChange={(e) => setPriority(Number(e.target.value) || 1)} />
          <p className="text-xs text-muted-foreground">1 shows first when several sections are pinned.</p></div>
        <div className="space-y-1.5"><Label htmlFor="pin-title">Heading (optional)</Label><Input id="pin-title" value={title} maxLength={200} placeholder={pageTitle} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="pin-cta">Button text (optional)</Label><Input id="pin-cta" value={cta} maxLength={80} placeholder={where === "home" ? "Open page" : "No button"} onChange={(e) => setCta(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="pin-href">Button link (optional)</Label><Input id="pin-href" value={href} maxLength={500} placeholder="/page-name or https://…" onChange={(e) => setHref(e.target.value)} /></div>
        </div>
      </div>
      <DialogFooter className="gap-2">
        {pin && <Button variant="outline" className="sm:me-auto" disabled={busy} onClick={() => void run(null)}>Unpin</Button>}
        <Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={() => void run({ where, priority, title, cta, href: href.trim() })}>{busy ? "Saving…" : pin ? "Update pin" : "Pin to Top"}</Button>
      </DialogFooter>
    </>
  );
}
