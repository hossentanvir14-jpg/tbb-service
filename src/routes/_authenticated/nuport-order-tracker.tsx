import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, ExternalLink, History, Loader2, PackageSearch, RotateCcw, Search, Trash2, Truck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearNuportSearches, lookupNuportOrder, recentNuportSearches, type LookupResult } from "@/lib/nuport.functions";
import { normalizeOrderQuery, type NuportOrder } from "@/lib/nuport";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Nuport Order Tracker";

export const Route = createFileRoute("/_authenticated/nuport-order-tracker")({
  head: () => ({
    meta: [
      { title: `${TITLE} — ${SITE_NAME}` },
      { name: "description", content: "Look up live Nuport order status, courier and tracking details by Order ID or Invoice Number." },
      { property: "og:title", content: `${TITLE} — ${SITE_NAME}` },
      { property: "og:description", content: "Live Nuport order status for Paikarighor employees." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackerPage,
});

const CARD = "rounded-3xl border border-primary/15 bg-card/85 p-5 shadow-card backdrop-blur-md md:p-7";

function when(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-background/70 p-4", wide && "sm:col-span-2")}>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-base font-medium">{children ?? <span className="text-muted-foreground">Not available</span>}</dd>
    </div>
  );
}

function OrderCard({ order }: { order: NuportOrder }) {
  const status = order.deliveryStatus ?? order.orderStatus;
  return (
    <section className={CARD} aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Invoice Number</p>
          <h2 className="font-display text-2xl font-semibold tracking-tight">{order.invoiceNumber}</h2>
        </div>
        {status && (
          <span className="rounded-full border border-primary/30 bg-primary-soft px-4 py-1.5 text-sm font-semibold text-primary">{status}</span>
        )}
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <Field label="Customer Name">{order.customerName}</Field>
        <Field label="Courier">{order.courier}</Field>
        <Field label="Tracking ID">
          {order.trackingId && (order.trackingUrl ? (
            <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline">
              {order.trackingId}<ExternalLink className="size-3.5" />
            </a>
          ) : order.trackingId)}
        </Field>
        <Field label="Delivery Status">{order.deliveryStatus}</Field>
        <Field label="Order Status">{order.orderStatus && <>{order.orderStatus}{order.subStatus && <span className="text-muted-foreground"> · {order.subStatus}</span>}</>}</Field>
        <Field label="Last Updated">{when(order.lastUpdated)}</Field>
        <Field label="Order Date">{when(order.orderDate)}</Field>
        <Field label="Shipped">{when(order.shippedAt)}</Field>
        <Field label="Delivered">{when(order.deliveredAt)}</Field>
        <Field label="Amount">{order.totalAmount && <>৳{order.totalAmount}{order.dueAmount && <span className="text-muted-foreground"> · Due ৳{order.dueAmount}</span>}</>}</Field>
      </dl>
    </section>
  );
}

function TrackerPage() {
  const qc = useQueryClient();
  const lookupFn = useServerFn(lookupNuportOrder);
  const recentFn = useServerFn(recentNuportSearches);
  const clearFn = useServerFn(clearNuportSearches);
  const [query, setQuery] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  const recent = useQuery({ queryKey: ["nuport", "recent"], queryFn: () => recentFn(), retry: false, refetchOnWindowFocus: false });
  const lookup = useMutation<LookupResult, Error, string>({
    mutationFn: (q) => lookupFn({ data: { query: q } }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["nuport", "recent"] }),
  });
  const clear = useMutation({ mutationFn: () => clearFn(), onSuccess: () => void qc.invalidateQueries({ queryKey: ["nuport", "recent"] }) });

  function search(q: string) {
    if (lookup.isPending) return;
    if (!normalizeOrderQuery(q)) {
      setInputError("Please enter a valid Order ID or Invoice Number, e.g. PKG-100018612 or 100018612.");
      return;
    }
    setInputError(null);
    setQuery(q);
    lookup.mutate(q);
  }
  const onSubmit = (e: FormEvent) => { e.preventDefault(); search(query); };
  const accessError = recent.error instanceof Error && /access/i.test(recent.error.message) ? recent.error.message : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:px-8 md:py-12">
      <header className="space-y-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft/70 px-3 py-1 text-xs font-semibold text-primary">
          <Truck className="size-3.5" /> Live from Nuport
        </span>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{TITLE}</h1>
        <p className="text-muted-foreground">Search by Order ID or Invoice Number to see the current order and delivery status.</p>
      </header>

      {accessError ? (
        <div role="alert" className={cn(CARD, "flex items-start gap-3 text-destructive")}><AlertCircle className="mt-0.5 size-5 shrink-0" />{accessError}</div>
      ) : (
        <>
          <form onSubmit={onSubmit} className={cn(CARD, "space-y-3")}>
            <label htmlFor="nuport-query" className="text-sm font-medium">Order ID or Invoice Number</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input id="nuport-query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. PKG-100018612" autoComplete="off" maxLength={60} className="h-11 flex-1 text-base" aria-invalid={!!inputError} />
              <Button type="submit" className="h-11 px-6" disabled={lookup.isPending || !query.trim()}>
                {lookup.isPending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                {lookup.isPending ? "Searching…" : "Track Order"}
              </Button>
            </div>
            {inputError && <p className="text-sm text-destructive">{inputError}</p>}
          </form>

          {lookup.isPending && (
            <div className={cn(CARD, "flex items-center gap-3 text-muted-foreground")}><Loader2 className="size-5 animate-spin text-primary" /> Checking Nuport for the latest status…</div>
          )}
          {!lookup.isPending && lookup.error && (
            <div role="alert" className={cn(CARD, "flex flex-wrap items-center gap-3 border-destructive/30 text-destructive")}>
              <AlertCircle className="size-5 shrink-0" /><span className="flex-1">{lookup.error.message}</span>
              <Button variant="outline" size="sm" onClick={() => search(query)}><RotateCcw className="size-4" /> Try again</Button>
            </div>
          )}
          {!lookup.isPending && lookup.data && !lookup.data.found && (
            <div role="status" className={cn(CARD, "flex items-start gap-3")}>
              <PackageSearch className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <p>No order found for <strong>{lookup.data.query}</strong>. Check the number and try again.</p>
            </div>
          )}
          {!lookup.isPending && lookup.data?.found && <OrderCard order={lookup.data.order} />}

          <section className={CARD}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold"><History className="size-4 text-primary" /> Your recent searches</h2>
              {!!recent.data?.length && (
                <Button variant="ghost" size="sm" onClick={() => clear.mutate()} disabled={clear.isPending}><Trash2 className="size-4" /> Clear</Button>
              )}
            </div>
            {recent.isLoading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
            ) : recent.error ? (
              <p className="text-sm text-destructive">Couldn't load your recent searches.</p>
            ) : !recent.data?.length ? (
              <p className="text-sm text-muted-foreground">Orders you search for will appear here.</p>
            ) : (
              <ul className="divide-y divide-border">
                {recent.data.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => search(r.query)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-primary-soft/60">
                      <span className="flex-1 font-medium">{r.query}</span>
                      <span className={cn("text-sm", r.found ? "text-primary" : "text-muted-foreground")}>{r.found ? (r.status ?? "Found") : "Not found"}</span>
                      <span className="hidden text-xs text-muted-foreground sm:inline">{when(r.searched_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
