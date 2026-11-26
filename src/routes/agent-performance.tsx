import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle, BarChart3, Ban, CheckCircle2, ChevronLeft, ChevronRight, CirclePause, Clock, Database, Download, Eye, EyeOff,
  HandCoins, Loader2, Lock, PhoneCall, RefreshCw, Search, ShoppingBasket, Sparkles, TrendingUp, Trophy, UserRound, XCircle,
} from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { FloatingRewards } from "@/components/referral/ReferralBits";
import { exportAgentReport, findAgentByEid, nuportStatus, type AgentLookup } from "@/lib/agent-performance.functions";
import { EMPTY_METRICS, EXCEL_FORMAT, EXPORT_COLUMNS, formatMetric, LOB, METRICS, NUPORT_GAPS, periodRange, summarize, type Metric, type MetricKey, type Period } from "@/lib/agent-performance";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Up-Sell Agent Performance Dashboard";
const DESC = "Up-Sell agent performance by Employee ID: assigned, approved, hold, pending and cancelled calls, upsell count, upsale amount and Basket Value, with daily to custom reports and Excel export.";

export const Route = createFileRoute("/agent-performance")({
  head: () => ({
    meta: [
      { title: `${TITLE} — ${SITE_NAME}` },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AgentPerformancePage,
});

/** Card, section title and stat styles are the REFER & EARN WITH PKG page's. */
const CARD = "rounded-3xl border border-primary/15 bg-card p-5 shadow-card md:p-7";
const INPUT = "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const ICONS: Record<MetricKey, typeof Trophy> = {
  assigned: PhoneCall, approved: CheckCircle2, hold: CirclePause, pending: Clock, cancelled: Ban, upsellCount: TrendingUp, upsaleAmount: HandCoins, basketValue: ShoppingBasket,
};
const FLOAT_ICONS = [HandCoins, ShoppingBasket, PhoneCall, Trophy, TrendingUp, Sparkles];
const STATUS = METRICS.filter((m) => m.key !== "basketValue");
const BASKET = METRICS.find((m) => m.key === "basketValue")!;

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
const dhakaToday = () => periodRange("daily").to;

function usePeriod() {
  const [kind, setKind] = useState<Period["kind"]>("daily");
  const [custom, setCustom] = useState(() => periodRange("daily"));
  const period: Period = kind === "custom" ? { kind, from: custom.from, to: custom.to } : periodRange(kind);
  return { kind, setKind, period, custom, setCustom };
}

function PeriodPicker({ p, light }: { p: ReturnType<typeof usePeriod>; light?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Reporting period">
        {(["daily", "weekly", "monthly", "custom"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={p.kind === k} onClick={() => p.setKind(k)}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm font-semibold capitalize transition-colors",
              p.kind === k ? (light ? "border-sidebar-highlight bg-sidebar-highlight text-sidebar" : "border-primary bg-primary text-primary-foreground")
                : (light ? "border-sidebar-highlight/40 bg-sidebar-highlight/10 text-sidebar-highlight hover:bg-sidebar-highlight/20" : "border-primary/25 text-primary hover:bg-primary-soft"))}>
            {k === "custom" ? "Custom Date Range" : k}
          </button>
        ))}
      </div>
      {p.kind === "custom" ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input type="date" aria-label="From date" className={cn(INPUT, "w-auto")} value={p.custom.from} max={p.custom.to} onChange={(e) => p.setCustom((c) => ({ ...c, from: e.target.value }))} />
          <span>to</span>
          <input type="date" aria-label="To date" className={cn(INPUT, "w-auto")} value={p.custom.to} min={p.custom.from} max={dhakaToday()} onChange={(e) => p.setCustom((c) => ({ ...c, to: e.target.value }))} />
        </div>
      ) : <p className={cn("text-sm", light ? "text-sidebar-foreground" : "text-muted-foreground")}>{p.period.from === p.period.to ? `Today · ${p.period.to}` : `${p.period.from} → ${p.period.to}`}</p>}
    </div>
  );
}

