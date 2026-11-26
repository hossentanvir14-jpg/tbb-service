import { useState, type ReactNode } from "react";
import { Check, Copy, Eraser, MapPin, NotebookPen, Pencil, Phone, Save, User, Wand2, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatFormatterInput, cleanPhone, type FormatterRow } from "@/lib/customer-entry";
import { withTitle, type Title } from "@/lib/customer-name";

type View = {
  original: string;
  title: Title;
  titleDetected: boolean;
  name: string;
  address: string;
  phone: string;
  /** Additional Note: one delivery instruction per line, kept apart from the address. */
  note: string;
  notes: string[];
};

function toView(row: FormatterRow): View {
  if (row.kind === "address") {
    return { original: row.original, title: "", titleDetected: true, name: "", address: row.result.text, phone: "", note: row.result.notes.join("\n"), notes: row.result.issues };
  }
  const { entry } = row;
  return {
    original: entry.original,
    title: entry.name?.title ?? "",
    titleDetected: entry.name?.detected ?? true,
    name: entry.name?.name ?? "",
    address: entry.address?.text ?? "",
    phone: entry.phone ?? "",
    note: entry.additionalNote.join("\n"),
    notes: [...(entry.address?.issues ?? []), ...entry.notes],
  };
}

const lines = (v: View) => [v.name ? withTitle(v.title, v.name) : "", v.address, v.phone, v.note ? `Additional Note: ${v.note.split("\n").join("; ")}` : ""].filter(Boolean);

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    toast.error("Could not copy. Please try again.");
    return false;
  }
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      {copied && <span className="shrink-0 text-xs font-semibold text-primary" role="status">Copied!</span>}
      <button
        type="button"
        aria-label={`Copy ${label}`}
        title={`Copy ${label}`}
        onClick={async () => {
          if (await writeClipboard(value)) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }
        }}
        className="address-control grid size-8 shrink-0 place-items-center border border-border bg-card text-primary opacity-0 transition hover:bg-secondary focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </>
  );
}

type SectionProps = {
  icon: LucideIcon;
  title: string;
  label: string;
  value: string;
  copyValue?: string;
  empty: string;
  multiline?: boolean;
  strong?: boolean;
  inputMode?: "tel";
  /** Saves only this section's text; other sections never change. */
  onSave: (text: string) => void;
  children?: ReactNode;
};

/** One output section (Name, Address, Phone or Additional Note) with its own Copy and Edit. */
function Section({ icon: Icon, title, label, value, copyValue, empty, multiline, strong, inputMode, onSave, children }: SectionProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  return (
    <div className="group overflow-hidden rounded-lg border border-border bg-card">
      <div className="address-section-bar">
        <Icon className="size-4 shrink-0" aria-hidden />
        <h3 className="flex-1">{title}</h3>
        {!editing && (
          <button
            type="button"
            aria-label={`Edit ${label}`}
            title={`Edit ${label}`}
            onClick={() => { setDraft(value); setEditing(true); }}
            className="address-control grid size-7 place-items-center bg-primary-foreground/15 transition hover:bg-primary-foreground/25"
          >
            <Pencil className="size-3.5" />
          </button>
        )}
      </div>
      {editing ? (
        <form
          className="space-y-2 p-3"
          onSubmit={(e) => { e.preventDefault(); onSave(draft); setEditing(false); toast.success(`${title} saved`); }}
        >
          {multiline ? (
            <textarea aria-label={title} value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} className={fieldClass} autoFocus />
          ) : (
            <input aria-label={title} value={draft} onChange={(e) => setDraft(e.target.value)} inputMode={inputMode} className={fieldClass} autoFocus />
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" className="address-control"><Save /> Save</Button>
            <Button type="button" size="sm" variant="outline" className="address-control" onClick={() => setEditing(false)}><X /> Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="flex min-h-11 items-center gap-2 px-3 py-2 transition hover:bg-primary/5">
          {value ? (
            <p className={`min-w-0 flex-1 whitespace-pre-line break-words text-base ${strong ? "font-semibold" : "font-medium"}`} lang="en">{copyValue ?? value}</p>
          ) : (
            <p className="min-w-0 flex-1 text-sm italic text-muted-foreground">{empty}</p>
          )}
          {value && <CopyButton label={label} value={copyValue ?? value} />}
        </div>
      )}
      {children}
    </div>
  );
}

/** "Ms. Sadia Akter" typed in the Name editor keeps its title; otherwise the current title stays. */
function splitTitle(text: string, current: Title): { title: Title; name: string } {
  const clean = text.replace(/\s+/g, " ").trim();
  const m = clean.match(/^(mrs|mr|ms)\.?\s+(.*)$/i);
  if (!m?.[1]) return { title: current, name: clean };
  const t = m[1].toLowerCase();
  return { title: t === "mrs" ? "Mrs." : t === "mr" ? "Mr." : "Ms.", name: (m[2] ?? "").trim() };
}

const cleanNote = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");

const fieldClass = "address-control w-full border border-input bg-background px-3 py-2 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

function EditForm({ value, onSave, onCancel }: { value: View; onSave: (v: View) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(value);
  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...draft, name: draft.name.replace(/\s+/g, " ").trim(), address: draft.address.trim(), phone: cleanPhone(draft.phone), note: cleanNote(draft.note), titleDetected: true });
      }}
    >
      <label className="block text-sm font-medium">
        Customer Name
        <div className="mt-1 flex gap-2">
          <select aria-label="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value as Title })} className={`${fieldClass} w-24 shrink-0`}>
            <option value="">—</option>
            <option value="Mr.">Mr.</option>
            <option value="Ms.">Ms.</option>
            <option value="Mrs.">Mrs.</option>
          </select>
          <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={fieldClass} placeholder="Customer name" />
        </div>
      </label>
      <label className="block text-sm font-medium">
        Address
        <textarea value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} rows={3} className={`${fieldClass} mt-1`} />
      </label>
      <label className="block text-sm font-medium">
        Phone Number
        <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} inputMode="tel" className={`${fieldClass} mt-1`} placeholder="01XXXXXXXXX" />
      </label>
      <label className="block text-sm font-medium">
        Additional Note
        <textarea value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} rows={2} className={`${fieldClass} mt-1`} placeholder="One instruction per line" />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="address-control"><Save /> Save</Button>
        <Button type="button" variant="outline" className="address-control" onClick={onCancel}><X /> Cancel</Button>
      </div>
    </form>
  );
}

