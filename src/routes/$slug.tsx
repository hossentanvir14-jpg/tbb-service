import { ImageControls, ImagePlaceholder } from "@/components/cms/ImageControls";
import { useEditMode } from "@/components/cms/EditMode";
import { isImageAddress, menuOrder } from "@/lib/images";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";

import { KIND_ICON } from "@/components/portal/kind-icons";
import { PageContent } from "@/components/portal/PageContent";
import { getPage, imageUrl, KIND_LABEL, pages, SITE_NAME } from "@/lib/site";
import { useSiteContent, contentQuery } from "@/components/cms/CmsProvider";
import type { SitePage } from "@/lib/site";
import { useCmsBundle } from "@/components/cms/CmsProvider";
import { InlineText } from "@/components/cms/InlineEdit";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params, context }) => {
    const documents = await context.queryClient.ensureQueryData(contentQuery).catch(() => []);
    const stored = documents.find(d => d.key === "site")?.published as unknown as { pages: SitePage[] } | undefined;
    const page = stored ? stored.pages.find(p => p.slug === params.slug && !p.hidden) : getPage(params.slug);
    if (!page) throw notFound();
    return { slug: page.slug, page };
  },
  head: ({ loaderData }) => {
    const page = loaderData?.page;
    if (!page) return { meta: [{ title: `Page not found — ${SITE_NAME}` }, { name: "robots", content: "noindex" }] };
    const title = `${page.title} — ${SITE_NAME}`;
    const description = `${page.title} · ${KIND_LABEL[page.kind]} · পাইকারিঘর ${SITE_NAME}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: PageView,
});

function PageView() {
  const { getPage, pages, imageUrl } = useSiteContent();
  const { slug } = Route.useLoaderData();
  const page = getPage(slug);
  if(!page) return <div className="p-8">Page not found</div>;
  const ordered = menuOrder(pages);
  const idx = ordered.findIndex((p) => p.slug === slug);
  const prev = ordered[idx - 1];
  const next = ordered[idx + 1];
  const Icon = KIND_ICON[page.kind];
  const photo = page.photo ? imageUrl(page.photo) : undefined;

  return (
    <article className="pb-16">
      <header className="relative overflow-hidden bg-forest text-primary-foreground">
        <div className="relative mx-auto flex max-w-6xl items-center gap-6 px-5 py-10 md:px-10 md:py-14">
          <div className="min-w-0 flex-1">
            <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-sidebar-muted">
              <Link to="/" className="hover:text-sidebar-primary">
                Home
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="truncate text-sidebar-foreground">{page.title}</span>
            </nav>
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-sidebar/60 px-3 py-1 text-xs font-medium text-sidebar-primary">
              <Icon className="size-3.5" />
              {KIND_LABEL[page.kind]}
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight md:text-5xl">
              <TitleEdit page={page} />
            </h1>
          </div>
          {page.photo !== undefined && <HeaderPhoto page={page} photo={photo} />}
        </div>
      </header>

      <div key={slug} className="animate-rise mx-auto max-w-6xl px-5 pt-8 md:px-10">
        <PageContent page={page} />

        <nav className="mt-12 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
          {prev ? (
            <Link
              to="/$slug"
              params={{ slug: prev.slug }}
              className="group flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-primary/40"
            >
              <ArrowLeft className="size-4 text-primary transition-transform group-hover:-translate-x-0.5" />
              <span className="truncate">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              to="/$slug"
              params={{ slug: next.slug }}
              className="group flex min-w-0 items-center justify-end gap-3 rounded-xl border border-border bg-card p-4 text-right shadow-card transition-colors hover:border-primary/40"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </nav>
      </div>
    </article>
  );
}

/** Page title (also used in the menu), typed in place while Edit Mode is on. */
function TitleEdit({ page }: { page: SitePage }) {
  const site = useCmsBundle().site as unknown as { pages: SitePage[] };
  const index = site.pages.findIndex((p) => p.slug === page.slug);
  if (index < 0) return <>{page.title}</>;
  return <InlineText path={["pages", index, "title"]} value={page.title} scope={page.slug} label="Page title" />;
}

/** Product photo in the page header: hover Replace / Delete for admins, placeholder once deleted. */
function HeaderPhoto({ page, photo }: { page: SitePage; photo: string | undefined }) {
  const { active } = useEditMode();
  const stored = (useCmsBundle().site as unknown as { pages: SitePage[] }).pages;
  const index = stored.findIndex((p) => p.slug === page.slug);
  const key = page.photo ?? "";
  const box = "size-36 rounded-2xl border-4 border-sidebar-primary/40 shadow-lift md:size-48";
  return (
    <div className={`group/img relative shrink-0 rotate-2 self-start rounded-2xl sm:self-auto ${active ? "block" : "hidden sm:block"}`}>
      {photo ? <img src={photo} alt={page.title} className={`${box} object-cover`} /> : <ImagePlaceholder className={`${box} bg-sidebar/40 text-sidebar-foreground`} label="No product image" />}
      {isImageAddress(key) || !key ? <ImageControls sitePath={["pages", index, "photo"]} label={`${page.title} photo`} /> : <ImageControls imageKey={key} label={`${page.title} photo`} />}
    </div>
  );
}
