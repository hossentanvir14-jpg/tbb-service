import { forbiddenHtml, ownerPassHtml, OWNER_PASS_COOKIE, OWNER_PASS_HOURS, OWNER_PASS_MAX_FAILURES, OWNER_PASS_PATH, readCookie, signOwnerPass, verifyOwnerPass } from "./site-gate";
import { normalizeClientIp } from "./ip-allowlist";

type Verdict = { allowed: boolean; reason: string; owner_id: string | null; owner_failures: number };
const cache = new Map<string, { v: Verdict; until: number }>();
const CACHE_MS = 20_000;

async function check(ip: string | null, fresh = false): Promise<Verdict | null> {
  const k = ip ?? "-";
  const hit = cache.get(k);
  if (!fresh && hit && hit.until > Date.now()) return hit.v;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const r = await supabaseAdmin.rpc("ip_gate_check", { _ip: ip as string });
  if (r.error || !r.data) return null;
  const v = r.data as unknown as Verdict;
  if (cache.size > 5000) cache.clear();
  cache.set(k, { v, until: Date.now() + CACHE_MS });
  return v;
}

const noStore = { "cache-control": "no-store, private", "x-robots-tag": "noindex", "content-type": "text/html; charset=utf-8" };
const forbidden = () => new Response(forbiddenHtml(), { status: 403, headers: noStore });

async function log(ip: string | null, outcome: string, user: string | null, email: string, detail: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.rpc("ip_gate_log", { _ip: ip as string, _outcome: outcome, _user: user as string, _email: email, _detail: detail });
}

/** Owner pass form: checks the Owner's real password with the sign-in service, then sets a signed cookie. */
async function ownerPass(request: Request, ip: string | null, v: Verdict, secret: string): Promise<Response> {
  if (request.method === "GET") return new Response(ownerPassHtml(), { status: 403, headers: noStore });
  if (request.method !== "POST") return forbidden();
  const fresh = (await check(ip, true)) ?? v;
  if (fresh.owner_failures >= OWNER_PASS_MAX_FAILURES) {
    return new Response(ownerPassHtml("Too many attempts. Try again in 15 minutes."), { status: 403, headers: noStore });
  }
  const form = await request.formData().catch(() => null);
  const email = String(form?.get("email") ?? "").trim().slice(0, 254);
  const password = String(form?.get("password") ?? "").slice(0, 200);
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  let userId: string | null = null;
  if (url && key && email && password) {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as { access_token?: string; user?: { id?: string } } | null) : null;
    userId = data?.user?.id ?? null;
    // Only the password check was needed: end that sign-in session straight away.
    if (data?.access_token) {
      await fetch(`${url}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${data.access_token}` } }).catch(() => undefined);
    }
  }
  if (!userId || !fresh.owner_id || userId !== fresh.owner_id) {
    await log(ip, "failed", userId, email, "Owner pass refused");
    cache.delete(ip ?? "-");
    return new Response(ownerPassHtml("Not allowed."), { status: 403, headers: noStore });
  }
  await log(ip, "granted", userId, email, `Owner pass issued for ${OWNER_PASS_HOURS} hours`);
  const value = await signOwnerPass(secret, userId, Date.now());
  return new Response(null, {
    status: 303,
    headers: {
      location: "/",
      "cache-control": "no-store",
      "set-cookie": `${OWNER_PASS_COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${OWNER_PASS_HOURS * 3600}; HttpOnly; Secure; SameSite=Lax`,
    },
  });
}

/**
 * Runs before every page, server function and server route. Returns a Response to stop the
 * request (403 / Owner pass form) or null to let it continue. Fails closed when restricted.
 */
export async function siteGate(request: Request): Promise<Response | null> {
  const ip = normalizeClientIp(request.headers.get("cf-connecting-ip"));
  const v = await check(ip);
  if (!v) return forbidden(); // the check itself failed: deny
  if (v.allowed) return null;
  const secret = process.env["SITE_GATE_SECRET"] ?? "";
  if (await verifyOwnerPass(secret, readCookie(request.headers.get("cookie"), OWNER_PASS_COOKIE), v.owner_id, Date.now())) return null;
  if (new URL(request.url).pathname === OWNER_PASS_PATH && secret) return ownerPass(request, ip, v, secret);
  return forbidden();
}
