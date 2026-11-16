import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MailPlus, RefreshCw, ShieldCheck, UserCog, UserMinus, UserX, UserCheck, Ban } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inviteUser, listAccessUsers, resendInvite, updateAccessUser } from "@/lib/users.functions";
import { canManage, permissions, roleDefaults, roleLabels, roleSummaries, roles, type AccessRole } from "@/lib/access";
import { cn } from "@/lib/utils";

type Me = { role: AccessRole | null; perms: string[]; userId: string };
type Account = Awaited<ReturnType<typeof listAccessUsers>>["users"][number];
const tabs = ["Overview", "Add New User", "All Users", "Role Management", "Permission Management", "Pending Invitations", "Access History"] as const;
type Tab = typeof tabs[number];
const statusLabel: Record<string, string> = { invited: "Invitation pending", active: "Active", deactivated: "Deactivated", none: "No access", removed: "Removed" };
const field = "mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm";
const date = (s: string | null) => (s ? new Date(s).toLocaleString() : "Never");

export function UsersAccess({ me }: { me: Me }) {
  const listFn = useServerFn(listAccessUsers);
  const allowed = me.role === "super_admin" || me.perms.includes("users_access");
  const q = useQuery({ queryKey: ["cms", "access-users"], queryFn: () => listFn(), enabled: allowed, retry: false });
  const [tab, setTab] = useState<Tab>("Overview");
  const [editing, setEditing] = useState<Account | null>(null);
  if (!allowed) return <p>Only authorized Super Admins can open Users &amp; Access.</p>;
  const users = q.data?.users ?? [];
  const canInvite = me.role === "super_admin" || me.perms.includes("manage_admins");
  return <div>
    <div role="tablist" aria-label="Users and access sections" className="mb-6 flex flex-wrap gap-1 border-b border-border pb-3">
      {tabs.map((t) => <Button key={t} role="tab" aria-selected={tab === t} size="sm" variant={tab === t ? "default" : "ghost"} onClick={() => setTab(t)}>{t}</Button>)}
    </div>
    {q.error && <p className="mb-4 text-destructive">{q.error.message}</p>}
    {q.isLoading && <p className="text-muted-foreground">Loading accounts…</p>}
    {tab === "Overview" && <Overview users={users} onAdd={canInvite ? () => setTab("Add New User") : undefined} />}
    {tab === "Add New User" && (canInvite ? <AddUser me={me} onDone={() => setTab("Pending Invitations")} /> : <p>You need “Manage Admin Accounts” to add people.</p>)}
    {tab === "All Users" && <UserTable me={me} users={users} onEdit={setEditing} />}
    {tab === "Role Management" && <RoleManagement me={me} users={users} />}
    {tab === "Permission Management" && <PermissionManagement me={me} users={users} onEdit={setEditing} />}
    {tab === "Pending Invitations" && <Pending me={me} users={users.filter((u) => u.status === "invited")} />}
    {tab === "Access History" && <History entries={q.data?.activity ?? []} names={q.data?.names ?? {}} />}
    {editing && <EditUser me={me} user={editing} onClose={() => setEditing(null)} />}
  </div>;
}

function useRefresh() { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ["cms"] }); }

function Overview({ users, onAdd }: { users: Account[]; onAdd?: (() => void) | undefined }) {
  const count = (f: (u: Account) => boolean) => users.filter(f).length;
  const withAccess = (r: AccessRole) => count((u) => u.role === r && u.status !== "invited");
  const cards: [string, number][] = [
    ["Total Registered Users", users.length], ["Total Super Admins", withAccess("super_admin")], ["Total Admins", withAccess("content_admin")],
    ["Total Editors", withAccess("editor")], ["Total Viewers", withAccess("viewer")], ["Pending Invitations", count((u) => u.status === "invited")],
    ["Active Accounts", count((u) => u.status === "active" && !!u.role)], ["Deactivated Accounts", count((u) => u.status === "deactivated")],
  ];
  return <div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([l, n]) => <article key={l} className="rounded-md border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{l}</p><p className="mt-2 text-3xl font-semibold text-primary">{n}</p></article>)}</div>
    {onAdd && <Button className="mt-6" onClick={onAdd}><MailPlus />Add New User</Button>}
  </div>;
}

