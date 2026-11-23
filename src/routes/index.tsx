import { AddProductCard } from "@/components/cms/AddProduct";
import { ImageControls } from "@/components/cms/ImageControls";
import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEditMode } from "@/components/cms/EditMode";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Coffee,
  Copy,
  ExternalLink,
  Gift,
  LayoutDashboard,
  LogIn,
  LogOut,
  Globe,
  Phone,
  Search,
  Sparkles,
  Stethoscope,
  Tags,
  Truck,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";

import heroImage from "@/assets/herbal-hero.jpg";
import { pageIcon } from "@/components/portal/kind-icons";
import { SmartLink } from "@/components/portal/RichText";
import { SEARCH_PLACEHOLDER, SearchDialog } from "@/components/portal/SearchDialog";
import { categoryId } from "@/lib/portal-search";
import { offers } from "@/lib/push-sell";
import { getPage, home, imageUrl, isInternal, pages, SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useSiteContent, usePushSell, contentQuery, useCmsBundle, useDelivery, useReferral } from "@/components/cms/CmsProvider";
import type { LucideIcon } from "lucide-react";
import { AddToList, EditableItem, LinkScope } from "@/components/cms/Editable";
import { InlineText } from "@/components/cms/InlineEdit";
import type { ReactNode } from "react";
import type { HomeData } from "@/lib/site";
import { cmsHead } from "@/lib/cms-head";
import { ManagePagesEntry } from "@/components/cms/ManagePages";
import { PinnedSlab } from "@/components/cms/PinControls";
import { NodeView, SectionShell } from "@/components/portal/PageContent";
import { pinnedItems } from "@/lib/pages";
import type { SitePage } from "@/lib/site";
import { isCampaignLive, monthlyEarnings, rules, taka } from "@/lib/referral";

export const Route = createFileRoute("/")({
  loader: async ({context}) => ({documents:await context.queryClient.ensureQueryData(contentQuery).catch(()=>[])}),
  head: ({loaderData}) => cmsHead(loaderData?.documents??[],"Home","Hair, Face, Body, Lip & Maju product pages, FAQ, SOP, guidelines and helpline numbers for the পাইকারিঘর service team."),
  component: Index,
});

function photoFor(href: string, pages: ReturnType<typeof useSiteContent>["pages"], imageUrl: (key: string) => string | undefined) {
  const p = pages.find((x) => `/${x.slug}` === href);
  return p?.photo ? imageUrl(p.photo) : undefined;
}

/** Opens a category: scrolls to its product list on this page and briefly highlights it. */
let highlightTimer: number | undefined;
function openCategory(id: string, setHighlight: (id: string | null) => void) {
  setHighlight(id);
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  window.clearTimeout(highlightTimer);
  highlightTimer = window.setTimeout(() => setHighlight(null), 2200);
}

/** Product entries in the home-page product categories (Hair, Face, Body, Lip & Maju) open in a new browser tab. */
const LINK_TEMPLATE = () => [{ label: "Link", value: { label: "", href: "/" } }];