function SectionTitle({ icon: Icon, children, light }: { icon: typeof Trophy; children: ReactNode; light?: boolean }) {
  return (
    <h2 className={cn("mb-5 flex items-center gap-3 font-display text-2xl font-bold tracking-tight md:text-3xl", light && "text-primary-foreground")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", light ? "bg-sidebar-highlight/15 text-sidebar-highlight" : "bg-primary-soft text-primary")}><Icon className="size-5" /></span>
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

/** Featured Basket Value card — the RewardCard "featured" style from Refer & Earn. */
function BasketCard({ value, upsale, approved }: { value: number | null; upsale: number | null; approved: number | null }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-gold/50 bg-gold-soft p-6 text-foreground shadow-card md:p-8">
      <ShoppingBasket aria-hidden className="absolute -end-6 -top-6 size-36 text-primary/[0.06]" />
      <p className="text-xs font-semibold uppercase tracking-wider text-gold">Primary performance indicator</p>
      <h3 className="mt-1 font-display text-xl font-semibold text-foreground">{BASKET.label}</h3>
      <p className={cn("mt-4 font-display text-5xl font-extrabold leading-none tabular-nums md:text-6xl", value == null ? "text-muted-foreground" : "text-primary")}>{formatMetric(value, "bdt")}</p>
      <p className="mt-3 font-medium text-muted-foreground">Upsale Amount {formatMetric(upsale, "bdt")} ÷ Approved {formatMetric(approved, "int")}</p>
      <p className="mt-1 text-sm text-muted-foreground">Delivery charge is never included.</p>
    </div>
  );
}

function MetricCard({ m, value, light }: { m: Metric; value: number | null; light?: boolean }) {
  const Icon = ICONS[m.key];
  const text = formatMetric(value, m.format);
  return (
    <div className={cn("relative h-full overflow-hidden rounded-2xl border px-4 py-4 transition-transform hover:-translate-y-1",
      light ? "border-sidebar-highlight/25 bg-sidebar/40 backdrop-blur-md" : "border-primary/15 bg-card shadow-card")}>
      <span className={cn("mb-3 grid size-10 place-items-center rounded-xl", light ? "bg-sidebar-highlight/15 text-sidebar-highlight" : "bg-primary-soft text-primary")}><Icon className="size-5" /></span>
      <p className={cn("font-display text-3xl font-extrabold tabular-nums", text === "N/A" && (light ? "text-sidebar-muted" : "text-muted-foreground"))}>{text}</p>
      <p className={cn("text-sm font-semibold", light ? "text-primary-foreground" : "text-foreground")}>{m.label}</p>
      <p className={cn("mt-0.5 text-xs", light ? "text-sidebar-foreground" : "text-muted-foreground")}>{m.hint}</p>
    </div>
  );
}

/** Swipeable row of metric cards with previous/next buttons. */
function MetricCarousel({ label, light, children }: { label: string; light?: boolean; children: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (dir: 1 | -1) => { const el = ref.current; if (el) el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.8), behavior: "smooth" }); };
  const btn = cn("grid size-9 place-items-center rounded-full border transition-colors", light ? "border-sidebar-highlight/40 bg-sidebar-highlight/10 text-sidebar-highlight hover:bg-sidebar-highlight/20" : "border-primary/25 bg-card text-primary hover:bg-primary-soft");
  return (
    <div role="region" aria-roledescription="carousel" aria-label={label}>
      <div className="mb-3 flex justify-end gap-2">
        <button type="button" aria-label="Previous cards" onClick={() => go(-1)} className={btn}><ChevronLeft className="size-4" /></button>
        <button type="button" aria-label="Next cards" onClick={() => go(1)} className={btn}><ChevronRight className="size-4" /></button>
      </div>
      <div ref={ref} className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {children.map((c, i) => <div key={i} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%]">{c}</div>)}
      </div>
    </div>
  );
}

function AgentPerformancePage() {
  const period = usePeriod();
  const [eid, setEid] = useState("");
  // No source lists Up-Sell agents with Nuport numbers yet, so the summary is built from an empty list — every card shows N/A.
  const summary = summarize([]);

  return (
    <article className="pb-16">
      <header className="referral-hero relative overflow-hidden text-primary-foreground">
        <FloatingRewards icons={FLOAT_ICONS} />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-8 md:px-10 md:pb-16 md:pt-10">
          <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-highlight">Home</Link><ChevronRight className="size-3.5" /><span className="text-sidebar-foreground">{TITLE}</span>
          </nav>
          <p className="animate-rise mb-4 inline-flex items-center gap-2 rounded-full border border-sidebar-highlight/40 bg-sidebar-highlight/10 px-3.5 py-1.5 text-sm font-semibold text-sidebar-highlight">
            <BarChart3 className="size-4" /> {LOB} LOB · Nuport
          </p>
          <h1 className="animate-rise max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">{TITLE}</h1>
          <p className="animate-rise mt-5 max-w-2xl text-lg text-sidebar-foreground md:text-xl">Search an Employee ID to see assigned, approved, hold, pending and cancelled calls, upsells, Upsale Amount and Basket Value.</p>
          <EidSearch period={period.period} onSearch={setEid} />
          <div className="mt-5 max-w-3xl"><PeriodPicker p={period} light /></div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-10 px-5 pt-10 md:px-10">
        <AgentResult period={period.period} eid={eid} />

        <section className={CARD} aria-labelledby="summary">
          <SectionTitle icon={BarChart3}>
            <span id="summary">Dashboard Summary</span>
            <span className="block font-sans text-sm font-normal text-muted-foreground">{period.period.from === period.period.to ? `Today · ${period.period.to}` : `${period.period.from} → ${period.period.to}`}</span>
          </SectionTitle>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] [&>*]:min-w-0">
            <BasketCard value={summary.basketValue} upsale={summary.upsaleAmount} approved={summary.approved} />
            <MetricCarousel label="Summary metrics">
              {STATUS.map((m) => <MetricCard key={m.key} m={{ ...m, label: m.summaryLabel }} value={summary[m.key]} />)}
            </MetricCarousel>
          </div>
          <p className="mt-4 flex gap-2 rounded-2xl border border-gold/40 bg-gold-soft/60 p-4 text-sm leading-relaxed">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-tone-amber" />
            Average Basket Value = Total Upsale Amount ÷ Total Approved — never an average of each agent's Basket Value. Numbers show N/A until Nuport supplies them (see Data availability).
          </p>
        </section>

        <DataAvailability />
        <ExcelExport />
      </div>
    </article>
  );
}

