import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ensureIpAccess, type IpEvent } from "@/lib/ip-access";

const REFRESH_MS = 5 * 60_000; // server passes last 15 minutes

/** Keeps a signed-in session's IP pass fresh and signs the session out as soon as its network is no longer allowed. */
export function IpAccessGuard() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    let busy = false;
    async function check(event: IpEvent) {
      if (busy) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      busy = true;
      try {
        const r = await ensureIpAccess(event);
        if (event === "session" && r.reason === "listed") void qc.invalidateQueries();
      } catch (e) {
        await qc.cancelQueries();
        qc.clear();
        toast.error(e instanceof Error ? e.message : "Access denied");
        void navigate({ to: "/auth", replace: true });
      } finally {
        busy = false;
      }
    }
    void check("session");
    const timer = window.setInterval(() => void check("refresh"), REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") void check("session"); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [qc, navigate]);
  return null;
}
