import { mediaUrl } from "@/lib/media-url";
import { AddImagesCard, ImageControls, ImagePlaceholder } from "@/components/cms/ImageControls";
import { isImageAddress } from "@/lib/images";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { blockStyle, ensureFont, fontsUsed, segmentStyle } from "@/lib/rich-format";

import { cn } from "@/lib/utils";
import { isInternal, segmentsText, type Block, type FontKey, type Segment, type Tone } from "@/lib/site";
import { useSiteContent } from "@/components/cms/CmsProvider";
import { useEditMode, type BlockListEdit } from "@/components/cms/EditMode";
import { InlineBlocks } from "@/components/cms/InlineEdit";
import { LinkColumn } from "@/components/cms/LinkControls";
import { Button } from "@/components/ui/button";

const TONE_CLASS: Record<Tone, string> = {
  red: "text-tone-red",
  green: "text-tone-green",
  blue: "text-tone-blue",
  violet: "text-tone-violet",
  maroon: "text-tone-maroon",
};

export function SmartLink({
  href,
  className,
  children,
  newTab = false,
  style,
}: {
  href: string;
  className?: string;
  style?: CSSProperties | undefined;
  children: ReactNode;
  /** Open internal pages in a new browser tab (external links always do). */
  newTab?: boolean;
}) {
  const tab = { ...(newTab ? ({ target: "_blank", rel: "noopener noreferrer" } as const) : {}), ...(style ? { style } : {}) };
  if (href === "/") {
    return (
      <Link to="/" className={className} {...tab}>
        {children}
      </Link>
    );
  }
  if (href === "/faq") return <Link to="/faq" className={className} {...tab}>{children}</Link>;
  if (isInternal(href)) {
    return (
      <Link to="/$slug" params={{ slug: href.slice(1) }} className={className} {...tab}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
      {children}
    </a>
  );
}

export function Inline({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) => {
        let node: ReactNode = s.t;
        const cls = cn(s.b && "font-semibold", s.c && !s.fg && TONE_CLASS[s.c]);
        const style = segmentStyle(s);
        if (s.h) {
          node = (
            <SmartLink
              key={i}
              href={s.h}
              style={style}
              className={cn(
                cls,
                "font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary",
              )}
            >
              {s.t}
            </SmartLink>
          );
          return node;
        }
        return <span key={i} className={cls || undefined} style={style}>{node}</span>;
      })}
    </>
  );
}

function CopyButton({ text, touchCopy = false }: { text: string; touchCopy?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Copy text"
      title="Copy text"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text.trim());
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch { setDone(false); }
      }}
      className={cn("absolute -right-1 top-0.5 hidden size-6 rounded-md border border-border bg-card p-1 text-muted-foreground shadow-card transition-colors hover:text-primary group-hover/line:block focus-visible:block", touchCopy && "group-focus-within/line:block")}
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </Button>
  );
}

function ImageBlock({ src }: { src: string }) {
  const { imageUrl, imageMeta } = useSiteContent();
  const url = imageUrl(src);
  const meta = imageMeta(src);
  if (!url) return <div data-image-block><ImagePlaceholder className="aspect-[4/3]" label="Image not available" /></div>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" data-image-block className="group/img relative block overflow-hidden rounded-xl border border-border bg-muted shadow-card">
      <img src={mediaUrl(url)} alt={meta?.alt ?? ""} loading="lazy" className={cn("h-auto w-full transition-transform duration-500 hover:scale-[1.02]", meta?.fit === "contain" ? "object-contain" : "object-cover", meta?.position === "top" ? "object-top" : meta?.position === "bottom" ? "object-bottom" : meta?.position === "left" ? "object-left" : meta?.position === "right" ? "object-right" : "object-center")} />
      <ImageControls imageKey={src} label={src} />
    </a>
  );
}

export function ResourceButton({ label, href }: { label: string; href: string }) {
  return (
    <SmartLink
      href={href}
      className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 font-medium shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lift"
    >
      <span>{label}</span>
      <ArrowUpRight className="size-4 shrink-0 text-gold transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </SmartLink>
  );
}

