/**
 * Word-style formatting commands for the on-page rich editors (InlineBlocks hosts marked data-rich).
 * Every command ends with an `input` event on the editor so the change is queued as unsaved.
 */
import { cleanSegment, clampSize, ensureFont, fontCss, FONTS, MAX_INDENT, stepFontSize } from "@/lib/rich-format";
import type { Align, FontKey, ParaFormat, Segment } from "@/lib/site";
import { elementFormat, NO_TONE, segmentsToHtml, TONE_HEX } from "./BlockEditor";
import { blocksToHtml, htmlToBlocks, readPara } from "./InlineEdit";

export const RICH_HOST = "[data-inline-edit][data-rich]";
type Saved = { host: HTMLElement; range: Range };
let saved: Saved | null = null;

function hostOf(node: Node | null): HTMLElement | null {
  const el = node instanceof HTMLElement ? node : node?.parentElement ?? null;
  return (el?.closest(RICH_HOST) as HTMLElement | null) ?? null;
}
/** Remembers the last text selection inside a rich editor, so toolbar menus and inputs can act on it. */
export function trackSelection(): () => void {
  const onChange = () => {
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    const host = hostOf(r.commonAncestorContainer);
    if (host) saved = { host, range: r.cloneRange() };
  };
  document.addEventListener("selectionchange", onChange);
  return () => { document.removeEventListener("selectionchange", onChange); saved = null; };
}
/** Puts the remembered selection back (focus may have moved to a toolbar input). Returns the editor or null. */
export function restoreSelection(): HTMLElement | null {
  const sel = document.getSelection();
  const live = sel && sel.rangeCount ? hostOf(sel.getRangeAt(0).commonAncestorContainer) : null;
  if (live) return live;
  if (!saved || !saved.host.isConnected) return null;
  saved.host.focus({ preventScroll: true });
  sel?.removeAllRanges();
  sel?.addRange(saved.range);
  return saved.host;
}
export function hasEditorSelection() { return !!restoreSelection(); }
const notify = (host: HTMLElement) => host.dispatchEvent(new Event("input", { bubbles: true }));

function exec(name: string, value?: string, css = false) {
  document.execCommand("styleWithCSS", false, css ? "true" : "false");
  document.execCommand(name, false, value);
  if (css) document.execCommand("styleWithCSS", false, "false");
}
/** Runs a native editing command (bold, italic, lists, undo …) on the current editor. */
export function command(name: string, value?: string) {
  const host = restoreSelection();
  if (!host) return false;
  exec(name, value);
  return true;
}

export { ensureFont };
export function ensureAllFonts() { FONTS.forEach((f) => ensureFont(f.key)); }

function applySize(host: HTMLElement, px: number) {
  exec("fontSize", "7");
  const made: HTMLElement[] = [];
  host.querySelectorAll('font[size="7"]').forEach((f) => {
    const span = document.createElement("span");
    span.dataset["fmt"] = "";
    span.style.fontSize = `${clampSize(px)}px`;
    const face = f.getAttribute("face"), color = f.getAttribute("color");
    if (face) span.style.fontFamily = fontCss(FONTS.find((x) => x.family === face)?.key ?? "inter");
    if (color) span.style.color = color;
    while (f.firstChild) span.appendChild(f.firstChild);
    span.querySelectorAll<HTMLElement>("[data-fmt], span").forEach((inner) => inner.style.removeProperty("font-size"));
    f.replaceWith(span);
    made.push(span);
  });
  if (made.length) {
    const r = document.createRange();
    r.setStartBefore(made[0]!);
    r.setEndAfter(made[made.length - 1]!);
    const sel = document.getSelection();
    sel?.removeAllRanges(); sel?.addRange(r);
  }
}
export function setFontSize(px: number) {
  const host = restoreSelection();
  if (!host) return false;
  applySize(host, px);
  notify(host);
  return true;
}
export function setFontFamily(key: FontKey) {
  const f = FONTS.find((x) => x.key === key);
  if (!f) return false;
  ensureFont(key);
  return command("fontName", f.family);
}
/** Text colour: a hex value, or null for the automatic colour. */
export function setColor(hex: string | null) { return command("foreColor", hex ?? NO_TONE); }
function markHighlights(host: HTMLElement) {
  host.querySelectorAll<HTMLElement>("span").forEach((s) => { if (s.style.backgroundColor && !s.hasAttribute("data-fmt")) s.dataset["fmt"] = ""; });
}
export function setHighlight(hex: string | null) {
  const host = restoreSelection();
  if (!host) return false;
  exec("hiliteColor", hex ?? "transparent", true);
  markHighlights(host);
  notify(host);
  return true;
}

