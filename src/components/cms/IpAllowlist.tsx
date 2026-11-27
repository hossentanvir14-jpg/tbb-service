import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Globe, Pencil, Plus, ShieldCheck, Timer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { blockIpTemporarily, deleteIpEntry, ipAllowlistData, saveIpEntry, setIpRestriction, toggleIpEntry } from "@/lib/ip-allowlist.functions";
import { displayNetwork, entryActive, entryStatus, ipMatches, parseIpEntry, type EntryStatus } from "@/lib/ip-allowlist";
import { cn } from "@/lib/utils";

type Data = Awaited<ReturnType<typeof ipAllowlistData>>;
type Entry = Data["entries"][number];
const field = "mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm";
const day = (s: string) => new Date(s).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const when = (s: string) => new Date(s).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const STATUS: Record<EntryStatus, { text: string; cls: string }> = {
  allowed: { text: "Active / Allowed", cls: "bg-primary-soft text-primary" },
  blocked: { text: "Permanently Blocked", cls: "bg-destructive/15 text-destructive" },
  temporary: { text: "Temporarily Blocked", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  expired: { text: "Temporary Block Expired · Allowed", cls: "bg-primary-soft text-primary" },
};
const DURATIONS = [[1, "1 minute"], [5, "5 minutes"], [15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [180, "3 hours"], [720, "12 hours"], [1440, "1 day"], [10080, "7 days"]] as const;

export function IpAllowlist({ allowed }: { allowed: boolean }) {
  const dataFn = useServerFn(ipAllowlistData);
  const q = useQuery({ queryKey: ["cms", "ip-allowlist"], queryFn: () => dataFn(), enabled: allowed, retry: false, refetchInterval: 30_000 });
  const qc = useQueryClient();
  const restrictionFn = useServerFn(setIpRestriction);
  const toggleFn = useServerFn(toggleIpEntry);
  const tempFn = useServerFn(blockIpTemporarily);
  const [tempFor, setTempFor] = useState<Entry | null>(null);
  const [minutes, setMinutes] = useState(15);
  // Re-read the real status every 15 s so temporary blocks show as ended without a reload.
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 15_000); return () => clearInterval(t); }, []);
  const deleteFn = useServerFn(deleteIpEntry);
  const [editing, setEditing] = useState<{ id: string | null; network: string; label: string } | null>(null);
  const [removing, setRemoving] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  if (!allowed) return <p>Only Super Admins can open the IP Allowlist.</p>;
  if (q.isLoading) return <p className="text-muted-foreground">Loading IP Allowlist…</p>;
  if (q.error || !q.data) return <p className="text-destructive">{q.error?.message ?? "Unable to load the IP Allowlist"}</p>;
  const d = q.data;
  // Status is judged against the server clock so a wrong device clock cannot misreport it.
  const now = Date.now() + (d.serverNow - (q.dataUpdatedAt || Date.now()));
  const enabledCount = d.entries.filter((e) => entryActive(e, now)).length;
  const myMatch = d.myIp ? d.entries.find((e) => ipMatches(d.myIp!, e.network)) : undefined;

  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    try { await work(); toast.success(done); await qc.invalidateQueries({ queryKey: ["cms", "ip-allowlist"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Action failed"); }
    finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><ShieldCheck className="size-5" /></span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">IP Allowlist</h2>
            <p className="mt-0.5 font-medium">Restrict sign-in by IP address</p>
          </div>
        </div>
        <label className="flex items-center gap-3">
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", d.restrictionOn ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{d.restrictionOn ? "ON" : "OFF"}</span>
          <Switch aria-label="Restrict sign-in by IP address" checked={d.restrictionOn} disabled={busy}
            onCheckedChange={(v) => { if (v && !confirm("Turn on IP restriction? Accounts outside the enabled IP addresses will be signed out and blocked.")) return; void run(() => restrictionFn({ data: { enabled: v } }), v ? "IP restriction turned ON" : "IP restriction turned OFF"); }} />
        </label>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">When ON, people can sign in and use the admin area only from the enabled IP addresses below — even with the right password. Blocked addresses are kept; temporary blocks end on their own. When OFF, IP addresses are not checked and nothing in the list is changed.</p>
      <p className="mt-3 flex items-start gap-2 rounded-lg border border-primary/25 bg-primary-soft/60 px-3 py-2.5 text-sm"><Crown className="mt-0.5 size-4 shrink-0 text-primary" /><span>The Owner account is excluded from the IP allowlist and can sign in from any IP address.{d.ownerEmail && <> Owner: <b className="break-all">{d.ownerEmail}</b></>}</span></p>
    </section>

    <div className="grid grid-cols-3 gap-3">
      {([["Total IP Addresses", d.entries.length], ["Allowed", enabledCount], ["Blocked", d.entries.length - enabledCount]] as const).map(([l, n]) =>
        <article key={l} className="rounded-md border border-border bg-card p-4"><p className="text-xs text-muted-foreground sm:text-sm">{l}</p><p className="mt-1 text-2xl font-semibold text-primary">{n}</p></article>)}
    </div>

    <section className="rounded-xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2"><Globe className="size-4 shrink-0 text-primary" /><span>Your current IP: <b className="break-all">{d.myIp ?? "Not detected"}</b>{d.myIp && <span className="text-muted-foreground"> · {myMatch ? `${STATUS[entryStatus(myMatch, now)].text} (${myMatch.label})` : "not on the list"}</span>}</span></p>
        <Button size="sm" variant="outline" disabled={!d.myIp || !!myMatch} onClick={() => setEditing({ id: null, network: d.myIp ?? "", label: "" })}>Add My Current IP</Button>
      </div>
      {!d.myIp && <p className="mt-2 text-xs text-muted-foreground">The IP address can only be detected on the published portal. Without it, non-Owner accounts are blocked while the restriction is ON.</p>}
    </section>

    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground"><b className="text-foreground">{d.entries.length}</b> IP addresses · <b className="text-foreground">{enabledCount}</b> allowed</p>
        <Button onClick={() => setEditing({ id: null, network: "", label: "" })}><Plus />Add IP</Button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Allowed IP Addresses</th><th className="p-3">Label</th><th className="p-3">Status</th><th className="p-3">Added</th><th className="p-3">Updated</th><th className="p-3 text-right">Action</th></tr></thead>
          <tbody>
            {d.entries.map((e) => { const st = entryStatus(e, now); const on = entryActive(e, now); return <tr key={e.id} className={cn("border-b border-border last:border-0", !on && "text-muted-foreground")}>
              <td className="p-3 font-mono">{displayNetwork(e.network)}</td>
              <td className="p-3 font-medium">{e.label}</td>
              <td className="p-3"><span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", STATUS[st].cls)}>{STATUS[st].text}</span>{st === "temporary" && e.blocked_until && <span className="mt-1 block whitespace-nowrap text-xs">until {when(e.blocked_until)}</span>}</td>
              <td className="whitespace-nowrap p-3">{day(e.created_at)}</td>
              <td className="whitespace-nowrap p-3">{day(e.updated_at)}</td>
              <td className="p-3"><div className="flex items-center justify-end gap-1">
                <Switch aria-label={`${on ? "Block" : "Unblock"} ${e.label}`} checked={on} disabled={busy} onCheckedChange={(v) => void run(() => toggleFn({ data: { id: e.id, enabled: v } }), v ? "IP unblocked — access restored" : "IP blocked permanently")} />
                <Button size="icon" variant="ghost" title="Block temporarily" aria-label={`Block ${e.label} temporarily`} disabled={busy} onClick={() => setTempFor(e)}><Timer /></Button>
                <Button size="icon" variant="ghost" title="Edit" aria-label={`Edit ${e.label}`} onClick={() => setEditing({ id: e.id, network: displayNetwork(e.network), label: e.label })}><Pencil /></Button>
                <Button size="icon" variant="ghost" title="Delete" aria-label={`Delete ${e.label}`} className="text-destructive hover:text-destructive" onClick={() => setRemoving(e)}><Trash2 /></Button>
              </div></td>
            </tr>; })}
          </tbody>
        </table>
        {!d.entries.length && <p className="p-5 text-center text-muted-foreground">No IP addresses yet. Add your office IP before turning the restriction ON.</p>}
      </div>
    </section>

    <section>
      <h3 className="mb-3 font-semibold">Access &amp; audit log</h3>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Time</th><th className="p-3">Result</th><th className="p-3">IP address</th><th className="p-3">Account</th><th className="p-3">Detail</th></tr></thead>
          <tbody>{d.logs.map((l) => <tr key={l.id} className="border-b border-border last:border-0">
            <td className="whitespace-nowrap p-3">{new Date(l.created_at).toLocaleString()}</td>
            <td className="p-3"><span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", l.outcome === "blocked" ? "bg-destructive/15 text-destructive" : l.kind === "admin" ? "bg-muted text-foreground" : "bg-primary-soft text-primary")}>{l.kind === "admin" ? l.outcome.replace("_", " ") : l.outcome}</span></td>
            <td className="p-3 font-mono">{l.ip ?? "—"}</td>
            <td className="max-w-48 break-all p-3">{l.email ?? l.user_id ?? "—"}</td>
            <td className="p-3">{l.detail}</td>
          </tr>)}</tbody>
        </table>
        {!d.logs.length && <p className="p-5 text-center text-muted-foreground">No access attempts recorded yet.</p>}
      </div>
    </section>

    {editing && <EntryDialog initial={editing} onClose={() => setEditing(null)} />}
    <Dialog open={!!tempFor} onOpenChange={(o) => { if (!o) setTempFor(null); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Block temporarily</DialogTitle>
          <DialogDescription>{tempFor && <><b>{displayNetwork(tempFor.network)}</b> ({tempFor.label}) is refused straight away and let back in automatically when the time ends.</>}</DialogDescription></DialogHeader>
        <label className="block text-sm font-medium">Block for
          <select className={field} value={minutes} onChange={(ev) => setMinutes(Number(ev.target.value))}>
            {DURATIONS.map(([m, l]) => <option key={m} value={m}>{l}</option>)}
          </select>
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={() => setTempFor(null)}>Cancel</Button>
          <Button disabled={busy} onClick={() => { const t = tempFor; setTempFor(null); if (t) void run(() => tempFn({ data: { id: t.id, minutes } }), "IP blocked temporarily"); }}>Block</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <AlertDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Delete this IP address permanently?</AlertDialogTitle>
          <AlertDialogDescription>{removing && <><b>{displayNetwork(removing.network)}</b> ({removing.label}) will be removed and can no longer be used to sign in. Other IP addresses are not affected.</>}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { const r = removing; setRemoving(null); if (r) void run(() => deleteFn({ data: { id: r.id } }), "IP address deleted"); }}>Delete</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}

function EntryDialog({ initial, onClose }: { initial: { id: string | null; network: string; label: string }; onClose: () => void }) {
  const saveFn = useServerFn(saveIpEntry);
  const qc = useQueryClient();
  const [network, setNetwork] = useState(initial.network);
  const [label, setLabel] = useState(initial.label);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    const parsed = parseIpEntry(network);
    if (!parsed.ok) { setError(parsed.error); return; }
    if (!label.trim()) { setError("Label is required"); return; }
    setBusy(true);
    try {
      await saveFn({ data: { id: initial.id, network: parsed.network, label: label.trim() } });
      await qc.invalidateQueries({ queryKey: ["cms", "ip-allowlist"] });
      toast.success(initial.id ? "IP address updated" : "IP address added");
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save"); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>{initial.id ? "Edit IP address" : "Add IP address"}</DialogTitle>
        <DialogDescription>A single IPv4 or IPv6 address, or a network range in CIDR form such as 103.219.162.0/24.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm">IP Address<input required autoFocus className={cn(field, "font-mono")} placeholder="103.219.162.242" value={network} onChange={(e) => setNetwork(e.target.value)} /></label>
        <label className="block text-sm">Label / Name<input required maxLength={80} className={field} placeholder="PKG OFFICE" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
