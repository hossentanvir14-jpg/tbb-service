import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pencil, Plus, Search, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";

import { useReferral } from "@/components/cms/CmsProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { dayKey, normalizePhone, REFERRAL_STATUSES, rules, STATUS_LABELS, summarizeReferrals, taka, type ReferralStatus } from "@/lib/referral";
import { cn } from "@/lib/utils";

type Row = Database["public"]["Tables"]["referrals"]["Row"];
type Form = { employee_id: string; employee_name: string; employee_lob: string; candidate_name: string; candidate_phone: string; interview_date: string; status: ReferralStatus; certification_date: string; reward_amount: string; payment_status: "unpaid" | "paid"; notes: string };
const EMPTY: Form = { employee_id: "", employee_name: "", employee_lob: "", candidate_name: "", candidate_phone: "", interview_date: "", status: "pending", certification_date: "", reward_amount: "", payment_status: "unpaid", notes: "" };
const SELECT = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const STATUS_TONE: Record<ReferralStatus, string> = {
  pending: "bg-muted text-muted-foreground",
  interview_scheduled: "bg-accent text-accent-foreground",
  selected: "bg-primary-soft text-primary",
  training: "bg-gold-soft text-secondary-foreground",
  certified: "bg-primary text-primary-foreground",
  rejected: "bg-destructive/10 text-destructive",
};

export function ReferralRecords() {
  const cfg = useReferral();
  const r = rules(cfg);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["referrals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("referrals").select("*").order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const [month, setMonth] = useState(dayKey().slice(0, 7));
  const [status, setStatus] = useState<"" | ReferralStatus>("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const rows = query.data ?? [];
  const summary = useMemo(() => summarizeReferrals(rows, r).filter((s) => !month || s.month === month), [rows, r.reward, r.bonus, r.target, month]);
  const filtered = rows.filter((x) => {
    if (status && x.status !== status) return false;
    const s = q.trim().toLowerCase();
    return !s || [x.employee_id, x.employee_name, x.employee_lob, x.candidate_name, x.candidate_phone].some((v) => v.toLowerCase().includes(s));
  });

  async function remove(row: Row) {
    if (!confirm(`Delete the referral record for ${row.candidate_name}?`)) return;
    const { error } = await supabase.from("referrals").delete().eq("id", row.id);
    if (error) toast.error(error.message);
    else { toast.success("Referral record deleted"); void qc.invalidateQueries({ queryKey: ["referrals"] }); }
  }

  const counts = REFERRAL_STATUSES.map((s) => [s, rows.filter((x) => x.status === s).length] as const);
  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {counts.map(([s, n]) => (
          <button key={s} type="button" onClick={() => setStatus(status === s ? "" : s)} className={cn("rounded-xl border p-3 text-left transition-colors", status === s ? "border-primary bg-primary-soft" : "border-border bg-card hover:border-primary/40")}>
            <p className="text-2xl font-semibold tabular-nums">{n}</p>
            <p className="text-xs text-muted-foreground">{STATUS_LABELS[s]}</p>
          </button>
        ))}
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <h2 className="me-auto text-lg font-semibold">Monthly rewards</h2>
          <div className="space-y-1">
            <Label htmlFor="ref-month" className="text-xs">Certification month</Label>
            <Input id="ref-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />
          </div>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">Only Certified referrals count, by the month of their certification date. {taka(r.reward)} each; {taka(r.bonus)} bonus at {r.target} or more in the same month.</p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-muted"><tr><th className="p-3">Employee</th><th className="p-3">LOB</th><th className="p-3 text-end">Successful</th><th className="p-3 text-end">Individual</th><th className="p-3">Bonus</th><th className="p-3 text-end">Total</th><th className="p-3 text-end">Paid</th></tr></thead>
            <tbody>
              {summary.map((s) => (
                <tr key={`${s.month}-${s.employeeId}`} className="border-t border-border">
                  <td className="p-3"><span className="font-medium">{s.employeeName}</span><span className="block text-xs text-muted-foreground">{s.employeeId}</span></td>
                  <td className="p-3">{s.employeeLob}</td>
                  <td className="p-3 text-end tabular-nums">{s.successful} / {r.target}</td>
                  <td className="p-3 text-end tabular-nums">{taka(s.individual)}</td>
                  <td className="p-3">{s.bonusEligible ? <span className="inline-flex items-center gap-1 font-medium text-primary"><Trophy className="size-4" />{taka(s.bonus)}</span> : <span className="text-muted-foreground">Not eligible ({r.target - s.successful} more)</span>}</td>
                  <td className="p-3 text-end font-semibold tabular-nums">{taka(s.total)}</td>
                  <td className="p-3 text-end tabular-nums">{s.paid} / {s.successful}</td>
                </tr>
              ))}
              {!summary.length && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">No certified referrals in this month.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="me-auto text-lg font-semibold">Referral records</h2>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search referrals" placeholder="Search name, ID, phone" value={q} onChange={(e) => setQ(e.target.value)} className="w-60 ps-9" />
          </div>
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as ReferralStatus | "")} className={cn(SELECT, "w-48")}>
            <option value="">All statuses</option>
            {REFERRAL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <Button onClick={() => setEditing("new")}><Plus />Add referral</Button>
        </div>
        {query.error && <p className="mb-3 text-sm text-destructive">{query.error.message}</p>}
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead className="bg-muted"><tr><th className="p-3">Candidate</th><th className="p-3">Referred by</th><th className="p-3">Interview</th><th className="p-3">Status</th><th className="p-3">Certified on</th><th className="p-3 text-end">Reward</th><th className="p-3">Payment</th><th className="p-3" /></tr></thead>
            <tbody>
              {filtered.map((x) => (
                <tr key={x.id} className="border-t border-border align-top">
                  <td className="p-3"><span className="font-medium">{x.candidate_name}</span><span className="block text-xs text-muted-foreground">{x.candidate_phone}</span></td>
                  <td className="p-3">{x.employee_name}<span className="block text-xs text-muted-foreground">{x.employee_id} · {x.employee_lob}</span></td>
                  <td className="p-3">{x.interview_date ?? "—"}</td>
                  <td className="p-3"><span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STATUS_TONE[x.status])}>{STATUS_LABELS[x.status]}</span>{x.verified_at && <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="size-3" />Verified {new Date(x.verified_at).toLocaleDateString()}</span>}</td>
                  <td className="p-3">{x.certification_date ?? "—"}</td>
                  <td className="p-3 text-end tabular-nums">{x.status === "certified" ? taka(x.reward_amount ?? r.reward) : "—"}</td>
                  <td className="p-3">{x.status === "certified" ? (x.payment_status === "paid" ? <span className="font-medium text-primary">Paid</span> : "Unpaid") : "—"}</td>
                  <td className="p-3"><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${x.candidate_name}`} onClick={() => setEditing(x)}><Pencil /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${x.candidate_name}`} onClick={() => void remove(x)}><Trash2 /></Button></div></td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={8} className="p-4 text-center text-muted-foreground">{query.isPending ? "Loading…" : "No referral records yet."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {editing && <RecordDialog row={editing === "new" ? null : editing} defaultReward={r.reward} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void qc.invalidateQueries({ queryKey: ["referrals"] }); }} />}
    </div>
  );
}

