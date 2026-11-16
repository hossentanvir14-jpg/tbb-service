import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useHydrated, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History, LayoutDashboard, Pencil, PencilOff, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { inlineHistory, inlinePatch, myCmsRole, restoreChange } from "@/lib/cms.functions";
import { setAt, type CmsPath } from "@/lib/cms-patch";
import type { DocumentKey } from "@/lib/cms-model";
import type { Block, Segment } from "@/lib/site";
import { contentQuery } from "./CmsProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Role = "super_admin" | "content_admin" | "editor" | null;
export type PatchInput = { key?: DocumentKey; path: CmsPath; expected: unknown; value: unknown; scope: string; label: string };
type Ctx = { signedIn: boolean; role: Role; canEdit: boolean; active: boolean; setActive: (v: boolean) => void; patch: (p: PatchInput) => Promise<void> };
const EditCtx = createContext<Ctx>({ signedIn: false, role: null, canEdit: false, active: false, setActive: () => {}, patch: async () => {} });
const STORE = "pkg-edit-mode";

export function EditModeProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const qc = useQueryClient();
  const roleFn = useServerFn(myCmsRole);
  const patchFn = useServerFn(inlinePatch);
  const [uid, setUid] = useState<string | null>(null);
  const [active, setActiveState] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUid(session?.user.id ?? null));
    setActiveState(window.sessionStorage.getItem(STORE) === "1");
    return () => data.subscription.unsubscribe();
  }, []);
  const roleQuery = useQuery({ queryKey: ["cms", "my-role", uid], queryFn: () => roleFn(), enabled: hydrated && !!uid, staleTime: 60_000, retry: false });
  const role: Role = uid ? (roleQuery.data?.role ?? null) : null;
  const canEdit = role === "super_admin" || role === "content_admin";
  const setActive = useCallback((v: boolean) => { setActiveState(v); window.sessionStorage.setItem(STORE, v ? "1" : "0"); }, []);
  const patch = useCallback(async (p: PatchInput) => {
    const key = p.key ?? "site";
    await patchFn({ data: { key, path: p.path, expected: p.expected, value: p.value, scope: p.scope, label: p.label } });
    // Show the saved content straight away, then read the published copy back from the database.
    qc.setQueryData(contentQuery.queryKey, (rows) => rows?.map((r) => (r.key === key ? { ...r, published: setAt(r.published, p.path, p.value) } : r)));
    void qc.invalidateQueries({ queryKey: ["cms"] });
  }, [patchFn, qc]);
  const value = useMemo(() => ({ signedIn: !!uid, role, canEdit, active: canEdit && active, setActive, patch }), [uid, role, canEdit, active, setActive, patch]);
  return <EditCtx.Provider value={value}>{children}</EditCtx.Provider>;
}
export function useEditMode() { return useContext(EditCtx); }

/** Plain text preview of a stored value (blocks, segments or a string). */
export function previewText(v: unknown): string {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(previewText).filter(Boolean).join("\n");
  if (v && typeof v === "object") {
    const o = v as { t?: string; content?: Segment[]; label?: string; src?: string; name?: string; text?: string; title?: string; items?: unknown };
    if (typeof o.t === "string") return o.t;
    if (typeof o.text === "string") return o.text;
    if (typeof o.name === "string") return o.name;
    if (typeof o.title === "string") return o.title;
    if (o.content) return o.content.map((s) => s.t).join("");
    if (o.label) return o.label;
    if (o.src) return `[image ${o.src}]`;
  }
  return "";
}

