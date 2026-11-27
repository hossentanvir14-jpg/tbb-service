import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ensureIpAccess } from "@/lib/ip-access";

export const Route = createFileRoute("/accept-invite")({
  head: () => ({ meta: [{ title: "Accept invitation — PKG Service Portal" }, { name: "description", content: "Verify your Gmail and create your password to join the PKG Service Portal admin team." }, { property: "og:title", content: "Accept invitation — PKG Service Portal" }, { property: "og:description", content: "Join the PKG Service Portal admin team." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: AcceptInvite,
});

function AcceptInvite() {
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null); const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [show, setShow] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    // The invitation link signs the person in once their Gmail is verified; wait for that session.
    const done = (e: string | null | undefined) => { if (e) setEmail(e); };
    const { data } = supabase.auth.onAuthStateChange((_ev, s) => done(s?.user.email));
    void supabase.auth.getUser().then(({ data: u }) => { done(u.user?.email); setTimeout(() => setChecked(true), 1500); });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    if (password !== confirm) { setError("The two passwords don't match."); return; }
    setBusy(true);
    const r = await supabase.auth.updateUser({ password });
    if (r.error) { setBusy(false); setError(r.error.message); return; }
    await supabase.rpc("cms_accept_invite");
    if (email) window.localStorage.setItem("pkg-admin-email", email);
    // The account is activated, but entry still needs an allowed network.
    try { await ensureIpAccess("sign_in"); } catch (err) { setBusy(false); setEmail(null); setChecked(true); setError(err instanceof Error ? err.message : "Access denied"); return; }
    setBusy(false); await navigate({ to: "/admin", replace: true });
  }
  return <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12"><div className="w-full max-w-md">
    <Link to="/" className="text-sm font-medium text-primary">← PKG Service Portal</Link>
    <ShieldCheck className="mt-8 size-9 text-primary" />
    <h1 className="mt-4 text-3xl font-semibold">Accept your invitation</h1>
    {email ? <form onSubmit={submit} className="mt-8 space-y-4">
      <p className="text-sm text-muted-foreground">Your Gmail <b className="break-all text-foreground">{email}</b> is verified. Create your own password to activate your account.</p>
      {[["Create Password", password, setPassword], ["Confirm Password", confirm, setConfirm]].map(([label, v, set]) => <label key={label as string} className="block text-sm">{label as string}<span className="relative mt-1 block">
        <input type={show ? "text" : "password"} minLength={8} required autoComplete="new-password" className="w-full rounded-md border border-input bg-card py-2 pe-11 ps-3" value={v as string} onChange={(e) => (set as (s: string) => void)(e.target.value)} />
        <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow((s) => !s)} className="absolute inset-y-0 end-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
      </span></label>)}
      <Button className="w-full" disabled={busy}>{busy ? "Activating…" : "Activate my account"}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form> : <p className="mt-6 whitespace-pre-line text-muted-foreground">{error ? error : checked ? "This invitation link is invalid or has expired. Ask your Super Admin to resend the invitation." : "Checking your invitation…"}</p>}
  </div></main>;
}