function RecordDialog({ row, defaultReward, onClose, onSaved }: { row: Row | null; defaultReward: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Form>(() => row ? {
    employee_id: row.employee_id, employee_name: row.employee_name, employee_lob: row.employee_lob, candidate_name: row.candidate_name, candidate_phone: row.candidate_phone,
    interview_date: row.interview_date ?? "", status: row.status, certification_date: row.certification_date ?? "", reward_amount: row.reward_amount == null ? "" : String(row.reward_amount), payment_status: row.payment_status, notes: row.notes,
  } : EMPTY);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const certified = f.status === "certified";

  async function save() {
    const phone = normalizePhone(f.candidate_phone);
    for (const [k, label] of [["employee_id", "Employee ID"], ["employee_name", "Employee name"], ["employee_lob", "Employee LOB"], ["candidate_name", "Candidate name"]] as const)
      if (!f[k].trim()) { toast.error(`${label} is required`); return; }
    if (!phone) { toast.error("Enter the candidate's mobile number, e.g. 01712345678"); return; }
    if (certified && !f.certification_date) { toast.error("Certified referrals need a certification date"); return; }
    const reward = f.reward_amount.trim() === "" ? (certified ? defaultReward : null) : Number(f.reward_amount);
    if (reward != null && (!Number.isInteger(reward) || reward < 0)) { toast.error("Reward amount must be a whole number"); return; }
    if (certified && !confirm("Mark this referral as Certified? This confirms you have verified the candidate's certification and the referring employee.")) return;
    const values = {
      employee_id: f.employee_id.trim(), employee_name: f.employee_name.trim(), employee_lob: f.employee_lob.trim(), candidate_name: f.candidate_name.trim(), candidate_phone: phone,
      interview_date: f.interview_date || null, status: f.status, certification_date: certified ? f.certification_date : null,
      reward_amount: reward, payment_status: certified ? f.payment_status : ("unpaid" as const), notes: f.notes.trim(),
    };
    setBusy(true);
    const { error } = row ? await supabase.from("referrals").update(values).eq("id", row.id) : await supabase.from("referrals").insert(values);
    setBusy(false);
    if (error) { toast.error(error.code === "23505" ? "This candidate is already recorded (same phone number). Each candidate earns one referral reward only." : error.message); return; }
    toast.success(row ? "Referral updated" : "Referral added");
    onSaved();
  }

  const field = (k: keyof Form, label: string, props: Record<string, unknown> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ref-${k}`}>{label}</Label>
      <Input id={`ref-${k}`} value={f[k]} onChange={(e) => set(k, e.target.value as never)} {...props} />
    </div>
  );
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>{row ? "Edit referral" : "Add referral"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("employee_id", "Referring Employee ID")}
          {field("employee_name", "Referring Employee Name")}
          {field("employee_lob", "Referring Employee LOB")}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {field("candidate_name", "Candidate Name")}
          {field("candidate_phone", "Candidate Mobile", { inputMode: "tel", placeholder: "01XXXXXXXXX" })}
          {field("interview_date", "Interview Date", { type: "date" })}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="ref-status">Certification Status</Label>
            <select id="ref-status" value={f.status} onChange={(e) => set("status", e.target.value as ReferralStatus)} className={SELECT}>
              {REFERRAL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </div>
          {field("certification_date", "Certification Date", { type: "date", disabled: !certified })}
          {field("reward_amount", "Individual Reward (৳)", { inputMode: "numeric", placeholder: String(defaultReward), disabled: !certified })}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="ref-pay">Payment Status</Label>
            <select id="ref-pay" value={certified ? f.payment_status : "unpaid"} disabled={!certified} onChange={(e) => set("payment_status", e.target.value as "unpaid" | "paid")} className={SELECT}>
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ref-notes">Notes</Label>
            <Input id="ref-notes" value={f.notes} maxLength={1000} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Monthly bonus eligibility is worked out automatically from certified referrals in the same calendar month. Only certified referrals can be marked paid.</p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
