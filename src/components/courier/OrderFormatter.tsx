import { useState } from "react";
import { Calculator, CheckCircle2, Copy, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { formatOrder, type FormatResult } from "@/lib/order-format";
import { nuportOrdersForFormatter } from "@/lib/nuport.functions";
import { normalizeOrderBatch, statusLabel } from "@/lib/nuport";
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

type CopyRow = {
  order: string;
  status: string | null;
  out: FormatResult | null;
  error: string | null;
  hints: SpellingSuggestion[];
};

export function OrderFormatter() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<CopyRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fetchOrders = useServerFn(nuportOrdersForFormatter);

  async function run() {
    const entries = input.split(/[\n,;]+/).map((value) => value.trim()).filter(Boolean);
    if (!entries.length) return;
    if (entries.length > 50) { setError("Please enter no more than 50 lines at once, including duplicates."); return; }
    const batch = normalizeOrderBatch(entries);
    if (batch.orders.length > 20) { setError("You can load up to 20 different orders at a time."); return; }

    setBusy(true); setRows([]); setError(null); setNotice(null);
    const initial: CopyRow[] = batch.invalid.map((order) => ({ order, status: null, out: null, error: "This is not a valid Nuport Order ID.", hints: [] }));
    try {
      if (!batch.orders.length) {
        setRows(initial);
        setError("Enter at least one valid Nuport Order ID.");
        return;
      }
      const response = await fetchOrders({ data: { orders: batch.orders } });
      const loaded: CopyRow[] = response.results.map((result) => {
        if (!result.found) return { order: result.order, status: null, out: null, error: result.error ?? "Order not found in Nuport. Please check the Order ID.", hints: [] };
        const out = formatOrder(result.parsed);
        return { order: result.order, status: result.parsed.orderStatus, out, error: null, hints: addressHints(out.text) };
      });
      const allRows = [...initial, ...loaded];
      setRows(allRows);
      const duplicates = [...batch.duplicates, ...response.duplicates].filter((value, index, all) => all.indexOf(value) === index);
      const success = loaded.filter((row) => row.out).length;
      const failed = allRows.length - success;
      const detail = [`${success} order ${success === 1 ? "copy" : "copies"} ready`];
      if (failed) detail.push(`${failed} failed`);
      if (duplicates.length) detail.push(`${duplicates.length} duplicate ${duplicates.length === 1 ? "entry" : "entries"} skipped`);
      setNotice(detail.join(" · "));
      if (success) toast.success(`${success} order ${success === 1 ? "copy" : "copies"} ready`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      setError(message || "Could not load these orders. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function updateRow(index: number, update: (row: CopyRow) => CopyRow) {
    setRows((all) => all.map((row, i) => i === index ? update(row) : row));
  }

  const successful = rows.filter((row) => row.out);

  return (
    <section className="space-y-5">
      <div className="slab-heading">
        <Calculator className="size-7 shrink-0 text-primary" />
        <h2 className="font-display text-2xl font-bold">Automatic Order Copy Creator</h2>
        <span className="rounded-full border border-primary/30 bg-card px-2.5 py-0.5 text-xs font-semibold text-primary">Instant</span>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <label htmlFor="nuport-order-ids" className="text-sm font-medium">Nuport Order IDs <span className="font-normal text-muted-foreground">(up to 20)</span></label>
          <textarea
            id="nuport-order-ids"
            aria-label="Nuport Order IDs"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void run(); }}
            placeholder={"One Order ID per line or separated by commas\ne.g. 100018612"}
            rows={5}
            inputMode="text"
            className="w-full resize-y rounded-xl border border-input bg-background/60 p-4 text-base shadow-inner backdrop-blur transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <p className="text-xs text-muted-foreground">Duplicate Order IDs are processed only once. Press Ctrl/⌘ + Enter to generate.</p>
          <div className="flex gap-2">
            <Button onClick={run} disabled={busy || !input.trim()} className="flex-1 transition hover:-translate-y-0.5">
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} {busy ? "Loading Orders…" : "Generate Order Copy"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => { setInput(""); setRows([]); setError(null); setNotice(null); }}>
              <RotateCcw /> Clear
            </Button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="flex items-start gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm text-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{notice}</p>}
          {successful.length > 1 && (
            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => { await navigator.clipboard.writeText(successful.map((row) => row.out!.text).join("\n\n")); toast.success("All Order Copies Copied"); }}
            >
              <Copy /> Copy All ({successful.length})
            </Button>
          )}
        </div>
        <div className="space-y-4">
          {rows.map((row, index) => (
            <div key={`${row.order}-${index}`} className="animate-rise space-y-3 rounded-xl border border-border/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-all text-sm font-semibold">Order {row.order}</h3>
                {row.status && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{statusLabel(row.status) ?? row.status}</span>}
              </div>
              {row.error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{row.error}</p>}
              {row.out && (
                <>
                  <pre className="whitespace-pre-wrap rounded-xl border border-primary/25 bg-primary/5 p-4 font-sans text-base leading-relaxed">{row.out.text}</pre>
                  <SpellingHints
                    hints={row.hints}
                    onAccept={(hint) => updateRow(index, (current) => {
                      if (!current.out) return current;
                      const text = applySuggestion(current.out.text, hint);
                      return { ...current, out: { ...current.out, text }, hints: addressHints(text).filter((item) => current.hints.some((old) => old.word === item.word && old !== hint)) };
                    })}
                    onKeep={(hint) => updateRow(index, (current) => ({ ...current, hints: current.hints.filter((item) => item !== hint) }))}
                  />
                  {row.out.issues.map((message) => (
                    <p key={message} className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{message}</p>
                  ))}
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={async () => { await navigator.clipboard.writeText(row.out!.text); toast.success("Copied Successfully"); }}
                  >
                    <Copy /> Copy Order
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
