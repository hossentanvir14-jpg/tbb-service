import { mediaUrl } from "@/lib/media-url";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, CheckCircle2, ChevronRight, Clock, FileText, Gift, MapPin, PartyPopper, Search, ShieldCheck, Trophy, UserCheck, Wallet, XCircle } from "lucide-react";
import type { ReactNode } from "react";

import { useReferral } from "@/components/cms/CmsProvider";
import { useEditMode } from "@/components/cms/EditMode";
import { ImageControls } from "@/components/cms/ImageControls";
import { InlineList, InlineText } from "@/components/cms/InlineEdit";
import { Confetti, CountUp, FloatingRewards, useCountUp, useInView } from "@/components/referral/ReferralBits";
import { earningsRows, isCampaignLive, monthlyEarnings, rules, taka, WEEK_DAYS, type ReferralConfig } from "@/lib/referral";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Employee Referral Campaign";
const SCOPE = "referral-campaign";
const DESC = "Refer qualified candidates to Tasneem Beauty Box and earn ৳350 per successful referral, plus a ৳2,000 bonus for 10 successful referrals in one calendar month.";

export const Route = createFileRoute("/referral-campaign")({
  head: () => ({
    meta: [
      { title: `Refer & Earn — ${TITLE} — ${SITE_NAME}` },
      { name: "description", content: DESC },
      { property: "og:title", content: `Refer & Earn with TBB — ${TITLE}` },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReferralCampaignPage,
});

const CARD = "rounded-3xl border border-primary/15 bg-card p-5 shadow-card md:p-7";
const STEP_ICONS = [Search, FileText, CalendarDays, ShieldCheck, Wallet];

function T({ path, value, label, multiline }: { path: (string | number)[]; value: string; label: string; multiline?: boolean }) {
  return <InlineText docKey="referral" path={path} value={value} scope={SCOPE} label={label} multiline={multiline ?? false} />;
}

function Lines({ field, items, label, ordered, className, itemClass, icon }: { field: keyof ReferralConfig; items: string[]; label: string; ordered?: boolean; className?: string; itemClass?: string; icon?: ReactNode }) {
  const { active } = useEditMode();
  if (active) return <InlineList docKey="referral" path={[field]} items={items} ordered={ordered} scope={SCOPE} label={label} {...(className ? { className } : {})} />;
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={cn("space-y-2.5", className)}>
      {items.map((t, i) => (
        <li key={`${i}-${t}`} className={cn("flex gap-3 leading-relaxed", itemClass)}>
          {ordered ? (
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
          ) : (
            icon ?? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-gold" />
          )}
          <span>{t}</span>
        </li>
      ))}
    </Tag>
  );
}

function SectionTitle({ icon: Icon, children, light }: { icon: typeof Gift; children: ReactNode; light?: boolean }) {
  return (
    <h2 className={cn("mb-5 flex items-center gap-3 font-display text-2xl font-bold tracking-tight md:text-3xl", light && "text-primary-foreground")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", light ? "bg-sidebar-highlight/15 text-sidebar-highlight" : "bg-primary-soft text-primary")}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

function ReferralCampaignPage() {
  const cfg = useReferral();
  const { canEdit } = useEditMode();
  const live = isCampaignLive(cfg);
  if (!live && !canEdit) return <NotRunning />;
  const r = rules(cfg);
  const max = monthlyEarnings(r.target, r);

  return (
    <article className="pb-16">
      {!live && (
        <p className="bg-destructive px-5 py-2 text-center text-sm font-medium text-destructive-foreground">
          Hidden from visitors — the campaign is switched off or outside its start/end dates. Change it in Admin Dashboard → Referral Campaign.
        </p>
      )}

      <header className="referral-hero group/img relative overflow-hidden text-primary-foreground">
        {cfg.banner && <img src={mediaUrl(cfg.banner)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <FloatingRewards />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-8 md:px-10 md:pb-20 md:pt-10">
          <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-highlight">Home</Link>
            <ChevronRight className="size-3.5" />
            <span className="text-sidebar-foreground">{TITLE}</span>
          </nav>
          <p className="animate-rise mb-4 inline-flex items-center gap-2 rounded-full border border-sidebar-highlight/40 bg-sidebar-highlight/10 px-3.5 py-1.5 text-sm font-semibold text-sidebar-highlight">
            <Gift className="size-4" /> <T path={["kicker"]} value={cfg.kicker} label="Campaign label" />
          </p>
          <h1 className="animate-rise max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight md:text-7xl">
            <T path={["title"]} value={cfg.title} label="Campaign title" />
          </h1>
          <p className="animate-rise mt-5 max-w-2xl text-lg text-sidebar-foreground md:text-2xl">
            <T path={["subtitle"]} value={cfg.subtitle} label="Campaign subtitle" multiline />
          </p>
          <div className="animate-rise mt-9 grid max-w-3xl gap-3 sm:grid-cols-3">
            <HeroStat label="Per successful referral" value={taka(r.reward)} />
            <HeroStat label={`Bonus at ${r.target} referrals`} value={`+${taka(r.bonus)}`} />
            <HeroStat label="Earn up to / month" value={taka(max.total)} strong />
          </div>
          <a href="#how-to-refer" className="animate-referral-pulse mt-9 inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3.5 font-display text-lg font-bold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-highlight">
            <UserCheck className="size-5" /> How to refer a candidate
          </a>
        </div>
        <ImageControls docTarget={{ key: "referral", path: ["banner"] }} label="Referral campaign banner" variant="bar" />
      </header>

      <div className="mx-auto max-w-6xl space-y-10 px-5 pt-10 md:px-10">
        <section aria-label="Referral rewards" className="grid gap-5 md:grid-cols-2">
          <RewardCard icon={Gift} kicker="Reward 1" title={<T path={["rewardTitle"]} value={cfg.rewardTitle} label="Reward 1 title" />} amount={r.reward} suffix="per successful referral" amountField="rewardAmount" amountText={cfg.rewardAmount}>
            <Lines field="rewardPoints" items={cfg.rewardPoints} label="Reward 1 details" />
          </RewardCard>
          <RewardCard icon={Trophy} kicker="Reward 2" title={<T path={["bonusTitle"]} value={cfg.bonusTitle} label="Reward 2 title" />} amount={r.bonus} suffix="extra bonus" amountField="bonusAmount" amountText={cfg.bonusAmount} featured>
            <Lines field="bonusPoints" items={cfg.bonusPoints} label="Reward 2 details" />
            <p className="mt-4 text-sm text-muted-foreground">
              Minimum successful referrals in one calendar month: <strong className="text-foreground"><T path={["target"]} value={cfg.target} label="Minimum referral target" /></strong>
            </p>
          </RewardCard>
        </section>

        <ProgressShowcase cfg={cfg} />

        <section className={CARD} aria-labelledby="earnings">
          <SectionTitle icon={Wallet}><span id="earnings">Earning Calculation</span></SectionTitle>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[34rem] text-left">
              <thead className="bg-forest text-primary-foreground">
                <tr>
                  <th className="p-4 font-semibold">Successful Referrals</th>
                  <th className="p-4 text-end font-semibold">Individual Reward</th>
                  <th className="p-4 text-end font-semibold">Extra Bonus</th>
                  <th className="p-4 text-end font-semibold">Total Earnings</th>
                </tr>
              </thead>
              <tbody>
                {earningsRows(r).map((row) => {
                  const top = row.bonus > 0;
                  return (
                    <tr key={row.count} className={cn("border-t border-border", top ? "bg-primary-soft font-semibold" : "odd:bg-muted/40")}>
                      <td className="p-4">
                        <span className="inline-flex items-center gap-2">{row.count}{top && <Trophy className="size-4 text-gold" />}</span>
                      </td>
                      <td className="p-4 text-end tabular-nums">{taka(row.individual)}</td>
                      <td className={cn("p-4 text-end tabular-nums", top && "text-primary")}>{taka(row.bonus)}</td>
                      <td className={cn("p-4 text-end tabular-nums", top && "text-lg text-primary")}>{taka(row.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="relative mt-6 overflow-hidden rounded-3xl bg-forest p-6 text-center text-primary-foreground md:p-9">
            <span aria-hidden className="referral-shine absolute inset-0" />
            <p className="relative font-display text-2xl font-extrabold tracking-tight md:text-4xl">
              <T path={["highlight"]} value={cfg.highlight} label="Earnings highlight" />
            </p>
            <p className="relative mx-auto mt-3 max-w-2xl text-sidebar-foreground md:text-lg">
              <T path={["highlightText"]} value={cfg.highlightText} label="Earnings highlight text" multiline />
            </p>
            <p className="relative mx-auto mt-4 max-w-2xl rounded-xl border border-sidebar-highlight/30 bg-sidebar-highlight/10 px-4 py-3 text-sm text-sidebar-highlight">
              <T path={["highlightNote"]} value={cfg.highlightNote} label="Bonus rule note" multiline />
            </p>
          </div>
        </section>

        <section id="how-to-refer" className="scroll-mt-24" aria-labelledby="how-title">
          <SectionTitle icon={UserCheck}><span id="how-title"><T path={["stepsTitle"]} value={cfg.stepsTitle} label="How to refer title" /></span></SectionTitle>
          <ol className="relative space-y-4 md:ms-5 md:border-s-2 md:border-dashed md:border-primary/25 md:ps-8">
            {cfg.steps.map((s, i) => {
              const Icon = STEP_ICONS[i] ?? CheckCircle2;
              return (
                <li key={i} className={cn(CARD, "relative")}>
                  <span className="absolute -start-[3.45rem] top-6 hidden size-10 place-items-center rounded-full bg-primary font-display font-bold text-primary-foreground shadow-card md:grid">{i + 1}</span>
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><Icon className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-gold">Step {i + 1}</p>
                      <h3 className="mt-1 font-display text-xl font-semibold"><T path={["steps", i, "title"]} value={s.title} label={`Step ${i + 1} title`} /></h3>
                      <p className="mt-2 leading-relaxed text-muted-foreground"><T path={["steps", i, "body"]} value={s.body} label={`Step ${i + 1} text`} multiline /></p>
                      {i === 1 && (
                        <div className="mt-4 rounded-2xl border border-gold/40 bg-gold-soft/60 p-4">
                          <p className="mb-3 flex items-center gap-2 font-semibold"><FileText className="size-4 text-primary" /> Write on the candidate's CV:</p>
                          <Lines field="cvFields" items={cfg.cvFields} label="CV requirements" className="grid gap-2 sm:grid-cols-3" itemClass="rounded-xl bg-card px-3 py-2.5 font-medium shadow-card" />
                        </div>
                      )}
                      {i === 2 && <Schedule cfg={cfg} />}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className={CARD} aria-labelledby="guidelines">
          <SectionTitle icon={ShieldCheck}><span id="guidelines"><T path={["guidelinesTitle"]} value={cfg.guidelinesTitle} label="Guidelines title" /></span></SectionTitle>
          <Lines field="guidelines" items={cfg.guidelines} label="Referral guidelines" ordered />
        </section>

        <Terms cfg={cfg} />
      </div>
    </article>
  );
}

function HeroStat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-2xl border px-4 py-3.5 backdrop-blur-md", strong ? "border-sidebar-highlight/60 bg-sidebar-highlight/20" : "border-sidebar-highlight/25 bg-sidebar/40")}>
      <p className={cn("font-display text-3xl font-extrabold tabular-nums", strong && "text-sidebar-highlight")}>{value}</p>
      <p className="mt-0.5 text-sm text-sidebar-foreground">{label}</p>
    </div>
  );
}

function RewardCard({ icon: Icon, kicker, title, amount, suffix, amountField, amountText, featured, children }: { icon: typeof Gift; kicker: string; title: ReactNode; amount: number; suffix: string; amountField: "rewardAmount" | "bonusAmount"; amountText: string; featured?: boolean; children: ReactNode }) {
  const { active } = useEditMode();
  return (
    <div className={cn("relative overflow-hidden rounded-3xl border p-6 shadow-card transition-transform hover:-translate-y-1 md:p-8", featured ? "border-gold/50 bg-gold-soft/50" : "border-primary/15 bg-card")}>
      <Icon aria-hidden className="absolute -end-6 -top-6 size-36 text-primary/[0.06]" />
      <p className="text-xs font-semibold uppercase tracking-wider text-gold">{kicker}</p>
      <h3 className="mt-1 font-display text-xl font-semibold">{title}</h3>
      <p className="mt-4 font-display text-6xl font-extrabold leading-none text-primary md:text-7xl">
        {active ? <>৳<T path={[amountField]} value={amountText} label={kicker === "Reward 1" ? "Reward per referral" : "Monthly bonus amount"} /></> : <CountUp value={amount} />}
      </p>
      <p className="mb-5 mt-2 font-medium text-muted-foreground">{suffix}</p>
      {children}
    </div>
  );
}

function ProgressShowcase({ cfg }: { cfg: ReferralConfig }) {
  const r = rules(cfg);
  const [ref, seen] = useInView<HTMLElement>(0.4);
  const shown = Math.min(r.target, 20);
  const filled = useCountUp(shown, seen, 2200);
  const done = filled >= shown;
  const reached = Math.round((filled / shown) * r.target);
  const e = monthlyEarnings(reached, r);
  return (
    <section ref={ref} className="relative overflow-hidden rounded-3xl bg-forest p-6 text-primary-foreground shadow-lift md:p-9" aria-labelledby="progress-title">
      <SectionTitle icon={PartyPopper} light><span id="progress-title">Your Path to {taka(monthlyEarnings(r.target, r).total)}</span></SectionTitle>
      <p className="mb-6 max-w-2xl text-sidebar-foreground">Every certified candidate adds {taka(r.reward)}. Reach {r.target} in the same calendar month and the {taka(r.bonus)} bonus unlocks.</p>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${shown}, minmax(0, 1fr))` }} aria-hidden>
        {Array.from({ length: shown }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <span className={cn("grid aspect-square w-full max-w-14 place-items-center rounded-xl border text-xs font-bold transition-all duration-300 sm:text-sm", i < filled ? "animate-referral-pop border-sidebar-highlight bg-sidebar-highlight text-sidebar" : "border-sidebar-highlight/25 bg-sidebar/40 text-sidebar-muted")}>
              {i + 1 === shown ? <Trophy className="size-4" /> : i + 1}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-sidebar/50">
        <div className="h-full rounded-full bg-sidebar-highlight transition-[width] duration-300" style={{ width: `${(filled / shown) * 100}%` }} />
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3" aria-live="polite">
        <Stat label="Successful referrals" value={String(reached)} />
        <Stat label="Individual rewards" value={taka(e.individual)} />
        <div className={cn("relative rounded-2xl border px-4 py-3.5", done ? "border-sidebar-highlight bg-sidebar-highlight/20" : "border-sidebar-highlight/25 bg-sidebar/40")}>
          {done && <Confetti />}
          <p className={cn("font-display text-3xl font-extrabold tabular-nums", done && "animate-referral-pop text-sidebar-highlight")}>{taka(e.total)}</p>
          <p className="text-sm text-sidebar-foreground">{done ? `Target reached — ${taka(r.bonus)} bonus unlocked!` : "Total this month"}</p>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-sidebar-highlight/25 bg-sidebar/40 px-4 py-3.5">
      <p className="font-display text-3xl font-extrabold tabular-nums">{value}</p>
      <p className="text-sm text-sidebar-foreground">{label}</p>
    </div>
  );
}

function Schedule({ cfg }: { cfg: ReferralConfig }) {
  const { active } = useEditMode();
  const closed = new Set(cfg.closedDays);
  return (
    <div className="mt-4 rounded-2xl border border-primary/20 bg-surface-green p-4 md:p-5">
      <p className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><CalendarDays className="size-5 text-primary" /> Interview Schedule</p>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {WEEK_DAYS.map((d) => {
          const off = closed.has(d);
          return (
            <div key={d} className={cn("rounded-xl border px-1 py-2.5 text-center", off ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-primary/25 bg-card")}>
              <p className="text-[0.7rem] font-semibold uppercase sm:text-xs">{d.slice(0, 3)}</p>
              {off ? <XCircle className="mx-auto mt-1 size-4" /> : <CheckCircle2 className="mx-auto mt-1 size-4 text-primary" />}
            </div>
          );
        })}
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-card">
          <CalendarDays className="size-5 shrink-0 text-primary" />
          <div><dt className="text-xs text-muted-foreground">Days</dt><dd className="font-semibold"><T path={["interviewDays"]} value={cfg.interviewDays} label="Interview days" /></dd></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-card">
          <Clock className="size-5 shrink-0 text-primary" />
          <div><dt className="text-xs text-muted-foreground">Time</dt><dd className="font-semibold"><T path={["interviewTime"]} value={cfg.interviewTime} label="Interview time" /></dd></div>
        </div>
      </dl>
      <p className="mt-3 flex items-center gap-2 text-sm font-medium text-destructive"><XCircle className="size-4" /> <T path={["closedNote"]} value={cfg.closedNote} label="Closed day note" /></p>
      {(cfg.interviewLocation || active) && (
        <p className="mt-2 flex items-start gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-primary" /> <span>Location: <T path={["interviewLocation"]} value={cfg.interviewLocation} label="Interview location" /></span></p>
      )}
      {active && <p className="mt-2 text-xs text-muted-foreground">Closed days are set in Admin Dashboard → Referral Campaign.</p>}
    </div>
  );
}

function Terms({ cfg }: { cfg: ReferralConfig }) {
  const { active } = useEditMode();
  if (!cfg.terms.length && !active) return null;
  return (
    <section className={CARD} aria-labelledby="terms">
      <SectionTitle icon={FileText}><span id="terms"><T path={["termsTitle"]} value={cfg.termsTitle} label="Terms title" /></span></SectionTitle>
      <Lines field="terms" items={cfg.terms} label="Terms and conditions" ordered />
    </section>
  );
}

function NotRunning() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <Gift className="mx-auto size-12 text-primary" />
      <h1 className="mt-5 font-display text-3xl font-bold">The referral campaign isn't running right now</h1>
      <p className="mt-3 text-muted-foreground">Please check back later or ask your team leader for details.</p>
      <Link to="/" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-2.5 font-medium text-primary-foreground">Back to Home</Link>
    </div>
  );
}
