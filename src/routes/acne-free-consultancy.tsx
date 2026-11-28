import { mediaUrl } from "@/lib/media-url";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { moduleOn } from "@/lib/modules";
import { Check, ChevronRight, Copy, Stethoscope } from "lucide-react";
import { useState, type ReactNode } from "react";

import content from "@/content/acne-consultancy.json";
import { imageUrl, SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useCmsBundle, useSiteContent } from "@/components/cms/CmsProvider";
import { AddToList, EditableItem, type Template } from "@/components/cms/Editable";
import { InlineList, InlineText } from "@/components/cms/InlineEdit";
import { useEditMode } from "@/components/cms/EditMode";
import { ImageControls } from "@/components/cms/ImageControls";
import type { CmsPath } from "@/lib/cms-patch";

const SCOPE = "acne-free-consultancy";
const ITEM_TEMPLATES = (): Template[] => [
  { label: "Script", value: { type: "script", text: "" } },
  { label: "Paragraph", value: { type: "p", text: "" } },
  { label: "Sub-heading", value: { type: "sub", text: "" } },
  { label: "Red note", value: { type: "note", text: "" } },
  { label: "Bullet list", value: { type: "list", items: [""] } },
  { label: "Numbered list", value: { type: "list", items: [""], ordered: true } },
];
const STEP_TEMPLATE = (): Template[] => [{ label: "Step", value: { id: `step-${Date.now().toString(36)}`, navTitle: "", title: "", items: [] } }];

/** Content is a word-for-word copy of the Free Acne Consultancy call journey; edit it in the JSON file. */
type Part = { t: string; mark?: boolean };
type Item =
  | { type: "script" | "sub" | "note" | "empty"; text: string }
  | { type: "p"; text: string; bold?: boolean }
  | { type: "rich"; parts: Part[] }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "routine"; columns: { lines: string[]; items: string[] }[] }
  | { type: "products"; items: { image: string; name: string }[] }
  | { type: "price"; label: string; price: string };
type Step = { id: string; navTitle: string; title: string; items: Item[] };
const data = content as unknown as { label: string; kicker: string; title: string; subtitle: string; steps: Step[] };

