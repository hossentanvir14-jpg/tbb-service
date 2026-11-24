import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, ChevronDown, ExternalLink, History, Loader2, Lock, PackageSearch, RotateCcw, Search, ShieldCheck, Trash2, UserRound, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { clearNuportSearches, deleteNuportSearch, lookupNuportOrder, publicNuportLookup, recentNuportSearches, type LookupResult, type PublicLookupResult } from "@/lib/nuport.functions";
import { deliveryTone, detectQuery, looksLikePhone, maskPhone, normalizeOrderQuery, normalizePhone, orderTone, type NuportOrder, type PublicNuportOrder, type StatusTone } from "@/lib/nuport";
import { cn } from "@/lib/utils";

export const NUPORT_SECTION_ID = "nuport-order-tracker";

const TONE_CLASS: Record<StatusTone, string> = {
  pending: "border-tone-amber/40 bg-tone-amber/12 text-tone-amber",
  processing: "border-tone-blue/35 bg-tone-blue/10 text-tone-blue",
  ready: "border-tone-violet/35 bg-tone-violet/10 text-tone-violet",
  transit: "border-tone-blue/35 bg-tone-blue/10 text-tone-blue",
  delivered: "border-tone-green/35 bg-tone-green/10 text-tone-green",
  cancelled: "border-tone-red/35 bg-tone-red/10 text-tone-red",
  returned: "border-tone-orange/40 bg-tone-orange/12 text-tone-orange",
  failed: "border-tone-red/35 bg-tone-red/10 text-tone-red",
  other: "border-border bg-muted text-muted-foreground",
};

function when(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
}
const day = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" });
};
const taka = (v: string | null) => (v ? `৳${v}` : null);
const NA = <span className="text-muted-foreground">Not Available</span>;

function Badge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", TONE_CLASS[tone])}>{children}</span>;
}

function StatusBadges({ order }: { order: PublicNuportOrder }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {order.orderStatus && <Badge tone={orderTone(order.orderStatusCode)}>{order.orderStatus}{order.subStatus ? ` · ${order.subStatus}` : ""}</Badge>}
      {order.deliveryStatus && <Badge tone={deliveryTone(order.deliveryStatusCode)}>Delivery: {order.deliveryStatus}</Badge>}
    </div>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-border bg-background/70 p-3", wide && "sm:col-span-2 lg:col-span-3")}>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children ?? NA}</dd>
    </div>
  );
}

function OrderDetails({ order }: { order: NuportOrder }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Invoice Number">{order.invoiceNumber}</Field>
      <Field label="Order Number">{order.orderNumber}</Field>
      <Field label="Order Date">{when(order.orderDate)}</Field>
      <Field label="Customer Name">{order.customerName}</Field>
      <Field label="Customer Phone">{order.customerPhone}</Field>
      <Field label="Order Amount">{order.totalAmount && <>{taka(order.totalAmount)}{order.dueAmount && <span className="text-muted-foreground"> · Due {taka(order.dueAmount)}</span>}</>}</Field>
      <Field label="Full Delivery Address" wide>{order.address}</Field>
      <Field label="Products" wide>
        {order.products.length ? (
          <ul className="space-y-0.5">{order.products.map((p, i) => <li key={i}>{p.name}{p.quantity && <span className="text-muted-foreground"> × {p.quantity}</span>}{p.price && p.price !== "0" && <span className="text-muted-foreground"> · {taka(p.price)}</span>}</li>)}</ul>
        ) : null}
      </Field>
      <Field label="Courier Name">{order.courier}</Field>
      <Field label="Tracking ID">
        {order.trackingId && (order.trackingUrl ? (
          <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">{order.trackingId}<ExternalLink className="size-3" /></a>
        ) : order.trackingId)}
      </Field>
      <Field label="Delivery Charge">{taka(order.deliveryCharge)}</Field>
      <Field label="Order Status">{order.orderStatus && <Badge tone={orderTone(order.orderStatusCode)}>{order.orderStatus}{order.subStatus ? ` · ${order.subStatus}` : ""}</Badge>}</Field>
      <Field label="Delivery Status">{order.deliveryStatus && <Badge tone={deliveryTone(order.deliveryStatusCode)}>{order.deliveryStatus}</Badge>}</Field>
      <Field label="Shipped Date">{when(order.shippedAt)}</Field>
      <Field label="Delivered Date">{when(order.deliveredAt)}</Field>
      <Field label="Last Updated">{when(order.lastUpdated)}</Field>
    </dl>
  );
}

