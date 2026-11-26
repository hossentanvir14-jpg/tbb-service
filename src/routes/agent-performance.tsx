import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Ban, CheckCircle2, CirclePause, Clock, FileSpreadsheet, ListChecks, Loader2, Search, Upload, UserRound } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { useEditMode } from "@/components/cms/EditMode";
import { findAgentByEid, importOrders, listImports, nuportStatus } from "@/lib/agent-performance.functions";
import { mapColumns, METRICS, parseImportRows, periodRange, type MetricKey, type Period, type PeriodKind } from "@/lib/agent-performance";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Non-Voice Order Check Report";
const DESC = "Search any employee by Employee ID to see how many Non-Voice orders they created and their approved, hold, cancelled and pending status for a chosen period.";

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
  component: ReportPage,
});

const CARD = "rounded-2xl border border-border bg-card p-5 shadow-card md:p-6";
const INPUT = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const BTN = "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60";
const ICONS: Record<MetricKey, typeof ListChecks> = { total: ListChecks, approved: CheckCircle2, hold: CirclePause, cancelled: Ban, pending: Clock };
const PERIODS: { k: PeriodKind; label: string }[] = [{ k: "today", label: "Today" }, { k: "yesterday", label: "Yesterday" }, { k: "week", label: "This Week" }, { k: "month", label: "This Month" }, { k: "custom", label: "Custom Date Range" }];
const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
const EMPTY = "No order records are available for this employee and reporting period. Please upload the relevant Nuport Order Report.";