function EidSearch({ period, onSearch }: { period: Period; onSearch: (eid: string) => void }) {
  const [eid, setEid] = useState("");
  const setQuery = onSearch;
  function submit(e: FormEvent) {
    e.preventDefault();
    if (eid.trim()) setQuery(eid.trim());
    document.getElementById("agent-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  return (
    <form onSubmit={submit} className="animate-rise mt-8 flex max-w-3xl gap-2 rounded-2xl border border-sidebar-highlight/50 bg-card p-2 shadow-lift">
      <label className="sr-only" htmlFor="eid-search">Search by Employee ID (EID)</label>
      <Search className="ms-2 size-5 shrink-0 self-center text-primary" />
      <input id="eid-search" value={eid} onChange={(e) => setEid(e.target.value)} placeholder="Enter Employee ID (EID)" inputMode="numeric" autoComplete="off" className="min-w-0 flex-1 bg-transparent px-1 text-lg text-foreground outline-none" />
      <button type="submit" aria-label={`Search ${period.kind} performance`} className="animate-referral-pulse inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-display font-bold text-primary-foreground">Search</button>
    </form>
  );
}

function AgentResult({ period, eid }: { period: Period; eid: string }) {
  const fn = useServerFn(findAgentByEid);
  const q = useQuery({
    queryKey: ["upsell-agent", eid, period.from, period.to],
    queryFn: () => fn({ data: { eid, from: period.from, to: period.to } }),
    enabled: !!eid,
    retry: false,
    staleTime: 60_000,
  });
  if (!eid) return <span id="agent-result" className="block scroll-mt-24" />;
  return (
    <section id="agent-result" className="relative scroll-mt-24 overflow-hidden rounded-3xl bg-forest p-6 text-primary-foreground shadow-lift md:p-9" aria-labelledby="agent-title" aria-live="polite">
      <span aria-hidden className="referral-shine absolute inset-0 opacity-40" />
      <div className="relative">
        {q.isPending ? <p className="flex items-center gap-2"><Loader2 className="size-5 animate-spin" />Finding Employee ID {eid}…</p>
          : q.isError ? <p className="rounded-xl bg-destructive px-4 py-3 text-destructive-foreground">{msg(q.error)}</p>
          : <AgentProfile res={q.data} period={period} />}
      </div>
    </section>
  );
}

function AgentProfile({ res, period }: { res: AgentLookup; period: Period }) {
  if (res.kind === "none") return <p className="text-lg">No employee found with Employee ID <strong>{res.eid}</strong>. Only an exact Employee ID match is shown.</p>;
  if (res.kind === "duplicate") return <p className="text-lg">Employee ID <strong>{res.eid}</strong> belongs to {res.count} different people in Nuport, so no profile is shown. Please correct the record in Nuport.</p>;
  const m = res.metrics ?? EMPTY_METRICS;
  const basket = summarize([m]).basketValue;
  const range = period.from === period.to ? `Today · ${period.to}` : `${period.from} → ${period.to}`;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-sidebar-highlight/15 text-sidebar-highlight"><UserRound className="size-7" /></span>
        <div className="min-w-[12rem] flex-1">
          <h2 id="agent-title" className="font-display text-2xl font-bold md:text-3xl">{res.name}</h2>
          <p className="text-sidebar-foreground">EID {res.eid} · LOB: {res.lob}</p>
        </div>
        <span className="rounded-full border border-sidebar-highlight/40 bg-sidebar-highlight/10 px-3 py-1 text-sm font-semibold capitalize text-sidebar-highlight">{period.kind} · {range}</span>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] [&>*]:min-w-0">
        <BasketCard value={basket} upsale={m.upsaleAmount} approved={m.approved} />
        <MetricCarousel label={`${res.name} performance`} light>
          {STATUS.map((x) => <MetricCard key={x.key} m={period.kind === "daily" ? { ...x, label: `Today's ${x.label}` } : x} value={m[x.key as keyof typeof m]} light />)}
        </MetricCarousel>
      </div>
      <p className="mt-5 rounded-xl border border-sidebar-highlight/30 bg-sidebar-highlight/10 px-4 py-3 text-sm text-sidebar-highlight">
        Employee found in Nuport. Call, status and upsell numbers show N/A because Nuport's API doesn't provide them per agent yet — nothing is guessed.
      </p>
    </>
  );
}

