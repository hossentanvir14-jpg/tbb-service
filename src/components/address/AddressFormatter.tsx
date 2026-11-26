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
    <section aria-label="Auto Address Formatter" className="address-surface overflow-hidden">
      <div className="address-panel border-b border-border">
        <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
          <span className="address-surface grid size-10 shrink-0 place-items-center"><MapPin className="size-5 text-primary" /></span>
          Auto Address Formatter
        </h2>
      </div>
      <div className="address-panel grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <textarea
            aria-label="Address to format"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={7}
            placeholder="Paste any unformatted delivery address here..."
            className="address-surface address-panel w-full text-base transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex gap-2">
            <Button onClick={run} disabled={!input.trim()} className="address-control flex-1"><Wand2 /> Format Address</Button>
            <Button variant="outline" className="address-control" onClick={() => { setInput(""); setRows([]); }}><Eraser /> Clear</Button>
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
              <p className="mt-1 text-sm text-muted-foreground">{r.original}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Formatted</p>
              <p className="mt-1 text-base font-medium" lang="en">{r.result.text || "—"}</p>
              {r.result.issues.map((m) => <p key={m} className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">{m}</p>)}
              {r.result.text && (
                <Button variant="outline" className="address-control mt-3" onClick={() => void copy(r.result.text)}><Copy /> Copy Address</Button>
              )}
            </div>
          ))}
          {rows.length > 1 && all && <Button variant="outline" className="address-control" onClick={() => void copy(all)}><Copy /> Copy All</Button>}
        </div>
      </div>
    </section>
  );
}
