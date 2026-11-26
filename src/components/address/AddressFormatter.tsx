import { useState } from "react";
import { Copy, Eraser, MapPin, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { AddressResult } from "@/lib/address-format";
import { formatDeliveryAddresses } from "@/lib/delivery-address";
import type { AddressLanguage } from "@/lib/address-language";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Open to everyone: formats each pasted line as its own address. */
export function AddressFormatter() {
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState<AddressLanguage>("english");
  const [rows, setRows] = useState<{ original: string; result: AddressResult }[]>([]);

  function run() {
    setRows(formatDeliveryAddresses(input, language));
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
    <section className="overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-card via-card to-gold-soft/40 shadow-card">
      <div className="bg-forest px-5 py-5 text-primary-foreground md:px-7">
        <h2 className="flex items-center gap-3 font-display text-2xl font-bold">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-foreground/10"><MapPin className="size-5 text-gold" /></span>
          Auto Address Formatter
        </h2>
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-2 md:p-7">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label id="address-output-language" className="text-sm font-semibold">Output Language</label>
            <Select value={language} onValueChange={(value) => {
              if (value !== "english" && value !== "bangla" && value !== "auto") return;
              setLanguage(value);
              setRows([]);
            }}>
              <SelectTrigger aria-labelledby="address-output-language" className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="english">English</SelectItem>
                <SelectItem value="bangla">Bangla</SelectItem>
                <SelectItem value="auto">Auto Detect</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <textarea
            aria-label="Address to format"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={7}
            placeholder="Paste any unformatted delivery address here..."
            className="w-full rounded-xl border border-input bg-background/70 p-4 text-base shadow-inner transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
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
            <div key={i} className="break-words rounded-xl border border-border bg-background/80 p-4">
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