function selectedBlocks(host: HTMLElement): HTMLElement[] {
  const sel = document.getSelection();
  if (!sel || !sel.rangeCount) return [];
  const r = sel.getRangeAt(0);
  let list = Array.from(host.querySelectorAll<HTMLElement>("p, h2, h3, h4, li")).filter((el) => r.intersectsNode(el));
  if (!list.length) {
    exec("formatBlock", "<p>");
    list = Array.from(host.querySelectorAll<HTMLElement>("p, h2, h3, h4, li")).filter((el) => r.intersectsNode(el));
  }
  // innermost only (a list item can hold a paragraph)
  return list.filter((el) => !list.some((o) => o !== el && el.contains(o)));
}
function forBlocks(fn: (el: HTMLElement) => void) {
  const host = restoreSelection();
  if (!host) return false;
  selectedBlocks(host).forEach(fn);
  notify(host);
  return true;
}
export function setAlign(a: Align) {
  return forBlocks((el) => { if (a === "left") el.style.removeProperty("text-align"); else el.style.textAlign = a; });
}
export function setLineSpacing(n: number) { return forBlocks((el) => { el.style.lineHeight = String(n); }); }
export function setSpaceAfter(rem: number) { return forBlocks((el) => { if (rem > 0) el.style.paddingBottom = `${rem}rem`; else el.style.removeProperty("padding-bottom"); }); }
export function indent(dir: 1 | -1) {
  return forBlocks((el) => {
    if (el.tagName === "LI") {
      const lv = Math.max(1, Math.min(MAX_INDENT, (Number(el.dataset["level"]) || 1) + dir));
      el.dataset["level"] = String(lv);
      el.style.marginInlineStart = `${(lv - 1) * 1.25}rem`;
    } else {
      const ind = Math.max(0, Math.min(MAX_INDENT, (Number(el.dataset["ind"]) || 0) + dir));
      if (ind) { el.dataset["ind"] = String(ind); el.style.marginInlineStart = `${ind * 2}rem`; }
      else { delete el.dataset["ind"]; el.style.removeProperty("margin-inline-start"); }
    }
  });
}
export type BlockStyle = "p" | "h2" | "h3";
export function setBlockStyle(tag: BlockStyle) { return command("formatBlock", `<${tag}>`); }

/* ---------- reading the current formatting (toolbar state, Format Painter) ---------- */

