import { useMemo, type ClipboardEvent, type ElementType, type FormEvent, type KeyboardEvent } from "react";

import type { DocumentKey } from "@/lib/cms-model";
import type { CmsPath } from "@/lib/cms-patch";
import type { Block, Segment } from "@/lib/site";
import { cn } from "@/lib/utils";
import { htmlToSegments, segmentsToHtml } from "./BlockEditor";
import { useEditMode } from "./EditMode";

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
        items += `<li data-level="${n.level}" style="margin-inline-start:${(n.level - 1) * 1.25}rem">${segmentsToHtml(n.content) || "<br>"}</li>`;
        i++;
      }
      h += `<${list}>${items}</${list}>`;
      continue;
    }
    if (b.type === "image" || b.type === "button") {
      const inner = b.type === "image" ? `<img src="${attr(imageUrl(b.src) ?? "")}" alt="" class="h-auto w-full rounded-xl border border-border">` : `<span class="${BTN}">${attr(b.label)}</span>`;
      h += `<div contenteditable="false" data-block="${attr(JSON.stringify(b))}" class="my-1 select-none">${inner}</div>`;
    } else if (b.type === "h1" || b.type === "h2") h += `<h2 data-type="${b.type}">${segmentsToHtml(b.content) || "<br>"}</h2>`;
    else if (b.type === "h3") h += `<h3>${segmentsToHtml(b.content) || "<br>"}</h3>`;
    else h += `<p>${segmentsToHtml(b.content) || "<br>"}</p>`;
    i++;
  }
  return h || "<p><br></p>";
}

const INLINE_TAGS = new Set(["B", "STRONG", "SPAN", "A", "FONT", "BR", "I", "EM", "U"]);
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
        if (c) out.push({ type: "li", list: t === "OL" ? "ol" : "ul", level: Number((li as HTMLElement).dataset["level"]) || 1, content: c });
      });
      return;
    }
    const c = segs(n);
    if (!c) return;
    if (t === "H1" || t === "H2") out.push({ type: n.dataset["type"] === "h1" ? "h1" : "h2", content: c });
    else if (t === "H3" || t === "H4") out.push({ type: "h3", content: c });
    else out.push({ type: "p", content: c });
  });
  flush();
  return out;
}

/** A column of rich blocks edited like a document: type, Enter for a new paragraph, Shift+Enter for a line break. */
export function InlineBlocks({ docKey = "site", path, blocks, scope, label, imageUrl }: Where & { blocks: Block[]; imageUrl: (k: string) => string | undefined }) {
  const { queue, version, setCurrent } = useEditMode();
  const html = useMemo(() => blocksToHtml(blocks, imageUrl), [blocks, imageUrl]);
  // Same object on every render, so React never rewrites the text while the admin is typing.
  const inner = useMemo(() => ({ __html: html }), [html]);
  return (
    <div
      key={`${version}:${html}`}
      data-inline-edit=""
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
      onKeyDown={(e) => { if (e.key === "Enter" && e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); document.execCommand("insertLineBreak"); } }}
      onPaste={onPastePlain}
      onInput={(e) => queue({ key: docKey, path, expected: blocks, value: htmlToBlocks(e.currentTarget), scope, label })}
    />
  );
}
