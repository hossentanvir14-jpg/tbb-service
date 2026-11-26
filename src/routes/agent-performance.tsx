import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, BarChart3, CheckCircle2, ChevronRight, Download, Eye, EyeOff, Loader2, Lock, RefreshCw, Search, UserRound, XCircle } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

import { agentSourceStatus, exportAgentReport, findAgentByEid, type AgentLookup } from "@/lib/agent-performance.functions";
import { EXPORT_COLUMNS, formatMetric, LOB_METRICS, LOBS, periodRange, type Lob, type Period, type SourceState } from "@/lib/agent-performance";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Agent Performance Dashboard";
const DESC = "Non-Voice, Up-Sell and Push-Sell agent performance by Employee ID, with LOB and date filters and a password-protected Excel report.";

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

/** Same card style as the Referral Campaign page. */
const CARD = "rounded-3xl border border-primary/15 bg-card p-5 shadow-card md:p-7";
const INPUT = "w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

function usePeriod() {
  const [kind, setKind] = useState<Period["kind"]>("monthly");
  const [custom, setCustom] = useState(() => periodRange("monthly"));
  const period: Period = kind === "custom" ? { kind, from: custom.from, to: custom.to } : periodRange(kind);
  return { kind, setKind, period, custom, setCustom };
}

function PeriodPicker({ p }: { p: ReturnType<typeof usePeriod> }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Reporting period">
        {(["daily", "weekly", "monthly", "custom"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={p.kind === k} onClick={() => p.setKind(k)}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium capitalize", p.kind === k ? "border-primary bg-primary text-primary-foreground" : "border-primary/25 text-primary hover:bg-primary-soft")}>
            {k === "custom" ? "Custom Date Range" : k}
          </button>
        ))}
      </div>
      {p.kind === "custom" ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input type="date" aria-label="From date" className={cn(INPUT, "w-auto")} value={p.custom.from} max={p.custom.to} onChange={(e) => p.setCustom((c) => ({ ...c, from: e.target.value }))} />
          <span>to</span>
          <input type="date" aria-label="To date" className={cn(INPUT, "w-auto")} value={p.custom.to} min={p.custom.from} onChange={(e) => p.setCustom((c) => ({ ...c, to: e.target.value }))} />
        </div>
      ) : <p className="text-sm text-muted-foreground">{p.period.from} → {p.period.to}</p>}
    </div>
  );
}

function StatusBadge({ s }: { s: SourceState["status"] }) {
  if (s === "connected") return <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary"><CheckCircle2 className="size-3.5" />Connected</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive"><XCircle className="size-3.5" />{s === "unavailable" ? "Unavailable" : "Not connected"}</span>;
}

function MetricCard({ label, source, value }: { label: string; source: string; value: string }) {
  return (
    <div className="rounded-2xl border border-primary/15 bg-surface-green p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("font-display text-2xl font-bold", value === "N/A" && "text-muted-foreground")}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{source}</p>
    </div>
  );
}

