import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, ExternalLink } from "lucide-react";

import { home, SITE_NAME } from "@/lib/site";

const portal = home.breakPortal;

export const Route = createFileRoute("/break-portal")({
  head: () => ({
    meta: [
      { title: `${portal.label} — ${SITE_NAME}` },
      { name: "description", content: `${portal.label} · ব্রেক রিকোয়েস্ট, লাইভ কিউ ও Courier Check · পাইকারিঘর ${SITE_NAME}` },
      { property: "og:title", content: `${portal.label} — ${SITE_NAME}` },
      { property: "og:description", content: "ব্রেক রিকোয়েস্ট, লাইভ কিউ ও Courier Check — পাইকারিঘর সার্ভিস টিম।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BreakPortalPage,
});

function BreakPortalPage() {
  return (
    <div className="flex h-[calc(100dvh-4.25rem)] flex-col lg:h-dvh">
      <header className="flex flex-wrap items-center gap-3 bg-forest px-5 py-3 text-primary-foreground md:px-10 lg:ps-36">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-sidebar-muted">
          <Link to="/" className="hover:text-sidebar-primary">
            Home
          </Link>
          <ChevronRight className="size-3.5" />
          <h1 className="truncate font-display text-lg font-semibold text-sidebar-foreground">{portal.label}</h1>
        </nav>
        <a
          href={portal.embed}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-sidebar-primary/40 px-3 py-1.5 text-sm text-sidebar-primary transition-colors hover:bg-sidebar-accent"
        >
          <ExternalLink className="size-4" />
          নতুন ট্যাবে খুলুন
        </a>
      </header>
      <iframe
        src={portal.embed}
        title={portal.label}
        allow="clipboard-read; clipboard-write"
        className="w-full flex-1 border-0 bg-background"
      />
    </div>
  );
}
