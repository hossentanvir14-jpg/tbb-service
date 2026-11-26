import { useState } from "react";
import { Copy, Eraser, MapPin, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatAddress, type AddressResult } from "@/lib/address-format";

/** Open to everyone: formats each pasted line as its own address. */
export function AddressFormatter() {
  const [input, setInput] = useState("");
  const [rows, setRows] = useState<{ original: string; result: AddressResult }[]>([]);

  function run() {
    const lines = input.split(/\n\s*\n|\n/).map((l) => l.trim()).filter(Boolean);
    setRows(lines.map((original) => ({ original, result: formatAddress(original) })));
  }
  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    toast.success("Address copied");
  }
  const all = rows.map((r) => r.result.text).filter(Boolean).join("\n");

  return (
    <section className="overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-card to-gold-soft/40 shadow-card">
      <div className="bg-forest px-5 py-5 text-primary-foreground md:px-7">
        <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-foreground/10"><MapPin className="size-5 text-gold" /></span>
          Auto Address Formatter
        </h2>
        <p className="mt-1 text-sm text-sidebar-muted">House → Road → Area → Post Office → Thana → District → Division</p>
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-2 md:p-7">
        <div className="space-y-3">
          <textarea
            aria-label="Address to format"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={7}
            placeholder="Paste any unformatted delivery address here..."
            className="w-full rounded-xl border border-input bg-background/70 p-4 text-base shadow-inner transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <p className="text-xs text-muted-foreground">One address per line to format several at once.</p>
          <div className="flex gap-2">
            <Button onClick={run} disabled={!input.trim()} className="flex-1 transition hover:-translate-y-0.5"><Wand2 /> Format Address</Button>
            <Button variant="outline" onClick={() => { setInput(""); setRows([]); }}><Eraser /> Clear</Button>
          </div>
        </div>
        <div className="space-y-3">
          {rows.length === 0 && (
            <div className="grid h-full min-h-40 place-items-center rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              The formatted address will appear here.
            </div>
          )}
          {rows.map((r, i) => (
            <div key={i} className="animate-rise rounded-xl border border-border bg-background/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original</p>
              <p className="mt-1 text-sm text-muted-foreground">{r.original}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-primary">Formatted</p>
              <p className="mt-1 text-base font-medium">{r.result.text || "—"}</p>
              {r.result.issues.map((m) => <p key={m} className="mt-2 rounded-md bg-gold-soft px-2 py-1 text-xs">{m}</p>)}
              {r.result.text && (
                <Button size="sm" variant="secondary" className="mt-3" onClick={() => void copy(r.result.text)}><Copy /> Copy Address</Button>
              )}
            </div>
          ))}
          {rows.length > 1 && all && <Button variant="outline" onClick={() => void copy(all)}><Copy /> Copy All</Button>}
        </div>
      </div>
    </section>
  );
}
