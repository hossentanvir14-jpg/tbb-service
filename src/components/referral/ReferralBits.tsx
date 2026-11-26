import { Banknote, Gift, HandCoins, Sparkles, Trophy, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return [ref, seen] as const;
}

/** Counts from 0 to `to` once `start` is true; jumps straight there with reduced motion. */
export function useCountUp(to: number, start: boolean, ms = 1400) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (prefersReducedMotion()) { setN(to); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, start, ms]);
  return n;
}

export function CountUp({ value, className }: { value: number; className?: string }) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  const n = useCountUp(value, seen);
  return <span ref={ref} className={className}>৳{n.toLocaleString("en-US")}</span>;
}

const FLOATERS = [
  { Icon: Banknote, cls: "start-[6%] top-[18%] size-14", d: "0s", r: "-12deg" },
  { Icon: Gift, cls: "end-[8%] top-[12%] size-16", d: "1.2s", r: "8deg" },
  { Icon: HandCoins, cls: "start-[14%] bottom-[14%] size-14", d: "2.1s", r: "6deg" },
  { Icon: Trophy, cls: "end-[16%] bottom-[18%] size-12", d: "0.7s", r: "-6deg" },
  { Icon: Users, cls: "start-[44%] top-[6%] size-10", d: "1.7s", r: "4deg" },
  { Icon: Sparkles, cls: "end-[38%] bottom-[8%] size-10", d: "2.6s", r: "-4deg" },
];

/** Decorative floating reward icons behind the hero (hidden from screen readers). `icons` swaps the pictures, keeping positions and motion. */
export function FloatingRewards({ className, icons }: { className?: string; icons?: (typeof Gift)[] }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {FLOATERS.map(({ Icon: Default, cls, d, r }, i) => { const Icon = icons?.[i] ?? Default; return (
        <span
          key={i}
          className={cn("animate-referral-float absolute grid place-items-center rounded-2xl border border-sidebar-highlight/25 bg-sidebar-highlight/10 p-2.5 text-sidebar-highlight backdrop-blur-sm", cls)}
          style={{ animationDelay: d, ["--r" as string]: r }}
        >
          <Icon className="size-full" strokeWidth={1.6} />
        </span>
      ); })}
    </div>
  );
}

/** Small burst shown when the monthly target is reached. */
export function Confetti() {
  const bits = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { dx: `${Math.round(Math.cos(a) * 90)}px`, dy: `${Math.round(Math.sin(a) * 70 - 30)}px`, delay: `${(i % 4) * 0.05}s` };
  });
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      {bits.map((b, i) => (
        <span
          key={i}
          className={cn("animate-referral-confetti absolute size-2 rounded-sm", i % 3 === 0 ? "bg-sidebar-highlight" : i % 3 === 1 ? "bg-gold" : "bg-primary-foreground")}
          style={{ ["--dx" as string]: b.dx, ["--dy" as string]: b.dy, animationDelay: b.delay }}
        />
      ))}
    </span>
  );
}