function AgentPerformancePage() {
  const statusFn = useServerFn(agentSourceStatus);
  const status = useQuery({ queryKey: ["agent-source-status"], queryFn: () => statusFn(), staleTime: 5 * 60_000 });
  const [lob, setLob] = useState<Lob>("Non-Voice");
  const [nameFilter, setNameFilter] = useState("");
  const [eidFilter, setEidFilter] = useState("");
  const period = usePeriod();
  const metrics = LOB_METRICS[lob];
  const agents: { name: string; eid: string }[] = []; // No source assigns agents to LOBs yet — nothing is invented.
  const shown = agents.filter((a) => a.name.toLowerCase().includes(nameFilter.toLowerCase()) && a.eid.includes(eidFilter.trim()));
  const summary = useMemo(() => {
    const has = (k: string) => metrics.some((m) => m.key === k);
    return [
      { label: "Total Agents", value: agents.length ? String(agents.length) : "N/A", source: "LOB assignment" },
      { label: "Total Chats", value: "N/A", source: lob === "Non-Voice" ? "iDesk 360" : "Nuport" },
      { label: "Total Missed Chats", value: "N/A", source: lob === "Non-Voice" ? "iDesk 360" : "Nuport" },
      { label: "Average Conversion Rate", value: "N/A", source: lob === "Non-Voice" ? "iDesk 360" : "Nuport" },
      ...(has("orders") ? [{ label: "Total Orders", value: "N/A", source: "Nuport" }] : []),
      ...(has("quality") ? [{ label: "Average Quality Score", value: "N/A", source: "Quality Audit Report" }, { label: "Average Performance", value: "N/A", source: "Formula pending confirmation" }] : []),
    ];
  }, [lob, metrics, agents.length]);

  return (
    <article className="pb-16">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-8 md:px-10">
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-highlight">Home</Link><ChevronRight className="size-3.5" /><span className="text-sidebar-foreground">{TITLE}</span>
          </nav>
          <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold tracking-tight text-primary-foreground md:text-5xl"><BarChart3 className="size-9 text-sidebar-highlight" />{TITLE}</h1>
          <p className="mt-3 max-w-2xl text-lg">Non-Voice · Up-Sell · Push-Sell — each LOB reported separately.</p>
          <EidSearch period={period.period} />
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-5 pt-8 md:px-10">
        <section className={CARD} aria-labelledby="sources">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="sources" className="font-display text-xl font-bold">Data sources</h2>
            <button type="button" onClick={() => void status.refetch()} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"><RefreshCw className={cn("size-4", status.isFetching && "animate-spin")} />Check again</button>
          </div>
          {status.isPending ? <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Checking connections…</p>
            : status.isError ? <p className="text-destructive">{msg(status.error)}</p>
            : (
              <>
                <div className="grid gap-3 md:grid-cols-2">
                  {status.data.sources.map((s) => (
                    <div key={s.source} className="rounded-2xl border border-border p-4">
                      <div className="mb-1 flex items-center justify-between gap-2"><p className="font-semibold">{s.source === "Pending formula" ? "Average Performance formula" : s.source}</p><StatusBadge s={s.status} /></div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{s.detail}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Last successful check: {new Date(status.data.checkedAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Dhaka)</p>
              </>
            )}
        </section>

        <section className={CARD} aria-labelledby="filters">
          <h2 id="filters" className="mb-4 font-display text-xl font-bold">Filters</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-1 text-sm font-medium">LOB
              <select className={INPUT} value={lob} onChange={(e) => setLob(e.target.value as Lob)}>{LOBS.map((l) => <option key={l}>{l}</option>)}</select>
            </label>
            <label className="space-y-1 text-sm font-medium">Agent Name<input className={INPUT} value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} placeholder="Filter by name" /></label>
            <label className="space-y-1 text-sm font-medium">Employee ID<input className={INPUT} value={eidFilter} onChange={(e) => setEidFilter(e.target.value)} placeholder="Filter by EID" inputMode="numeric" /></label>
          </div>
          <div className="mt-4"><PeriodPicker p={period} /></div>
        </section>

        <section aria-labelledby="summary">
          <h2 id="summary" className="mb-4 font-display text-2xl font-bold">{lob} summary <span className="text-base font-normal text-muted-foreground">· {period.period.from} → {period.period.to}</span></h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {summary.map((s) => <MetricCard key={s.label} {...s} />)}
          </div>
        </section>

        <section className={CARD} aria-labelledby="table">
          <h2 id="table" className="mb-4 font-display text-xl font-bold">{lob} agents</h2>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="bg-forest text-primary-foreground">
                <tr><th className="p-3">Agent Name</th><th className="p-3">EID</th>{metrics.map((m) => <th key={m.key} className="p-3">{m.label}</th>)}</tr>
              </thead>
              <tbody>
                {shown.length ? shown.map((a) => (
                  <tr key={a.eid} className="border-t border-border"><td className="p-3">{a.name}</td><td className="p-3">{a.eid}</td>{metrics.map((m) => <td key={m.key} className="p-3">{formatMetric(null, m.format)}</td>)}</tr>
                )) : (
                  <tr><td colSpan={metrics.length + 2} className="p-6 text-center text-muted-foreground">
                    No {lob} agents to show yet. No connected source records which agents belong to {lob}, so no performance rows are shown rather than guessed ones.
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          {lob === "Push-Sell" && <p className="mt-3 text-sm text-muted-foreground">More Push-Sell metrics can be added once they're confirmed.</p>}
        </section>

        <ExcelExport />
      </div>
    </article>
  );
}

function EidSearch({ period }: { period: Period }) {
  const fn = useServerFn(findAgentByEid);
  const [eid, setEid] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<AgentLookup | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!eid.trim()) return;
    setBusy(true); setErr(null); setRes(null);
    try { setRes(await fn({ data: { eid } })); } catch (x) { setErr(msg(x)); } finally { setBusy(false); }
  }
  return (
    <div className="mt-7 max-w-3xl">
      <form onSubmit={(e) => void submit(e)} className="flex gap-2 rounded-2xl bg-card p-2 shadow-lift">
        <label className="sr-only" htmlFor="eid-search">Search by Employee ID (EID)</label>
        <input id="eid-search" value={eid} onChange={(e) => setEid(e.target.value)} placeholder="Search by Employee ID (EID)" inputMode="numeric" className="min-w-0 flex-1 bg-transparent px-3 text-lg text-foreground outline-none" />
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />}Search
        </button>
      </form>
      {err && <p className="mt-3 rounded-xl bg-destructive px-4 py-3 text-destructive-foreground">{err}</p>}
      {res?.kind === "none" && <p className="mt-3 rounded-xl bg-card px-4 py-3 text-foreground">No employee found with Employee ID <strong>{res.eid}</strong>.</p>}
      {res?.kind === "duplicate" && <p className="mt-3 rounded-xl bg-card px-4 py-3 text-foreground">Employee ID <strong>{res.eid}</strong> belongs to {res.count} different records in Nuport, so no profile is shown. Please correct the record in Nuport.</p>}
      {res?.kind === "found" && <AgentProfile res={res} period={period} />}
    </div>
  );
}

function AgentProfile({ res, period }: { res: Extract<AgentLookup, { kind: "found" }>; period: Period }) {
  const metrics = res.lob ? LOB_METRICS[res.lob] : [];
  return (
    <div className="mt-4 rounded-3xl bg-card p-5 text-foreground shadow-lift">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary"><UserRound className="size-7" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl font-bold">{res.name}</p>
          <p className="text-muted-foreground">EID {res.eid} · LOB: {res.lob ?? "Not recorded"}</p>
        </div>
        <p className="text-sm text-muted-foreground">{period.from} → {period.to}</p>
      </div>
      {res.lob ? (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">{metrics.map((m) => <MetricCard key={m.key} label={m.label} source={m.source} value="N/A" />)}</div>
      ) : (
        <p className="mt-4 flex gap-2 rounded-2xl bg-surface-green p-4 text-sm leading-relaxed"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-tone-amber" />{res.lobNote} Performance details will appear here once the LOB and metric sources are connected.</p>
      )}
    </div>
  );
}

function ExcelExport() {
  const fn = useServerFn(exportAgentReport);
  const [lob, setLob] = useState<Lob>("Non-Voice");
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
      const out = await fn({ data: { password: pw, lob, from: period.period.from, to: period.period.to } });
      const XLSX = await import("xlsx");
      const cols = EXPORT_COLUMNS[lob];
      const today = new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
      const aoa: (string | number | null)[][] = [
        [`Paikarighor — Agent Performance Report (${lob})`], [`LOB: ${lob}`], [`Reporting period: ${period.period.from} to ${period.period.to}`], [`Downloaded: ${today}`], [],
        cols.map((c) => c.label),
        ...out.rows.map((r) => cols.map((c) => r[c.key] ?? "N/A")),
      ];
      if (!out.rows.length) aoa.push([], ["Notes"], ...out.notes.map((n) => [n]));
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = cols.map((c) => ({ wch: Math.max(12, c.label.length + 2) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, lob);
      XLSX.writeFile(wb, `agent-performance-${lob.toLowerCase()}-${period.period.from}-to-${period.period.to}.xlsx`);
      setDone(out.notes); setAsking(false); setPw("");
    } catch (x) { setErr(msg(x)); } finally { setBusy(false); }
  }

  return (
    <section className={CARD} aria-labelledby="export">
      <h2 id="export" className="mb-4 flex items-center gap-2 font-display text-xl font-bold"><Download className="size-5 text-primary" />Excel Download</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">LOB
          <select className={INPUT} value={lob} onChange={(e) => setLob(e.target.value as Lob)}>{LOBS.map((l) => <option key={l}>{l}</option>)}</select>
        </label>
        <div className="space-y-1 text-sm font-medium">Reporting period<PeriodPicker p={period} /></div>
      </div>
      {!asking ? (
        <button type="button" onClick={() => { setAsking(true); setErr(null); }} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground"><Download className="size-5" />Download Excel</button>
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
      {done && <div className="mt-3 rounded-2xl bg-surface-green p-4 text-sm"><p className="font-semibold">Report downloaded. It has the {lob} columns but no agent rows yet:</p><ul className="mt-1 list-disc ps-5">{done.map((n) => <li key={n}>{n}</li>)}</ul></div>}
    </section>
  );
}