function PermissionBoxes({ value, onChange, disabled, limit }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean | undefined; limit?: string[] | undefined }) {
  return <fieldset disabled={disabled} className="grid gap-2 sm:grid-cols-2">
    {permissions.map(([key, label, hint]) => {
      const blocked = limit ? !limit.includes(key) : false;
      return <label key={key} className={cn("flex gap-2 rounded-md border border-border bg-card p-2.5 text-sm", (disabled || blocked) && "opacity-60")}>
        <input type="checkbox" className="mt-0.5 size-4 accent-primary" disabled={blocked} checked={value.includes(key)} onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((p) => p !== key))} />
        <span><span className="font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
      </label>;
    })}
  </fieldset>;
}

function RolePicker({ me, value, onChange, id }: { me: Me; value: AccessRole; onChange: (r: AccessRole) => void; id?: string }) {
  return <select id={id} className={field} value={value} onChange={(e) => onChange(e.target.value as AccessRole)}>
    {roles.map((r) => <option key={r} value={r} disabled={r === "super_admin" && me.role !== "super_admin"}>{roleLabels[r]}</option>)}
  </select>;
}

function AddUser({ me, onDone }: { me: Me; onDone: () => void }) {
  const inviteFn = useServerFn(inviteUser); const refresh = useRefresh();
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [role, setRole] = useState<AccessRole>("content_admin");
  const [perms, setPerms] = useState<string[]>(roleDefaults.content_admin); const [status, setStatus] = useState<"active" | "deactivated">("active");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setDone("");
    try {
      const r = await inviteFn({ data: { name, email, role, permissions: role === "super_admin" ? [] : perms, status, origin: window.location.origin } });
      await refresh();
      const msg = r.invited ? `Invitation sent to ${email}. They open the email, verify their Gmail and create their own password.` : `${email} already has an account here, so access was granted straight away. They sign in with their own password.`;
      setDone(msg); toast.success(r.invited ? "Invitation sent" : "Access granted"); setName(""); setEmail("");
      if (r.invited) setTimeout(onDone, 1200);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Invitation failed"); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="max-w-3xl space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm">Full Name<input required maxLength={120} className={field} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block text-sm">Gmail / Email Address<input required type="email" autoComplete="off" className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" /></label>
      <label className="block text-sm">Role<RolePicker me={me} value={role} onChange={(r) => { setRole(r); setPerms(roleDefaults[r]); }} /></label>
      <label className="block text-sm">Account Status<select className={field} value={status} onChange={(e) => setStatus(e.target.value as "active" | "deactivated")}><option value="active">Active</option><option value="deactivated">Deactivated</option></select><span className="mt-1 block text-xs text-muted-foreground">New Gmail addresses stay “Invitation pending” until they accept.</span></label>
    </div>
    <p className="rounded-md border border-primary/25 bg-primary-soft/60 p-3 text-sm">{roleSummaries[role]}</p>
    <div><h3 className="mb-2 font-semibold">Permission Settings</h3>
      {role === "super_admin" ? <p className="text-sm text-muted-foreground">Super Admins always have every permission.</p> : <PermissionBoxes value={perms} onChange={setPerms} limit={me.role === "super_admin" ? undefined : me.perms} />}
    </div>
    <Button type="submit" disabled={busy}><MailPlus />{busy ? "Sending…" : "Send Invitation"}</Button>
    {done && <p role="status" className="text-sm text-primary">{done}</p>}
  </form>;
}

function Confirm({ open, title, body, action, danger, onConfirm, onClose }: { open: boolean; title: string; body: ReactNode; action: string; danger?: boolean; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return <Dialog open={open} onOpenChange={(o) => !o && onClose()}><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{body}</DialogDescription></DialogHeader>
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={danger ? "destructive" : "default"} disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } catch (e) { toast.error(e instanceof Error ? e.message : "Action failed"); } finally { setBusy(false); } }}>{busy ? "Please wait…" : action}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