function ReportPage() {
  const [kind, setKind] = useState<PeriodKind>("today");
  const [custom, setCustom] = useState(() => periodRange("today"));
  const period: Period = kind === "custom" ? { kind, from: custom.from, to: custom.to } : periodRange(kind);
  const [eid, setEid] = useState("");
  const [typed, setTyped] = useState("");
  const { role } = useEditMode();
  const isAdmin = role === "super_admin" || role === "content_admin";

  function submit(e: FormEvent) { e.preventDefault(); if (typed.trim()) setEid(typed.trim()); }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 md:py-10">
      <header className="space-y-1">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Non-Voice</p>
        <h1 className="font-display text-3xl font-semibold md:text-4xl">{TITLE}</h1>
        <p className="text-muted-foreground">Search an employee by Employee ID to see the orders they created and each order's latest status.</p>
      </header>

      <form onSubmit={submit} className={cn(CARD, "flex flex-col gap-3 sm:flex-row")} role="search">
        <label className="sr-only" htmlFor="eid">Employee ID</label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <input id="eid" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Enter Employee ID (EID)" inputMode="text" className={cn(INPUT, "pl-10 text-lg")} />
        </div>
        <button className={BTN} type="submit"><Search className="size-4" />Search</button>
      </form>

      <section className={cn(CARD, "space-y-3")} aria-label="Reporting period">
        <div className="flex flex-wrap gap-2" role="group">
          {PERIODS.map((p) => (
            <button key={p.k} type="button" aria-pressed={kind === p.k} onClick={() => setKind(p.k)}
              className={cn("rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition-colors", kind === p.k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/50")}>{p.label}</button>
          ))}
        </div>
        {kind === "custom" && (
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2">From <input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className={cn(INPUT, "w-auto py-1.5")} /></label>
            <label className="flex items-center gap-2">To <input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className={cn(INPUT, "w-auto py-1.5")} /></label>
          </div>
        )}
        <p className="text-xs text-muted-foreground">{period.from === period.to ? period.from : `${period.from} to ${period.to}`} · Bangladesh time (Asia/Dhaka)</p>
      </section>

      {eid ? <Result eid={eid} period={period} /> : <p className={cn(CARD, "text-muted-foreground")}>Enter an Employee ID to view the report.</p>}
      {isAdmin && <AdminImport />}
      <NuportStatus />
    </div>
  );
}

function Result({ eid, period }: { eid: string; period: Period }) {
  const find = useServerFn(findAgentByEid);
  const q = useQuery({ queryKey: ["nonvoice-report", eid, period.from, period.to], queryFn: () => find({ data: { eid, from: period.from, to: period.to } }), retry: false });
  if (q.isPending) return <p className={cn(CARD, "flex items-center gap-2 text-muted-foreground")}><Loader2 className="size-4 animate-spin" />Loading report…</p>;
  if (q.isError) return <Notice>{msg(q.error)}</Notice>;
  const r = q.data;
  if (r.kind === "none") return <Notice>No employee was found with Employee ID “{r.eid}”. Please check the ID and try again.</Notice>;
  if (r.kind === "duplicate") return <Notice>{r.count} different Nuport employees share Employee ID “{r.eid}”, so the report can't decide which one is meant.</Notice>;
  return (
    <section className="space-y-4" aria-label="Employee report">
      <div className={cn(CARD, "flex items-center gap-3")}>
        <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary"><UserRound className="size-5" /></span>
        <div><p className="text-lg font-semibold">{r.name}</p><p className="text-sm text-muted-foreground">Employee ID {r.eid}</p></div>
      </div>
      {r.counts ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {METRICS.map((m) => { const Icon = ICONS[m.key]; return (
            <div key={m.key} className={cn("rounded-2xl border border-border bg-card p-4 shadow-card", m.key === "total" && "col-span-2 md:col-span-1")}>
              <Icon className="size-5 text-primary" />
              <p className="mt-2 text-3xl font-semibold tabular-nums">{r.counts![m.key].toLocaleString("en-US")}</p>
              <p className="text-sm font-medium">{m.label}</p>
            </div>
          ); })}
        </div>
      ) : (
        <Notice>{EMPTY}{r.hasAnyRecords ? " (This employee has imported orders in other periods.)" : ""}</Notice>
      )}
    </section>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return <p className={cn(CARD, "flex gap-2 text-foreground")}><AlertTriangle className="mt-0.5 size-5 shrink-0 text-gold" /><span>{children}</span></p>;
}

function AdminImport() {
  const upload = useServerFn(importOrders);
  const history = useServerFn(listImports);
  const qc = useQueryClient();
  const h = useQuery({ queryKey: ["nonvoice-imports"], queryFn: () => history() });
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ ok: boolean; lines: string[] } | null>(null);

  async function onFile(file: File) {
    setBusy(true); setOut(null);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]!];
      const rows = sheet ? XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" }) : [];
      if (!rows.length) throw new Error("The file has no rows.");
      const { columns, missing } = mapColumns(Object.keys(rows[0]!));
      if (missing.length) throw new Error(`Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
      const parsed = parseImportRows(rows, columns);
      if (!parsed.rows.length) throw new Error(`No valid rows. ${parsed.errors.slice(0, 5).join(" ")}`);
      const res = await upload({ data: { fileName: file.name, rows: parsed.rows } });
      const problems = [...parsed.errors, ...res.skipped];
      setOut({ ok: true, lines: [`${res.inserted} new orders added, ${res.updated} existing orders updated, ${problems.length} rows skipped.`, ...problems.slice(0, 20)] });
      qc.invalidateQueries({ queryKey: ["nonvoice-imports"] }); qc.invalidateQueries({ queryKey: ["nonvoice-report"] });
    } catch (e) { setOut({ ok: false, lines: [msg(e)] }); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  return (
    <section className={cn(CARD, "space-y-4")} aria-label="Upload Nuport Order Report">
      <div className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-primary" /><h2 className="text-lg font-semibold">Upload Nuport Order Report (Admin)</h2></div>
      <p className="text-sm text-muted-foreground">Excel or CSV with columns: Invoice Number / Order ID, Employee ID or Nuport Author ID, Order Created Date (createdAt), Order Status (status), optional Sub Status. Re-uploading an order updates its status; it is never counted twice.</p>
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
      <button type="button" className={BTN} disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}{busy ? "Importing…" : "Choose file"}</button>
      {out && <div className={cn("rounded-lg border p-3 text-sm", out.ok ? "border-primary/30 bg-primary-soft" : "border-destructive/40 bg-destructive/10")}>{out.lines.map((l, i) => <p key={i} className={i ? "text-muted-foreground" : "font-medium"}>{l}</p>)}</div>}
      <div>
        <h3 className="mb-2 text-sm font-semibold">Import history</h3>
        {h.isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : h.isError ? <p className="text-sm text-destructive">{msg(h.error)}</p> : !h.data.length ? <p className="text-sm text-muted-foreground">No reports uploaded yet.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="text-muted-foreground"><tr><th className="py-1 pr-3">Uploaded</th><th className="pr-3">File</th><th className="pr-3">Admin</th><th className="pr-3">Added</th><th className="pr-3">Updated</th><th>Skipped</th></tr></thead>
            <tbody>{h.data.map((x) => <tr key={x.id} className="border-t border-border"><td className="py-1.5 pr-3 whitespace-nowrap">{new Date(x.created_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</td><td className="pr-3">{x.file_name}</td><td className="pr-3">{x.uploader_email ?? "—"}</td><td className="pr-3">{x.inserted}</td><td className="pr-3">{x.updated}</td><td>{x.skipped}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </section>
  );
}

function NuportStatus() {
  const status = useServerFn(nuportStatus);
  const q = useQuery({ queryKey: ["nuport-status"], queryFn: () => status(), staleTime: 300_000 });
  return <p className="text-xs text-muted-foreground">Nuport employee list: {q.isPending ? "checking…" : q.data?.detail ?? "unavailable"}. Order counts come only from uploaded Nuport Order Reports, because Nuport has no endpoint that lists orders by date or employee.</p>;
}
