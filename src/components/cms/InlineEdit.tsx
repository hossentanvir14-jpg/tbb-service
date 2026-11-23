import { useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type ReactNode, type ElementType, type FormEvent, type KeyboardEvent } from "react";

import { createPortal } from "react-dom";
import type { DocumentKey } from "@/lib/cms-model";
import type { CmsPath } from "@/lib/cms-patch";
import type { Block, ParaFormat, Segment } from "@/lib/site";
import { MAX_INDENT } from "@/lib/rich-format";
import { cn } from "@/lib/utils";
import { htmlToSegments, segmentsToHtml } from "./BlockEditor";
import { useEditMode } from "./EditMode";
import { handleShortcut, pasteRich } from "./editor-commands";

/**
 * Document-style editing while Edit Mode is on: stored text becomes directly
 * typeable in place. Every change is held as an unsaved change until the admin
 * presses Save Changes (EditModeProvider.saveAll).
 */
type Where = { docKey?: DocumentKey; path: CmsPath; scope: string; label: string };
export const EDIT_SURFACE = "rounded-sm outline-1 outline-dashed outline-offset-2 outline-primary/40 hover:bg-primary/5 focus:bg-primary/5 focus:outline-2 focus:outline-solid focus:outline-primary cursor-text";

function attr(s: string) { return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function onPastePlain(e: ClipboardEvent) { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }

/** One plain text value (a name, label, price or script) typed in place. */
export function InlineText({ docKey = "site", path, value, scope, label, multiline = false, as = "span", className }: Where & { value: string; multiline?: boolean; as?: ElementType; className?: string }) {
  const { active, queue, version, setCurrent } = useEditMode();
  if (!active) return <>{value}</>;
  const Tag = as;
  return (
    <Tag
      key={`${version}:${value}`}
      data-inline-edit=""
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      aria-multiline={multiline}
      spellCheck={false}
      className={cn(EDIT_SURFACE, multiline && "whitespace-pre-line", className)}
      onKeyDown={(e: KeyboardEvent) => { if (e.key === "Enter" && !multiline) e.preventDefault(); }}
      onPaste={onPastePlain}
      onFocus={() => setCurrent(null)}
      onInput={(e: FormEvent<HTMLElement>) => {
        const text = (e.currentTarget.innerText ?? "").replace(/\u00a0/g, " ").replace(multiline ? /\n+$/ : /\n/g, "");
        queue({ key: docKey, path, expected: value, value: text, scope, label });
      }}
    >
      {value}
    </Tag>
  );
}

/** A stored list of plain strings edited as a bullet / numbered list: Enter adds an item, Backspace removes one. */
export function InlineList({ docKey = "site", path, items, scope, label, ordered, className }: Where & { items: string[]; ordered?: boolean | undefined; className?: string }) {
  const { queue, version, setCurrent } = useEditMode();
  const Tag = ordered ? "ol" : "ul";
  const html = useMemo(() => items.map((i) => `<li>${attr(i) || "<br>"}</li>`).join("") || "<li><br></li>", [items]);
  // Same object on every render, so React never rewrites the text while the admin is typing.
  const inner = useMemo(() => ({ __html: html }), [html]);
  return (
    <Tag
      key={`${version}:${html}`}
      data-inline-edit=""
      contentEditable
      suppressContentEditableWarning
      aria-label={label}
      className={cn(EDIT_SURFACE, "space-y-2 ps-6 marker:text-primary", ordered ? "list-decimal marker:font-semibold" : "list-disc", className)}
      dangerouslySetInnerHTML={inner}
      onPaste={onPastePlain}
      onFocus={() => setCurrent(null)}
      onInput={(e: FormEvent<HTMLElement>) => {
        const next = Array.from(e.currentTarget.querySelectorAll("li")).map((li) => li.innerText.replace(/\u00a0/g, " ").trim()).filter(Boolean);
        queue({ key: docKey, path, expected: items, value: next, scope, label });
      }}
    />
  );
}

/* ---------- rich block lists (FAQ, SOP, product pages) ---------- */

/** style / data attributes carrying a paragraph's alignment, spacing and indent in the editor. */
function paraAttrs(b: Block, extra = ""): string {
  if (b.type === "image" || b.type === "button") return "";
  const st: string[] = extra ? [extra] : [];
  if (b.align && b.align !== "left") st.push(`text-align:${b.align}`);
  if (b.lh) st.push(`line-height:${b.lh}`);
  if (b.sa) st.push(`padding-bottom:${b.sa}rem`);
  const ind = b.type !== "li" && b.ind ? b.ind : 0;
  if (ind) st.push(`margin-inline-start:${ind * 2}rem`);
  return `${ind ? ` data-ind="${ind}"` : ""}${st.length ? ` style="${st.join(";")}"` : ""}`;
}
/** Paragraph formatting read back from an edited element. */
export function readPara(el: HTMLElement, withIndent = true): ParaFormat {
  const out: ParaFormat = {};
  const a = el.style.textAlign;
  if (a === "center" || a === "right" || a === "justify") out.align = a;
  const lh = Number.parseFloat(el.style.lineHeight);
  if (lh > 0 && lh <= 5 && !el.style.lineHeight.endsWith("px")) out.lh = Math.round(lh * 100) / 100;
  const pb = el.style.paddingBottom.match(/^([\d.]+)rem$/);
  if (pb && Number(pb[1]) > 0) out.sa = Math.min(4, Number(pb[1]));
  const ind = Number(el.dataset["ind"]);
  if (withIndent && ind > 0) out.ind = Math.min(MAX_INDENT, Math.round(ind));
  return out;
}

const BTN = "inline-flex items-center rounded-xl border border-border bg-card px-4 py-3 font-medium shadow-card";
export function blocksToHtml(blocks: Block[], imageUrl: (k: string) => string | undefined): string {
  let h = "";
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i]!;
    if (b.type === "li") {
      const list = b.list;
      let items = "";
      while (i < blocks.length) {
        const n = blocks[i]!;
        if (n.type !== "li" || n.list !== list) break;
        items += `<li data-level="${n.level}"${paraAttrs(n, `margin-inline-start:${(n.level - 1) * 1.25}rem`)}>${segmentsToHtml(n.content) || "<br>"}</li>`;
        i++;
      }
      h += `<${list}>${items}</${list}>`;
      continue;
    }
    if (b.type === "image" || b.type === "button") {
      const url = b.type === "image" ? imageUrl(b.src) : undefined;
      const inner = b.type === "image" ? (url ? `<img src="${attr(url)}" alt="" class="h-auto w-full rounded-xl border border-border">` : `<div class="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-primary/30 bg-surface-green text-xs text-muted-foreground">Image deleted</div>`) : `<span class="${BTN}">${attr(b.label)}</span>`;
      const img = b.type === "image" ? ` data-img="${i}"` : "";
      h += `<div contenteditable="false" data-block="${attr(JSON.stringify(b))}"${img} class="${b.type === "image" ? "group/img relative my-1 select-none overflow-hidden rounded-xl" : "my-1 select-none"}">${inner}</div>`;
    } else if (b.type === "h1" || b.type === "h2") h += `<h2 data-type="${b.type}"${paraAttrs(b)}>${segmentsToHtml(b.content) || "<br>"}</h2>`;
    else if (b.type === "h3") h += `<h3${paraAttrs(b)}>${segmentsToHtml(b.content) || "<br>"}</h3>`;
    else h += `<p${paraAttrs(b)}>${segmentsToHtml(b.content) || "<br>"}</p>`;
    i++;
  }
  return h || "<p><br></p>";
}

