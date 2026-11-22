import { BadgePercent, Check, Copy, Gift, Sparkles, Truck, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { InlineText } from "@/components/cms/InlineEdit";
import type { DocumentKey } from "@/lib/cms-model";
import type { CmsPath } from "@/lib/cms-patch";
import { offerTypes, type Offer, type OfferType } from "@/lib/push-sell";

export const TYPE_ICON: Record<OfferType, LucideIcon> = {
  Discount: BadgePercent,
  "Free Delivery": Truck,
  "Free Gift": Gift,
};

export function TypeBadges({ offer, className }: { offer: Offer; className?: string }) {
  const types = offerTypes(offer);
  if (!types.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {types.map((t) => {
        const Icon = TYPE_ICON[t];
        return (
          <span
            key={t}
            className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-secondary-foreground"
          >
            <Icon className="size-3.5" />
            {t}
          </span>
        );
      })}
    </div>
  );
}

/** Plain-text copy of an offer, using the labels and values exactly as stored. */
export function offerCopyText(o: Offer) {
  return [
    o.name,
    o.nameBn,
    ...o.details.map((d) => `${d.label}: ${d.value}`),
    o.regular && `${o.regularLabel ?? "Regular Price"}: ${o.regular}`,
    o.final && `${o.finalLabel ?? "Final Price"}: ${o.final}`,
    o.benefit && (o.benefitLabel ? `${o.benefitLabel}: ${o.benefit}` : o.benefit),
  ]
    .filter(Boolean)
    .join("\n");
}

function CopyOfferButton({ offer }: { offer: Offer }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy offer details: ${offer.name}`}
      title="Copy offer details"
      onClick={() => {
        void navigator.clipboard?.writeText(offerCopyText(offer));
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1400);
      }}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-primary/20 px-2 py-1 text-xs font-medium text-secondary-foreground transition-colors hover:bg-primary-soft"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function OfferCard({
  offer,
  highlighted = false,
  copyable = false,
  edit,
}: {
  offer: Offer;
  highlighted?: boolean;
  /** Shows a Copy button that copies the offer details. */
  copyable?: boolean;
  /** Where the offer is stored, so its text can be typed in place in Edit Mode. */
  edit?: { docKey: DocumentKey; path: CmsPath; scope: string } | undefined;
}) {
  const T = (sub: CmsPath, value: string, label: string, multiline = false) =>
    edit ? <InlineText docKey={edit.docKey} path={[...edit.path, ...sub]} value={value} scope={edit.scope} label={`${offer.name} · ${label}`} multiline={multiline} /> : value;
  const reduced = offer.regular && offer.final && offer.regular !== offer.final;
  return (
    <article
      id={offer.id}
      className={cn(
        "group flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-lift",
        highlighted && "border-primary ring-2 ring-primary/40",
      )}
    >
      <span aria-hidden className="h-1 w-full bg-gold-gradient opacity-60 transition-opacity group-hover:opacity-100" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <header>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-xl font-semibold leading-snug text-primary">{T(["name"], offer.name, "offer name")}</h3>
            {copyable && <CopyOfferButton offer={offer} />}
          </div>
          {offer.nameBn && <p className="mt-0.5 text-[0.95rem] text-muted-foreground">{T(["nameBn"], offer.nameBn, "Bangla name")}</p>}
          <TypeBadges offer={offer} className="mt-3" />
        </header>

        {offer.details.length > 0 && (
          <dl className="space-y-2 text-[0.95rem]">
            {offer.details.map((d, i) => (
              <div key={d.label}>
                <dt className="text-xs font-semibold text-muted-foreground">{T(["details", i, "label"], d.label, "detail label")}</dt>
                <dd className="leading-snug">{T(["details", i, "value"], d.value, d.label, true)}</dd>
              </div>
            ))}
          </dl>
        )}

        {offer.benefit && (
          <div className="rounded-xl border border-primary/20 bg-primary-soft/60 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles className="size-3.5" /> Offer Benefit
            </p>
            <p className="mt-1 font-medium leading-snug text-secondary-foreground">{T(["benefit"], offer.benefit, "offer benefit", true)}</p>
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 rounded-xl bg-forest px-4 py-3 text-primary-foreground">
          {offer.final ? (
            <>
              <div>
                <p className="text-xs text-sidebar-muted">{offer.finalLabel ?? "Final Price"}</p>
                <p className="font-display text-2xl font-bold text-sidebar-highlight">{T(["final"], offer.final, "final price")}</p>
              </div>
              {offer.regular && (
                <div className="text-end">
                  <p className="text-xs text-sidebar-muted">{offer.regularLabel ?? "Regular Price"}</p>
                  <p className={cn("font-medium", reduced && "line-through opacity-75")}>{T(["regular"], offer.regular, "regular price")}</p>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-sidebar-muted">Price: Not specified</p>
          )}
        </div>
      </div>
    </article>
  );
}
