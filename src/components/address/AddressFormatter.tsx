import { useState } from "react";
import { Copy, Eraser, MapPin, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { AddressResult } from "@/lib/address-format";
import { formatDeliveryAddresses } from "@/lib/delivery-address";

/** Open to everyone: formats each pasted line as its own address. */
export function AddressFormatter() {
  const [input, setInput] = useState("");
  const [rows, setRows] = useState<{ original: string; result: AddressResult }[]>([]);

  function run() {
    setRows(formatDeliveryAddresses(input));
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Address copied");
    } catch {
      toast.error("Could not copy the address. Please try again.");
    }
  }
  const all = rows.map((r) => r.result.text).filter(Boolean).join("\n");

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-gradient-to-br from-card to-secondary shadow-card">
      <div className="border-b border-border bg-gradient-to-r from-secondary to-card px-5 py-5 text-foreground md:px-7">
        <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-secondary"><MapPin className="size-5 text-primary" /></span>
          Auto Address Formatter
        </h2>
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-2 md:p-7">
        <div className="space-y-3">
          <textarea
            aria-label="Address to format"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={7}
            placeholder="Paste any unformatted delivery address here..."
            className="w-full rounded-lg border border-border bg-card p-4 text-base text-foreground shadow-sm transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex gap-2">
            <Button onClick={run} disabled={!input.trim()} className="flex-1"><Wand2 /> Format Address</Button>
            <Button variant="outline" className="border-border bg-card" onClick={() => { setInput(""); setRows([]); }}><Eraser /> Clear</Button>
          </div>
        </div>
        <div className="min-w-0 space-y-3" aria-live="polite">
          {rows.length === 0 && (
            <div className="grid h-full min-h-40 place-items-center rounded-lg border border-border bg-card p-4 text-center text-sm text-muted-foreground shadow-sm">
              The formatted address will appear here.
            </div>
          )}
          {rows.map((r, i) => (
            <div key={i} className="break-words rounded-lg border border-border bg-card p-4 text-foreground shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Original</p>
              <p className="mt-1 text-sm text-muted-foreground">{r.original}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-primary">Formatted</p>
              <p className="mt-1 text-base font-medium" lang="en">{r.result.text || "—"}</p>
              {r.result.issues.map((m) => <p key={m} className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">{m}</p>)}
              {r.result.text && (
                <Button size="sm" variant="secondary" className="mt-3" onClick={() => void copy(r.result.text)}><Copy /> Copy Address</Button>
              )}
            </div>
          ))}
          {rows.length > 1 && all && <Button variant="secondary" onClick={() => void copy(all)}><Copy /> Copy All</Button>}
        </div>
      </div>
    </section>
  );
}