export function HistoryList({ scope, compact }: { scope?: string | undefined; compact?: boolean }) {
  const historyFn = useServerFn(inlineHistory);
  const restoreFn = useServerFn(restoreChange);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cms", "history", scope ?? "all"], queryFn: () => historyFn({ data: scope ? { scope } : {} }), retry: false });
  const [confirm, setConfirm] = useState<{ id: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function restore() {
    if (!confirm) return;
    setBusy(true);
    try {
      await restoreFn({ data: { id: confirm.id } });
      void qc.invalidateQueries({ queryKey: ["cms"] });
      toast.success("Previous version restored");
      setConfirm(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Restore failed"); } finally { setBusy(false); }
  }
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Loading history…</p>;
  if (q.error) return <p className="text-sm text-destructive">{q.error.message}</p>;
  return (
    <div className="space-y-3">
      {!q.data?.length && <p className="text-sm text-muted-foreground">No changes yet.</p>}
      {q.data?.map((c) => (
        <article key={c.id} className="rounded-lg border border-border bg-card p-3 text-sm">
          <p className="font-medium">{c.label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{c.actor} · {new Date(c.createdAt).toLocaleString()}</p>
          {!compact && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-primary">View previous version</summary>
              <p className="mt-2 whitespace-pre-line rounded bg-muted p-2 text-xs">{previewText(c.oldValue) || "—"}</p>
              <p className="mt-2 text-xs font-medium text-muted-foreground">Changed to</p>
              <p className="mt-1 whitespace-pre-line rounded bg-primary-soft p-2 text-xs">{previewText(c.newValue) || "—"}</p>
            </details>
          )}
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setConfirm({ id: c.id, label: c.label })}><RotateCcw />Restore previous version</Button>
        </article>
      ))}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && !busy && setConfirm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Restore previous version?</DialogTitle><DialogDescription>{confirm?.label}. The content from before this change goes live straight away.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button><Button disabled={busy} onClick={() => void restore()}>{busy ? "Restoring…" : "Restore"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Floating admin controls on portal pages: Edit Mode switch, page history and Content Management link. */
export function AdminBar() {
  const { role, canEdit, active, setActive } = useEditMode();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [historyOpen, setHistoryOpen] = useState(false);
  if (!role) return null;
  const scope = pathname === "/" ? "home" : pathname.slice(1);
  return (
    <>
      <div className="fixed bottom-4 end-4 z-40 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-border bg-card/95 p-2 shadow-lift backdrop-blur">
        {canEdit && (
          <Button size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={() => setActive(!active)}>
            {active ? <PencilOff /> : <Pencil />}{active ? "Exit Edit Mode" : "Edit Mode"}
          </Button>
        )}
        {active && <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}><History />History</Button>}
        <Button size="sm" variant="ghost" asChild><Link to="/admin" aria-label="Content Management"><LayoutDashboard /><span className="hidden sm:inline">Content Management</span></Link></Button>
      </div>
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>Change history</SheetTitle><SheetDescription>{scope ? "Changes made on this page" : "Recent changes across the portal"}</SheetDescription></SheetHeader>
          <div className="mt-4">{historyOpen && <HistoryList scope={scope} />}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Small edit/add/delete controls shown beside content while Edit Mode is on. */
export function EditControls({ onEdit, onAdd, onDelete, className, label }: { onEdit?: () => void; onAdd?: () => void; onDelete?: () => void; className?: string; label: string }) {
  const btn = "inline-grid size-7 place-items-center rounded-md border border-primary/40 bg-card text-primary shadow-card transition-colors hover:bg-primary hover:text-primary-foreground";
  return (
    <span className={cn("ms-2 inline-flex select-none gap-1 align-middle", className)} contentEditable={false}>
      {onEdit && <button type="button" aria-label={`Edit ${label}`} title="Edit" className={btn} onClick={onEdit}><Pencil className="size-3.5" /></button>}
      {onAdd && <button type="button" aria-label={`Add after ${label}`} title="Add below" className={btn} onClick={onAdd}><span className="text-base leading-none">+</span></button>}
      {onDelete && <button type="button" aria-label={`Delete ${label}`} title="Delete" className={cn(btn, "border-destructive/40 text-destructive hover:bg-destructive hover:text-destructive-foreground")} onClick={onDelete}><span className="text-sm leading-none">✕</span></button>}
    </span>
  );
}

export type BlockListEdit = { path: CmsPath; scope: string; label: string };
export type { Block };
