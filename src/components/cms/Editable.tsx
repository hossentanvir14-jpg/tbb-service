import { useState, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { DocumentKey } from "@/lib/cms-model";
import type { CmsPath } from "@/lib/cms-patch";
import { cn } from "@/lib/utils";
import { ConfirmDelete } from "./BlockEditor";
import { previewText, useEditMode } from "./EditMode";

/**
 * On-page editing for structured text (home cards, offers, consultancy steps):
 * a simple form over the text fields of one stored value. Technical fields
 * (ids, types, images, flags) are kept unchanged and never shown.
 */
const HIDDEN = new Set(["id", "type", "image", "src", "slug", "photo", "kind", "list", "level", "hidden", "source", "keywords", "types", "b", "c", "h", "mark", "ordered", "bold"]);
const FIXED_SIZE = new Set(["header", "columns", "parts", "content"]);
const NAMES: Record<string, string> = {
  label: "Label", href: "Link (https://… or /page-name)", number: "Number", name: "Offer name", nameBn: "Bangla name", details: "Details",
  value: "Value", benefit: "Offer benefit", benefitLabel: "Benefit label", regular: "Regular price", regularLabel: "Regular price label",
  final: "Final price", finalLabel: "Final price label", title: "Title", navTitle: "Menu title", text: "Text", t: "Text", items: "Items",
  header: "Column headings", rows: "Rows", lines: "Lines", columns: "Columns", parts: "Text parts", price: "Price", subtitle: "Subtitle", kicker: "Small heading",
};
/** Field order in the form (the database does not keep the stored order). */
const ORDER = ["label", "number", "href", "title", "navTitle", "name", "nameBn", "details", "regularLabel", "regular", "finalLabel", "final", "benefitLabel", "benefit", "text", "t", "value"];
const rank = (k: string) => { const i = ORDER.indexOf(k); return i < 0 ? ORDER.length : i; };
const LINK_RE = /^(https?:\/\/|\/|#|tel:|mailto:)/i;
type V = unknown;
export type Template = { label: string; value: V };

function emptyClone(v: V): V {
  if (typeof v === "string") return "";
  if (Array.isArray(v)) return v.map(emptyClone);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, HIDDEN.has(k) ? x : emptyClone(x)]));
  return v;
}

/** Text fields that must not be left empty, plus link checks. Returns an error message or null. */
export function checkValue(v: V, links: boolean): string | null {
  if (Array.isArray(v)) { for (const x of v) { const e = checkValue(x, links); if (e) return e; } return null; }
  if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      if (["name", "label", "title", "navTitle"].includes(k) && typeof x === "string" && !x.trim()) return `${NAMES[k] ?? k} can't be empty`;
      if (k === "href" && links && typeof x === "string" && !LINK_RE.test(x.trim())) return "Links must start with https://, / , tel: or mailto:";
      const e = checkValue(x, links); if (e) return e;
    }
  }
  return null;
}
const hasText = (v: V): boolean => typeof v === "string" ? !!v.trim() : Array.isArray(v) ? v.some(hasText) : v && typeof v === "object" ? Object.entries(v).some(([k, x]) => !HIDDEN.has(k) && k !== "href" && hasText(x)) : false;