type Act = { user: Account; kind: "deactivate" | "activate" | "revoke" | "remove" };
function useActions() {
  const updateFn = useServerFn(updateAccessUser); const refresh = useRefresh();
  return async ({ user, kind }: Act) => {
    const status = kind === "deactivate" ? "deactivated" : kind === "remove" ? "removed" : kind === "activate" ? (user.confirmed ? "active" : "invited") : "active";
    await updateFn({ data: { userId: user.id, name: null, role: kind === "revoke" || kind === "remove" ? null : user.role, permissions: kind === "revoke" ? null : user.permissions, status, event: kind } });
    await refresh(); toast.success({ deactivate: "Account deactivated", activate: "Account activated", revoke: "Admin access revoked", remove: "User removed" }[kind]);
  };
}
const actText: Record<Act["kind"], [string, string, boolean]> = {
  deactivate: ["Deactivate this account?", "They will be signed out of admin tools and cannot sign in until you activate the account again.", true],
  activate: ["Activate this account?", "They can sign in again with their own Gmail and password, with the same role and permissions.", false],
  revoke: ["Revoke admin access?", "They keep their sign-in but lose every admin role and permission. You can grant access again later.", true],
  remove: ["Remove this user?", "They lose all access and can no longer sign in. Their past content changes stay in history.", true],
};

function UserTable({ me, users, onEdit }: { me: Me; users: Account[]; onEdit: (u: Account) => void }) {
  const run = useActions(); const [act, setAct] = useState<Act | null>(null);
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[56rem] text-left text-sm">
      <thead><tr className="border-b border-border">{["Full Name", "Gmail Address", "Role", "Status", "Permissions", "Last Login", "Date Added", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
      <tbody>{users.map((u) => {
        const ok = canManage(me, { id: u.id, role: u.role });
        const perms = u.role === "super_admin" ? "All" : `${(u.permissions ?? (u.role ? roleDefaults[u.role] : [])).length} of ${permissions.length}`;
        return <tr key={u.id} className="border-b border-border align-top">
          <td className="p-3 font-medium">{u.name || "—"}{u.id === me.userId && <span className="ms-1 text-xs text-muted-foreground">(you)</span>}</td>
          <td className="break-all p-3">{u.email}</td><td className="p-3">{u.role ? roleLabels[u.role] : "No access"}</td>
          <td className="p-3"><span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", u.status === "active" && u.role ? "bg-primary-soft text-primary" : u.status === "invited" ? "bg-muted" : "bg-destructive/10 text-destructive")}>{u.status === "active" && !u.role ? "No access" : statusLabel[u.status]}</span></td>
          <td className="p-3">{perms}</td><td className="p-3">{date(u.lastLogin)}</td><td className="p-3">{date(u.addedAt)}</td>
          <td className="p-3">{ok && <div className="flex flex-wrap gap-1">
            <Button size="sm" variant="outline" onClick={() => onEdit(u)}><UserCog />Edit</Button>
            {u.status === "deactivated" ? <Button size="sm" variant="outline" onClick={() => setAct({ user: u, kind: "activate" })}><UserCheck />Activate</Button> : <Button size="sm" variant="outline" onClick={() => setAct({ user: u, kind: "deactivate" })}><Ban />Deactivate</Button>}
            {u.role && <Button size="sm" variant="outline" onClick={() => setAct({ user: u, kind: "revoke" })}><UserMinus />Revoke access</Button>}
            <Button size="sm" variant="destructive" onClick={() => setAct({ user: u, kind: "remove" })}><UserX />Remove</Button>
          </div>}</td>
        </tr>;
      })}</tbody>
    </table>
    {act && <Confirm open title={actText[act.kind][0]} body={<><b>{act.user.name || act.user.email}</b> — {actText[act.kind][1]}</>} action={act.kind[0]!.toUpperCase() + act.kind.slice(1)} danger={actText[act.kind][2]} onConfirm={() => run(act)} onClose={() => setAct(null)} />}
  </div>;
}

function EditUser({ me, user, onClose }: { me: Me; user: Account; onClose: () => void }) {
  const updateFn = useServerFn(updateAccessUser); const refresh = useRefresh();
  const [name, setName] = useState(user.name); const [role, setRole] = useState<AccessRole>(user.role ?? "viewer");
  const [perms, setPerms] = useState<string[]>(user.permissions ?? roleDefaults[user.role ?? "viewer"]); const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await updateFn({ data: { userId: user.id, name, role, permissions: role === "super_admin" ? null : perms, status: user.status === "none" || user.status === "removed" ? "active" : user.status, event: "update" } });
      await refresh(); toast.success("Access updated"); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Update failed"); } finally { setBusy(false); setConfirm(false); }
  }
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
    <DialogHeader><DialogTitle>Edit {user.name || user.email}</DialogTitle><DialogDescription>{user.email}</DialogDescription></DialogHeader>
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm">Full Name<input className={field} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block text-sm">Role<RolePicker me={me} value={role} onChange={(r) => { setRole(r); setPerms(roleDefaults[r]); }} /></label></div>
      <p className="text-sm text-muted-foreground">{roleSummaries[role]}</p>
      {role === "super_admin" ? <p className="text-sm">Super Admins always have every permission.</p> : <PermissionBoxes value={perms} onChange={setPerms} limit={me.role === "super_admin" ? undefined : me.perms} />}
    </div>
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => (role !== user.role ? setConfirm(true) : void save())}><ShieldCheck />Save access</Button></DialogFooter>
    {confirm && <Confirm open title="Change this person's role?" body={<>From <b>{user.role ? roleLabels[user.role] : "No access"}</b> to <b>{roleLabels[role]}</b>. It takes effect immediately.</>} action="Change role" onConfirm={save} onClose={() => setConfirm(false)} />}
  </DialogContent></Dialog>;
}

