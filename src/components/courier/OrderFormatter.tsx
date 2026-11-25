import { useState } from "react";
import { Calculator, Copy, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { generateOrder } from "@/lib/order-format.functions";
import type { FormatResult } from "@/lib/order-format";

export function OrderFormatter() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<FormatResult | null>(null);

  async function run() {
    if (!input.trim()) return;
    setBusy(true);
    try {
      setOut(await generateOrder({ data: { text: input } }));
    } catch (e) {
      const msg = e instanceof Error && /payment|credit/i.test(e.message)
        ? "The AI service is out of credits right now. Please ask the workspace owner to add credits."
        : "Could not generate the order. Please try again.";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Calculator className="size-7 text-primary" />
        <h2 className="font-display text-2xl font-bold">AI Order Formatter & Calculator</h2>
        <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-primary">AI</span>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <textarea
            aria-label="Customer order details"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste customer order details here..."
            rows={8}
            className="w-full rounded-xl border border-input bg-background/60 p-4 text-base shadow-inner backdrop-blur transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <div className="flex gap-2">
            <Button onClick={run} disabled={busy || !input.trim()} className="flex-1 transition hover:-translate-y-0.5">
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Generate Order
            </Button>
            <Button variant="outline" onClick={() => { setInput(""); setOut(null); }}>
              <RotateCcw /> Clear
            </Button>
          </div>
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
