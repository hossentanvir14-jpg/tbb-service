import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Bold, Link2, Unlink } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { normalizeSegments, questionAnswerBlocks } from "@/lib/cms-patch";
import type { Block, Segment, Tone } from "@/lib/site";
import { cn } from "@/lib/utils";
import { clampSize, cleanSegment, fontCss, fontFromCss, HEX } from "@/lib/rich-format";

/** Editor-only colours standing in for the portal's text tones while editing. */
export const TONE_HEX: Record<Tone, string> = { red: "#d0312d", green: "#1f8a4c", blue: "#1f5fbf", violet: "#7a3fc4", maroon: "#8a1c3a" };
export const NO_TONE = "#202020";
export const TONE_CLASS: Record<Tone, string> = { red: "text-tone-red", green: "text-tone-green", blue: "text-tone-blue", violet: "text-tone-violet", maroon: "text-tone-maroon" };
export const TONES = Object.keys(TONE_HEX) as Tone[];

function esc(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\n/g, "<br>"); }
export function segmentsToHtml(segs: Segment[]): string {
  return segs.map((s) => {
    let h = esc(s.t);
    if (s.b) h = `<b>${h}</b>`;
    if (s.i) h = `<i>${h}</i>`;
    if (s.u) h = `<u>${h}</u>`;
    if (s.s) h = `<s>${h}</s>`;
    const st: string[] = [];
    if (s.f) st.push(`font-family:${fontCss(s.f)}`);
    if (s.z) st.push(`font-size:${s.z}px`);
    if (s.fg && HEX.test(s.fg)) st.push(`color:${s.fg}`);
    if (s.bg && HEX.test(s.bg)) st.push(`background-color:${s.bg}`);
    if (st.length) h = `<span data-fmt="" style="${esc(st.join(";"))}">${h}</span>`;
    if (s.c) h = `<span data-tone="${s.c}" class="${TONE_CLASS[s.c]}">${h}</span>`;
    if (s.h) h = `<a href="${esc(s.h)}">${h}</a>`;
    return h;
  }).join("");
}
/** "#rrggbb" from a CSS colour (hex or rgb/rgba); null for transparent, undefined when unreadable. */
export function cssHex(color: string): string | null | undefined {
  const c = color.trim().toLowerCase();
  if (!c) return undefined;
  if (c === "transparent") return null;
  const rgb = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (rgb) {
    if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null;
    return "#" + rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
  }
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  const short = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  return undefined;
}
type Fmt = Omit<Segment, "t">;
/** Applies one element's formatting on top of its parent's (shared by reading and Format Painter). */
export function elementFormat(node: HTMLElement, f: Fmt): Fmt {
  const tag = node.tagName;
  const next: Fmt = { ...f };
  if (tag === "B" || tag === "STRONG") next.b = 1;
  if (tag === "I" || tag === "EM") next.i = 1;
  if (tag === "U" || tag === "INS") next.u = 1;
  if (tag === "S" || tag === "STRIKE" || tag === "DEL") next.s = 1;
  const st = node.style;
  const w = st.fontWeight;
  if (w === "bold" || Number(w) >= 600) next.b = 1;
  if (w === "normal" || (w && Number(w) < 600)) delete next.b;
  if (st.fontStyle === "italic" || st.fontStyle === "oblique") next.i = 1;
  if (st.fontStyle === "normal") delete next.i;
  const deco = `${st.textDecorationLine || ""} ${st.textDecoration || ""}`;
  if (deco.includes("underline")) next.u = 1;
  if (deco.includes("line-through")) next.s = 1;
  const tone = node.dataset["tone"] as Tone | undefined;
  if (tone && TONES.includes(tone)) { next.c = tone; delete next.fg; }
  // Only formatting the editor itself applied counts (<font> from the toolbar or spans marked data-fmt);
  // style spans the browser copies while joining paragraphs are ignored apart from the original tones.
  const marked = tag === "FONT" || node.hasAttribute("data-fmt");
  const color = tag === "FONT" ? node.getAttribute("color") : st.color;
  if (color) {
    const hex = cssHex(color);
    const t = hex ? TONES.find((x) => TONE_HEX[x] === hex) : undefined;
    if (hex === NO_TONE) { delete next.c; delete next.fg; }
    else if (t) { next.c = t; delete next.fg; }
    else if (hex && marked) { next.fg = hex; delete next.c; }
  }
  if (!marked) return tag === "A" && node.getAttribute("href") ? { ...next, h: node.getAttribute("href")! } : next;
  const face = tag === "FONT" ? node.getAttribute("face") : st.fontFamily;
  const fk = face ? fontFromCss(face) : undefined;
  if (fk) next.f = fk;
  const size = st.fontSize.match(/^(\d+(?:\.\d+)?)px$/);
  if (size) next.z = clampSize(Number(size[1]));
  if (st.backgroundColor) {
    const bg = cssHex(st.backgroundColor);
    if (bg === null) delete next.bg; else if (bg) next.bg = bg;
  }
  if (tag === "A") { const href = node.getAttribute("href"); if (href) next.h = href; }
  return next;
}
export function htmlToSegments(root: HTMLElement): Segment[] {
  const out: Segment[] = [];
  const push = (t: string, f: Fmt) => out.push(cleanSegment({ t, ...f }));
  const walk = (node: Node, f: Fmt) => {
    if (node.nodeType === Node.TEXT_NODE) { const t = (node.textContent ?? "").replace(/\u200b/g, ""); if (t) push(t, f); return; }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName;
    if (tag === "BR") { push("\n", f); return; }
    const next = elementFormat(node, f);
    const block = tag === "DIV" || tag === "P";
    if (block && out.length && !out[out.length - 1]!.t.endsWith("\n")) push("\n", f);
    node.childNodes.forEach((n) => walk(n, next));
  };
  root.childNodes.forEach((n) => walk(n, {}));
  const segs = normalizeSegments(out);
  const last = segs[segs.length - 1]!;
  last.t = last.t.replace(/\n+$/, "");
  return normalizeSegments(segs);
}

