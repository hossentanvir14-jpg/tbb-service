import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { isInternal, segmentsText, type Block, type Segment, type Tone } from "@/lib/site";
import { useCmsBundle, useSiteContent } from "@/components/cms/CmsProvider";
import { EditControls, previewText, useEditMode, type BlockListEdit } from "@/components/cms/EditMode";
import { BlockEditorDialog, ConfirmDelete, type EditorRequest } from "@/components/cms/BlockEditor";
import { insertBlocks, removeBlock } from "@/lib/cms-patch";
import { toast } from "sonner";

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
}: {
  href: string;
  className?: string;
  children: ReactNode;
  /** Open internal pages in a new browser tab (external links always do). */
  newTab?: boolean;
}) {
  const tab = newTab ? ({ target: "_blank", rel: "noopener noreferrer" } as const) : {};
  if (href === "/") {
    return (
      <Link to="/" className={className} {...tab}>
        {children}
      </Link>
    );
  }
  if (isInternal(href)) {
    return (
      <Link to="/$slug" params={{ slug: href.slice(1) }} className={className} {...tab}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function Inline({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) => {
        let node: ReactNode = s.t;
        const cls = cn(s.b && "font-semibold", s.c && TONE_CLASS[s.c]);
        if (s.h) {
          node = (
            <SmartLink
              key={i}
              href={s.h}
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
        return cls ? (
          <span key={i} className={cls}>
            {node}
          </span>
        ) : (
          <span key={i}>{node}</span>
        );
      })}
    </>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copy text"
      onClick={() => {
        void navigator.clipboard?.writeText(text.trim());
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      className="absolute -right-1 top-0.5 hidden rounded-md border border-border bg-card p-1 text-muted-foreground shadow-card transition-colors hover:text-primary group-hover/line:block focus-visible:block"
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}

function ImageBlock({ src }: { src: string }) {
  const { imageUrl, imageMeta } = useSiteContent();
  const url = imageUrl(src);
  const meta = imageMeta(src);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-border bg-muted shadow-card">
      <img src={url} alt={meta?.alt ?? ""} loading="lazy" className={cn("h-auto w-full transition-transform duration-500 hover:scale-[1.02]", meta?.fit === "contain" ? "object-contain" : "object-cover", meta?.position === "top" ? "object-top" : meta?.position === "bottom" ? "object-bottom" : meta?.position === "left" ? "object-left" : meta?.position === "right" ? "object-right" : "object-center")} />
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
export function Blocks({ blocks, copyable = false, edit }: { blocks: Block[]; copyable?: boolean; edit?: BlockListEdit | undefined }) {
  const { active } = useEditMode();
  if (active && edit) return <EditableBlocks blocks={blocks} copyable={copyable} edit={edit} />;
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
            <li key={k} style={{ marginInlineStart: `${(it.level - 1) * 1.25}rem` }} className="group/line relative pe-6">
              <Inline segments={it.content} />
              {copyable && <CopyButton text={segmentsText(it.content)} />}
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
        <h2 key={i} className="pt-2 text-xl font-semibold text-foreground">
          <Inline segments={b.content} />
        </h2>,
      );
    else if (b.type === "h3")
      out.push(
        <h3 key={i} className="pt-1 text-lg font-semibold">
          <Inline segments={b.content} />
        </h3>,
      );
    else
      out.push(
        <p key={i} className="group/line relative whitespace-pre-line pe-6">
          <Inline segments={b.content} />
          {copyable && <CopyButton text={segmentsText(b.content)} />}
        </p>,
      );
    i++;
  }
  return <div className="space-y-3">{out}</div>;
}

function short(b: Block) {
  const t = previewText(b).replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 60)}…` : t || b.type;
}

/** Edit Mode view of a block list: every block gets Edit / Add below / Delete; saving publishes immediately. */
function EditableBlocks({ blocks, copyable, edit }: { blocks: Block[]; copyable: boolean; edit: BlockListEdit }) {
  const { patch } = useEditMode();
  const bundleKeys = Object.keys((useCmsBundle().assets as Record<string, unknown>) ?? {});
  const [req, setReq] = useState<{ r: EditorRequest; index: number } | null>(null);
  const [del, setDel] = useState<number | null>(null);
  async function commit(next: Block[], what: string) {
    await patch({ path: edit.path, expected: blocks, value: next, scope: edit.scope, label: `${edit.label} · ${what}` });
  }
  async function onSave(result: Block[] | string) {
    if (!req || typeof result === "string") return;
    const { r, index } = req;
    if (r.mode === "edit") await commit(blocks.map((b, i) => (i === index ? result[0]! : b)), `edited “${short(result[0]!)}”`);
    else await commit(insertBlocks(blocks, index, result), `added “${short(result[0]!)}”`);
    toast.success(r.mode === "edit" ? "Content updated and published" : "Content added and published");
    setReq(null);
  }
  const controls = (b: Block, i: number) => (
    <EditControls
      label={short(b)}
      onEdit={() => setReq({ index: i, r: { mode: "edit", block: b, title: edit.label } })}
      onAdd={() => setReq({ index: i, r: { mode: "add", title: edit.label, near: b } })}
      onDelete={() => setDel(i)}
    />
  );
  return (
    <div className="space-y-3 rounded-xl outline-2 outline-dashed outline-offset-4 outline-primary/30">
      {blocks.map((b, i) => {
        const frame = "rounded-md ring-primary/40 transition-shadow hover:ring-1";
        if (b.type === "li") {
          const Tag = b.list === "ol" ? "ol" : "ul";
          return (
            <Tag key={i} className={cn(frame, "ps-5 marker:text-primary", b.list === "ol" ? "list-decimal marker:font-semibold" : "list-disc")}>
              <li style={{ marginInlineStart: `${(b.level - 1) * 1.25}rem` }} className="group/line relative">
                <Inline segments={b.content} />
                {copyable && <CopyButton text={segmentsText(b.content)} />}
                {controls(b, i)}
              </li>
            </Tag>
          );
        }
        if (b.type === "image" || b.type === "button")
          return (
            <div key={i} className={cn(frame, "space-y-1")}>
              {b.type === "image" ? <ImageBlock src={b.src} /> : <ResourceButton label={b.label} href={b.href} />}
              <div className="text-end">{controls(b, i)}</div>
            </div>
          );
        const inner = (
          <>
            <Inline segments={b.content} />
            {controls(b, i)}
          </>
        );
        if (b.type === "h1" || b.type === "h2") return <h2 key={i} className={cn(frame, "pt-2 text-xl font-semibold text-foreground")}>{inner}</h2>;
        if (b.type === "h3") return <h3 key={i} className={cn(frame, "pt-1 text-lg font-semibold")}>{inner}</h3>;
        return (
          <p key={i} className={cn(frame, "group/line relative whitespace-pre-line")}>
            {inner}
            {copyable && <CopyButton text={segmentsText(b.content)} />}
          </p>
        );
      })}
      <button
        type="button"
        onClick={() => setReq({ index: blocks.length - 1, r: { mode: "add", title: edit.label, near: blocks[blocks.length - 1] } })}
        className="w-full rounded-lg border border-dashed border-primary/50 px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft"
      >
        + Add content here
      </button>
      <BlockEditorDialog request={req?.r ?? null} onClose={() => setReq(null)} onSave={onSave} imageKeys={bundleKeys} />
      <ConfirmDelete
        open={del !== null}
        text={del !== null && blocks[del] ? previewText(blocks[del]) : ""}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (del === null) return;
          await commit(removeBlock(blocks, del), `deleted “${short(blocks[del]!)}”`);
          toast.success("Content deleted");
          setDel(null);
        }}
      />
    </div>
  );
}
