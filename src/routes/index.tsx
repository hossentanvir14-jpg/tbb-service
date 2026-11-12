import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Coffee,
  Copy,
  Droplets,
  ExternalLink,
  Flower2,
  Globe,
  Heart,
  Phone,
  Search,
  Sparkles,
  Sprout,
  Stethoscope,
  Tags,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import heroImage from "@/assets/herbal-hero.jpg";
import { KIND_ICON } from "@/components/portal/kind-icons";
import { SmartLink } from "@/components/portal/RichText";
import { SEARCH_PLACEHOLDER, SearchDialog } from "@/components/portal/SearchDialog";
import { categoryId } from "@/lib/portal-search";
import { offers } from "@/lib/push-sell";
import { getPage, home, imageUrl, isInternal, pages, SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PKG Service Portal — পাইকারিঘর" },
      {
        name: "description",
        content: "Hair, Face, Body, Lip & Maju product pages, FAQ, SOP, guidelines and helpline numbers for the পাইকারিঘর service team.",
      },
      { property: "og:title", content: "PKG Service Portal — পাইকারিঘর" },
      {
        property: "og:description",
        content: "Product details, FAQ, SOP and guidelines for the পাইকারিঘর service team.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function photoFor(href: string) {
  const p = pages.find((x) => `/${x.slug}` === href);
  return p?.photo ? imageUrl(p.photo) : undefined;
}

type CategoryStyle = { icon: LucideIcon; text: string; bg: string; soft: string; border: string; ring: string };
/** Accent per product category, keyed by the original category label. */
const CATEGORY_STYLE: Record<string, CategoryStyle> = {
  Hair: { icon: Sprout, text: "text-cat-hair", bg: "bg-cat-hair", soft: "from-cat-hair-soft", border: "border-cat-hair/30 hover:border-cat-hair/60", ring: "ring-cat-hair/50" },
  Face: { icon: Flower2, text: "text-cat-face", bg: "bg-cat-face", soft: "from-cat-face-soft", border: "border-cat-face/30 hover:border-cat-face/60", ring: "ring-cat-face/50" },
  Body: { icon: Droplets, text: "text-cat-body", bg: "bg-cat-body", soft: "from-cat-body-soft", border: "border-cat-body/30 hover:border-cat-body/60", ring: "ring-cat-body/50" },
  "Lip & Maju": { icon: Heart, text: "text-cat-lip", bg: "bg-cat-lip", soft: "from-cat-lip-soft", border: "border-cat-lip/30 hover:border-cat-lip/60", ring: "ring-cat-lip/50" },
};
const FALLBACK_STYLE: CategoryStyle = { icon: Sparkles, text: "text-primary", bg: "bg-primary", soft: "from-primary-soft", border: "border-primary/20 hover:border-primary/45", ring: "ring-primary/40" };
const styleFor = (label: string) => CATEGORY_STYLE[label] ?? FALLBACK_STYLE;

/** Opens a category: scrolls to its product list on this page and briefly highlights it. */
let highlightTimer: number | undefined;
function openCategory(id: string, setHighlight: (id: string | null) => void) {
  setHighlight(id);
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  window.clearTimeout(highlightTimer);
  highlightTimer = window.setTimeout(() => setHighlight(null), 2200);
}

function CategorySlab({ label, links, onOpen }: { label: string; links: { label: string; href: string }[]; onOpen: () => void }) {
  const st = styleFor(label);
  const Icon = st.icon;
  const photos = links.map((l) => photoFor(l.href)).filter(Boolean).slice(0, 3) as string[];
  return (
    <a
      href={`#${categoryId(label)}`}
      onClick={(e) => {
        e.preventDefault();
        history.replaceState(null, "", `#${categoryId(label)}`);
        onOpen();
      }}
      className={cn(
        "group relative flex min-h-[8.5rem] flex-col justify-between overflow-hidden rounded-2xl border bg-gradient-to-br to-card p-4 sm:min-h-[9.5rem] sm:p-5 shadow-card outline-none transition-all duration-200",
        "hover:-translate-y-1 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0 active:scale-[0.98]",
        st.soft,
        st.border,
      )}
    >
      <span aria-hidden className={cn("absolute -right-8 -top-8 size-28 rounded-full opacity-10 transition-transform duration-300 group-hover:scale-125", st.bg)} />
      <span className="flex items-start justify-between gap-3">
        <span className={cn("grid size-12 place-items-center rounded-2xl text-primary-foreground shadow-card", st.bg)}>
          <Icon className="size-6" />
        </span>
        <ArrowUpRight className={cn("size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5", st.text)} />
      </span>
      <span className="mt-4 flex items-end justify-between gap-3">
        <span>
          <span className={cn("block font-display text-2xl font-bold tracking-tight", st.text)}>{label}</span>
          <span className="text-sm text-muted-foreground">
            {links.length} {links.length === 1 ? "product" : "products"}
          </span>
        </span>
        {photos.length > 0 && (
          <span className="hidden -space-x-3 sm:flex">
            {photos.map((src) => (
              <img key={src} src={src} alt="" loading="lazy" className="size-9 rounded-full border-2 border-card object-cover" />
            ))}
          </span>
        )}
      </span>
    </a>
  );
}

function GroupCard({
  label,
  links,
  index,
  id,
  highlighted = false,
}: {
  label: string;
  links: { label: string; href: string }[];
  index: number;
  id?: string;
  highlighted?: boolean;
}) {
  const st = id ? styleFor(label) : undefined;
  return (
    <section
      id={id}
      className={cn(
        "animate-rise flex scroll-mt-6 flex-col rounded-2xl border border-primary/20 bg-card p-5 shadow-card transition-shadow hover:shadow-lift",
        highlighted && cn("ring-2", st?.ring),
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <h3 className={cn("mb-3 flex items-center gap-2 font-display text-xl font-semibold", st?.text ?? "text-primary")}>
        <span aria-hidden className={cn("h-5 w-1 rounded-full", st?.bg ?? "bg-gold-gradient")} />
        {label}
      </h3>
      <ul className={links.length > 3 ? "grid gap-1.5 sm:grid-cols-2" : "space-y-1.5"}>
        {links.map((l) => {
          const photo = photoFor(l.href);
          return (
            <li key={l.label + l.href}>
              <SmartLink
                href={l.href}
                className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-accent"
              >
                {photo ? (
                  <img src={photo} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold">
                    <Sparkles className="size-4" />
                  </span>
                )}
                <span className="flex-1 leading-snug">{l.label}</span>
                <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
              </SmartLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Premium portal link card: the whole card is the link; external targets open in a new tab. */
function PortalCard({ label, href, wide = false }: { label: string; href: string; wide?: boolean }) {
  const external = !isInternal(href);
  const page = external ? undefined : getPage(href.slice(1));
  const Icon = wide ? Coffee : page ? KIND_ICON[page.kind] : Globe;
  return (
    <SmartLink
      href={href}
      className={
        "group relative flex h-full min-h-[5.5rem] items-center gap-4 overflow-hidden rounded-2xl border border-primary/20 bg-card px-5 py-4 shadow-card outline-none transition-all duration-200 " +
        "hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0 active:scale-[0.985] " +
        (wide ? "md:min-h-[6.5rem] md:px-7" : "")
      }
    >
      <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-gold-gradient opacity-0 transition-opacity group-hover:opacity-100" />
      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-primary/15 bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
        <Icon className="size-[1.1rem]" />
      </span>
      <span className={"min-w-0 flex-1 break-words font-medium leading-snug " + (wide ? "font-display text-xl font-semibold md:text-2xl" : "")}>
        {label}
      </span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-background text-gold transition-all group-hover:border-gold/50 group-hover:bg-gold-soft">
        {external ? (
          <ExternalLink className="size-4" />
        ) : (
          <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        )}
      </span>
      {external && <span className="sr-only">(নতুন ট্যাবে খুলবে)</span>}
    </SmartLink>
  );
}

function ContactCard({ label, number }: { label: string; number: string }) {
  const [copied, setCopied] = useState(false);
  const isPay = /payment/i.test(label);
  const Icon = isPay ? Wallet : Phone;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-sidebar-border bg-sidebar-accent/70 p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-sidebar-muted">{label}</p>
        <p className="font-display text-xl font-semibold tracking-wide">{number}</p>
      </div>
      <button
        type="button"
        aria-label={`Copy ${label}`}
        onClick={() => {
          void navigator.clipboard?.writeText(number);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
        className="rounded-lg p-2 text-sidebar-muted transition-colors hover:bg-sidebar hover:text-sidebar-primary"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

function Index() {
  // The original homepage shows the "Non-Voice Order Cancel Guideline" button twice; show it once.
  const resources = home.resources.filter(
    (r, i, arr) => arr.findIndex((x) => x.label === r.label && x.href === r.href) === i,
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  // Search results for a category land here as /#category-hair.
  const hash = useLocation({ select: (l) => l.hash });
  useEffect(() => {
    if (hash.startsWith("category-")) openCategory(hash, setHighlight);
  }, [hash]);
  return (
    <div className="pb-16">
      <section className="relative overflow-hidden bg-forest text-primary-foreground">
        <img
          src={heroImage}
          alt=""
          width={1600}
          height={640}
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-sidebar via-sidebar/85 to-transparent" />
        <div className="relative mx-auto max-w-6xl px-5 py-14 md:px-10 md:py-20">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-sidebar-primary/40 bg-sidebar/60 px-3 py-1 text-sm text-sidebar-primary">
            <span className="size-1.5 rounded-full bg-sidebar-primary" /> পাইকারিঘর
          </p>
          <h1 className="max-w-xl font-display text-4xl font-bold tracking-tight md:text-6xl">{SITE_NAME}</h1>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="mt-7 flex w-full max-w-xl items-center gap-3 rounded-2xl border border-sidebar-primary/40 bg-card px-4 py-3.5 text-left text-muted-foreground shadow-lift transition-all hover:border-sidebar-primary hover:shadow-card focus-visible:ring-2 focus-visible:ring-ring outline-none"
          >
            <Search className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate">{SEARCH_PLACEHOLDER}</span>
            <span className="hidden shrink-0 rounded-lg bg-primary px-3 py-1 text-sm font-medium text-primary-foreground sm:inline">Search</span>
          </button>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-5 pt-10 md:px-10">
        <section aria-label="Product categories" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {home.productGroups.map((g) => (
              <CategorySlab
                key={g.label}
                label={g.label}
                links={g.links}
                onOpen={() => openCategory(categoryId(g.label), setHighlight)}
              />
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {home.productGroups.map((g, i) => (
              <GroupCard
                key={g.label}
                id={categoryId(g.label)}
                highlighted={highlight === categoryId(g.label)}
                label={g.label}
                links={g.links}
                index={i}
              />
            ))}
          </div>
        </section>

        <section>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {home.faqGroups.map((g, i) => (
              <GroupCard key={g.label} label={g.label} links={g.links} index={i + 4} />
            ))}
          </div>
        </section>

        <section>
          <div className="grid auto-rows-fr gap-3 md:grid-cols-2 lg:grid-cols-3 md:gap-4">
            {resources.map((r, i) => (
              <PortalCard key={`${r.label}-${i}`} label={r.label} href={r.href} />
            ))}
          </div>
          <Link
            to="/delivery-courier-check"
            className="group mt-5 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift"
          >
            <span className="flex items-center gap-3 font-display text-2xl font-semibold">
              <Truck className="size-6 text-gold" />
              {home.courierCheck.label}
            </span>
            <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </Link>
          <SmartLink
            href={home.special.href}
            className="group mt-4 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift"
          >
            <span className="flex items-center gap-3 font-display text-2xl font-semibold">
              <Sparkles className="size-6 text-gold" />
              {home.special.label}
            </span>
            <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </SmartLink>
          <div className="mt-4">
            <PortalCard label={home.breakPortal.label} href={home.breakPortal.href} wide />
          </div>
          <Link
            to="/acne-free-consultancy"
            className="group mt-4 flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-primary/25 bg-primary-soft/70 p-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift active:scale-[0.99]"
          >
            <span className="flex items-center gap-3 font-display text-2xl font-semibold text-secondary-foreground">
              <span className="grid size-11 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground">
                <Stethoscope className="size-5" />
              </span>
              {home.acneConsultancy.label}
            </span>
            <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </Link>
          <Link
            to="/push-sell-offer-campaign"
            className="group mt-4 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift transition-transform hover:-translate-y-0.5"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-3 font-display text-2xl font-semibold">
              <Tags className="size-6 shrink-0 text-gold" />
              {home.pushSellCampaign.label}
              <span className="rounded-full border border-sidebar-primary/40 px-2.5 py-0.5 font-sans text-xs font-medium text-sidebar-primary">
                {offers.length} Offers
              </span>
            </span>
            <ArrowUpRight className="size-6 shrink-0 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </Link>
        </section>

        <section className="rounded-3xl bg-sidebar p-5 text-sidebar-foreground shadow-lift md:p-8">
          <div className="grid gap-3 md:grid-cols-2">
            {home.contacts.map((c) => (
              <ContactCard key={c.label} label={c.label} number={c.number} />
            ))}
          </div>
        </section>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
