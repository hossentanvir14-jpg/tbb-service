import { useState } from "react";
import { Calculator, Copy, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { formatOrder, type FormatResult } from "@/lib/order-format";
import { nuportOrderForFormatter } from "@/lib/nuport.functions";
import { applySuggestion, spellingSuggestions, type SpellingSuggestion } from "@/lib/place-spelling";
import { SpellingHints } from "@/components/address/SpellingHints";

const ADDRESS_LINE = "Full address: ";
/** Spelling hints for the order copy's address line only (products are never checked). */
function addressHints(text: string): SpellingSuggestion[] {
  const at = text.indexOf(ADDRESS_LINE);
  if (at < 0) return [];
  const start = at + ADDRESS_LINE.length;
  const lineEnd = text.indexOf("\n", start);
  const line = text.slice(start, lineEnd < 0 ? undefined : lineEnd);
  return spellingSuggestions(line).map((h) => ({ ...h, start: h.start + start, end: h.end + start }));
}

export function OrderFormatter() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<FormatResult | null>(null);

  const fetchOrder = useServerFn(nuportOrderForFormatter);
  const [error, setError] = useState<string | null>(null);
  const [hints, setHints] = useState<SpellingSuggestion[]>([]);

  async function run() {
    if (!input.trim()) return;
    setBusy(true); setOut(null); setError(null); setHints([]);
    try {
      const r = await fetchOrder({ data: { order: input.trim() } });
      if (!r.found) setError("Order not found in Nuport. Please check the Order ID.");
      else {
        const result = formatOrder(r.parsed);
        setOut(result);
        setHints(addressHints(result.text));
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(m || "Could not load this order. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="slab-heading">
        <Calculator className="size-7 shrink-0 text-primary" />
        <h2 className="font-display text-2xl font-bold">Automatic Order Copy Creator</h2>
        <span className="rounded-full border border-primary/30 bg-card px-2.5 py-0.5 text-xs font-semibold text-primary">Instant</span>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <input
            aria-label="Nuport Order ID"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void run(); }}
            placeholder="Nuport Order ID, e.g. 100018612"
            inputMode="text"
            className="w-full rounded-xl border border-input bg-background/60 p-4 text-base shadow-inner backdrop-blur transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex gap-2">
            <Button onClick={run} disabled={busy || !input.trim()} className="flex-1 transition hover:-translate-y-0.5">
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Generate Order Copy
            </Button>
            <Button variant="outline" onClick={() => { setInput(""); setOut(null); setError(null); setHints([]); }}>
              <RotateCcw /> Clear
            </Button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        </div>
        {out && (
          <div className="animate-rise space-y-3">
            <pre className="whitespace-pre-wrap rounded-xl border border-primary/25 bg-primary/5 p-4 font-sans text-base leading-relaxed">{out.text}</pre>
            <SpellingHints
              hints={hints}
              onAccept={(h) => {
                const text = applySuggestion(out.text, h);
                setOut({ ...out, text });
                setHints(addressHints(text).filter((x) => hints.some((k) => k.word === x.word && k !== h)));
              }}
              onKeep={(h) => setHints((all) => all.filter((x) => x !== h))}
            />
            {out.issues.map((m) => (
              <p key={m} className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{m}</p>
            ))}
            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => { await navigator.clipboard.writeText(out.text); toast.success("Copied Successfully"); }}
            >
              <Copy /> Copy Order
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
