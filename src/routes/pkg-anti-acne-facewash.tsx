import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { moduleOn } from "@/lib/modules";
import { AlertTriangle, ArrowRight, Ban, BookOpen, Check, CheckCircle2, ChevronRight, ClipboardCheck, Copy, Droplets, FlaskConical, GraduationCap, HeartHandshake, Leaf, MessageCircle, RotateCcw, ShieldAlert, Sparkles, Stethoscope, Target, UserCheck, XCircle } from "lucide-react";
import { useState, type ReactNode } from "react";

import * as T from "@/content/anti-acne-facewash";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const DESC = "PKG Anti Acne Facewash (200g) product training: 2% Salicylic Acid, 1% Lactic Acid, ingredients, usage, consultation flow, customer scripts and an 8-question assessment.";

export const Route = createFileRoute("/pkg-anti-acne-facewash")({
  // Hidden module (src/lib/modules.ts): kept, but visitors are sent to Home.
  beforeLoad: () => {
    if (!moduleOn("pkgFacewashTraining")) throw redirect({ to: "/", replace: true });
  },
  head: () => ({
    meta: [
      { title: `${T.FACEWASH_TITLE} Training — ${SITE_NAME}` },
      { name: "description", content: DESC },
      { property: "og:title", content: `${T.FACEWASH_TITLE} — Product Training` },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FacewashTraining,
});

const CARD = "fw-section rounded-[2rem] border border-primary/10 p-5 shadow-card md:p-9";

const NAV = [
  ["overview", "Overview"], ["ingredients", "Ingredients"], ["actives", "Key Actives"], ["cleansing", "Cleansing"], ["ph", "pH"],
  ["how", "How it works"], ["usage", "Usage"], ["consultation", "Consultation"], ["scripts", "Scripts"], ["claims", "Prohibited claims"],
  ["safety", "Safety"], ["explanation", "Full explanation"], ["quiz", "Assessment"],
] as const;

function CopyButton({ text, label = "Copy", big }: { text: string; label?: string; big?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-xl font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        big ? "bg-primary px-5 py-3 text-primary-foreground hover:bg-primary/90" : "border border-primary/25 bg-primary-soft px-3 py-1.5 text-sm text-primary hover:bg-primary hover:text-primary-foreground",
      )}
    >
      {done ? <Check className="size-4" /> : <Copy className="size-4" />}{done ? "Copied" : label}
    </button>
  );
}

function H2({ id, icon: Icon, children }: { id: string; icon: typeof Leaf; children: ReactNode }) {
  return (
    <h2 id={id} className="mb-6 flex scroll-mt-24 items-center gap-4 border-b border-primary/10 pb-4 font-display text-2xl font-bold tracking-tight md:text-3xl">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-gold text-primary-foreground shadow-card"><Icon className="size-5" /></span>
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

function Bullets({ items, icon }: { items: string[]; icon?: ReactNode }) {
  return (
    <ul className="space-y-2.5">
      {items.map((t) => (
        <li key={t} className="flex gap-3 leading-relaxed">{icon ?? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-gold" />}<span>{t}</span></li>
      ))}
    </ul>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((t, i) => (
        <li key={t} className="relative flex items-start gap-3 rounded-2xl border border-primary/15 bg-surface-green p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">{i + 1}</span>
          <span className="leading-relaxed">{t}</span>
        </li>
      ))}
    </ol>
  );
}

function FacewashTraining() {
  return (
    <article className="pb-16">
      <header className="fw-hero relative overflow-hidden text-sidebar-foreground">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 pb-12 pt-8 md:grid-cols-[1.4fr_1fr] md:px-10 md:pb-16">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-sidebar-muted">
              <Link to="/" className="hover:text-sidebar-highlight">Home</Link><ChevronRight className="size-3.5" />
              <span>Face</span><ChevronRight className="size-3.5" />
              <span className="text-sidebar-foreground">{T.FACEWASH_TITLE}</span>
            </nav>
            <p className="fw-glass mb-4 inline-flex items-center gap-2 rounded-full border border-sidebar-highlight/30 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-highlight">
              <GraduationCap className="size-4" /> Product Training · Face
            </p>
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-primary-foreground md:text-6xl">{T.FACEWASH_TITLE}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed md:text-xl">{T.overview.purpose}</p>
            <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Weight", T.overview.weight], ["pH", T.overview.ph], ["Salicylic Acid", "2% BHA"], ["Lactic Acid", "1% AHA"]].map(([k, v]) => (
                <div key={k} className="fw-glass rounded-2xl border border-primary-foreground/15 p-3.5">
                  <p className="text-[0.7rem] uppercase tracking-wider text-sidebar-muted">{k}</p><p className="font-display text-xl font-bold text-primary-foreground">{v}</p>
                </div>
              ))}
            </div>
          </div>
          <ProductArt />
        </div>
      </header>

      <nav aria-label="Training sections" className="sticky top-14 z-10 border-b border-border bg-background/95 backdrop-blur md:top-0">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 md:px-10">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full border border-primary/20 px-3 py-1 text-sm text-primary hover:bg-primary-soft">{label}</a>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-6xl space-y-8 px-5 pt-8 md:px-10">
        <section className={CARD}>
          <H2 id="overview" icon={BookOpen}>Product Overview</H2>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <p><strong>Category:</strong> {T.overview.category}</p>
              <p><strong>Weight:</strong> {T.overview.weight}</p>
              <p className="leading-relaxed">{T.overview.purpose}</p>
            </div>
            <div><p className="mb-2 font-semibold">Target Customers</p><Bullets items={T.overview.targets} icon={<Target className="mt-0.5 size-5 shrink-0 text-gold" />} /></div>
          </div>
          <p className="mt-5 flex gap-2 rounded-2xl bg-destructive/10 p-4 font-medium text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" />{T.overview.important}</p>
        </section>

        <section className={CARD}>
          <H2 id="ingredients" icon={FlaskConical}>Complete Ingredient Breakdown</H2>
          <p className="mb-4 text-sm text-muted-foreground">উল্লেখিত পরিমাণ (২% ও ১%) ছাড়া অন্য কোনো উপাদানের পরিমাণ দেওয়া নেই — অনুমান করে বলবেন না।</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {T.ingredients.map((g, i) => (
              <div key={g.name} className={cn("group relative overflow-hidden rounded-2xl border p-5 transition-shadow hover:shadow-lift", g.key ? "border-primary/40 bg-surface-green" : "border-border bg-card")}>
                <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1", g.key ? "bg-gradient-to-r from-primary to-gold" : "bg-primary/15")} />
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="flex items-baseline gap-2 font-display font-semibold leading-snug"><span className="text-sm font-bold tabular-nums text-primary/60">{String(i + 1).padStart(2, "0")}</span>{g.name}</p>
                  {g.key && <Sparkles className="size-4 shrink-0 text-gold" aria-label="Key ingredient" />}
                </div>
                <p className="mb-2 inline-block rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">{g.category}</p>
                <p className="text-sm"><strong>কাজ:</strong> {g.fn}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{g.explain}</p>
                <p className="mt-2 text-sm"><strong>উপকারিতা:</strong> {g.benefit}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <H2 id="actives" icon={Sparkles}>Key Active Ingredients</H2>
          <div className="grid gap-4 md:grid-cols-2">
            {T.keyActives.map((a) => (
              <div key={a.title} className="rounded-3xl border border-primary/25 bg-gradient-to-br from-surface-green to-card p-6 shadow-card">
                <p className="mb-3 font-display text-lg font-bold text-primary">{a.title}</p>
                <Bullets items={a.points} />
                {a.script && (
                  <div className="mt-4 rounded-xl border border-primary/20 bg-card p-3">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Customer-friendly explanation</p>
                    <p className="leading-relaxed">"{a.script}"</p>
                    <div className="mt-2 flex justify-end"><CopyButton text={a.script} /></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-2">
          <section className={CARD}>
            <H2 id="cleansing" icon={Droplets}>Cleansing Ingredients</H2>
            <div className="space-y-3">
              {T.cleansers.map((c) => <div key={c.name} className="rounded-2xl bg-surface-green p-4"><p className="font-semibold">{c.name}</p><p className="mt-1 text-sm leading-relaxed">{c.role}</p></div>)}
            </div>
            <p className="mt-4 leading-relaxed text-muted-foreground">{T.cleanserNote}</p>
          </section>
          <section className={CARD}>
            <H2 id="ph" icon={FlaskConical}>pH Balance: {T.overview.ph}</H2>
            <div className="mb-4 h-3 overflow-hidden rounded-full bg-gradient-to-r from-tone-red via-tone-green to-tone-blue" aria-hidden>
              <div className="relative h-full" style={{ marginLeft: `${(5.5 / 14) * 100}%`, width: `${(0.5 / 14) * 100}%` }}><span className="absolute inset-0 rounded-full ring-2 ring-foreground" /></div>
            </div>
            <div className="space-y-3 leading-relaxed">
              <p><strong>pH কী?</strong> {T.phInfo.what}</p>
              <p><strong>কেন গুরুত্বপূর্ণ?</strong> {T.phInfo.why}</p>
              <p><strong>pH নিয়ন্ত্রণ:</strong> {T.phInfo.adjusters}</p>
              <p className="rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">{T.phInfo.caution}</p>
            </div>
          </section>
        </div>

        <section className={CARD}>
          <H2 id="how" icon={ArrowRight}>How the Product Works</H2>
          <ol className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-stretch">
            {T.howItWorks.map((t, i) => (
              <li key={t} className="flex items-center gap-2 md:flex-1 md:basis-[30%] lg:basis-0">
                <span className="flex h-full flex-1 items-center gap-3 rounded-2xl bg-gradient-to-br from-primary to-gold p-4 shadow-card text-primary-foreground">
                  <span className="font-display text-2xl font-extrabold opacity-70">{i + 1}</span><span className="leading-snug">{t}</span>
                </span>
                {i < T.howItWorks.length - 1 && <ArrowRight className="hidden size-5 shrink-0 text-gold lg:block" />}
              </li>
            ))}
          </ol>
        </section>

        <section className={CARD}>
          <H2 id="usage" icon={Droplets}>Correct Usage Guideline</H2>
          <Steps items={T.usageSteps} />
          <div className="mt-6 rounded-2xl border border-gold/40 bg-gold-soft p-5">
            <p className="mb-3 font-display text-lg font-semibold">Usage Frequency</p>
            <Bullets items={T.frequency} />
          </div>
        </section>

        <section className={CARD}>
          <H2 id="consultation" icon={UserCheck}>Customer Consultation: 7-Step Journey</H2>
          <ol className="relative space-y-4 border-s-2 border-primary/25 ps-6">
            {T.consultation.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="absolute -start-[2.35rem] grid size-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
                <p className="font-display text-lg font-semibold">Step {i + 1}: {s.title}</p>
                <ul className="mt-2 space-y-1.5">{s.asks.map((a) => <li key={a} className="flex gap-2 leading-relaxed"><MessageCircle className="mt-1 size-4 shrink-0 text-gold" />{a}</li>)}</ul>
              </li>
            ))}
          </ol>
        </section>

        <section className={CARD}>
          <H2 id="scripts" icon={MessageCircle}>Sales Conversation & Customer Scripts</H2>
          <div className="grid gap-4 md:grid-cols-2">
            {T.scripts.map((s) => (
              <div key={s.title} className="flex flex-col rounded-2xl border border-primary/20 bg-background p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="font-display font-semibold text-primary">{s.title}</p>
                  <CopyButton text={s.reply} />
                </div>
                {s.customer && <p className="mb-2 rounded-xl bg-muted p-3 text-sm"><strong>Customer:</strong> {s.customer}</p>}
                <p className="whitespace-pre-line rounded-xl bg-surface-green p-3 leading-relaxed"><strong>Consultant:</strong> {s.reply}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <H2 id="responsibilities" icon={HeartHandshake}>Consultant Responsibilities</H2>
          <div className="grid gap-x-8 md:grid-cols-2"><Bullets items={T.responsibilities} /></div>
        </section>

        <section className="rounded-3xl border-2 border-destructive/40 bg-destructive/5 p-5 shadow-card md:p-7">
          <h2 id="claims" className="mb-5 flex scroll-mt-24 items-center gap-3 font-display text-2xl font-bold text-destructive md:text-3xl"><ShieldAlert className="size-7" />Prohibited Claims</h2>
          <div className="space-y-3">
            {T.prohibited.map((p) => (
              <div key={p.never} className="grid gap-3 rounded-2xl bg-card p-4 md:grid-cols-2">
                <p className="flex gap-2 font-medium text-destructive"><Ban className="mt-0.5 size-5 shrink-0" />কখনো বলবেন না: "{p.never}"</p>
                <div className="flex items-start gap-2">
                  <p className="flex flex-1 gap-2 text-primary"><CheckCircle2 className="mt-0.5 size-5 shrink-0" />বলুন: "{p.say}"</p>
                  <CopyButton text={p.say} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <H2 id="safety" icon={Stethoscope}>Safety & Precautions</H2>
          <Bullets items={T.safety} icon={<AlertTriangle className="mt-0.5 size-5 shrink-0 text-tone-amber" />} />
        </section>

        <section className="fw-hero rounded-[2rem] p-5 text-sidebar-foreground shadow-lift md:p-9">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="explanation" className="scroll-mt-24 font-display text-2xl font-bold text-primary-foreground md:text-3xl">Full Customer-Friendly Explanation</h2>
            <CopyButton text={T.fullExplanation} label="COPY FULL EXPLANATION" big />
          </div>
          <p className="whitespace-pre-line text-lg leading-relaxed">{T.fullExplanation}</p>
        </section>

        <section className={CARD}>
          <H2 id="expect" icon={Sparkles}>Expected Customer Experience</H2>
          <Bullets items={T.expectations} />
          <p className="mt-4 font-semibold text-tone-amber">{T.expectationsNote}</p>
        </section>

        <Quiz />

        <section className="rounded-[2rem] bg-gradient-to-br from-primary to-gold p-6 text-center text-primary-foreground shadow-lift md:p-10">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest opacity-80">Final Training Message</p>
          <p className="flex flex-wrap items-center justify-center gap-2 font-display text-xl font-bold md:text-2xl">
            {T.finalMessage.map((m, i) => <span key={m} className="inline-flex items-center gap-2">{m}{i < T.finalMessage.length - 1 && <ArrowRight className="size-5 opacity-70" />}</span>)}
          </p>
          <p className="mt-5 text-sm opacity-80">Department: {T.FACEWASH_DEPARTMENT}</p>
        </section>
      </div>
    </article>
  );
}

/** Decorative 2D product illustration (no text claims). */
function ProductArt() {
  return (
    <div aria-hidden className="relative mx-auto hidden aspect-square w-full max-w-xs md:block">
      <div className="absolute inset-6 rounded-full bg-primary-soft/20 blur-2xl" />
      <svg viewBox="0 0 200 220" className="relative h-full w-full drop-shadow-2xl">
        <defs>
          <linearGradient id="fwTube" x1="0" x2="1"><stop offset="0" stopColor="var(--primary-soft)" /><stop offset="0.55" stopColor="var(--card)" /><stop offset="1" stopColor="var(--primary-soft)" /></linearGradient>
          <linearGradient id="fwCap" x1="0" x2="1"><stop offset="0" stopColor="var(--primary)" /><stop offset="1" stopColor="var(--gold)" /></linearGradient>
        </defs>
        <ellipse cx="100" cy="208" rx="52" ry="7" fill="var(--sidebar)" opacity="0.5" />
        <path d="M62 30 h76 l-8 150 h-60 z" fill="url(#fwTube)" />
        <rect x="68" y="180" width="64" height="26" rx="6" fill="url(#fwCap)" />
        <rect x="72" y="70" width="56" height="64" rx="10" fill="var(--primary)" opacity="0.9" />
        <circle cx="100" cy="94" r="12" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.5" />
        <path d="M94 94 q6 -10 12 0 q-6 10 -12 0" fill="var(--primary-foreground)" />
        <rect x="82" y="114" width="36" height="4" rx="2" fill="var(--primary-foreground)" opacity="0.7" />
        <rect x="88" y="122" width="24" height="3" rx="1.5" fill="var(--primary-foreground)" opacity="0.5" />
        <circle cx="160" cy="60" r="9" fill="var(--primary-soft)" opacity="0.5" /><circle cx="172" cy="90" r="5" fill="var(--primary-soft)" opacity="0.4" />
        <circle cx="36" cy="120" r="7" fill="var(--primary-soft)" opacity="0.45" /><circle cx="28" cy="150" r="4" fill="var(--primary-soft)" opacity="0.35" />
      </svg>
    </div>
  );
}

function Quiz() {
  const [answers, setAnswers] = useState<(number | null)[]>(() => T.quiz.map(() => null));
  const [submitted, setSubmitted] = useState<boolean[]>(() => T.quiz.map(() => false));
  const [picked, setPicked] = useState<(number | null)[]>(() => T.quiz.map(() => null));
  const done = submitted.every(Boolean);
  const result = T.quizResult(answers);
  const reset = () => { setAnswers(T.quiz.map(() => null)); setSubmitted(T.quiz.map(() => false)); setPicked(T.quiz.map(() => null)); };

  return (
    <section className={CARD} aria-labelledby="quiz">
      <H2 id="quiz" icon={ClipboardCheck}>Interactive Knowledge Assessment</H2>
      <p className="mb-5 text-muted-foreground">৮টি প্রশ্ন · পাস করতে কমপক্ষে {T.QUIZ_PASS}টি সঠিক উত্তর প্রয়োজন। উত্তর দেওয়ার পর "Submit" চাপুন।</p>
      <ol className="space-y-5">
        {T.quiz.map((q, qi) => {
          const isDone = submitted[qi];
          const correct = answers[qi] === q.answer;
          return (
            <li key={q.q} className="rounded-2xl border border-border p-4">
              <p className="mb-3 font-semibold">{qi + 1}. {q.q}</p>
              <div className="grid gap-2" role="radiogroup" aria-label={`Question ${qi + 1}`}>
                {q.options.map((o, oi) => {
                  const sel = picked[qi] === oi;
                  const showRight = isDone && oi === q.answer;
                  const showWrong = isDone && sel && oi !== q.answer;
                  return (
                    <button
                      key={o} type="button" role="radio" aria-checked={sel} disabled={isDone}
                      onClick={() => setPicked((p) => p.map((v, i) => (i === qi ? oi : v)))}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-3 text-start transition-colors disabled:cursor-default",
                        showRight ? "border-primary bg-primary-soft" : showWrong ? "border-destructive bg-destructive/10" : sel ? "border-primary bg-surface-green" : "border-border hover:border-primary/50",
                      )}
                    >
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold", sel ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{String.fromCharCode(65 + oi)}</span>
                      <span className="flex-1">{o}</span>
                      {showRight && <CheckCircle2 className="size-5 text-primary" />}
                      {showWrong && <XCircle className="size-5 text-destructive" />}
                    </button>
                  );
                })}
              </div>
              {!isDone ? (
                <button
                  type="button" disabled={picked[qi] === null}
                  onClick={() => { setAnswers((a) => a.map((v, i) => (i === qi ? picked[qi]! : v))); setSubmitted((s) => s.map((v, i) => (i === qi ? true : v))); }}
                  className="mt-3 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
                >Submit</button>
              ) : (
                <p className={cn("mt-3 rounded-xl p-3 text-sm leading-relaxed", correct ? "bg-primary-soft text-primary" : "bg-destructive/10 text-destructive")}>
                  <strong>{correct ? "সঠিক উত্তর!" : "ভুল উত্তর।"}</strong> {q.explain}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {done && (
        <div className={cn("mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5", result.passed ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground")}>
          <div>
            <p className="font-display text-2xl font-bold">Score: {result.score} / {result.total}</p>
            <p className="font-semibold">{result.passed ? "PASSED — অভিনন্দন!" : `FAILED — পাস করতে ${T.QUIZ_PASS}টি সঠিক উত্তর প্রয়োজন।`}</p>
          </div>
          <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-xl border border-current px-4 py-2 font-semibold"><RotateCcw className="size-4" />Retake</button>
        </div>
      )}
    </section>
  );
}