function ViewInNuport({ order }: { order: NuportOrder }) {
  if (!order.nuportUrl) return <p className="text-sm text-muted-foreground">Nuport order page link not available for this order.</p>;
  return (
    <Button asChild variant="outline" className="border-primary/40 text-primary">
      <a href={order.nuportUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> View Order in Nuport</a>
    </Button>
  );
}

function OrderCard({ order, defaultOpen }: { order: NuportOrder; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <li className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left transition-colors hover:bg-primary-soft/40">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold tracking-tight">{order.invoiceNumber}</p>
          <p className="text-xs text-muted-foreground">
            {day(order.orderDate) ?? "Date not available"} · {taka(order.totalAmount) ?? "Amount not available"} · {order.courier ?? "Courier not available"}
            {order.trackingId && <> · {order.trackingId}</>}
          </p>
        </div>
        <StatusBadges order={order} />
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="space-y-3 border-t border-border bg-muted/30 p-4"><OrderDetails order={order} /><ViewInNuport order={order} /></div>}
    </li>
  );
}

function Summary({ r }: { r: Extract<LookupResult, { kind: "customer" }> }) {
  const s = r.summary;
  const stats: [string, number, StatusTone | null][] = [
    ["Total Orders", s.total, null], ["Delivered", s.delivered, "delivered"], ["Processing", s.processing, "processing"],
    ["Pending", s.pending, "pending"], ["Cancelled", s.cancelled, "cancelled"], ["Returned", s.returned, "returned"],
  ];
  if (s.other) stats.push(["Other", s.other, "other"]);
  return (
    <div className="rounded-2xl border border-primary/20 bg-primary-soft/40 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"><UserRound className="size-5" /></span>
        <div>
          <p className="font-display text-lg font-semibold">{r.customerName ?? "Name not available"}</p>
          <p className="text-sm text-muted-foreground">{r.phone}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
        {stats.map(([label, n, tone]) => (
          <div key={label} className={cn("rounded-xl border bg-card p-3", tone ? TONE_CLASS[tone] : "border-border")}>
            <dt className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{label}</dt>
            <dd className="font-display text-2xl font-bold">{n}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">Processing includes approved, shipped and in-transit orders.</p>
      {!r.complete && (
        <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-tone-amber/40 bg-tone-amber/10 p-3 text-sm text-tone-amber">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> This customer has more orders than can be loaded at once. Only the newest {r.orders.length} orders are shown — the list is not complete.
        </p>
      )}
    </div>
  );
}

function useSignedIn() {
  const [state, setState] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setState(!!session));
    return () => sub.subscription.unsubscribe();
  }, []);
  return state;
}

export function NuportTracker() {
  const signedIn = useSignedIn();
  return (
    <section id={NUPORT_SECTION_ID} aria-labelledby="nuport-title" className="scroll-mt-24 space-y-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><PackageSearch className="size-6" /></span>
        <div>
          <h2 id="nuport-title" className="font-display text-2xl font-bold">Nuport Order Check</h2>
          <p className="text-muted-foreground">{signedIn === false ? "Check your order status and delivery progress live from Nuport." : "Search customer orders and track real-time order status directly from Nuport."}</p>
        </div>
      </div>
      {signedIn === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
      ) : signedIn ? <TrackerBody /> : <PublicCheck />}
    </section>
  );
}

