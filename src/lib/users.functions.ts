import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { allPermissions, roles } from "./access";

const roleSchema = z.enum(roles);
const permSchema = z.array(z.enum(allPermissions as [string, ...string[]])).max(30);
// Invitation links may only return to this portal's own addresses.
const originSchema = z.string().regex(/^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.lovable\.app|http:\/\/localhost:\d{2,5})$/);

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string };
async function caller(context: Ctx) {
  const [role, perms] = await Promise.all([context.supabase.rpc("cms_current_role"), context.supabase.rpc("cms_my_permissions")]);
  if (role.error || perms.error) throw new Error("Unable to check permissions");
  return { role: role.data as string | null, perms: perms.data ?? [] };
}
async function requirePerm(context: Ctx, perm: "users_access" | "manage_admins") {
  const c = await caller(context);
  if (!c.role || !(c.role === "super_admin" || c.perms.includes(perm))) throw new Error("Forbidden");
  return c;
}
async function admin() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }
async function allAuthUsers() {
  const a = await admin(); const out: import("@supabase/supabase-js").User[] = [];
  for (let page = 1; page < 50; page++) {
    const r = await a.auth.admin.listUsers({ page, perPage: 200 });
    if (r.error) throw new Error("Unable to load accounts");
    out.push(...r.data.users); if (r.data.users.length < 200) break;
  }
  return out;
}
async function manage(context: Ctx, args: { target: string; role: string | null; perms: string[] | null; status: string; name: string | null; event: string }) {
  const r = await context.supabase.rpc("cms_manage_user", { target: args.target, new_role: args.role as string, perms: args.perms as string[], new_status: args.status, full_name: args.name as string, event: args.event });
  if (r.error) throw new Error(r.error.message === "Forbidden" ? "You don't have permission to manage this account." : r.error.message);
}
async function setBan(userId: string, banned: boolean) {
  const r = await (await admin()).auth.admin.updateUserById(userId, { ban_duration: banned ? "876000h" : "none" });
  if (r.error) throw new Error("Unable to update sign-in access");
}

/** Signed-in person's own role and permissions. */
export const myAccess = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const c = await caller(context); return { ...c, userId: context.userId };
});

export const listAccessUsers = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requirePerm(context, "users_access");
  const a = await admin();
  const [users, profiles, rolesR, access, activity] = await Promise.all([
    allAuthUsers(), a.from("profiles").select("id,display_name,created_at"), a.from("user_roles").select("user_id,role"),
    a.from("cms_user_access").select("*"),
    a.from("cms_activity").select("*").like("action", "access_%").order("created_at", { ascending: false }).limit(200),
  ]);
  if (profiles.error || rolesR.error || access.error || activity.error) throw new Error("Unable to load accounts");
  const list = users.map(u => {
    const p = profiles.data.find(x => x.id === u.id); const r = rolesR.data.find(x => x.user_id === u.id); const ac = access.data.find(x => x.user_id === u.id);
    return {
      id: u.id, email: u.email ?? "", name: p?.display_name ?? "", role: (r?.role ?? null) as typeof roles[number] | null,
      status: (ac?.status ?? (r ? "active" : "none")) as "invited" | "active" | "deactivated" | "removed" | "none",
      permissions: ac?.permissions ?? null, lastLogin: u.last_sign_in_at ?? null, addedAt: ac?.invited_at ?? p?.created_at ?? u.created_at,
      confirmed: !!u.email_confirmed_at,
    };
  }).filter(u => u.status !== "removed");
  const names = Object.fromEntries(users.map(u => [u.id, profiles.data.find(p => p.id === u.id)?.display_name || u.email || "Account"]));
  return { users: list, activity: activity.data, names };
});

export const inviteUser = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().toLowerCase().email().max(254), role: roleSchema, permissions: permSchema, status: z.enum(["active", "deactivated"]), origin: originSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const c = await requirePerm(context, "manage_admins");
    if (data.role === "super_admin" && c.role !== "super_admin") throw new Error("Only Super Admins can grant Super Admin access.");
    const a = await admin();
    const existing = (await allAuthUsers()).find(u => u.email?.toLowerCase() === data.email);
    let userId: string; let invited = false;
    if (existing && existing.email_confirmed_at) {
      // Already owns a verified account here: grant access directly, they sign in with their own password.
      userId = existing.id;
      if (userId === context.userId) throw new Error("You cannot change your own access.");
    } else {
      const r = await a.auth.admin.inviteUserByEmail(data.email, { data: { display_name: data.name, invited_role: data.role }, redirectTo: `${data.origin}/accept-invite` });
      if (r.error || !r.data.user) throw new Error(r.error?.message ?? "Invitation could not be sent");
      userId = r.data.user.id; invited = true;
    }
    await manage(context, { target: userId, role: data.role, perms: data.permissions, status: invited ? "invited" : data.status, name: data.name, event: invited ? "invite" : "grant" });
    await setBan(userId, !invited && data.status === "deactivated");
    return { invited };
  });

export const resendInvite = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), origin: originSchema }).parse(d))
  .handler(async ({ data, context }) => {
    await requirePerm(context, "manage_admins");
    const a = await admin();
    const u = await a.auth.admin.getUserById(data.userId);
    if (u.error || !u.data.user?.email) throw new Error("Account not found");
    if (u.data.user.email_confirmed_at) throw new Error("This person has already accepted. They can sign in with their Gmail and password.");
    const acc = await a.from("cms_user_access").select("permissions").eq("user_id", data.userId).maybeSingle();
    const role = await a.from("user_roles").select("role").eq("user_id", data.userId).maybeSingle();
    // Re-run the permission check in SQL before sending anything.
    await manage(context, { target: data.userId, role: role.data?.role ?? "viewer", perms: acc.data?.permissions ?? null, status: "invited", name: null, event: "resend" });
    const r = await a.auth.admin.inviteUserByEmail(u.data.user.email, { redirectTo: `${data.origin}/accept-invite` });
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });

export const updateAccessUser = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), name: z.string().trim().max(120).nullable(), role: roleSchema.nullable(), permissions: permSchema.nullable(), status: z.enum(["invited", "active", "deactivated", "removed"]), event: z.enum(["update", "activate", "deactivate", "revoke", "remove"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await requirePerm(context, "manage_admins");
    await manage(context, { target: data.userId, role: data.role, perms: data.permissions, status: data.status, name: data.name, event: data.event });
    // Deactivated and removed accounts also cannot sign in at all.
    await setBan(data.userId, data.status === "deactivated" || data.status === "removed");
    return { ok: true };
  });