export type CopiedFormat = { inline: Omit<Segment, "t" | "h">; block: BlockStyle | null; para: ParaFormat };
function anchorElement(): HTMLElement | null {
  const sel = document.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  let n: Node | null = r.startContainer;
  // A selection that starts at an element boundary: use the first text inside it.
  if (n instanceof HTMLElement) {
    const child = n.childNodes[r.startOffset] ?? n;
    const walker = document.createTreeWalker(child, NodeFilter.SHOW_TEXT, { acceptNode: (x) => ((x.textContent ?? "").trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    n = child.nodeType === Node.TEXT_NODE ? child : walker.nextNode() ?? child;
  }
  return n instanceof HTMLElement ? n : n?.parentElement ?? null;
}
export function readFormat(): CopiedFormat | null {
  const host = restoreSelection();
  const start = anchorElement();
  if (!host || !start || !host.contains(start)) return null;
  const chain: HTMLElement[] = [];
  for (let el: HTMLElement | null = start; el && el !== host; el = el.parentElement) chain.unshift(el);
  let f: Omit<Segment, "t"> = {};
  for (const el of chain) f = elementFormat(el, f);
  const { t: _t, h: _h, ...inline } = cleanSegment({ t: "", ...f });
  const blockEl = start.closest("p, h2, h3, h4, li") as HTMLElement | null;
  const tag = blockEl?.tagName;
  return {
    inline,
    block: tag === "H2" ? "h2" : tag === "H3" || tag === "H4" ? "h3" : tag === "P" ? "p" : null,
    para: blockEl && host.contains(blockEl) ? readPara(blockEl, tag !== "LI") : {},
  };
}
/** Current font size in px at the cursor (for the size box). */
export function currentFontSize(): number | null {
  const el = anchorElement();
  if (!el || !hostOf(el)) return null;
  return Math.round(Number.parseFloat(getComputedStyle(el).fontSize)) || null;
}

/** Format Painter: replaces the selected text's formatting with the copied one; the text itself is kept. */
export function applyFormat(fmt: CopiedFormat): boolean {
  const sel = document.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
  const host = hostOf(sel.getRangeAt(0).commonAncestorContainer);
  if (!host) return false;
  if (fmt.block && fmt.block !== "p") exec("formatBlock", `<${fmt.block}>`);
  else if (fmt.block === "p") exec("formatBlock", "<p>");
  exec("removeFormat");
  exec("foreColor", NO_TONE);
  exec("hiliteColor", "transparent", true);
  const f = fmt.inline;
  const toggle = (name: string, want: boolean) => { if (document.queryCommandState(name) !== want) exec(name); };
  toggle("bold", !!f.b);
  toggle("italic", !!f.i);
  toggle("underline", !!f.u);
  toggle("strikeThrough", !!f.s);
  if (f.z) applySize(host, f.z);
  if (f.c) exec("foreColor", TONE_HEX[f.c]);
  else if (f.fg) exec("foreColor", f.fg);
  if (f.f) { ensureFont(f.f); exec("fontName", FONTS.find((x) => x.key === f.f)!.family); }
  if (f.bg) exec("hiliteColor", f.bg, true);
  markHighlights(host);
  selectedBlocks(host).forEach((el) => {
    const p = fmt.para;
    if (p.align) el.style.textAlign = p.align; else el.style.removeProperty("text-align");
    if (p.lh) el.style.lineHeight = String(p.lh); else el.style.removeProperty("line-height");
    if (p.sa) el.style.paddingBottom = `${p.sa}rem`; else el.style.removeProperty("padding-bottom");
    if (el.tagName !== "LI") {
      if (p.ind) { el.dataset["ind"] = String(p.ind); el.style.marginInlineStart = `${p.ind * 2}rem`; }
      else { delete el.dataset["ind"]; el.style.removeProperty("margin-inline-start"); }
    }
  });
  notify(host);
  return true;
}

/* ---------- typing helpers ---------- */

let plainNext = false;
/** Keyboard shortcuts inside a rich editor (Ctrl+B / I / U / Z / C / V / X / A are native). */
export function handleShortcut(e: KeyboardEvent): boolean {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return false;
  const k = e.key.toLowerCase();
  if (e.shiftKey && k === "v") { plainNext = true; return false; }
  if (e.shiftKey && k === "l") { e.preventDefault(); exec("insertUnorderedList"); return true; }
  if (!e.shiftKey && k === "y") { e.preventDefault(); exec("redo"); return true; }
  if (e.shiftKey && (k === ">" || k === ".")) { e.preventDefault(); stepSize(1); return true; }
  if (e.shiftKey && (k === "<" || k === ",")) { e.preventDefault(); stepSize(-1); return true; }
  return false;
}
export function stepSize(dir: 1 | -1) { const cur = currentFontSize() ?? 16; return setFontSize(stepFontSize(cur, dir)); }

/** Paste keeping supported formatting (bold, italic, colours, lists …); Ctrl+Shift+V pastes plain text. */
export function pasteRich(e: ClipboardEvent) {
  e.preventDefault();
  const html = e.clipboardData?.getData("text/html") ?? "";
  const text = e.clipboardData?.getData("text/plain") ?? "";
  const plain = plainNext; plainNext = false;
  if (plain || !html.trim()) { document.execCommand("insertText", false, text); return; }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const body = doc.body;
  body.querySelectorAll("script, style, meta, link, img, iframe, object, svg").forEach((n) => n.remove());
  // Clipboard formatting comes from inline styles: mark it so it is read like the editor's own.
  body.querySelectorAll<HTMLElement>("span, font").forEach((s) => { s.dataset["fmt"] = ""; });
  const blocks = htmlToBlocks(body).filter((b) => b.type !== "image" && b.type !== "button");
  if (!blocks.length) { document.execCommand("insertText", false, text); return; }
  const only = blocks[0]!;
  const out = blocks.length === 1 && only.type === "p" ? segmentsToHtml(only.content) : blocksToHtml(blocks, () => undefined);
  document.execCommand("insertHTML", false, out);
}
