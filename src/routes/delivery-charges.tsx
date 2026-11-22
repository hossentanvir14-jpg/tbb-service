import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, ChevronRight, Clock, ExternalLink, MapPinned, PackageCheck, Search, ShieldCheck, Truck } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { useDelivery } from "@/components/cms/CmsProvider";
import { useEditMode } from "@/components/cms/EditMode";
import { InlineList, InlineText } from "@/components/cms/InlineEdit";
import { CATEGORY_TONE, DeliveryResultCard } from "@/components/delivery/DeliveryBits";
import { Input } from "@/components/ui/input";
import { entryNames } from "@/lib/courier";
import { CATEGORY_ORDER, formatCharge, quickDeliveryCheck, type ChargeCategory, type DeliveryConfig } from "@/lib/delivery";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Paikarighor Delivery Charges";
const SCOPE = "delivery-charges";

export const Route = createFileRoute("/delivery-charges")({
  head: () => ({
    meta: [
      { title: `${TITLE} — ${SITE_NAME}` },
      { name: "description", content: "Official Paikarighor delivery charges: Inside Dhaka ৳70, Dhaka suburbs ৳100, outside Dhaka ৳120, area lists and HIAN Select police stations." },
      { property: "og:title", content: `${TITLE} — ${SITE_NAME}` },
      { property: "og:description", content: "ঢাকা মেট্রো, সাবার্ব ও ঢাকার বাহিরের ডেলিভারি চার্জ, সময় ও HIAN Select থানার তালিকা।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeliveryChargesPage,
});

const GLASS = "rounded-3xl border border-primary/15 bg-card/85 p-5 shadow-card backdrop-blur-md md:p-7";

function AreaChips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((e) => {
        const [en, bn] = entryNames(e);
        return (
          <li key={e} className="rounded-full border border-primary/20 bg-primary-soft/60 px-3 py-1 text-sm font-medium">
            {en}
            {bn && <span className="ms-1.5 text-muted-foreground">{bn}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function AreaList({ field, items, label }: { field: keyof DeliveryConfig; items: string[]; label: string }) {
  const { active } = useEditMode();
  if (active)
    return (
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">One per line: English | বাংলা | other spelling</p>
        <InlineList docKey="delivery" path={[field]} items={items} scope={SCOPE} label={label} />
      </div>
    );
  return <AreaChips items={items} />;
}

function Section({ icon: Icon, title, count, children, id }: { icon: typeof Truck; title: string; count?: number; children: ReactNode; id?: string }) {
  return (
    <section id={id} className={GLASS}>
      <h2 className="mb-4 flex flex-wrap items-center gap-2.5 font-display text-xl font-semibold md:text-2xl">
        <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-4" />
        </span>
        {title}
        {count !== undefined && <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-xs text-muted-foreground">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

function DeliveryChargesPage() {
  const cfg = useDelivery();
  const [q, setQ] = useState("");
  const result = useMemo(() => (q.trim().length >= 2 ? quickDeliveryCheck(q, cfg) : null), [q, cfg]);
  const text = (path: string[], value: string, label: string, multiline = false) => (
    <InlineText docKey="delivery" path={path} value={value} scope={SCOPE} label={label} multiline={multiline} />
  );
  const safeLink = /^https:\/\//i.test(cfg.notice.link) ? cfg.notice.link : null;

  return (
    <article className="pb-16">
      <header className="bg-forest text-primary-foreground">
        <div className="mx-auto max-w-6xl px-5 py-10 md:px-10 md:py-12">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-primary">Home</Link>
            <ChevronRight className="size-3.5" />
            <span className="text-sidebar-foreground">{cfg.title}</span>
          </nav>
          <h1 className="flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-5xl">
            <PackageCheck className="size-9 shrink-0 text-gold" />
            {text(["title"], cfg.title, "Page title")}
          </h1>
        </div>
      </header>

      <div className="animate-rise mx-auto max-w-6xl space-y-6 px-5 pt-8 md:px-10">
        <div className="grid gap-4 md:grid-cols-3">
          {CATEGORY_ORDER.map((k: ChargeCategory) => {
            const c = cfg.categories[k];
            const tone = CATEGORY_TONE[k];
            return (
              <div key={k} className={cn("rounded-3xl border p-6 shadow-card backdrop-blur-md transition-transform hover:-translate-y-0.5", tone.card)}>
                <p className="font-display text-lg font-semibold leading-snug">{text(["categories", k, "label"], c.label, "Category name")}</p>
                <p className={cn("mt-3 font-display text-5xl font-bold leading-none", tone.amount)}>
                  {/^\s*৳/.test(c.charge) ? "" : "৳"}{text(["categories", k, "charge"], c.charge, "Delivery charge")}
                </p>
                <p className="mt-3 flex items-center gap-1.5 font-medium">
                  <Clock className="size-4" />
                  {text(["categories", k, "time"], c.time, "Estimated delivery time")}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{text(["categories", k, "bn"], c.bn, "Bangla description")}</p>
              </div>
            );
          })}
        </div>

        <section className={GLASS} aria-labelledby="area-lookup">
          <h2 id="area-lookup" className="mb-4 flex items-center gap-2.5 font-display text-xl font-semibold md:text-2xl">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary"><Search className="size-4" /></span>
            Area Lookup
          </h2>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Type an area or thana — e.g. Uttara, Savar, Chattogram"
              aria-label="Search an area"
              className="h-12 bg-background ps-9 text-base"
            />
          </div>
          {result && (
            <div className="mt-5" aria-live="polite">
              <DeliveryResultCard courier={result.courier} delivery={result.delivery} thana={result.thana} area={result.area} verifiedLabel="Verified — official area list" />
              {result.delivery.status !== "verified" && (
                <p className="mt-3 text-sm">
                  সম্পূর্ণ ঠিকানা যাচাই করতে{" "}
                  <Link to="/delivery-courier-check" className="font-semibold text-primary underline">Delivery Partner Check</Link> ব্যবহার করুন।
                </p>
              )}
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section icon={MapPinned} title="Dhaka North City Areas" count={cfg.northAreas.length}>
            <AreaList field="northAreas" items={cfg.northAreas} label="Dhaka North City Areas" />
          </Section>
          <Section icon={MapPinned} title="Dhaka South City Areas" count={cfg.southAreas.length}>
            <AreaList field="southAreas" items={cfg.southAreas} label="Dhaka South City Areas" />
          </Section>
          <Section icon={Truck} title="Suburbs of Dhaka" count={cfg.suburbAreas.length}>
            <AreaList field="suburbAreas" items={cfg.suburbAreas} label="Suburbs of Dhaka" />
          </Section>
          <Section icon={Truck} title="All Other Bangladesh Locations">
            <p className="leading-relaxed">{text(["otherNote"], cfg.otherNote, "Other locations note", true)}</p>
            <p className="mt-3 font-semibold">
              {formatCharge(cfg.categories.outside.charge)} · {cfg.categories.outside.time}
            </p>
          </Section>
        </div>

        <Section icon={ShieldCheck} title="HIAN Select Police Stations" count={cfg.hianThanas.length} id="hian-select">
          <p className="mb-4 text-sm text-muted-foreground">
            এই থানাগুলোর আওতাধীন এলাকায় HIAN Select ডেলিভারি করে; বাকি সব এলাকায় Pathao। কুরিয়ার বদলালেও ডেলিভারি চার্জ বদলায় না।
          </p>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-tone-green/40 bg-tone-green/10 px-3.5 py-1.5 text-sm font-semibold text-tone-green">
            <Clock className="size-4" /> HIAN Delivery Time: {text(["hianTime"], cfg.hianTime, "HIAN delivery time")}
          </p>
          <AreaList field="hianThanas" items={cfg.hianThanas} label="HIAN Select police stations" />
        </Section>

        <section className="rounded-3xl border border-gold/40 bg-gold-soft/50 p-5 shadow-card backdrop-blur-md md:p-7" aria-labelledby="delivery-notice">
          <h2 id="delivery-notice" className="mb-4 flex items-center gap-2.5 font-display text-xl font-semibold md:text-2xl">
            <span className="grid size-9 place-items-center rounded-xl bg-gold-gradient text-sidebar-primary-foreground"><BellRing className="size-4" /></span>
            {text(["notice", "title"], cfg.notice.title, "Notice title")}
          </h2>
          <p className="leading-relaxed">{text(["notice", "body"], cfg.notice.body, "Notice text", true)}</p>
          <p className="mt-4 font-semibold">{text(["notice", "listTitle"], cfg.notice.listTitle, "Notice list title")}</p>
          <NoticeList items={cfg.notice.thanas} />
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {safeLink && (
              <a href={safeLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-card hover:opacity-90">
                <ExternalLink className="size-4" /> Official notice
              </a>
            )}
            <EditNoticeLink value={cfg.notice.link} />
          </div>
        </section>
      </div>
    </article>
  );
}

function NoticeList({ items }: { items: string[] }) {
  const { active } = useEditMode();
  if (active) return <InlineList docKey="delivery" path={["notice", "thanas"]} items={items} ordered scope={SCOPE} label="Notice police stations" className="mt-2" />;
  return (
    <ol className="mt-2 grid list-decimal gap-x-8 gap-y-1 ps-6 marker:font-semibold marker:text-primary sm:grid-cols-2 lg:grid-cols-3">
      {items.map((t, i) => <li key={`${t}-${i}`}>{t}</li>)}
    </ol>
  );
}

function EditNoticeLink({ value }: { value: string }) {
  const { active } = useEditMode();
  if (!active) return null;
  return (
    <span className="min-w-0 break-all text-sm">
      Notice link: <InlineText docKey="delivery" path={["notice", "link"]} value={value} scope={SCOPE} label="Notice link" />
    </span>
  );
}
