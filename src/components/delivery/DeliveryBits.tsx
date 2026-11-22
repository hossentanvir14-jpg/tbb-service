import { CircleCheck, CircleHelp, Clock, MapPin, Truck } from "lucide-react";
import type { ReactNode } from "react";

import type { ChargeCategory, DeliveryInfo } from "@/lib/delivery";
import { cn } from "@/lib/utils";

/** Visual tone per charge category — all within the green theme. */
export const CATEGORY_TONE: Record<ChargeCategory, { card: string; chip: string; amount: string }> = {
  inside: { card: "border-primary/35 bg-primary-soft/80", chip: "bg-primary text-primary-foreground", amount: "text-primary" },
  suburb: { card: "border-gold/45 bg-gold-soft/70", chip: "bg-secondary-foreground text-primary-foreground", amount: "text-secondary-foreground" },
  outside: { card: "border-sidebar-border bg-surface-green", chip: "bg-sidebar text-sidebar-foreground", amount: "text-secondary-foreground" },
};

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-border/70 py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-end font-semibold">{children}</dd>
    </div>
  );
}

/** Courier + charge + time + location summary shared by the checker and the charges page lookup. */
export function DeliveryResultCard({
  courier,
  delivery,
  thana,
  area,
  verifiedLabel,
}: {
  courier: "Hian Courier" | "Pathao";
  delivery: DeliveryInfo;
  thana: string | null;
  area: string;
  verifiedLabel: string;
}) {
  const hian = courier === "Hian Courier";
  const tone = delivery.category ? CATEGORY_TONE[delivery.category] : null;
  const ok = delivery.status === "verified";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={cn("rounded-2xl border p-4 shadow-card backdrop-blur", hian ? "border-tone-green/40 bg-tone-green/10" : "border-tone-red/30 bg-tone-red/10")}>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Truck className="size-3.5" /> Delivery Partner
          </p>
          <p className={cn("mt-1 font-display text-2xl font-bold", hian ? "text-tone-green" : "text-pathao")}>{hian ? "HIAN Select" : "Pathao"}</p>
        </div>
        <div className={cn("rounded-2xl border p-4 shadow-card backdrop-blur", tone?.card ?? "border-border bg-muted/60")}>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Delivery Charge</p>
          {ok ? (
            <>
              <p className={cn("mt-1 font-display text-4xl font-bold leading-none", tone?.amount)}>{delivery.charge}</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium">
                <Clock className="size-3.5" /> {delivery.time}
              </p>
            </>
          ) : (
            <p className="mt-1 font-semibold text-muted-foreground">Needs More Information</p>
          )}
        </div>
      </div>
      <dl className="rounded-2xl border border-border bg-card/80 px-4 py-1 backdrop-blur">
        <Row label="Estimated Delivery">{delivery.time ?? "—"}</Row>
        <Row label="Location Category">
          {delivery.categoryLabel ? (
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs", tone?.chip)}>{delivery.categoryLabel}</span>
          ) : (
            "—"
          )}
        </Row>
        <Row label="Detected Area / Thana">
          {thana ?? area}
          {thana && area && area !== thana ? <span className="font-normal text-muted-foreground"> ({area})</span> : null}
        </Row>
        <Row label="District">{delivery.district ?? "—"}</Row>
        <Row label="Location Status">
          {ok ? (
            <span className="inline-flex items-center gap-1 text-tone-green">
              <CircleCheck className="size-4" /> {verifiedLabel}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-destructive">
              <CircleHelp className="size-4" /> Needs More Information
            </span>
          )}
        </Row>
      </dl>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <MapPin className="mt-0.5 size-4 shrink-0" />
        {delivery.note}
      </p>
    </div>
  );
}
