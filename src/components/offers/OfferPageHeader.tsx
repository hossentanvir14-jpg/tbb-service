import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BadgePercent, ChevronRight, Search } from "lucide-react";

export function OfferPageHeader({ title, titleNode, count, onSearch }: { title: string; titleNode?: ReactNode; count: number; onSearch: () => void }) {
  return (
    <header className="relative overflow-hidden bg-forest text-primary-foreground">
      <div className="relative mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6 px-5 py-10 md:px-10 md:py-14">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-primary">
              Home
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="truncate text-sidebar-foreground">{title}</span>
          </nav>
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-sidebar/60 px-3 py-1 text-xs font-medium text-sidebar-primary">
            <BadgePercent className="size-3.5" />
            {count} Offers
          </span>
          <h1 className="font-display text-3xl font-bold tracking-tight md:text-5xl">{titleNode ?? title}</h1>
        </div>
        <button
          type="button"
          onClick={onSearch}
          className="inline-flex items-center gap-2 rounded-xl bg-gold-gradient px-5 py-3 font-semibold text-sidebar-primary-foreground shadow-lift transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
        >
          <Search className="size-5" /> Search
        </button>
      </div>
    </header>
  );
}

/** Scrolls to an offer and briefly highlights it. */
export function revealOffer(id: string, setHighlight: (id: string | null) => void) {
  setHighlight(id);
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  window.setTimeout(() => setHighlight(null), 2400);
}
