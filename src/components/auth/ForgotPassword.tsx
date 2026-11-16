import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MAX_CODE_ATTEMPTS, RESEND_COOLDOWN_SECONDS } from "@/lib/access";

const field = "mt-1 w-full rounded-md border border-input bg-card px-3 py-2";
/** Gmail code recovery: email → code from the email (checked by the sign-in service) → new password. */
export function ForgotPassword({ initialEmail, onDone }: { initialEmail: string; onDone: (email: string) => void }) {
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState(initialEmail); const [code, setCode] = useState("");
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [show, setShow] = useState(false);
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0); const [attempts, setAttempts] = useState(0);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  async function sendCode() {
    setBusy(true); setError(""); setMessage("");
    const r = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (r.error && (r.error.status === 429 || /rate limit|seconds/i.test(r.error.message))) { setError("Please wait a minute before requesting another code."); setWait(RESEND_COOLDOWN_SECONDS); return; }
    // Same answer whether or not the address is registered.
    setStep("code"); setCode(""); setAttempts(0); setWait(RESEND_COOLDOWN_SECONDS);
    setMessage("If this email belongs to a portal account, we've sent a verification code to it. Check your inbox and spam folder.");
  }
  async function submitEmail(e: FormEvent) { e.preventDefault(); await sendCode(); }
  async function submitCode(e: FormEvent) {
    e.preventDefault(); if (attempts >= MAX_CODE_ATTEMPTS) return;
    setBusy(true); setError("");
    const r = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
    setBusy(false);
    if (r.error || !r.data.session) {
      const n = attempts + 1; setAttempts(n);
      setError(n >= MAX_CODE_ATTEMPTS ? "Too many incorrect attempts. Request a new code." : "This code is incorrect or has expired.");
      return;
    }
    setStep("password"); setMessage("");
  }
  async function submitPassword(e: FormEvent) {
    e.preventDefault(); setError("");
    if (password !== confirm) { setError("The two passwords don't match."); return; }
    setBusy(true);
    const r = await supabase.auth.updateUser({ password });
    if (r.error) { setBusy(false); setError(r.error.message); return; }
    await supabase.auth.signOut();
    setBusy(false); onDone(email.trim());
  }
  const pw = (v: string, set: (s: string) => void, label: string) => <label className="block text-sm">{label}<span className="relative mt-1 block">
    <input type={show ? "text" : "password"} minLength={8} required autoComplete="new-password" className="w-full rounded-md border border-input bg-card py-2 pe-11 ps-3" value={v} onChange={(e) => set(e.target.value)} />
    <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow((s) => !s)} className="absolute inset-y-0 end-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
  </span></label>;

  return <div className="mt-8 space-y-4">
    {step === "email" && <form onSubmit={submitEmail} className="space-y-4">
      <p className="text-sm text-muted-foreground">Enter your registered Gmail. We'll email you a verification code.</p>
      <label className="block text-sm">Email Address<input type="email" required autoComplete="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <Button className="w-full" disabled={busy || wait > 0}><MailCheck />{busy ? "Sending…" : wait ? `Send code (${wait}s)` : "Send verification code"}</Button>
    </form>}
    {step === "code" && <form onSubmit={submitCode} className="space-y-4">
      <label className="block text-sm">Verification code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" maxLength={8} required className={`${field} text-center text-2xl tracking-[0.4em]`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
      <p className="text-xs text-muted-foreground">Sent to <b className="break-all">{email}</b>. Each code works once; requesting a new one cancels the old one.</p>
      <Button className="w-full" disabled={busy || attempts >= MAX_CODE_ATTEMPTS}><KeyRound />{busy ? "Checking…" : "Verify code"}</Button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Button type="button" variant="link" className="h-auto p-0" disabled={busy || wait > 0} onClick={() => void sendCode()}>{wait ? `Send a new code in ${wait}s` : "Send a new code"}</Button>
        <Button type="button" variant="link" className="h-auto p-0" onClick={() => { setStep("email"); setMessage(""); setError(""); }}>Change email</Button>
      </div>
    </form>}
    {step === "password" && <form onSubmit={submitPassword} className="space-y-4">
      <p className="text-sm text-muted-foreground">Code verified. Choose a new password for <b className="break-all">{email}</b>.</p>
      {pw(password, setPassword, "New Password")}{pw(confirm, setConfirm, "Confirm New Password")}
      <Button className="w-full" disabled={busy}>{busy ? "Saving…" : "Set new password"}</Button>
    </form>}
    {message && <p role="status" className="text-sm text-primary">{message}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
