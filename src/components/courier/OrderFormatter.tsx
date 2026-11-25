import { useState } from "react";
import { Calculator, Copy, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { formatOrder, type FormatResult } from "@/lib/order-format";
import { nuportOrderForFormatter } from "@/lib/nuport.functions";

export function OrderFormatter() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<FormatResult | null>(null);

  const fetchOrder = useServerFn(nuportOrderForFormatter);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!input.trim()) return;
    setBusy(true); setOut(null); setError(null);
    try {
      const r = await fetchOrder({ data: { order: input.trim() } });
      if (!r.found) setError("Order not found in Nuport. Please check the Order ID.");
      else setOut(formatOrder(r.parsed));
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(/unauthor|sign|token|jwt/i.test(m) ? "Please sign in with your portal account to load orders from Nuport." : m || "Could not load this order. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Calculator className="size-7 text-primary" />
        <h2 className="font-display text-2xl font-bold">AI Order Formatter & Calculator</h2>
        <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-primary">Instant</span>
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
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Generate Order
            </Button>
            <Button variant="outline" onClick={() => { setInput(""); setOut(null); setError(null); }}>
              <RotateCcw /> Clear
            </Button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        </div>
        {out && (
          <div className="animate-rise space-y-3">
            <pre className="whitespace-pre-wrap rounded-xl border border-primary/25 bg-primary/5 p-4 font-sans text-base leading-relaxed">{out.text}</pre>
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