function GroupCard({
  label,
  links,
  index,
  id,
  highlighted = false,
  tinted = false,
  newTab = false,
  path,
}: {
  /** Where this group is stored (home.productGroups.N), for on-page editing. */
  path: ["home", "productGroups" | "faqGroups", number];
  label: string;
  links: { label: string; href: string }[];
  index: number;
  /** Scroll target for category search results (/#category-hair). */
  id?: string;
  highlighted?: boolean;
  /** Subtle green background for the product category cards. */
  tinted?: boolean;
  /** Open each product page in a new browser tab (the four product categories). */
  newTab?: boolean;
}) {
  const { pages, imageUrl } = useSiteContent();
  const raw = (useCmsBundle().site as unknown as { home: HomeData }).home[path[1]][path[2]]!;
  const scope = "home";
  return (
    <section
      id={id}
      className={cn(
        "animate-rise flex scroll-mt-6 flex-col rounded-2xl border border-primary/20 p-5 shadow-card transition-shadow hover:shadow-lift",
        tinted ? "bg-surface-green" : "bg-card",
        highlighted && "ring-2 ring-primary/40",
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-primary">
        <span aria-hidden className="h-5 w-1 rounded-full bg-gold-gradient" />
        <InlineText path={[...path, "label"]} value={raw.label} scope={scope} label={`${label} · category name`} />
      </h3>
      <ul className={links.length > 3 ? "grid gap-1.5 sm:grid-cols-2" : "space-y-1.5"}>
        {links.map((l) => {
          const photo = photoFor(l.href, pages, imageUrl);
          return (
            <EditableItem key={l.label + l.href} as="li" listPath={[...path, "links"]} list={raw.links} index={raw.links.indexOf(l)} scope={scope} label={`${label} · link`} links templates={LINK_TEMPLATE}>
              <SmartLink
                href={l.href}
                newTab={newTab}
                className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-accent"
              >
                {photo ? (
                  <img src={photo} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold">
                    <Sparkles className="size-4" />
                  </span>
                )}
                <span className="flex-1 leading-snug"><InlineText path={[...path, "links", raw.links.indexOf(l), "label"]} value={l.label} scope={scope} label={`${label} · link`} /></span>
                <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
              </SmartLink>
            </EditableItem>
          );
        })}
      </ul>
      {!raw.links.length && <AddToList listPath={[...path, "links"]} list={raw.links} scope={scope} label="Link" links templates={LINK_TEMPLATE} />}
    </section>
  );
}

/** Premium portal link card: the whole card is the link; external targets open in a new tab. */
function PortalCard({
  label,
  href,
  wide = false,
  tinted = false,
  glass,
  icon,
}: {
  label: ReactNode;
  href: string;
  /** Overrides the icon picked from the destination page. */
  icon?: LucideIcon;
  wide?: boolean;
  tinted?: boolean;
  /** Premium solid slab style for the two Break Portal links. */
  glass?: "lavender" | "emerald";
}) {
  const { getPage } = useSiteContent();
  const external = !isInternal(href);
  const page = external ? undefined : getPage(href.slice(1));
  const Icon = icon ?? (wide ? Coffee : page ? pageIcon(page) : Globe);
  if (glass) {
    return (
      <SmartLink
        href={href}
        className={
          `premium-slab slab-${glass} group relative flex h-full min-h-[5.5rem] items-center gap-4 overflow-hidden rounded-2xl px-5 py-4 outline-none ` +
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
          (wide ? "md:min-h-[6.5rem] md:px-7" : "")
        }
      >
        <span className="slab-icon relative grid size-12 shrink-0 place-items-center rounded-xl">
          <Icon className="size-5" />
        </span>
        <span className="relative min-w-0 flex-1">
          <span aria-hidden className="slab-kicker mb-1.5 block h-0.5 w-8 rounded-full bg-current" />
          <span className={"block break-words font-display font-semibold leading-snug tracking-tight " + (wide ? "text-xl md:text-2xl" : "text-lg")}>
            {label}
          </span>
        </span>
        <span className="slab-arrow relative grid size-9 shrink-0 place-items-center rounded-full">
          {external ? <ExternalLink className="size-4" /> : <ArrowUpRight className="size-4" />}
        </span>
        {external && <span className="sr-only">(নতুন ট্যাবে খুলবে)</span>}
      </SmartLink>
    );
  }
  return (
    <SmartLink
      href={href}
      className={
        "group relative flex h-full min-h-[5.5rem] items-center gap-4 overflow-hidden rounded-2xl border border-primary/20 " +
        (tinted ? "bg-surface-green" : "bg-card") +
        " px-5 py-4 shadow-card outline-none transition-all duration-200 " +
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

function ContactCard({ label, number, labelNode, numberNode }: { label: string; number: string; labelNode?: ReactNode; numberNode?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const isPay = /payment/i.test(label);
  const Icon = isPay ? Wallet : Phone;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-sidebar-border bg-sidebar-accent/70 p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-sidebar-muted">{labelNode ?? label}</p>
        {/outbound helpline/i.test(label) ? (
          <a
            href={`tel:${number}`}
            className="font-display text-xl font-semibold tracking-wide underline-offset-4 hover:text-sidebar-primary hover:underline"
          >
            {numberNode ?? number}
          </a>
        ) : (
          <p className="font-display text-xl font-semibold tracking-wide">{numberNode ?? number}</p>
        )}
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

/** Dedicated official-website element: globe, name and the web address shown together, the whole card is the link. */
function OfficialWebsiteCard({ label, href }: { label: ReactNode; href: string }) {
  const host = href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="group flex h-full items-center gap-4 rounded-2xl border border-primary/25 bg-card p-5 shadow-card outline-none transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-ring">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-forest text-sidebar-highlight shadow-card"><Globe className="size-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-primary">Official website</span>
        <span className="block font-display text-lg font-semibold leading-snug text-foreground">{label}</span>
        <span className="mt-0.5 block truncate font-mono text-sm text-muted-foreground group-hover:text-primary">{host}</span>
      </span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><ExternalLink className="size-4" /></span>
      <span className="sr-only">(নতুন ট্যাবে খুলবে)</span>
    </a>
  );
}

/** Dedicated delivery-information element: truck, heading and the three official charges aligned in one card. */
function DeliveryChargesCard({ title, delivery }: { title: ReactNode; delivery: ReturnType<typeof useDelivery> }) {
  const cats = [delivery.categories.inside, delivery.categories.suburb, delivery.categories.outside];
  return (
    <Link to="/delivery-charges"
      className="group flex h-full flex-col gap-3 rounded-2xl border border-primary/25 bg-surface-green p-5 shadow-card outline-none transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-card"><Truck className="size-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-primary">Delivery information</span>
          <span className="block font-display text-lg font-semibold leading-snug text-foreground">{title}</span>
        </span>
        <ArrowUpRight className="size-5 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
      <span className="grid grid-cols-3 gap-2">
        {cats.map((c) => (
          <span key={c.label} className="rounded-xl border border-primary/15 bg-card px-2 py-2 text-center">
            <span className="block font-display text-lg font-bold text-primary">৳{String(c.charge).replace(/[^\d.]/g, "")}</span>
            <span className="block text-[0.7rem] leading-tight text-muted-foreground">{c.short || c.label}</span>
          </span>
        ))}
      </span>
    </Link>
  );
}

/** Sections pinned to the Home page, campaign-style, in priority order. */
function HomePinned() {
  const site = useCmsBundle().site as unknown as { pages: SitePage[] };
  const items = pinnedItems(site.pages, "home");
  if (!items.length) return null;
  return (
    <section className="space-y-5" aria-label="Pinned">
      {items.map((it) => {
        const copyable = ["faq", "sop", "guideline", "offer"].includes(it.page.kind);
        return (
          <SectionShell key={`${it.page.slug}-${it.nodeIndex}`} page={it.page} pageIndex={it.pageIndex} nodeIndex={it.nodeIndex} node={it.node} count={it.page.nodes.length}>
            <PinnedSlab title={it.pin.title || it.page.title} from={it.pin.title ? it.page.title : undefined} cta={{ label: it.pin.cta || "Open page", href: it.pin.href || `/${it.page.slug}` }}>
              <NodeView node={it.node} copyable={copyable} loc={{ path: ["pages", it.pageIndex, "nodes", it.nodeIndex], scope: it.page.slug, title: it.page.title }} />
            </PinnedSlab>
          </SectionShell>
        );
      })}
    </section>
  );
}

/** Top-right admin entry on the Home page: Admin Login for visitors, Dashboard + Sign out for signed-in accounts. */
function AdminEntry() {
  const { signedIn, role } = useEditMode();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const pill = "inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-3 py-1.5 text-sm font-medium text-primary-foreground backdrop-blur-xl transition-colors hover:bg-primary-foreground/20 focus-visible:ring-2 focus-visible:ring-ring outline-none";
  async function signOut() {
    await qc.cancelQueries();
    await supabase.auth.signOut();
    void qc.invalidateQueries();
    await navigate({ to: "/", replace: true });
  }
  return (
    <div className="absolute end-4 top-4 z-10 flex flex-wrap justify-end gap-2 md:end-8 md:top-6">
      {!signedIn ? (
        <Link to="/auth" className={pill}><LogIn className="size-4" />Admin Login</Link>
      ) : (
        <>
          {role && <ManagePagesEntry className={pill} />}
          {role && <Link to="/admin" className={pill}><LayoutDashboard className="size-4" /><span className="hidden sm:inline">Admin Dashboard</span><span className="sm:hidden">Dashboard</span></Link>}
          <button type="button" onClick={() => void signOut()} className={pill}><LogOut className="size-4" />Sign out</button>
        </>
      )}
    </div>
  );
}

/** Campaign entry right below the portal search: always visible while the campaign runs. */
function ReferralHeroEntry() {
  const cfg = useReferral();
  if (!isCampaignLive(cfg)) return null;
  const r = rules(cfg);
  return (
    <Link
      to="/referral-campaign"
      className="group mt-4 flex w-full max-w-xl flex-wrap items-center gap-3 rounded-2xl border border-sidebar-highlight/50 bg-sidebar/70 px-4 py-3 text-primary-foreground shadow-lift backdrop-blur-md outline-none transition-colors hover:bg-sidebar focus-visible:ring-2 focus-visible:ring-sidebar-highlight"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sidebar-highlight/20 text-sidebar-highlight"><Gift className="size-5" /></span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-display font-bold">{cfg.title}</span>
        <span className="text-sm text-sidebar-foreground">{taka(r.reward)} per referral · up to {taka(monthlyEarnings(r.target, r).total)}/month</span>
      </span>
      <span className="animate-referral-pulse shrink-0 rounded-xl bg-primary px-3.5 py-2 text-sm font-extrabold tracking-wide">{cfg.ctaLabel}</span>
    </Link>
  );
}

function Index() {
  const { home, SITE_NAME, settings } = useSiteContent();
  const { offers } = usePushSell();
  const raw = (useCmsBundle().site as unknown as { home: HomeData }).home;
  /** Label of one of the named home cards, typed in place in Edit Mode. */
  const cardLabel = (k: "courierCheck" | "special" | "pushSellCampaign" | "acneConsultancy" | "breakPortal" | "upSellBreakPortal") =>
    raw[k] ? <InlineText path={["home", k, "label"]} value={raw[k]!.label} scope="home" label={`${raw[k]!.label} card`} /> : home[k].label;
  // The original homepage shows the "Non-Voice Order Cancel Guideline" button twice; show it once.
  const allResources = home.resources.filter(
    (r, i, arr) => arr.findIndex((x) => x.label === r.label && x.href === r.href) === i,
  );
  // "Our Official Website Link" sits in its own row beside the Delivery Charges card.
  const official = allResources.find((r) => /^https?:\/\/(www\.)?paikarighor\./i.test(r.href)) ?? allResources.find((r) => /official website/i.test(r.label));
  const resources = allResources.filter((r) => r !== official);
  const delivery = useDelivery();
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  // Search results for a category land here as /#category-hair.
  const hash = useLocation({ select: (l) => l.hash });
  useEffect(() => {
    if (hash.startsWith("category-")) openCategory(hash, setHighlight);
  }, [hash]);
  return (
    <div className="pb-16">
      <section className="group/img relative overflow-hidden bg-forest text-primary-foreground">
        <img
          src={String(settings.hero || heroImage)}
          alt=""
          width={1600}
          height={640}
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-sidebar via-sidebar/85 to-transparent" />
        <AdminEntry />
        <div className="relative mx-auto max-w-6xl px-5 py-14 md:px-10 md:py-20">
          <button
            type="button"
            title="Reload page"
            onClick={() => window.location.reload()}
            className="mb-3 inline-flex cursor-pointer items-center gap-2 rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-3 py-1 text-sm font-medium text-primary-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.35),0_6px_20px_-8px_hsl(0_0%_0%/0.5)] backdrop-blur-xl transition-all hover:bg-primary-foreground/20 active:scale-95"
          >
            <span className="size-1.5 rounded-full bg-sidebar-primary" /> পাইকারিঘর
          </button>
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
          <ReferralHeroEntry />
        </div>
        <ImageControls settingKey="hero" label="Home banner" superOnly variant="bar" />
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-5 pt-10 md:px-10">
        <HomePinned />
        <section>
          <div className="grid gap-4 md:grid-cols-2">
            {home.productGroups.map((g, i) => (
              <GroupCard
                key={g.label}
                id={categoryId(g.label)}
                highlighted={highlight === categoryId(g.label)}
                label={g.label}
                links={g.links}
                index={i}
                tinted
                newTab
                path={["home", "productGroups", i]}
              />
            ))}
            <AddProductCard className="md:col-span-2 min-h-32" />
          </div>
        </section>

        <section>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {home.faqGroups.map((g, i) => (
              <GroupCard key={g.label} label={g.label} links={g.links} index={i + 4} path={["home", "faqGroups", i]} />
            ))}
          </div>
        </section>

        <section>
          <div className="grid auto-rows-fr gap-3 md:grid-cols-2 lg:grid-cols-3 md:gap-4">
            {resources.map((r, i) => (
              <EditableItem key={`${r.label}-${i}`} listPath={["home", "resources"]} list={raw.resources} index={raw.resources.indexOf(r)} scope="home" label="Portal link" links templates={LINK_TEMPLATE} className="h-full">
                <PortalCard label={<InlineText path={["home", "resources", raw.resources.indexOf(r), "label"]} value={r.label} scope="home" label="Portal link" />} href={r.href} tinted />
              </EditableItem>
            ))}
          </div>
          <div className="mt-5 grid gap-3 md:mt-6 md:grid-cols-2 md:gap-4" aria-label="Official website and delivery charges">
            {official && (
              <EditableItem listPath={["home", "resources"]} list={raw.resources} index={raw.resources.indexOf(official)} scope="home" label="Portal link" links templates={LINK_TEMPLATE} className="h-full">
                <OfficialWebsiteCard label={<InlineText path={["home", "resources", raw.resources.indexOf(official), "label"]} value={official.label} scope="home" label="Portal link" />} href={official.href} />
              </EditableItem>
            )}
            <DeliveryChargesCard title={<InlineText docKey="delivery" path={["title"]} value={delivery.title} scope="delivery-charges" label="Delivery Charges card" />} delivery={delivery} />
          </div>
          <Link
            to="/delivery-courier-check"
            className="group mt-5 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift"
          >
            <span className="flex items-center gap-3 font-display text-2xl font-semibold">
              <Truck className="size-6 text-gold" />
              {cardLabel("courierCheck")}
            </span>
            <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </Link>
          <SmartLink
            href={home.special.href}
            className="group mt-4 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift"
          >
            <span className="flex items-center gap-3 font-display text-2xl font-semibold">
              <Sparkles className="size-6 text-gold" />
              {cardLabel("special")}
            </span>
            <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </SmartLink>
          <Link
            to="/push-sell-offer-campaign"
            className="group mt-4 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-forest p-6 text-primary-foreground shadow-lift transition-transform hover:-translate-y-0.5"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-3 font-display text-2xl font-semibold">
              <Tags className="size-6 shrink-0 text-gold" />
              {cardLabel("pushSellCampaign")}
              <span className="rounded-full border border-sidebar-primary/40 px-2.5 py-0.5 font-sans text-xs font-medium text-sidebar-primary">
                {offers.length} Offers
              </span>
            </span>
            <ArrowUpRight className="size-6 shrink-0 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </Link>
          <Link
            to="/acne-free-consultancy"
            className="group mt-4 flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-primary/25 bg-primary-soft/70 p-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift active:scale-[0.99]"
          >
            <span className="flex items-center gap-3 font-display text-2xl font-semibold text-secondary-foreground">
              <span className="grid size-11 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground">
                <Stethoscope className="size-5" />
              </span>
              {cardLabel("acneConsultancy")}
            </span>
            <ArrowUpRight className="size-6 text-gold transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
          </Link>
          <div className="mt-4">
            <LinkScope path={["home", "breakPortal"]} value={raw.breakPortal} scope="home" label="Push-Sell Break Portal card">
              <PortalCard label={cardLabel("breakPortal")} href={home.breakPortal.href} wide glass="lavender" />
            </LinkScope>
          </div>
          <div className="mt-4">
            {raw.upSellBreakPortal ? (
              <LinkScope path={["home", "upSellBreakPortal"]} value={raw.upSellBreakPortal} scope="home" label="Up-Sell Break Portal card">
                <PortalCard label={cardLabel("upSellBreakPortal")} href={home.upSellBreakPortal.href} wide glass="emerald" />
              </LinkScope>
            ) : <PortalCard label={home.upSellBreakPortal.label} href={home.upSellBreakPortal.href} wide glass="emerald" />}
          </div>
        </section>

        <section className="rounded-3xl bg-sidebar p-5 text-sidebar-foreground shadow-lift md:p-8">
          <div className="grid gap-3 md:grid-cols-2">
            {home.contacts.map((c, i) => (
              <EditableItem key={c.label} listPath={["home", "contacts"]} list={raw.contacts} index={i} scope="home" label="Contact number" templates={() => [{ label: "Contact", value: { label: "", number: "" } }]}>
                <ContactCard label={c.label} number={c.number}
                  labelNode={<InlineText path={["home", "contacts", i, "label"]} value={c.label} scope="home" label="Contact name" />}
                  numberNode={<InlineText path={["home", "contacts", i, "number"]} value={c.number} scope="home" label="Contact number" />} />
              </EditableItem>
            ))}
          </div>
          {!raw.contacts.length && <AddToList listPath={["home", "contacts"]} list={raw.contacts} scope="home" label="Contact number" templates={() => [{ label: "Contact", value: { label: "", number: "" } }]} />}
        </section>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