function TrackerBody() {
  const qc = useQueryClient();
  const lookupFn = useServerFn(lookupNuportOrder);
  const recentFn = useServerFn(recentNuportSearches);
  const clearFn = useServerFn(clearNuportSearches);
  const deleteFn = useServerFn(deleteNuportSearch);
  const [query, setQuery] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const refreshRecent = () => void qc.invalidateQueries({ queryKey: ["nuport", "recent"] });

  const recent = useQuery({ queryKey: ["nuport", "recent"], queryFn: () => recentFn(), retry: false, refetchOnWindowFocus: false });
  const lookup = useMutation<LookupResult, Error, string>({ mutationFn: (q) => lookupFn({ data: { query: q } }), onSettled: refreshRecent });
  const clear = useMutation({ mutationFn: () => clearFn(), onSuccess: refreshRecent });
  const remove = useMutation({ mutationFn: (id: string) => deleteFn({ data: { id } }), onSuccess: refreshRecent });

  function search(q: string) {
    if (lookup.isPending) return;
    if (!detectQuery(q)) {
      setInputError(looksLikePhone(q)
        ? "Please enter a valid Bangladesh mobile number, e.g. 01712345678, +8801712345678 or 8801712345678."
        : "Please enter an Invoice Number (PKG-100018612), Order Number (100018612) or customer phone number (017XXXXXXXX).");
      return;
    }
    setInputError(null);
    setQuery(q);
    lookup.mutate(q);
  }
  const onSubmit = (e: FormEvent) => { e.preventDefault(); search(query); };
  const reset = () => { setQuery(""); setInputError(null); lookup.reset(); };
  const accessError = recent.error instanceof Error && /access/i.test(recent.error.message) ? recent.error.message : null;
  const r = lookup.data;

  if (accessError) {
    // Signed in without an active portal role: same safe visitor check as everyone else.
    return (
      <div className="space-y-4">
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/30 p-4 text-destructive"><AlertCircle className="mt-0.5 size-5 shrink-0" />{accessError} You can still check an order with its mobile number below.</div>
        <PublicCheck />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-2">
        <label htmlFor="nuport-query" className="text-sm font-medium">Invoice Number, Order Number or Customer Phone</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="nuport-query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="PKG-100018612 · 100018612 · 017XXXXXXXX" autoComplete="off" maxLength={60} className="h-11 pl-9 text-base" aria-invalid={!!inputError} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="h-11 flex-1 px-6 sm:flex-none" disabled={lookup.isPending || !query.trim()}>
              {lookup.isPending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              {lookup.isPending ? "Searching…" : "Search"}
            </Button>
            <Button type="button" variant="outline" className="h-11" onClick={reset} disabled={lookup.isPending || (!query && !r && !lookup.error)}>
              <X className="size-4" /> Clear
            </Button>
          </div>
        </div>
        {inputError && <p className="text-sm text-destructive">{inputError}</p>}
      </form>

      {lookup.isPending && (
        <div className="flex items-center gap-3 rounded-2xl border border-border p-4 text-muted-foreground"><Loader2 className="size-5 animate-spin text-primary" /> Checking Nuport for the latest status…</div>
      )}
      {!lookup.isPending && lookup.error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-destructive/30 p-4 text-destructive">
          <AlertCircle className="size-5 shrink-0" /><span className="flex-1">{lookup.error.message}</span>
          <Button variant="outline" size="sm" onClick={() => search(query)}><RotateCcw className="size-4" /> Try again</Button>
        </div>
      )}
      {!lookup.isPending && r?.kind === "not_found" && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-border p-4">
          <PackageSearch className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>{r.searchType === "phone" ? <>No Nuport customer or orders found for <strong>{r.query}</strong>.</> : <>No order found for <strong>{r.query}</strong>. Check the number and try again.</>}</p>
        </div>
      )}
      {!lookup.isPending && r?.kind === "order" && <ul aria-live="polite"><OrderCard order={r.order} defaultOpen /></ul>}
      {!lookup.isPending && r?.kind === "customer" && (
        <div className="space-y-3" aria-live="polite">
          <Summary r={r} />
          <p className="text-sm font-medium">{r.orders.length} order{r.orders.length === 1 ? "" : "s"} found · newest first · tap an order for full details</p>
          <ul className="space-y-2">{r.orders.map((o) => <OrderCard key={o.invoiceNumber} order={o} defaultOpen={r.orders.length === 1} />)}</ul>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-background/60 p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold"><History className="size-4 text-primary" /> Your recent searches</h3>
          {!!recent.data?.length && (
            <Button variant="ghost" size="sm" onClick={() => clear.mutate()} disabled={clear.isPending}><Trash2 className="size-4" /> Clear all</Button>
          )}
        </div>
        {recent.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</p>
        ) : recent.error ? (
          <p className="text-sm text-destructive">Couldn't load your recent searches.</p>
        ) : !recent.data?.length ? (
          <p className="text-sm text-muted-foreground">Orders and phone numbers you search for will appear here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {recent.data.map((h) => {
              const phone = normalizePhone(h.query);
              return (
                <li key={h.id} className="flex items-center gap-1">
                  <button type="button" onClick={() => search(h.query)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-primary-soft/60">
                    <span className="flex-1 truncate font-medium">{phone ? maskPhone(phone) : h.query}</span>
                    <span className={cn("text-sm", h.found ? "text-primary" : "text-muted-foreground")}>{h.found ? (h.status ?? "Found") : "Not found"}</span>
                    <span className="hidden text-xs text-muted-foreground sm:inline">{when(h.searched_at)}</span>
                  </button>
                  <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Remove ${phone ? maskPhone(phone) : h.query} from recent searches`} onClick={() => remove.mutate(h.id)} disabled={remove.isPending}>
                    <X className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

const PUBLIC_FIELDS: [string, (o: PublicNuportOrder) => ReactNode][] = [
  ["Invoice Number", (o) => o.invoiceNumber],
  ["Order Number", (o) => o.orderNumber],
  ["Order Date", (o) => when(o.orderDate)],
  ["Courier Name", (o) => o.courier],
  ["Tracking ID", (o) => o.trackingId && (o.trackingUrl
    ? <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">{o.trackingId}<ExternalLink className="size-3" /></a>
    : o.trackingId)],
  ["Order Status", (o) => o.orderStatus && <Badge tone={orderTone(o.orderStatusCode)}>{o.orderStatus}{o.subStatus ? ` · ${o.subStatus}` : ""}</Badge>],
  ["Delivery Status", (o) => o.deliveryStatus && <Badge tone={deliveryTone(o.deliveryStatusCode)}>{o.deliveryStatus}</Badge>],
  ["Shipped Date", (o) => when(o.shippedAt)],
  ["Delivered Date", (o) => when(o.deliveredAt)],
  ["Last Updated", (o) => when(o.lastUpdated)],
];

/** Visitors: order number + the order's phone number, status and delivery progress only. */
function PublicCheck() {
  const lookupFn = useServerFn(publicNuportLookup);
  const [order, setOrder] = useState("");
  const [phone, setPhone] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const lookup = useMutation<PublicLookupResult, Error, { order: string; phone: string }>({ mutationFn: (d) => lookupFn({ data: d }) });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (lookup.isPending) return;
    if (!normalizeOrderQuery(order) || normalizePhone(order)) return setInputError("Please enter your Invoice Number (PKG-100018612) or Order Number (100018612).");
    if (!normalizePhone(phone)) return setInputError("Please enter the mobile number used for this order, e.g. 01712345678.");
    setInputError(null);
    lookup.mutate({ order, phone });
  }
  const reset = () => { setOrder(""); setPhone(""); setInputError(null); lookup.reset(); };
  const r = lookup.data;

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="nuport-public-order" className="text-sm font-medium">Invoice Number or Order Number</label>
            <Input id="nuport-public-order" value={order} onChange={(e) => setOrder(e.target.value)} placeholder="PKG-100018612 · 100018612" autoComplete="off" maxLength={60} className="h-11 text-base" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nuport-public-phone" className="text-sm font-medium">Mobile number used for the order</label>
            <Input id="nuport-public-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017XXXXXXXX" inputMode="tel" autoComplete="tel" maxLength={30} className="h-11 text-base" />
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5 text-primary" /> We check the mobile number against the order to keep customer details private.</p>
        <div className="flex gap-2">
          <Button type="submit" className="h-11 px-6" disabled={lookup.isPending || !order.trim() || !phone.trim()}>
            {lookup.isPending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            {lookup.isPending ? "Checking…" : "Check Order"}
          </Button>
          <Button type="button" variant="outline" className="h-11" onClick={reset} disabled={lookup.isPending || (!order && !phone && !r && !lookup.error)}>
            <X className="size-4" /> Clear
          </Button>
        </div>
        {inputError && <p className="text-sm text-destructive">{inputError}</p>}
      </form>

      {lookup.isPending && <div className="flex items-center gap-3 rounded-2xl border border-border p-4 text-muted-foreground"><Loader2 className="size-5 animate-spin text-primary" /> Checking Nuport for the latest status…</div>}
      {!lookup.isPending && lookup.error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/30 p-4 text-destructive"><AlertCircle className="mt-0.5 size-5 shrink-0" />{lookup.error.message}</div>
      )}
      {!lookup.isPending && r?.kind === "no_match" && (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-border p-4">
          <PackageSearch className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>No order matched this order number and mobile number. Please check both and try again.</p>
        </div>
      )}
      {!lookup.isPending && r?.kind === "order" && (
        <div aria-live="polite" className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-lg font-semibold tracking-tight">{r.order.invoiceNumber}</p>
            <StatusBadges order={r.order} />
          </div>
          <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {PUBLIC_FIELDS.map(([label, get]) => <Field key={label} label={label}>{get(r.order)}</Field>)}
          </dl>
        </div>
      )}

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Lock className="size-4 text-primary" /> Paikarighor employee?
        <Link to="/auth" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link> for full order details and phone search.
      </p>
    </div>
  );
}