export type RichHandle = { getSegments: () => Segment[] };
export function RichEditor({ initial, label, ref, autoFocus }: { initial: Segment[]; label: string; ref?: Ref<RichHandle>; autoFocus?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [html] = useState(() => segmentsToHtml(initial));
  useImperativeHandle(ref, () => ({ getSegments: () => (el.current ? htmlToSegments(el.current) : initial) }), [initial]);
  useEffect(() => { if (autoFocus) el.current?.focus(); }, [autoFocus]);
  const cmd = (name: string, value?: string) => { el.current?.focus(); document.execCommand("styleWithCSS", false, "false"); document.execCommand(name, false, value); };
  const tool = "inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium hover:bg-muted";
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-1" role="toolbar" aria-label={`${label} formatting`}>
        <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("bold")} aria-label="Bold"><Bold className="size-3.5" />Bold</button>
        {TONES.map((t) => (
          <button key={t} type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("foreColor", TONE_HEX[t])} aria-label={`Colour ${t}`} title={`Colour ${t}`}>
            <span className={cn("size-3.5 rounded-full bg-current", TONE_CLASS[t])} />
          </button>
        ))}
        <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("foreColor", NO_TONE)}>No colour</button>
        <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => {
          const url = window.prompt("Link address (https://… or /page-name)");
          if (!url) return;
          if (!/^(https?:\/\/|\/|tel:|mailto:)/i.test(url.trim())) { toast.error("Links must start with https://, / , tel: or mailto:"); return; }
          cmd("createLink", url.trim());
        }}><Link2 className="size-3.5" />Link</button>
        <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd("unlink")}><Unlink className="size-3.5" />Remove link</button>
      </div>
      <div
        ref={el}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        className="min-h-24 max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-input bg-background p-3 leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring [&_a]:text-primary [&_a]:underline"
        dangerouslySetInnerHTML={{ __html: html }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); document.execCommand("insertLineBreak"); } }}
        onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
      />
    </div>
  );
}

type TextType = "p" | "h2" | "h3" | "ul" | "ol";
const TYPE_LABEL: Record<TextType, string> = { p: "Paragraph", h2: "Heading", h3: "Sub-heading", ul: "Bullet point", ol: "Numbered point" };
function textType(b: Block): TextType { return b.type === "li" ? b.list : b.type === "h1" ? "h2" : (b.type as TextType); }
function buildText(type: TextType, content: Segment[], prev?: Block): Block {
  if (type === "ul" || type === "ol") return { type: "li", list: type, level: prev?.type === "li" ? prev.level : 1, content };
  return { type: type === "h2" && prev?.type === "h1" ? "h1" : type, content };
}

export type EditorRequest =
  | { mode: "edit"; block: Block; title: string }
  | { mode: "add"; title: string; near?: Block | undefined }
  | { mode: "plain"; value: string; title: string };

/** Dialog used for every on-page edit. onSave gets the new blocks (or text for plain mode); throwing keeps the dialog open. */
export function BlockEditorDialog({ request, onClose, onSave, imageKeys, saveLabel }: { request: EditorRequest | null; onClose: () => void; onSave: (result: Block[] | string) => Promise<void>; imageKeys?: string[]; saveLabel?: string }) {
  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {request && <EditorBody key={JSON.stringify(request)} request={request} onClose={onClose} onSave={onSave} imageKeys={imageKeys ?? []} {...(saveLabel?{saveLabel}:{})} />}
      </DialogContent>
    </Dialog>
  );
}

