import { Eye, EyeOff, FileSpreadsheet, Loader2, Lock } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { bulkAdminLogin, bulkAdminSession } from "@/lib/bulk-admin.functions";
import { BulkCourierCheck } from "./BulkCourierCheck";

// Tab-scoped: closing the tab ends the admin session.
const KEY = "pkg-bulk-admin";
type Saved = { token: string; expiresAt: number };

function readSaved(): Saved | null {
  try {
    const s = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Saved | null;
    return s && s.expiresAt > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function BulkAdminGate() {
  const [token, setToken] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const saved = readSaved();
    if (!saved) return;
    void bulkAdminSession({ data: { token: saved.token } }).then((r) => {
      if (r.ok) setToken(saved.token);
      else window.sessionStorage.removeItem(KEY);
    });
  }, []);

  // Lock again when the session time runs out.
  useEffect(() => {
    if (!token) return;
    const saved = readSaved();
    const ms = saved ? saved.expiresAt - Date.now() : 0;
    const t = setTimeout(() => lock("Admin session শেষ হয়েছে"), Math.max(0, ms));
    return () => clearTimeout(t);
  }, [token]);

  function lock(message?: string) {
    window.sessionStorage.removeItem(KEY);
    setToken(null);
    if (message) toast.message(message);
  }

  if (token) return <BulkCourierCheck token={token} onLogout={() => lock("Logout সম্পন্ন — বাল্ক যাচাই লক করা হয়েছে")} onExpired={() => lock()} />;

  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full flex-wrap items-center gap-3 text-left"
      >
        <FileSpreadsheet className="size-7 text-primary" />
        <h2 className="font-display text-2xl font-bold">বাল্ক যাচাই (Excel / CSV)</h2>
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          <Lock className="size-3.5" />
          Admin only
        </span>
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border bg-muted/40 p-8 text-center transition-colors hover:border-primary/50 hover:bg-primary-soft active:scale-[0.995]"
      >
        <span className="grid size-12 place-items-center rounded-full bg-gold-gradient text-sidebar-primary-foreground shadow-card">
          <Lock className="size-5" />
        </span>
        <span className="font-semibold">এই অংশটি শুধুমাত্র Admin-দের জন্য</span>
        <span className="text-sm text-muted-foreground">Excel / CSV আপলোড করতে Admin password দিয়ে লগইন করুন</span>
        <span className="mt-1 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Admin Login
        </span>
      </button>
      <AdminLoginDialog
        open={open}
        onOpenChange={setOpen}
        onSuccess={(s) => {
          window.sessionStorage.setItem(KEY, JSON.stringify(s));
          setToken(s.token);
          setOpen(false);
          toast.success("Admin login সফল হয়েছে");
        }}
      />
    </section>
  );
}

function AdminLoginDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSuccess: (s: Saved) => void;
}) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) {
      setPassword("");
      setError("");
      setShow(false);
    }
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password) return setError("পাসওয়ার্ড লিখুন");
    setPending(true);
    setError("");
    try {
      const r = await bulkAdminLogin({ data: { password } });
      if (r.ok) return onSuccess({ token: r.token, expiresAt: r.expiresAt });
      setPassword("");
      if (r.reason === "wrong") setError(`পাসওয়ার্ড ভুল হয়েছে। আর ${r.attemptsLeft} বার চেষ্টা করা যাবে।`);
      else if (r.reason === "locked")
        setError(`অনেকবার ভুল পাসওয়ার্ড — ${Math.ceil(r.retryAfterSec / 60)} মিনিট পরে আবার চেষ্টা করুন।`);
      else setError("Admin login এখনো চালু করা হয়নি।");
    } catch {
      setError("লগইন করা যায়নি — আবার চেষ্টা করুন।");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <span className="mb-1 grid size-11 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground">
            <Lock className="size-5" />
          </span>
          <DialogTitle className="font-display text-xl">Admin Login</DialogTitle>
          <DialogDescription>বাল্ক যাচাই (Excel / CSV) ব্যবহার করতে Admin password দিন।</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="relative">
            <Input
              type={show ? "text" : "password"}
              aria-label="Admin password"
              placeholder="Password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              className="h-11 pe-11"
              aria-invalid={!!error}
            />
            <button
              type="button"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => setShow((v) => !v)}
              className="absolute inset-y-0 end-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Login
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