const INLINE_TAGS = new Set(["B", "STRONG", "SPAN", "A", "FONT", "BR", "I", "EM", "U", "S", "STRIKE", "DEL", "INS"]);
/** Reads the edited document back into stored blocks; empty paragraphs are dropped. */
export function htmlToBlocks(root: HTMLElement): Block[] {
  const out: Block[] = [];
  const segs = (el: HTMLElement): Segment[] | null => ((el.textContent ?? "").replace(/[\u200b\u00a0]/g, " ").trim() ? htmlToSegments(el) : null);
  let loose: Node[] = [];
  const flush = () => {
    if (!loose.length) return;
    const d = document.createElement("div");
    loose.forEach((n) => d.appendChild(n.cloneNode(true)));
    const c = segs(d);
    if (c) out.push({ type: "p", content: c });
    loose = [];
  };
  root.childNodes.forEach((n) => {
    if (!(n instanceof HTMLElement) || INLINE_TAGS.has(n.tagName)) { loose.push(n); return; }
    flush();
    const block = n.dataset["block"];
    if (block) { try { out.push(JSON.parse(block) as Block); } catch { /* ignore broken placeholder */ } return; }
    const t = n.tagName;
    if (t === "UL" || t === "OL") {
      n.querySelectorAll(":scope > li").forEach((li) => {
        const c = segs(li as HTMLElement);
        if (c) out.push({ type: "li", list: t === "OL" ? "ol" : "ul", level: Math.min(MAX_INDENT, Number((li as HTMLElement).dataset["level"]) || 1), content: c, ...readPara(li as HTMLElement, false) });
      });
      return;
    }
    const c = segs(n);
    if (!c) return;
    const para = readPara(n);
    if (t === "H1" || t === "H2") out.push({ type: n.dataset["type"] === "h1" ? "h1" : "h2", content: c, ...para });
    else if (t === "H3" || t === "H4") out.push({ type: "h3", content: c, ...para });
    else out.push({ type: "p", content: c, ...para });
  });
  flush();
  return out;
}