function EditorBody({ request, onClose, onSave, imageKeys, saveLabel }: { request: EditorRequest; onClose: () => void; onSave: (r: Block[] | string) => Promise<void>; imageKeys: string[]; saveLabel?:string }) {
  const block = request.mode === "edit" ? request.block : undefined;
  const [kind, setKind] = useState<"text" | "qa">("text");
  const [type, setType] = useState<TextType>(block && block.type !== "image" && block.type !== "button" ? textType(block) : request.mode === "add" && request.near && request.near.type === "li" ? request.near.list : "p");
  const [plain, setPlain] = useState(request.mode === "plain" ? request.value : "");
  const [label, setLabel] = useState(block?.type === "button" ? block.label : "");
  const [href, setHref] = useState(block?.type === "button" ? block.href : "");
  const [src, setSrc] = useState(block?.type === "image" ? block.src : "");
  const [busy, setBusy] = useState(false);
  const main = useRef<RichHandle>(null);
  const answer = useRef<RichHandle>(null);
  const initial = block && "content" in block ? block.content : [{ t: "" }];

  async function save() {
    let result: Block[] | string;
    if (request.mode === "plain") {
      if (!plain.trim()) { toast.error("Text can't be empty"); return; }
      result = plain;
    } else if (block?.type === "button") {
      if (!label.trim() || !/^(https?:\/\/|\/|tel:|mailto:)/i.test(href.trim())) { toast.error("Add a label and a link starting with https://, / , tel: or mailto:"); return; }
      result = [{ ...block, label, href: href.trim() }];
    } else if (block?.type === "image") {
      if (!src) { toast.error("Choose an image"); return; }
      result = [{ ...block, src }];
    } else if (request.mode === "add" && kind === "qa") {
      const q = main.current?.getSegments() ?? [], a = answer.current?.getSegments() ?? [];
      if (!q.map((s) => s.t).join("").trim() || !a.map((s) => s.t).join("").trim()) { toast.error("Write both the question and the answer"); return; }
      result = questionAnswerBlocks(q, a);
    } else {
      const segs = main.current?.getSegments() ?? [];
      if (!segs.map((s) => s.t).join("").trim()) { toast.error("Text can't be empty. Use Delete to remove it instead."); return; }
      result = [buildText(type, segs, block ?? (request.mode === "add" ? request.near : undefined))];
    }
    setBusy(true);
    try { await onSave(result); } catch (e) { toast.error(e instanceof Error ? e.message : "Saving failed. Your changes are still here."); } finally { setBusy(false); }
  }
  const isText = request.mode !== "plain" && block?.type !== "button" && block?.type !== "image";
  return (
    <>
      <DialogHeader>
        <DialogTitle>{request.mode === "add" ? "Add content" : "Edit content"}</DialogTitle>
        <DialogDescription>{request.title}</DialogDescription>
      </DialogHeader>
      {request.mode === "add" && (
        <div className="flex gap-2" role="tablist">
          <Button size="sm" variant={kind === "text" ? "default" : "outline"} onClick={() => setKind("text")}>Text</Button>
          <Button size="sm" variant={kind === "qa" ? "default" : "outline"} onClick={() => setKind("qa")}>Question &amp; Answer</Button>
        </div>
      )}
      {request.mode === "plain" && <label className="block text-sm font-medium">Text<input autoFocus className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" value={plain} onChange={(e) => setPlain(e.target.value)} /></label>}
      {block?.type === "button" && (
        <div className="space-y-3">
          <label className="block text-sm font-medium">Button text<input className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
          <label className="block text-sm font-medium">Link<input className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" value={href} onChange={(e) => setHref(e.target.value)} /></label>
        </div>
      )}
      {block?.type === "image" && (
        <label className="block text-sm font-medium">Image<select className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" value={src} onChange={(e) => setSrc(e.target.value)}>{[...new Set([src, ...imageKeys])].filter(Boolean).map((k) => <option key={k} value={k}>{k}</option>)}</select><span className="mt-1 block text-xs font-normal text-muted-foreground">Upload new images in Content Management → Media Library.</span></label>
      )}
      {isText && kind === "qa" && request.mode === "add" ? (
        <div className="space-y-4">
          <div><p className="mb-1 text-sm font-medium">Customer question</p><RichEditor ref={main} initial={[{ t: "কাষ্টমারঃ " }]} label="Customer question" autoFocus /></div>
          <div><p className="mb-1 text-sm font-medium">Answer</p><RichEditor ref={answer} initial={[{ t: "" }]} label="Answer" /></div>
        </div>
      ) : isText ? (
        <div className="space-y-3">
          <label className="block text-sm font-medium">Style<select className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" value={type} onChange={(e) => setType(e.target.value as TextType)}>{(Object.keys(TYPE_LABEL) as TextType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></label>
          <RichEditor ref={main} initial={initial} label="Content" autoFocus />
          <p className="text-xs text-muted-foreground">Press Enter for a new line. Select text, then use Bold, a colour or Link.</p>
        </div>
      ) : null}
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : saveLabel ?? (request.mode === "add" ? "Add & publish" : "Update")}</Button>
      </DialogFooter>
    </>
  );
}

export function ConfirmDelete({ open, text, onCancel, onConfirm }: { open: boolean; text: string; onCancel: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onCancel()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Delete this content?</DialogTitle><DialogDescription>It disappears from the live portal straight away. You can bring it back from History.</DialogDescription></DialogHeader>
        <p className="max-h-40 overflow-y-auto whitespace-pre-line rounded-md bg-muted p-3 text-sm">{text || "—"}</p>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
          <Button variant="destructive" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } catch (e) { toast.error(e instanceof Error ? e.message : "Delete failed"); } finally { setBusy(false); } }}>{busy ? "Deleting…" : "Delete"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