function RoleManagement({ me, users }: { me: Me; users: Account[] }) {
  const updateFn = useServerFn(updateAccessUser); const refresh = useRefresh();
  const [pending, setPending] = useState<{ user: Account; role: AccessRole } | null>(null);
  return <div className="space-y-6">
    <div className="grid gap-4 md:grid-cols-2">{roles.map((r) => <article key={r} className="rounded-md border border-border bg-card p-4"><h3 className="font-semibold">{roleLabels[r]} <span className="text-sm font-normal text-muted-foreground">· {users.filter((u) => u.role === r).length}</span></h3><p className="mt-1 text-sm text-muted-foreground">{roleSummaries[r]}</p></article>)}</div>
    <div className="space-y-2">{users.map((u) => <div key={u.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3 text-sm">
      <span className="min-w-48 flex-1"><b>{u.name || u.email}</b><span className="block text-xs text-muted-foreground">{u.email}</span></span>
      <select aria-label={`Role for ${u.email}`} disabled={!canManage(me, { id: u.id, role: u.role })} className="rounded-md border border-input bg-background p-2" value={u.role ?? ""} onChange={(e) => e.target.value && setPending({ user: u, role: e.target.value as AccessRole })}>
        {!u.role && <option value="">No access</option>}{roles.map((r) => <option key={r} value={r} disabled={r === "super_admin" && me.role !== "super_admin"}>{roleLabels[r]}</option>)}
      </select>
    </div>)}</div>
    {pending && <Confirm open title="Change role?" body={<><b>{pending.user.name || pending.user.email}</b> becomes <b>{roleLabels[pending.role]}</b> with that role's standard permissions.</>} action="Change role"
      onConfirm={async () => { await updateFn({ data: { userId: pending.user.id, name: null, role: pending.role, permissions: pending.role === "super_admin" ? null : roleDefaults[pending.role], status: pending.user.status === "none" ? "active" : pending.user.status, event: "update" } }); await refresh(); toast.success("Role changed"); }} onClose={() => setPending(null)} />}
  </div>;
}

function PermissionManagement({ me, users, onEdit }: { me: Me; users: Account[]; onEdit: (u: Account) => void }) {
  const list = users.filter((u) => u.role && u.role !== "super_admin");
  return <div className="space-y-3">
    <p className="text-sm text-muted-foreground">Super Admins always have every permission. Choose a person to grant or revoke individual permissions.</p>
    {list.length === 0 && <p>No Admin, Editor or Viewer accounts yet.</p>}
    {list.map((u) => { const p = u.permissions ?? roleDefaults[u.role!]; return <article key={u.id} className="rounded-md border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{u.name || u.email}</h3><p className="text-xs text-muted-foreground">{roleLabels[u.role!]} · {u.email}</p></div>
        {canManage(me, { id: u.id, role: u.role }) && <Button size="sm" variant="outline" onClick={() => onEdit(u)}><UserCog />Change permissions</Button>}</div>
      <p className="mt-2 text-sm">{permissions.filter(([k]) => p.includes(k)).map(([, l]) => l).join(" · ") || "No permissions"}</p>
    </article>; })}
  </div>;
}

function Pending({ me, users }: { me: Me; users: Account[] }) {
  const resendFn = useServerFn(resendInvite); const run = useActions(); const [cancel, setCancel] = useState<Account | null>(null); const [busy, setBusy] = useState("");
  if (!users.length) return <p className="text-muted-foreground">No pending invitations.</p>;
  return <div className="space-y-2">{users.map((u) => <div key={u.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3 text-sm">
    <span className="min-w-48 flex-1"><b>{u.name || u.email}</b><span className="block text-xs text-muted-foreground">{u.email} · {u.role ? roleLabels[u.role] : ""} · invited {date(u.addedAt)}</span></span>
    {canManage(me, { id: u.id, role: u.role }) && <><Button size="sm" variant="outline" disabled={busy === u.id} onClick={async () => { setBusy(u.id); try { await resendFn({ data: { userId: u.id, origin: window.location.origin } }); toast.success(`Invitation sent again to ${u.email}`); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not resend"); } finally { setBusy(""); } }}><RefreshCw />Resend invitation</Button>
      <Button size="sm" variant="destructive" onClick={() => setCancel(u)}>Cancel invitation</Button></>}
  </div>)}
    {cancel && <Confirm open danger title="Cancel this invitation?" body={<>The link sent to <b>{cancel.email}</b> will no longer give any access.</>} action="Cancel invitation" onConfirm={() => run({ user: cancel, kind: "remove" })} onClose={() => setCancel(null)} />}
  </div>;
}

type Entry = { id: string; created_at: string; action: string; actor_id: string | null; detail: string };
function History({ entries, names }: { entries: Entry[]; names: Record<string, string> }) {
  const rows = useMemo(() => entries.map((e) => { let d: { user?: string; role?: string | null; status?: string } = {}; try { d = JSON.parse(e.detail); } catch { /* older entries */ } return { ...e, d }; }), [entries]);
  const label: Record<string, string> = { access_invite: "Invited", access_resend: "Invitation resent", access_grant: "Access granted", access_update: "Access changed", access_activate: "Activated", access_deactivate: "Deactivated", access_revoke: "Access revoked", access_remove: "Removed", access_invite_accepted: "Accepted invitation", access_change: "Access changed" };
  if (!rows.length) return <p className="text-muted-foreground">No access changes yet.</p>;
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border">{["Time", "Change", "Account", "Role / status", "By"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-border"><td className="p-3">{date(r.created_at)}</td><td className="p-3">{label[r.action] ?? r.action}</td><td className="break-all p-3">{(r.d.user && names[r.d.user]) || "—"}</td><td className="p-3">{r.d.role ? roleLabels[r.d.role as AccessRole] ?? r.d.role : r.d.status ? "No access" : ""}{r.d.status ? ` · ${statusLabel[r.d.status] ?? r.d.status}` : ""}</td><td className="break-all p-3">{(r.actor_id && names[r.actor_id]) || "—"}</td></tr>)}</tbody></table></div>;
}
