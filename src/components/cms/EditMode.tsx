import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useHydrated } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { inlineHistory, inlinePatch, myCmsRole, restoreChange } from "@/lib/cms.functions";
import { getAt, sameJson, setAt, type CmsPath } from "@/lib/cms-patch";
import { applyFormat, trackSelection, type CopiedFormat } from "./editor-commands";
import type { DocumentKey } from "@/lib/cms-model";
import type { Block, Segment } from "@/lib/site";
import { contentQuery, useCmsBundle } from "./CmsProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Role = "super_admin" | "content_admin" | "editor" | "viewer" | null;
export type PatchInput = { key?: DocumentKey; path: CmsPath; expected: unknown; value: unknown; scope: string; label: string };
type Pending = PatchInput & { id: string };
/** Add / remove / change-link actions of the structured item that currently has the text cursor. */
export type ItemActions = {
  label: string; onAdd?: () => void; onDelete?: () => void; onLink?: () => void;
  /** Page sections: Pin to Top and section order. */
  onPin?: () => void; pinned?: boolean; onMoveUp?: () => void; onMoveDown?: () => void;
};
export type SaveState = "idle" | "saving" | "saved" | "failed";
export type Painter = { fmt: CopiedFormat; locked: boolean } | null;
type Ctx = {
  signedIn: boolean; role: Role; perms: string[]; canEdit: boolean; active: boolean; setActive: (v: boolean, force?: boolean) => void;
  /** Publishes one change immediately (structural add/delete, restore). */
  patch: (p: PatchInput) => Promise<void>;
  /** Unsaved text changes, published together by Save Changes. */
  pending: Pending[]; queue: (p: PatchInput) => void; saveAll: () => Promise<boolean>; discard: () => void; saving: boolean;
  hasPending: (key?: DocumentKey) => boolean;
  /** Changes when edits are discarded so editors reload the stored text. */
  version: number;
  current: ItemActions | null; setCurrent: (a: ItemActions | null) => void;
  saveState: SaveState;
  /** Format Painter: copied formatting waiting to be applied. */
  painter: Painter; setPainter: (p: Painter) => void;
  /** Asked to leave Edit Mode while there are unsaved changes. */
  exitAsk: boolean; setExitAsk: (v: boolean) => void;
  /** Latest stored value (after saves), for structural actions. */
  latest: (key: DocumentKey, path: CmsPath) => unknown;
  /** Saves pending text first; false when saving failed. */
  flush: () => Promise<boolean>;
};
const noop = () => {};
const EditCtx = createContext<Ctx>({ signedIn: false, role: null, perms: [], canEdit: false, active: false, setActive: noop, patch: async () => {}, pending: [], queue: noop, saveAll: async () => true, discard: noop, saving: false, hasPending: () => false, version: 0, current: null, setCurrent: noop, saveState: "idle", painter: null, setPainter: noop, exitAsk: false, setExitAsk: noop, latest: () => undefined, flush: async () => true });
const STORE = "pkg-edit-mode";
const pid = (p: PatchInput) => `${p.key ?? "site"}|${p.path.join("/")}`;
/** The first part that differs, so history says what actually changed. */
function changedPart(expected: unknown, value: unknown): unknown {
  if (Array.isArray(expected) && Array.isArray(value)) {
    const i = value.findIndex((v, k) => !sameJson(v, expected[k]));
    if (i >= 0) return value[i];
    return value.length < expected.length ? `removed “${shortText(expected[value.length])}”` : value;
  }
  return value;
}
function shortText(v: unknown) { const t = previewText(v).replace(/\s+/g, " ").trim(); return t.length > 50 ? `${t.slice(0, 50)}…` : t; }