function DataAvailability() {
  const fn = useServerFn(nuportStatus);
  const s = useQuery({ queryKey: ["nuport-status"], queryFn: () => fn(), staleTime: 5 * 60_000 });
  return (
    <section className={CARD} aria-labelledby="sources">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle icon={Database}><span id="sources">Data availability</span></SectionTitle>
        <button type="button" onClick={() => void s.refetch()} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><RefreshCw className={cn("size-4", s.isFetching && "animate-spin")} />Check again</button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/20 bg-surface-green p-4">
        {s.isPending ? <><Loader2 className="size-4 animate-spin" />Checking Nuport…</>
          : s.data?.ok ? <><span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary"><CheckCircle2 className="size-3.5" />Nuport connected</span><span className="text-sm">{s.data.detail}</span></>
          : <><span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive"><XCircle className="size-3.5" />Nuport unavailable</span><span className="text-sm">{s.data?.detail ?? msg(s.error)}</span></>}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="bg-forest text-primary-foreground"><tr><th className="p-3 font-semibold">Metric</th><th className="p-3 font-semibold">What Nuport has</th><th className="p-3 font-semibold">What's missing</th></tr></thead>
          <tbody>
            {NUPORT_GAPS.map((g) => (
              <tr key={g.metric} className="border-t border-border odd:bg-muted/40"><td className="p-3 font-semibold">{g.metric}</td><td className="p-3">{g.available}</td><td className="p-3 text-muted-foreground">{g.missing}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Needed from Nuport: an order list by date that names the assigned agent, plus an upsell flag and upsale amount on each order.</p>
    </section>
  );
}

function ExcelExport() {
  const fn = useServerFn(exportAgentReport);
  const period = usePeriod();
  const [asking, setAsking] = useState(false);
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string[] | null>(null);

  async function download(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null); setDone(null);
    try {
      const out = await fn({ data: { password: pw, from: period.period.from, to: period.period.to } });
      const XLSX = await import("xlsx");
      const today = new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
      const head = [[`Paikarighor — Up-Sell Agent Performance Report`], [`LOB: ${LOB}`], [`Reporting period: ${period.period.from} to ${period.period.to}`], [`Downloaded: ${today}`], []];
      const rows = out.rows.map((r) => EXPORT_COLUMNS.map((c) => {
        const v = c.key === "basketValue" ? summarize([r]).basketValue : r[c.key];
        return v ?? "N/A";
      }));
      const aoa: (string | number)[][] = [...head, EXPORT_COLUMNS.map((c) => c.label), ...rows];
      if (!out.rows.length) aoa.push([], ["Notes"], ...out.notes.map((n) => [n]));
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      rows.forEach((row, ri) => row.forEach((v, ci) => {
        const f = EXPORT_COLUMNS[ci]!.format;
        const cell = ws[XLSX.utils.encode_cell({ r: head.length + 1 + ri, c: ci })] as { z?: string } | undefined;
        if (cell && typeof v === "number" && f !== "text") cell.z = EXCEL_FORMAT[f];
      }));
      ws["!cols"] = EXPORT_COLUMNS.map((c) => ({ wch: Math.max(14, c.label.length + 2) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, LOB);
      XLSX.writeFile(wb, `upsell-agent-performance-${period.period.from}-to-${period.period.to}.xlsx`);
      setDone(out.notes); setAsking(false); setPw("");
    } catch (x) { setErr(msg(x)); } finally { setBusy(false); }
  }

  return (
    <section className={CARD} aria-labelledby="export">
      <SectionTitle icon={Download}><span id="export">Excel Export · {LOB}</span></SectionTitle>
      <div className="space-y-1 text-sm font-medium">Reporting period<PeriodPicker p={period} /></div>
      {!asking ? (
        <button type="button" onClick={() => { setAsking(true); setErr(null); }} className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3.5 font-display text-lg font-bold text-primary-foreground"><Download className="size-5" />Download Excel</button>
      ) : (
        <form onSubmit={(e) => void download(e)} className="mt-5 flex max-w-md flex-wrap gap-2">
          <div className="relative min-w-0 flex-1">
            <Lock className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input autoFocus type={show ? "text" : "password"} aria-label="Export password" placeholder="Enter password" className={cn(INPUT, "ps-9 pe-10")} value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)} className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
          </div>
          <button type="submit" disabled={busy || !pw} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground disabled:opacity-60">{busy && <Loader2 className="size-4 animate-spin" />}Download</button>
        </form>
      )}
      {err && <p className="mt-3 text-destructive">{err}</p>}
      {done && <div className="mt-3 rounded-2xl bg-surface-green p-4 text-sm"><p className="font-semibold">Report downloaded with the Up-Sell columns, but no agent rows yet:</p><ul className="mt-1 list-disc ps-5">{done.map((n) => <li key={n}>{n}</li>)}</ul></div>}
    </section>
  );
}