function TextForm({ value, onChange, field = "", label, links, only, depth = 0 }: { value: V; onChange: (v: V) => void; field?: string; label?: string; links: boolean; only?: string[] | undefined; depth?: number }) {
  const cls = "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
  if (typeof value === "string") {
    if (field === "href" && !links) return null;
    const long = value.length > 70 || value.includes("\n") || ["text", "t", "value", "benefit"].includes(field);
    return (
      <label className="block text-sm font-medium">
        {label}
        {long ? <textarea className={cls} rows={Math.min(8, Math.max(2, Math.ceil(value.length / 70)))} value={value} onChange={(e) => onChange(e.target.value)} />
          : <input className={cls} value={value} onChange={(e) => onChange(e.target.value)} />}
      </label>
    );
  }
  if (Array.isArray(value)) {
    const resizable = !FIXED_SIZE.has(field) && value.length > 0;
    return (
      <fieldset className="space-y-2 rounded-lg border border-border p-3">
        <legend className="px-1 text-sm font-semibold">{label}</legend>
        {value.map((x, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="min-w-0 flex-1"><TextForm value={x} field={field} label={`${i + 1}.`} links={links} depth={depth + 1} onChange={(n) => onChange(value.map((o, k) => (k === i ? n : o)))} /></div>
            {resizable && value.length > 1 && <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}><X /></Button>}
          </div>
        ))}
        {resizable && <Button type="button" size="sm" variant="outline" onClick={() => onChange([...value, emptyClone(value[value.length - 1])])}><Plus />Add</Button>}
      </fieldset>
    );
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([k, x]) => !HIDDEN.has(k) && (depth > 0 || !only || only.includes(k)) && (typeof x === "string" || typeof x === "object")).sort((a, b) => rank(a[0]) - rank(b[0]));
    return (
      <div className="space-y-3">
        {entries.map(([k, x]) => <TextForm key={k} value={x} field={k} label={NAMES[k] ?? k} links={links} depth={depth + 1} onChange={(n) => onChange({ ...(value as object), [k]: n })} />)}
      </div>
    );
  }
  return null;
}

/** Dialog that edits the text inside one value; for adding, the admin first picks what to add. */
export function ValueDialog({ open, title, value, templates, links = false, only, onClose, onSave }: {
  open: boolean; title: string; value?: V; templates?: Template[] | undefined; links?: boolean | undefined; only?: string[] | undefined; onClose: () => void; onSave: (v: V) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {open && <Body title={title} value={value} templates={templates} links={links} only={only} onClose={onClose} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  );
}
function Body({ title, value, templates, links, only, onClose, onSave }: { title: string; value?: V; templates?: Template[] | undefined; links: boolean; only?: string[] | undefined; onClose: () => void; onSave: (v: V) => Promise<void> }) {
  const adding = value === undefined;
  const [pick, setPick] = useState(0);
  const [draft, setDraft] = useState<V>(() => structuredClone(adding ? templates?.[0]?.value : value));
  const [busy, setBusy] = useState(false);
  async function save() {
    const err = checkValue(draft, links) ?? (hasText(draft) ? null : "Text can't be empty. Use Delete to remove it instead.");
    if (err) { toast.error(err); return; }
    setBusy(true);
    try { await onSave(draft); } catch (e) { toast.error(e instanceof Error ? e.message : "Saving failed. Your changes are still here."); } finally { setBusy(false); }
  }
  return (
    <>
      <DialogHeader><DialogTitle>{adding ? "Add content" : "Edit content"}</DialogTitle><DialogDescription>{title}</DialogDescription></DialogHeader>
      {adding && templates && templates.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {templates.map((t, i) => <Button key={t.label} size="sm" variant={pick === i ? "default" : "outline"} onClick={() => { setPick(i); setDraft(structuredClone(t.value)); }}>{t.label}</Button>)}
        </div>
      )}
      {typeof draft === "string" ? <TextForm value={draft} field="text" label="Text" links={links} onChange={setDraft} /> : <TextForm value={draft} links={links} only={only} onChange={setDraft} />}
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : adding ? "Add & publish" : "Update"}</Button>
      </DialogFooter>
    </>
  );
}

function short(v: V) { const t = previewText(v).replace(/\s+/g, " ").trim(); return t.length > 50 ? `${t.slice(0, 50)}…` : t || "item"; }

type Where = { docKey?: DocumentKey; scope: string; label: string; links?: boolean | undefined; only?: string[] | undefined };