export function EditModeProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const qc = useQueryClient();
  const roleFn = useServerFn(myCmsRole);
  const patchFn = useServerFn(inlinePatch);
  const [uid, setUid] = useState<string | null>(null);
  const [active, setActiveState] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const [current, setCurrent] = useState<ItemActions | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [painter, setPainter] = useState<Painter>(null);
  const [exitAsk, setExitAsk] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUid(session?.user.id ?? null));
    setActiveState(window.sessionStorage.getItem(STORE) === "1");
    return () => data.subscription.unsubscribe();
  }, []);
  const roleQuery = useQuery({ queryKey: ["cms", "my-role", uid], queryFn: () => roleFn(), enabled: hydrated && !!uid, staleTime: 60_000, retry: false });
  const role: Role = uid ? (roleQuery.data?.role ?? null) : null;
  // On-page edits go live on Save, so they need Publish Changes plus at least one editing area; SQL checks each change's area.
  const perms = useMemo(() => roleQuery.data?.perms ?? [], [roleQuery.data]);
  const canEdit = role === "super_admin" || (perms.includes("publish") && perms.some((p) => p.startsWith("edit_")));
  const on = canEdit && active;
  const discard = useCallback(() => { setPending([]); setVersion((v) => v + 1); }, []);
  const setActive = useCallback((v: boolean, force = false) => {
    if (!v && pending.length && !force) { setExitAsk(true); return; }
    if (!v) { setPending([]); setVersion((x) => x + 1); setCurrent(null); setPainter(null); setExitAsk(false); }
    setActiveState(v); window.sessionStorage.setItem(STORE, v ? "1" : "0");
  }, [pending.length]);
  const latest = useCallback((key: DocumentKey, path: CmsPath) => {
    const rows = qc.getQueryData(contentQuery.queryKey);
    const doc = rows?.find((r) => r.key === key)?.published;
    return doc === undefined ? undefined : getAt(doc, path);
  }, [qc]);
  const applyLocal = useCallback((p: PatchInput) => {
    const key = p.key ?? "site";
    qc.setQueryData(contentQuery.queryKey, (rows) => rows?.map((r) => (r.key === key ? { ...r, published: setAt(r.published, p.path, p.value) } : r)));
  }, [qc]);
  const send = useCallback((p: PatchInput) => patchFn({ data: { key: p.key ?? "site", path: p.path, expected: p.expected, value: p.value, scope: p.scope, label: p.label.slice(0, 300) } }), [patchFn]);
  const patch = useCallback(async (p: PatchInput) => {
    await send(p);
    applyLocal(p);
    void qc.invalidateQueries({ queryKey: ["cms"] });
  }, [send, applyLocal, qc]);
  const queue = useCallback((p: PatchInput) => {
    const id = pid(p);
    setPending((list) => {
      const old = list.find((x) => x.id === id);
      const expected = old ? old.expected : p.expected;
      const rest = list.filter((x) => x.id !== id);
      return sameJson(expected, p.value) ? rest : [...rest, { ...p, expected, id }];
    });
  }, []);
  const saveAll = useCallback(async () => {
    if (!pending.length) return true;
    setSaving(true);
    setSaveState("saving");
    let left = [...pending];
    try {
      for (const p of pending) {
        await send({ ...p, label: `${p.label} · “${shortText(changedPart(p.expected, p.value))}”` });
        applyLocal(p);
        left = left.filter((x) => x.id !== p.id);
      }
      toast.success(pending.length === 1 ? "Saved successfully — 1 change published" : `Saved successfully — ${pending.length} changes published`);
      setSaveState("saved");
      return true;
    } catch (e) {
      setSaveState("failed");
      toast.error(`Save failed: ${e instanceof Error ? e.message : "please try again"} Your unsaved changes are kept.`);
      return false;
    } finally {
      setPending(left);
      setSaving(false);
      void qc.invalidateQueries({ queryKey: ["cms"] });
    }
  }, [pending, send, applyLocal, qc]);
  // Read through a ref so toolbar actions registered earlier still see the latest unsaved changes.
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const hasPending = useCallback((key?: DocumentKey) => pendingRef.current.some((p) => !key || (p.key ?? "site") === key), []);
  const flush = useCallback(async () => (pendingRef.current.length ? saveAll() : true), [saveAll]);
  useEffect(() => { if (pending.length && saveState !== "saving") setSaveState("idle"); }, [pending.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (saveState !== "saved") return; const t = window.setTimeout(() => setSaveState("idle"), 4000); return () => window.clearTimeout(t); }, [saveState]);
  // Toolbar menus act on the last selection inside a rich editor.
  useEffect(() => (on ? trackSelection() : undefined), [on]);
  // Format Painter: apply on the next text selection; Esc leaves it.
  useEffect(() => {
    if (!on || !painter) return;
    document.body.classList.add("format-painter-on");
    const apply = () => window.setTimeout(() => {
      if (applyFormat(painter.fmt) && !painter.locked) setPainter(null);
    }, 0);
    const up = () => apply();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setPainter(null); } else if (e.shiftKey) apply(); };
    document.addEventListener("mouseup", up);
    document.addEventListener("touchend", up);
    document.addEventListener("keyup", key);
    return () => { document.body.classList.remove("format-painter-on"); document.removeEventListener("mouseup", up); document.removeEventListener("touchend", up); document.removeEventListener("keyup", key); };
  }, [on, painter]);
  useEffect(() => {
    if (!pending.length) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending.length]);
  useEffect(() => {
    if (!on) return;
    // While editing, clicking text inside a link places the cursor instead of opening the link.
    const click = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("[data-inline-edit]") && t.closest("a")) e.preventDefault();
    };
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void saveAll(); } };
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", click, true); document.removeEventListener("keydown", key); };
  }, [on, saveAll]);
  const value = useMemo(() => ({ signedIn: !!uid, role, perms, canEdit, active: on, setActive, patch, pending, queue, saveAll, discard, saving, hasPending, version, current, setCurrent, saveState, painter, setPainter, exitAsk, setExitAsk, latest, flush }),
    [uid, role, perms, canEdit, on, setActive, patch, pending, queue, saveAll, discard, saving, hasPending, version, current, saveState, painter, exitAsk, latest, flush]);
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
  const bundle = useCmsBundle();
  /** Restorable only when a previous version was stored and nothing changed this place since. */
  const restorable = (c: { key: string; path: string[]; oldValue: unknown; newValue: unknown }) => {
    if (c.oldValue == null) return "none" as const;
    const doc = (bundle as Record<string, unknown>)[c.key];
    const cur = doc === undefined ? undefined : getAt(doc, c.path.map((x) => (/^\d+$/.test(x) ? Number(x) : x)));
    return sameJson(cur, c.newValue) ? ("yes" as const) : ("later" as const);
  };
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
          {(() => {
            const r = restorable(c);
            if (r === "yes") return <Button size="sm" variant="outline" className="mt-2" onClick={() => setConfirm({ id: c.id, label: c.label })}><RotateCcw />Restore previous version</Button>;
            return <p className="mt-2 text-xs text-muted-foreground">{r === "later" ? "Changed again later — restore the newer change first." : /page/i.test(c.label) ? "No earlier version stored. Use Manage Pages to delete or restore pages." : "No earlier version stored for this action."}</p>;
          })()}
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