/** Open to everyone: formats a customer's name/address/phone, or one address per line. */
export function AddressFormatter() {
  const [input, setInput] = useState("");
  const [rows, setRows] = useState<View[]>([]);
  const [editing, setEditing] = useState<number | null>(null);

  function run() {
    setRows(formatFormatterInput(input).map(toView));
    setEditing(null);
  }
  const update = (i: number, v: View) => setRows((all) => all.map((row, j) => (j === i ? v : row)));
  async function copyAll(text: string) {
    if (await writeClipboard(text)) toast.success("Copied!");
  }
  const all = rows.map((r) => lines(r).join("\n")).filter(Boolean).join("\n\n");

  return (
    <section aria-label="Auto Address Formatter" className="address-surface overflow-hidden">
      <div className="address-panel pb-0">
        <div className="slab-heading">
          <MapPin className="size-7 shrink-0 text-primary" />
          <h2 className="font-display text-2xl font-bold">Auto Address Formatter</h2>
        </div>
      </div>
      <div className="address-panel grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <textarea
            aria-label="Address to format"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Enter formats; Shift + Enter adds a new line.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (input.trim()) run();
              }
            }}
            rows={7}
            placeholder="Paste the customer's name, address and phone number, or any unformatted delivery address... (Enter = Format, Shift + Enter = new line)"
            className="address-surface address-panel w-full text-base transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex gap-2">
            <Button onClick={run} disabled={!input.trim()} className="address-control flex-1"><Wand2 /> Format Address</Button>
            <Button variant="outline" className="address-control" onClick={() => { setInput(""); setRows([]); setEditing(null); }}><Eraser /> Clear</Button>
          </div>
        </div>
        <div className="min-w-0 space-y-3" aria-live="polite">
          {rows.length === 0 && (
            <div className="address-surface address-panel grid h-full min-h-40 place-items-center text-center text-sm">
              The formatted address will appear here.
            </div>
          )}
          {rows.map((r, i) => (
            <div key={i} className="address-surface address-panel break-words">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original</p>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{r.original}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Formatted</p>
              {editing === i ? (
                <EditForm value={r} onCancel={() => setEditing(null)} onSave={(v) => { update(i, v); setEditing(null); toast.success("Changes saved"); }} />
              ) : (
                <>
                  <div className="mt-2 space-y-2">
                    <Section icon={User} title="Name" label="name" value={r.name} copyValue={r.name ? withTitle(r.title, r.name) : ""} empty="No name found" strong
                      onSave={(text) => update(i, { ...r, ...splitTitle(text, r.title), titleDetected: true })}>
                      {r.name && !r.titleDetected && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 text-sm">
                          <span className="text-muted-foreground">Choose title:</span>
                          {(["Mr.", "Ms."] as const).map((t) => (
                            <Button key={t} size="sm" variant={r.title === t ? "default" : "outline"} className="address-control" onClick={() => update(i, { ...r, title: t })}>{t}</Button>
                          ))}
                        </div>
                      )}
                    </Section>
                    <Section icon={MapPin} title="Address" label="address" value={r.address} empty="No address found" multiline onSave={(text) => update(i, { ...r, address: text.trim() })} />
                    <Section icon={Phone} title="Phone" label="phone number" value={r.phone} empty="No phone number found" inputMode="tel" onSave={(text) => update(i, { ...r, phone: cleanPhone(text) })} />
                    <Section icon={NotebookPen} title="Additional Note" label="additional note" value={r.note} empty="No additional note" multiline onSave={(text) => update(i, { ...r, note: cleanNote(text) })} />
                  </div>
                  {r.notes.map((m) => <p key={m} className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">{m}</p>)}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="outline" className="address-control" onClick={() => setEditing(i)}><Pencil /> Edit All</Button>
                    {lines(r).length > 0 && (
                      <Button variant="outline" className="address-control" onClick={() => void copyAll(lines(r).join("\n"))}>
                        <Copy /> {lines(r).length > 1 ? "Copy All Details" : "Copy Address"}
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
          {rows.length > 1 && all && <Button variant="outline" className="address-control" onClick={() => void copyAll(all)}><Copy /> Copy All</Button>}
        </div>
      </div>
    </section>
  );
}
