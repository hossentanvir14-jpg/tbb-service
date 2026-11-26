import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Truck } from "lucide-react";

import { BulkAdminGate } from "@/components/courier/BulkAdminGate";
import { CourierZoneChecker } from "@/components/courier/CourierZoneChecker";
import { OrderFormatter } from "@/components/courier/OrderFormatter";
import { AddressFormatter } from "@/components/address/AddressFormatter";
import { home, SITE_NAME } from "@/lib/site";
import { useSiteContent } from "@/components/cms/CmsProvider";

const label = home.courierCheck.label;

export const Route = createFileRoute("/delivery-courier-check")({
  head: () => ({
    meta: [
      { title: `${label} — ${SITE_NAME}` },
      { name: "description", content: "ঠিকানা দিয়ে দেখুন অর্ডারটি Hian Courier না Pathao-তে যাবে, Excel/CSV ফাইলে সব অর্ডার একসাথে যাচাই করুন, আর Nuport-এ অর্ডারের অবস্থা দেখুন।" },
      { property: "og:title", content: `${label} — ${SITE_NAME}` },
      { property: "og:description", content: "Courier Zone Checker — Hian or Pathao, একক যাচাই ও Admin-দের জন্য বাল্ক যাচাই।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CourierCheckPage,
});

function CourierCheckPage() {
  const { home } = useSiteContent();
  const label = home.courierCheck.label;
  return (
    <article className="pb-16">
      <header className="bg-forest text-primary-foreground">
        <div className="mx-auto max-w-6xl px-5 py-10 md:px-10 md:py-12">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-primary">
              Home
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-sidebar-foreground">{label}</span>
          </nav>
          <h1 className="flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-5xl">
            <Truck className="size-9 text-gold" />
            {label}
          </h1>
        </div>
      </header>
      <div className="animate-rise mx-auto max-w-6xl space-y-6 px-5 pt-8 md:px-10">
        <div className="rounded-2xl border border-primary/20 bg-card/80 p-5 shadow-card backdrop-blur transition hover:shadow-lg md:p-7">
          <OrderFormatter />
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-card md:p-7">
          <CourierZoneChecker />
        </div>
        {/* Nuport Order Check (NuportTracker) hidden from this page at user request; component kept. */}
        <AddressFormatter />
        <div className="rounded-2xl border border-border bg-card p-5 shadow-card md:p-7">
          <BulkAdminGate />
        </div>
      </div>
    </article>
  );
}