/** A column of rich blocks edited like a document: type, Enter for a new paragraph, Shift+Enter for a line break. */
export function InlineBlocks({ docKey = "site", path, blocks, scope, label, imageUrl, renderImage }: Where & { blocks: Block[]; imageUrl: (k: string) => string | undefined; /** Controls drawn on top of each picture itself (index = block index). */ renderImage?: (index: number, src: string) => ReactNode }) {
  const { queue, version, setCurrent } = useEditMode();
  const html = useMemo(() => blocksToHtml(blocks, imageUrl), [blocks, imageUrl]);
  // Same object on every render, so React never rewrites the text while the admin is typing.
  const inner = useMemo(() => ({ __html: html }), [html]);
  const ref = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<{ el: HTMLElement; i: number }[]>([]);
  useLayoutEffect(() => {
    if (!renderImage || !ref.current) { setSlots([]); return; }
    setSlots([...ref.current.querySelectorAll<HTMLElement>("[data-img]")].map((el) => ({ el, i: Number(el.dataset["img"]) })));
  }, [html, version, !!renderImage]);
  return (
    <>
    {slots.map(({ el, i }) => {
      const b = blocks[i];
      return b?.type === "image" && el.isConnected ? createPortal(<div contentEditable={false} onKeyDown={(e) => e.stopPropagation()} onInput={(e) => e.stopPropagation()}>{renderImage!(i, b.src)}</div>, el, `img-${i}`) : null;
    })}
    <div
      ref={ref}
      key={`${version}:${html}`}
      data-inline-edit=""
      data-rich=""
      contentEditable
      suppressContentEditableWarning
      aria-label={label}
      className={cn(
        EDIT_SURFACE,
        "space-y-3 whitespace-pre-line p-1 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_h2]:pt-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:pt-1 [&_h3]:text-lg [&_h3]:font-semibold",
        "[&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:ps-5 [&_ol]:marker:font-semibold [&_ol]:marker:text-primary [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:ps-5 [&_ul]:marker:text-primary",
      )}
      dangerouslySetInnerHTML={inner}
      onFocus={() => { setCurrent(null); document.execCommand("defaultParagraphSeparator", false, "p"); }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); document.execCommand("insertLineBreak"); return; }
        handleShortcut(e.nativeEvent);
      }}
      onPaste={(e) => pasteRich(e.nativeEvent)}
      onInput={(e) => queue({ key: docKey, path, expected: blocks, value: htmlToBlocks(e.currentTarget), scope, label })}
    />
    </>
  );
}