/** Lets the toolbar's "Change link" edit the destination of one stored link (label stays typed in place). */
export function LinkScope({ docKey = "site", path, value, scope, label, children, className }: Where & { path: CmsPath; value: { label: string; href: string }; children: ReactNode; className?: string }) {
  const { active, patch, hasPending, setCurrent } = useEditMode();
  const [open, setOpen] = useState(false);
  if (!active) return <>{children}</>;
  return (
    <div className={className} onFocus={(e) => { e.stopPropagation(); setCurrent({ label, onLink: () => setOpen(true) }); }}>
      {children}
      <ValueDialog open={open} title={`${label} · link`} value={value} links only={["href"]} onClose={() => setOpen(false)} onSave={async (v) => {
        if (hasPending(docKey)) throw new Error("Save or discard your unsaved changes first.");
        await patch({ key: docKey, path, expected: value, value: v, scope, label: `${label} · link changed` });
        toast.success("Link updated and published");
        setOpen(false);
      }} />
    </div>
  );
}

/**
 * One entry of a stored list. Its text is typed in place; while the cursor is inside it,
 * the Edit Mode toolbar offers New item / Remove item (and Change link for links).
 */
export function EditableItem({ docKey = "site", listPath, list, index, scope, label, links, templates, children, as = "div", className }: Where & {
  listPath: CmsPath; list: V[]; index: number; templates?: () => Template[]; children: ReactNode; as?: "div" | "li"; className?: string;
}) {
  const { active, patch, hasPending, setCurrent } = useEditMode();
  const [mode, setMode] = useState<"link" | "add" | null>(null);
  const [del, setDel] = useState(false);
  const Tag = as;
  if (!active) return as === "li" ? <li className={className}>{children}</li> : <>{children}</>;
  const item = list[index];
  const guard = () => { if (hasPending(docKey)) { toast.error("Save or discard your unsaved changes first."); return false; } return true; };
  const commit = (next: V[], what: string) => patch({ key: docKey, path: listPath, expected: list, value: next, scope, label: `${label} · ${what}` });
  return (
    <Tag className={className} onFocus={(e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setCurrent({
        label: short(item),
        ...(templates ? { onAdd: () => guard() && setMode("add") } : {}),
        ...(links ? { onLink: () => guard() && setMode("link") } : {}),
        onDelete: () => guard() && setDel(true),
      });
    }}>
      {children}
      <ValueDialog open={mode !== null} title={label} value={mode === "link" ? item : undefined} templates={mode === "add" ? templates?.() : undefined} links={links} only={mode === "link" ? ["href"] : undefined}
        onClose={() => setMode(null)}
        onSave={async (v) => {
          if (mode === "link") await patch({ key: docKey, path: [...listPath, index], expected: item, value: v, scope, label: `${label} · link changed` });
          else await commit([...list.slice(0, index + 1), v, ...list.slice(index + 1)], `added “${short(v)}”`);
          toast.success(mode === "link" ? "Link updated and published" : "Content added and published");
          setMode(null);
          setCurrent(null);
        }} />
      <ConfirmDelete open={del} text={previewText(item)} onCancel={() => setDel(false)} onConfirm={async () => {
        await commit(list.filter((_, i) => i !== index), `deleted “${short(item)}”`);
        toast.success("Content deleted");
        setDel(false);
        setCurrent(null);
      }} />
    </Tag>
  );
}

/** "+ Add" button at the end of a stored list (also used when the list is empty). */
export function AddToList({ docKey = "site", listPath, list, scope, label, links, only, templates, className }: Where & { listPath: CmsPath; list: V[]; templates: () => Template[]; className?: string }) {
  const { active, patch, hasPending } = useEditMode();
  const [open, setOpen] = useState(false);
  if (!active) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("w-full rounded-lg border border-dashed border-primary/50 bg-card px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft", className)}>+ Add {label.toLowerCase()}</button>
      <ValueDialog open={open} title={label} templates={open ? templates() : undefined} links={links} only={only} onClose={() => setOpen(false)} onSave={async (v) => {
        if (hasPending(docKey)) throw new Error("Save or discard your unsaved changes first.");
        await patch({ key: docKey, path: listPath, expected: list, value: [...list, v], scope, label: `${label} · added “${short(v)}”` });
        toast.success("Content added and published");
        setOpen(false);
      }} />
    </>
  );
}
