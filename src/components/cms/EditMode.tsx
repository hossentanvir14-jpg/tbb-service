import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useHydrated, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bold, History, LayoutDashboard, Link2, List, ListOrdered, MessageSquarePlus, Pencil, PencilOff, Plus, RotateCcw, Save, Trash2, Undo2, Unlink } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { inlineHistory, inlinePatch, myCmsRole, restoreChange } from "@/lib/cms.functions";
import { questionAnswerBlocks, sameJson, setAt, type CmsPath } from "@/lib/cms-patch";
import type { DocumentKey } from "@/lib/cms-model";
import type { Block, Segment } from "@/lib/site";
import { contentQuery } from "./CmsProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Role = "super_admin" | "content_admin" | "editor" | "viewer" | null;
export type PatchInput = { key?: DocumentKey; path: CmsPath; expected: unknown; value: unknown; scope: string; label: string };
type Pending = PatchInput & { id: string };
/** Add / remove / change-link actions of the structured item that currently has the text cursor. */
export type ItemActions = { label: string; onAdd?: () => void; onDelete?: () => void; onLink?: () => void };
type Ctx = {
  signedIn: boolean; role: Role; perms: string[]; canEdit: boolean; active: boolean; setActive: (v: boolean) => void;
  /** Publishes one change immediately (structural add/delete, restore). */
  patch: (p: PatchInput) => Promise<void>;
  /** Unsaved text changes, published together by Save Changes. */
  pending: Pending[]; queue: (p: PatchInput) => void; saveAll: () => Promise<boolean>; discard: () => void; saving: boolean;
  hasPending: (key?: DocumentKey) => boolean;
  /** Changes when edits are discarded so editors reload the stored text. */
  version: number;
  current: ItemActions | null; setCurrent: (a: ItemActions | null) => void;
};
const noop = () => {};
const EditCtx = createContext<Ctx>({ signedIn: false, role: null, perms: [], canEdit: false, active: false, setActive: noop, patch: async () => {}, pending: [], queue: noop, saveAll: async () => true, discard: noop, saving: false, hasPending: () => false, version: 0, current: null, setCurrent: noop });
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
  const setActive = useCallback((v: boolean) => {
    if (!v && pending.length && !window.confirm("You have unsaved changes. Leave Edit Mode and discard them?")) return;
    if (!v) { setPending([]); setVersion((x) => x + 1); setCurrent(null); }
    setActiveState(v); window.sessionStorage.setItem(STORE, v ? "1" : "0");
  }, [pending.length]);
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
    let left = [...pending];
    try {
      for (const p of pending) {
        await send({ ...p, label: `${p.label} · “${shortText(changedPart(p.expected, p.value))}”` });
        applyLocal(p);
        left = left.filter((x) => x.id !== p.id);
      }
      toast.success(pending.length === 1 ? "1 change saved and published" : `${pending.length} changes saved and published`);
      return true;
    } catch (e) {
      toast.error(`${e instanceof Error ? e.message : "Saving failed"} Your unsaved changes are kept.`);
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
  const value = useMemo(() => ({ signedIn: !!uid, role, perms, canEdit, active: on, setActive, patch, pending, queue, saveAll, discard, saving, hasPending, version, current, setCurrent }),
    [uid, role, perms, canEdit, on, setActive, patch, pending, queue, saveAll, discard, saving, hasPending, version, current]);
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

/** Editor colours standing in for the portal's text tones (read back by htmlToSegments). */
const TONES: { tone: string; hex: string; cls: string }[] = [
  { tone: "red", hex: "#d0312d", cls: "text-tone-red" }, { tone: "green", hex: "#1f8a4c", cls: "text-tone-green" }, { tone: "blue", hex: "#1f5fbf", cls: "text-tone-blue" },
  { tone: "violet", hex: "#7a3fc4", cls: "text-tone-violet" }, { tone: "maroon", hex: "#8a1c3a", cls: "text-tone-maroon" },
];
function exec(name: string, value?: string) { document.execCommand("styleWithCSS", false, "false"); document.execCommand(name, false, value); }
function insertQA() {
  const [q, a] = questionAnswerBlocks([{ t: "কাষ্টমারঃ " }], [{ t: "" }]);
  const seg = q && "content" in q ? q.content[0] : undefined;
  if (!seg || !a) return;
  exec("insertHTML", `<p><b><span data-tone="red" class="text-tone-red">${seg.t}</span></b></p><p><br></p>`);
}

/** Admin controls on portal pages: Edit Mode switch, formatting tools, one Save Changes button, history and Content Management. */
export function AdminBar() {
  const { role, canEdit, active, setActive, pending, saveAll, discard, saving, current, setCurrent } = useEditMode();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setCurrent(null), [pathname, setCurrent]);
  const [historyOpen, setHistoryOpen] = useState(false);
  if (!role) return null;
  const scope = pathname === "/" ? "home" : pathname.slice(1);
  const tool = "inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium hover:bg-muted disabled:opacity-40";
  const keep = (e: { preventDefault: () => void }) => e.preventDefault(); // keep the text selection while using a tool
  return (
    <>
      {active && <div aria-hidden className="h-40 sm:h-28" />}
      <div className={cn("fixed z-40 border border-border bg-card/95 p-2 shadow-lift backdrop-blur", active ? "inset-x-2 bottom-2 rounded-2xl lg:start-auto lg:max-w-3xl" : "bottom-4 end-4 rounded-2xl")}>
        {active && (
          <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-border pb-2" role="toolbar" aria-label="Text formatting">
            <button type="button" className={tool} onMouseDown={keep} onClick={() => exec("bold")} aria-label="Bold"><Bold className="size-3.5" /></button>
            {TONES.map((t) => (
              <button key={t.tone} type="button" className={tool} onMouseDown={keep} onClick={() => exec("foreColor", t.hex)} aria-label={`Colour ${t.tone}`} title={`Colour ${t.tone}`}><span className={cn("size-3.5 rounded-full bg-current", t.cls)} /></button>
            ))}
            <button type="button" className={tool} onMouseDown={keep} onClick={() => exec("foreColor", "#202020")} title="No colour">A</button>
            <button type="button" className={tool} onMouseDown={keep} aria-label="Link" title="Link" onClick={() => {
              const url = window.prompt("Link address (https://… or /page-name)");
              if (!url) return;
              if (!/^(https?:\/\/|\/|tel:|mailto:)/i.test(url.trim())) { toast.error("Links must start with https://, / , tel: or mailto:"); return; }
              exec("createLink", url.trim());
            }}><Link2 className="size-3.5" /></button>
            <button type="button" className={tool} onMouseDown={keep} onClick={() => exec("unlink")} aria-label="Remove link" title="Remove link"><Unlink className="size-3.5" /></button>
            <button type="button" className={tool} onMouseDown={keep} onClick={() => exec("insertUnorderedList")} aria-label="Bullet list" title="Bullet list"><List className="size-3.5" /></button>
            <button type="button" className={tool} onMouseDown={keep} onClick={() => exec("insertOrderedList")} aria-label="Numbered list" title="Numbered list"><ListOrdered className="size-3.5" /></button>
            <button type="button" className={tool} onMouseDown={keep} onClick={insertQA} title="Insert a new customer question and answer at the cursor"><MessageSquarePlus className="size-3.5" />Q&amp;A</button>
            {current && (
              <span className="ms-auto flex flex-wrap items-center gap-1">
                <span className="max-w-40 truncate text-xs text-muted-foreground">{current.label}</span>
                {current.onAdd && <button type="button" className={tool} onMouseDown={keep} onClick={current.onAdd}><Plus className="size-3.5" />New item</button>}
                {current.onLink && <button type="button" className={tool} onMouseDown={keep} onClick={current.onLink}><Link2 className="size-3.5" />Change link</button>}
                {current.onDelete && <button type="button" className={cn(tool, "text-destructive")} onMouseDown={keep} onClick={current.onDelete}><Trash2 className="size-3.5" />Remove item</button>}
              </span>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {active && (
            <span className={cn("me-auto text-xs font-medium", pending.length ? "text-tone-red" : "text-muted-foreground")} role="status">
              {pending.length ? `● ${pending.length} unsaved change${pending.length > 1 ? "s" : ""}` : "All changes saved"}
            </span>
          )}
          {active && pending.length > 0 && <Button size="sm" variant="ghost" disabled={saving} onClick={() => { if (window.confirm("Discard all unsaved changes?")) discard(); }}><Undo2 />Discard</Button>}
          {active && <Button size="sm" disabled={saving || !pending.length} onClick={() => void saveAll()}><Save />{saving ? "Saving…" : "Save Changes"}</Button>}
          {canEdit && (
            <Button size="sm" variant={active ? "outline" : "default"} aria-pressed={active} onClick={() => setActive(!active)}>
              {active ? <PencilOff /> : <Pencil />}{active ? "Exit Edit Mode" : "Edit Mode"}
            </Button>
          )}
          {active && <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}><History /><span className="hidden sm:inline">History</span></Button>}
          <Button size="sm" variant="ghost" asChild><Link to="/admin" aria-label="Content Management"><LayoutDashboard /><span className="hidden sm:inline">Content Management</span></Link></Button>
        </div>
      </div>
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>Change history</SheetTitle><SheetDescription>Changes made on this page</SheetDescription></SheetHeader>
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