/** Renders a column of original blocks; consecutive list items become one list. */
export function Blocks({ blocks, copyable = false, edit, addImages = true, touchCopy = false }: { blocks: Block[]; copyable?: boolean; edit?: BlockListEdit | undefined; /** Show "+ Add New Image" under sections that already have pictures. */ addImages?: boolean; /** Focus a line to reveal its existing copy icon on touch devices. */ touchCopy?: boolean }) {
  const { active } = useEditMode();
  const { imageUrl } = useSiteContent();
  const fonts = fontsUsed(blocks).join(",");
  useEffect(() => { if (fonts) fonts.split(",").forEach((f) => ensureFont(f as FontKey)); }, [fonts]);
  if (active && edit && blocks.length > 0 && blocks.every((b) => b.type === "button")) {
    return <LinkColumn blocks={blocks as Extract<Block, { type: "button" }>[]} edit={edit} />;
  }
  if (active && edit) {
    const pics = blocks.flatMap((b, i) => (b.type === "image" ? [{ src: b.src, path: [...edit.path, i, "src"] }] : []));
    return (
      <>
        <InlineBlocks blocks={blocks} path={edit.path} scope={edit.scope} label={edit.label} imageUrl={imageUrl}
          renderImage={(i, src) => (isImageAddress(src) || !src ? <ImageControls sitePath={[...edit.path, i, "src"]} label={edit.label} /> : <ImageControls imageKey={src} label={src} />)} />
        {pics.length > 0 && addImages && <SectionAddImages blocks={blocks} edit={edit} />}
      </>
    );
  }
  const out: ReactNode[] = [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i]!;
    if (b.type === "li") {
      const list = b.list;
      const items: Extract<Block, { type: "li" }>[] = [];
      while (i < blocks.length) {
        const n = blocks[i]!;
        if (n.type !== "li" || n.list !== list) break;
        items.push(n);
        i++;
      }
      const Tag = list === "ol" ? "ol" : "ul";
      out.push(
        <Tag
          key={`l${i}`}
          className={cn(
            "space-y-1 ps-5 marker:text-primary",
            list === "ol" ? "list-decimal marker:font-semibold" : "list-disc",
          )}
        >
          {items.map((it, k) => (
            <li key={k} tabIndex={touchCopy && copyable ? 0 : undefined} style={{ marginInlineStart: `${(it.level - 1) * 1.25}rem`, ...blockStyle(it) }} className="group/line relative pe-6">
              <Inline segments={it.content} />
              {copyable && <CopyButton text={segmentsText(it.content)} touchCopy={touchCopy} />}
            </li>
          ))}
        </Tag>,
      );
      continue;
    }
    if (b.type === "image") out.push(<ImageBlock key={i} src={b.src} />);
    else if (b.type === "button") out.push(<ResourceButton key={i} label={b.label} href={b.href} />);
    else if (b.type === "h1" || b.type === "h2")
      out.push(
        <h2 key={i} style={blockStyle(b)} className="pt-2 text-xl font-semibold text-foreground">
          <Inline segments={b.content} />
        </h2>,
      );
    else if (b.type === "h3")
      out.push(
        <h3 key={i} style={blockStyle(b)} className="pt-1 text-lg font-semibold">
          <Inline segments={b.content} />
        </h3>,
      );
    else
      out.push(
        <p key={i} tabIndex={touchCopy && copyable ? 0 : undefined} style={blockStyle(b)} className="group/line relative whitespace-pre-line pe-6">
          <Inline segments={b.content} />
          {copyable && <CopyButton text={segmentsText(b.content)} touchCopy={touchCopy} />}
        </p>,
      );
    i++;
  }
  return <div className="space-y-3">{out}</div>;
}

/** Edit Mode only: "+ Add New Image" under a section that has pictures; each picture carries its own controls. */
function SectionAddImages({ blocks, edit }: { blocks: Block[]; edit: BlockListEdit }) {
  const { patch } = useEditMode();
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <AddImagesCard folder="Section images" className="min-h-32"
        onAdd={(imgs) => patch({ path: edit.path, expected: blocks, value: [...blocks, ...imgs.map((x) => ({ type: "image" as const, src: x.url }))], scope: edit.scope, label: `Added image: ${edit.label}` })} />
    </div>
  );
}
