import { Link, useRouterState } from "@tanstack/react-router";
import { Gift, Sparkles, Trophy, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useReferral } from "@/components/cms/CmsProvider";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FloatingRewards } from "@/components/referral/ReferralBits";
import { dayKey, isCampaignLive, monthlyEarnings, POPUP_STORAGE_KEY, rules, shouldShowPopup, taka } from "@/lib/referral";
import { cn } from "@/lib/utils";

/** First visit of the calendar day: the Refer & Earn announcement, until dismissed for today. */
export function ReferralAnnouncement() {
  const cfg = useReferral();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (pathname === "/referral-campaign") return;
    let dismissed: string | null = null;
    try { dismissed = window.localStorage.getItem(POPUP_STORAGE_KEY); } catch { /* storage blocked */ }
    if (shouldShowPopup(cfg, dismissed)) setOpen(true);
    // Only decide once per page load; later content refreshes must not reopen it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.showPopup, cfg.enabled, cfg.startDate, cfg.endDate]);
  const dismiss = () => {
    try { window.localStorage.setItem(POPUP_STORAGE_KEY, dayKey()); } catch { /* storage blocked */ }
    setOpen(false);
  };
  const r = rules(cfg);
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) dismiss(); }}>
      <DialogContent className="max-w-lg overflow-hidden border-sidebar-highlight/30 p-0 [&>button:last-child]:hidden">
        <div className="referral-hero relative px-6 pb-7 pt-9 text-center text-primary-foreground sm:px-9">
          <FloatingRewards className="opacity-70" />
          <DialogClose aria-label="Close" className="absolute end-3 top-3 z-10 rounded-full bg-sidebar/50 p-2 text-sidebar-foreground transition-colors hover:bg-sidebar focus-visible:ring-2 focus-visible:ring-sidebar-highlight outline-none">
            <X className="size-4" />
          </DialogClose>
          <span className="relative mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-sidebar-highlight/20 text-sidebar-highlight">
            <Gift className="size-8" />
          </span>
          <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-sidebar-highlight">{cfg.kicker}</p>
          <DialogTitle className="relative mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{cfg.popupTitle}</DialogTitle>
          <DialogDescription className="relative mx-auto mt-3 max-w-sm text-base text-sidebar-foreground">{cfg.popupText}</DialogDescription>
          <div className="relative mt-5 grid grid-cols-2 gap-2.5 text-start">
            <Chip icon={Sparkles} value={taka(r.reward)} label="per referral" />
            <Chip icon={Trophy} value={taka(monthlyEarnings(r.target, r).total)} label="up to / month" strong />
          </div>
          <Link
            to="/referral-campaign"
            onClick={dismiss}
            className="animate-referral-pulse relative mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 font-display text-xl font-extrabold tracking-wide text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-highlight"
          >
            {cfg.ctaLabel}
          </Link>
          <button type="button" onClick={dismiss} className="relative mt-3 text-sm text-sidebar-muted underline-offset-4 hover:text-sidebar-foreground hover:underline">
            Maybe later
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Chip({ icon: Icon, value, label, strong }: { icon: typeof Gift; value: string; label: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5 rounded-xl border px-3 py-2.5", strong ? "border-sidebar-highlight/60 bg-sidebar-highlight/20" : "border-sidebar-highlight/25 bg-sidebar/40")}>
      <Icon className="size-5 shrink-0 text-sidebar-highlight" />
      <span className="leading-tight"><span className="block font-display text-xl font-bold tabular-nums">{value}</span><span className="text-xs text-sidebar-foreground">{label}</span></span>
    </div>
  );
}

/** Permanent Refer & Earn shortcut (menu, rail, phone header and Home). Hidden when the campaign is off. */
export function ReferralShortcut({ variant, onNavigate }: { variant: "menu" | "rail" | "icon"; onNavigate?: (() => void) | undefined }) {
  const cfg = useReferral();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (!cfg.showShortcut || !isCampaignLive(cfg)) return null;
  const on = pathname === "/referral-campaign";
  if (variant === "icon")
    return (
      <Link to="/referral-campaign" aria-label={cfg.shortcutLabel} title={cfg.shortcutLabel} className="relative rounded-lg p-2 text-sidebar-highlight hover:bg-sidebar-accent">
        <Gift className="size-5" />
        <span className="absolute end-1.5 top-1.5 size-2 rounded-full bg-sidebar-highlight motion-safe:animate-ping" />
      </Link>
    );
  return (
    <Link
      to="/referral-campaign"
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center gap-2.5 overflow-hidden rounded-lg border px-3 py-2 text-[0.92rem] font-semibold transition-colors",
        on ? "border-sidebar-highlight bg-sidebar-primary text-sidebar-primary-foreground" : "border-sidebar-highlight/40 bg-sidebar-highlight/10 text-sidebar-highlight hover:bg-sidebar-highlight/20",
        variant === "rail" && "justify-center px-2 text-sm",
      )}
    >
      <span aria-hidden className="referral-shine absolute inset-0" />
      <Gift className="relative size-4 shrink-0" />
      <span className="relative">{cfg.shortcutLabel}</span>
    </Link>
  );
}