export const Route = createFileRoute("/acne-free-consultancy")({
  // Hidden module (src/lib/modules.ts): kept, but visitors are sent to Home.
  beforeLoad: () => {
    if (!moduleOn("acneConsultancy")) throw redirect({ to: "/", replace: true });
  },
  head: () => ({
    meta: [
      { title: `${data.label} — ${SITE_NAME}` },
      { name: "description", content: "ব্রণ সমস্যার ফ্রি কনসালটেন্সি কলের ধাপে ধাপে গাইড: গ্রিটিংস থেকে ক্লোজিং পর্যন্ত।" },
      { property: "og:title", content: `${data.label} — ${SITE_NAME}` },
      { property: "og:description", content: "ব্রণ সমস্যার ফ্রি কনসালটেন্সি কলের ধাপে ধাপে গাইড।" },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AcneConsultancyPage,
});

function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copy script"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      className="absolute end-2 top-2 rounded-md border border-border bg-card p-1.5 text-muted-foreground shadow-card transition-colors hover:text-primary"
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}

function List({ items, ordered, path }: { items: string[]; ordered?: boolean | undefined; path: CmsPath }) {
  const { active } = useEditMode();
  if (active) return <InlineList docKey="consultancy" path={path} items={items} ordered={ordered} scope={SCOPE} label="List" />;
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={cn("space-y-2 ps-6 marker:text-primary", ordered ? "list-decimal marker:font-semibold" : "list-disc")}>
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </Tag>
  );
}

function ItemView({ item, path }: { item: Item; path: CmsPath }): ReactNode {
  const { imageUrl } = useSiteContent();
  const T = (sub: CmsPath, value: string, label: string, multiline = true) => (
    <InlineText docKey="consultancy" path={[...path, ...sub]} value={value} scope={SCOPE} label={label} multiline={multiline} />
  );
  switch (item.type) {
    case "script":
      return (
        <blockquote className="relative rounded-xl border-s-4 border-primary bg-muted p-4 pe-12 italic">
          {T(["text"], item.text, "Script")}
          <CopyText text={item.text} />
        </blockquote>
      );
    case "sub":
      return <h3 className="mt-6 border-b border-border pb-1 text-lg font-semibold">{T(["text"], item.text, "Sub-heading", false)}</h3>;
    case "note":
      return <p className="font-bold text-tone-red">{T(["text"], item.text, "Note")}</p>;
    case "empty":
      return <p className="text-sm text-muted-foreground">{T(["text"], item.text, "Text")}</p>;
    case "p":
      return <p className={cn(item.bold && "font-semibold")}>{T(["text"], item.text, "Paragraph")}</p>;
    case "rich":
      return (
        <p>
          {item.parts.map((p, i) =>
            p.mark ? (
              <mark key={i} className="rounded bg-gold-soft px-0.5 text-foreground">
                {T(["parts", i, "t"], p.t, "Highlighted text")}
              </mark>
            ) : (
              <span key={i}>{T(["parts", i, "t"], p.t, "Text")}</span>
            ),
          )}
        </p>
      );
    case "list":
      return <List items={item.items} ordered={item.ordered} path={[...path, "items"]} />;
    case "table":
      return (
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-forest text-primary-foreground">
              <tr>
                {item.header.map((h, i) => (
                  <th key={h} className="p-3">
                    {T(["header", i], h, "Column heading", false)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {item.rows.map(([c, e], r) => (
                <tr key={c} className="border-t border-border odd:bg-muted/50">
                  <td className="p-3 font-semibold">{T(["rows", r, 0], c ?? "", "Table cell")}</td>
                  <td className="p-3">{T(["rows", r, 1], e ?? "", "Table cell")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "routine":
      return (
        <div className="grid gap-4 md:grid-cols-2">
          {item.columns.map((c, i) => (
            <div key={i} className={cn("space-y-2 rounded-xl p-5", i === 0 ? "bg-gold-soft" : "bg-primary-soft")}>
              <p className="font-semibold">
                {c.lines.map((l, k) => (
                  <span key={k} className="block">
                    {T(["columns", i, "lines", k], l, "Routine heading", false)}
                  </span>
                ))}
              </p>
              <List ordered items={c.items} path={[...path, "columns", i, "items"]} />
            </div>
          ))}
        </div>
      );
    case "products":
      return (
        <div className="grid gap-5 sm:grid-cols-2">
          {item.items.map((p, i) => (
            <figure key={p.name} className="group/img relative overflow-hidden rounded-xl border border-border bg-muted">
              {imageUrl(p.image) ? <img src={mediaUrl(imageUrl(p.image))} alt={p.name} className="aspect-square w-full object-cover" loading="lazy" /> : <div className="aspect-square w-full" />}
              <ImageControls imageKey={p.image} label={p.name} />
              <figcaption className="p-3 text-center font-semibold">{T(["items", i, "name"], p.name, "Product name", false)}</figcaption>
            </figure>
          ))}
        </div>
      );
    case "price":
      return (
        <div className="inline-flex items-center gap-3 rounded-xl border border-primary px-5 py-3">
          <span className="font-semibold">{T(["label"], item.label, "Price label", false)}</span>
          <span className="rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground">{T(["price"], item.price, "Price", false)}</span>
        </div>
      );
  }
}

function AcneConsultancyPage() {
  const bundle = useCmsBundle();
  const data = bundle.consultancy as unknown as { label:string; kicker:string; title:string; subtitle:string; steps:Step[] };
  const [done, setDone] = useState<Record<string, boolean>>({});
  const count = Object.values(done).filter(Boolean).length;
  const total = data.steps.length;

  return (
    <article className="pb-16">
      <header className="bg-forest text-primary-foreground">
        <div className="mx-auto max-w-6xl px-5 py-10 md:px-10 md:py-12">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-sidebar-muted">
            <Link to="/" className="hover:text-sidebar-primary">
              Home
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-sidebar-foreground">{data.label}</span>
          </nav>
          <p className="text-xs uppercase tracking-widest text-sidebar-primary"><InlineText docKey="consultancy" path={["kicker"]} value={data.kicker} scope={SCOPE} label="Small heading" /></p>
          <h1 className="mt-1 flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-5xl">
            <Stethoscope className="size-9 shrink-0 text-gold" />
            <InlineText docKey="consultancy" path={["title"]} value={data.title} scope={SCOPE} label="Page title" />
          </h1>
          <p className="mt-2 text-sidebar-muted"><InlineText docKey="consultancy" path={["subtitle"]} value={data.subtitle} scope={SCOPE} label="Subtitle" /></p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-5 pt-8 md:px-10 lg:grid-cols-[17rem_1fr]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl bg-sidebar p-5 text-sidebar-foreground shadow-card">
            <div className="h-2 rounded-full bg-sidebar-accent">
              <div className="h-2 rounded-full bg-sidebar-primary transition-all" style={{ width: `${(count / total) * 100}%` }} />
            </div>
            <p className="mt-2 text-xs text-sidebar-muted">
              {count}/{total} ধাপ সম্পন্ন
            </p>
            <nav className="mt-4 space-y-1">
              {data.steps.map((s, i) => (
                <div key={s.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-sidebar-accent">
                  <input
                    type="checkbox"
                    aria-label={`${s.navTitle} সম্পন্ন`}
                    checked={!!done[s.id]}
                    onChange={(e) => setDone({ ...done, [s.id]: e.target.checked })}
                    className="size-4 accent-sidebar-primary"
                  />
                  <a href={`#${s.id}`} className={cn("text-sm", done[s.id] && "line-through opacity-60")}>
                    {i + 1}. <InlineText docKey="consultancy" path={["steps", i, "navTitle"]} value={s.navTitle} scope={SCOPE} label="Step menu title" />
                  </a>
                </div>
              ))}
            </nav>
          </div>
        </aside>

        <div className="animate-rise min-w-0 space-y-6">
          {data.steps.map((s, i) => (
            <EditableItem key={s.id} docKey="consultancy" listPath={["steps"]} list={data.steps} index={i} scope={SCOPE} label={`Step ${i + 1}`} templates={STEP_TEMPLATE}>
            <section id={s.id} className="scroll-mt-20 rounded-2xl border border-border bg-card p-5 shadow-card md:p-8">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <h2 className="font-display text-2xl font-semibold text-primary"><InlineText docKey="consultancy" path={["steps", i, "title"]} value={s.title} scope={SCOPE} label="Step title" /></h2>
              </div>
              <div className="space-y-4 leading-relaxed">
                {s.items.map((it, k) => (
                  <EditableItem key={k} docKey="consultancy" listPath={["steps", i, "items"]} list={s.items} index={k} scope={SCOPE} label={`${s.navTitle}`} templates={ITEM_TEMPLATES}>
                    <ItemView item={it} path={["steps", i, "items", k]} />
                  </EditableItem>
                ))}
                {!s.items.length && <AddToList docKey="consultancy" listPath={["steps", i, "items"]} list={s.items} scope={SCOPE} label="Content" templates={ITEM_TEMPLATES} />}
              </div>
            </section>
            </EditableItem>
          ))}
        </div>
      </div>
    </article>
  );
}
