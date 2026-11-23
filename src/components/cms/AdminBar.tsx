import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDown, ArrowUp, Baseline, Bold, ChevronDown, Highlighter, History, IndentDecrease, IndentIncrease,
  Italic, LayoutDashboard, Link2, List, ListOrdered, MessageSquarePlus, Minus, MoreHorizontal, Paintbrush, Pencil, PencilOff, Pin, PinOff, Plus, Redo2,
  Save, Strikethrough, Trash2, Underline, Undo2, Unlink, Type, Rows3,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { questionAnswerBlocks } from "@/lib/cms-patch";
import { ALIGNS, clampSize, FONT_SIZES, FONTS, HIGHLIGHTS, LINE_SPACINGS, SPACE_AFTER, TEXT_COLORS, fontCss } from "@/lib/rich-format";
import type { Align, FontKey } from "@/lib/site";
import { cn } from "@/lib/utils";
import { TONE_CLASS, TONE_HEX, TONES } from "./BlockEditor";
import { HistoryList, useEditMode } from "./EditMode";
import {
  command, currentFontSize, ensureAllFonts, indent, readFormat, restoreSelection, setAlign, setBlockStyle, setColor, setFontFamily, setFontSize,
  setHighlight, setLineSpacing, setSpaceAfter, stepSize, type BlockStyle,
} from "./editor-commands";

const TOOL = "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary disabled:opacity-40 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";
/** Keeps the text selection while a toolbar control is pressed. */
const keep = (e: { preventDefault: () => void }) => e.preventDefault();
function need(ok: boolean) { if (!ok) toast.message("Click inside a text section first, then select the text to format."); }

function Tool({ label, onClick, children, pressed, className, onDoubleClick }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean | undefined; className?: string | undefined; onDoubleClick?: (() => void) | undefined }) {
  return (
    <button type="button" className={cn(TOOL, className)} title={label} aria-label={label} aria-pressed={pressed} onMouseDown={keep} onClick={onClick} onDoubleClick={onDoubleClick}>
      {children}
    </button>
  );
}
/** Toolbar drop-down that never takes the focus away from the text being edited. */
function Menu({ label, trigger, children, className, wide }: { label: string; trigger: ReactNode; children: (close: () => void) => ReactNode; className?: string; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(TOOL, className)} title={label} aria-label={label} onMouseDown={keep}>{trigger}<ChevronDown className="size-3 opacity-60" /></button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className={cn("z-[60] w-auto max-w-[92vw] p-2", wide && "w-64")} onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}>
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}
function Item({ onClick, children, active, style }: { onClick: () => void; children: ReactNode; active?: boolean; style?: React.CSSProperties }) {
  return <button type="button" onMouseDown={keep} onClick={onClick} style={style} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-primary-soft", active && "bg-primary-soft font-semibold text-primary")}>{children}</button>;
}
function Swatches({ colors, onPick, none, noneLabel }: { colors: string[]; onPick: (c: string | null) => void; none?: boolean; noneLabel: string }) {
  return (
    <div className="w-56 space-y-2">
      <div className="grid grid-cols-6 gap-1.5">
        {colors.map((c) => <button key={c} type="button" onMouseDown={keep} onClick={() => onPick(c)} title={c} aria-label={`Colour ${c}`} className="size-7 rounded-md border border-border shadow-card" style={{ backgroundColor: c }} />)}
      </div>
      <div className="flex items-center gap-2">
        {none && <button type="button" onMouseDown={keep} onClick={() => onPick(null)} className="flex-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">{noneLabel}</button>}
        <label className="flex flex-1 cursor-pointer items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
          Custom<input type="color" className="size-5 cursor-pointer border-0 bg-transparent p-0" onChange={(e) => onPick(e.target.value)} />
        </label>
      </div>
    </div>
  );
}

const ALIGN_ICON: Record<Align, typeof AlignLeft> = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify };
const STYLES: { tag: BlockStyle; label: string; cls: string }[] = [
  { tag: "p", label: "Normal", cls: "text-sm" }, { tag: "h2", label: "Heading", cls: "text-lg font-semibold" }, { tag: "h3", label: "Subheading", cls: "text-base font-semibold" },
];

function insertQA() {
  const [q] = questionAnswerBlocks([{ t: "কাষ্টমারঃ " }], [{ t: "" }]);
  const seg = q && "content" in q ? q.content[0] : undefined;
  if (!seg) return;
  need(command("insertHTML", `<p><b><span data-tone="red" class="text-tone-red">${seg.t}</span></b></p><p><br></p>`));
}

/** Font size box: shows the size at the cursor; type a size and press Enter, or use − / +. */
function FontSize() {
  const [size, setSize] = useState("16");
  useEffect(() => {
    const on = () => { if (document.activeElement?.id === "fmt-size") return; const s = currentFontSize(); if (s) setSize(String(s)); };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);
  const apply = (n: number) => { const v = clampSize(n); setSize(String(v)); need(setFontSize(v)); };
  return (
    <span className="inline-flex items-center gap-0.5">
      <Tool label="Decrease font size (Ctrl+Shift+<)" onClick={() => { need(stepSize(-1)); const s = currentFontSize(); if (s) setSize(String(s)); }}><Minus className="size-3.5" /></Tool>
      <span className="inline-flex h-8 items-center rounded-md border border-border bg-card">
        <input id="fmt-size" aria-label="Font size" inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value.replace(/[^\d]/g, "").slice(0, 2))}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(Number(size) || 16); } }}
          className="h-full w-8 bg-transparent text-center text-xs outline-none" />
        <Menu label="Font sizes" className="h-full border-0 px-1" trigger={null}>
          {(close) => <div className="grid max-h-64 w-20 overflow-y-auto">{FONT_SIZES.map((s) => <Item key={s} onClick={() => { apply(s); close(); }}>{s}</Item>)}</div>}
        </Menu>
      </span>
      <Tool label="Increase font size (Ctrl+Shift+>)" onClick={() => { need(stepSize(1)); const s = currentFontSize(); if (s) setSize(String(s)); }}><Plus className="size-3.5" /></Tool>
    </span>
  );
}

function SecondaryTools() {
  return (
    <>
      <Tool label="Strikethrough" onClick={() => need(command("strikeThrough"))}><Strikethrough className="size-3.5" /></Tool>
      <Menu label="Highlight colour" trigger={<Highlighter className="size-3.5" />}>
        {(close) => <Swatches colors={HIGHLIGHTS} none noneLabel="No highlight" onPick={(c) => { need(setHighlight(c)); close(); }} />}
      </Menu>
      <Menu label="Text alignment" trigger={<AlignLeft className="size-3.5" />}>
        {(close) => <div className="flex gap-1">{ALIGNS.map((a) => { const I = ALIGN_ICON[a]; return <Tool key={a} label={`Align ${a}`} onClick={() => { need(setAlign(a)); close(); }}><I className="size-4" /></Tool>; })}</div>}
      </Menu>
      <Tool label="Decrease indent" onClick={() => need(indent(-1))}><IndentDecrease className="size-3.5" /></Tool>
      <Tool label="Increase indent" onClick={() => need(indent(1))}><IndentIncrease className="size-3.5" /></Tool>
      <Menu label="Line and paragraph spacing" trigger={<Rows3 className="size-3.5" />} wide>
        {(close) => (
          <div className="space-y-2">
            <p className="px-2 text-xs font-semibold text-muted-foreground">Line spacing</p>
            <div className="grid grid-cols-3 gap-1">{LINE_SPACINGS.map((n) => <Item key={n} onClick={() => { need(setLineSpacing(n)); close(); }}>{n.toFixed(n % 1 ? 2 : 1).replace(/0$/, "")}</Item>)}</div>
            <p className="px-2 text-xs font-semibold text-muted-foreground">Space after paragraph</p>
            <div className="grid grid-cols-3 gap-1">{SPACE_AFTER.map((n) => <Item key={n} onClick={() => { need(setSpaceAfter(n)); close(); }}>{n === 0 ? "None" : `${n * 16}px`}</Item>)}</div>
          </div>
        )}
      </Menu>
      <Tool label="Link" onClick={() => {
        const host = restoreSelection();
        if (!host) { need(false); return; }
        const url = window.prompt("Link address (https://… or /page-name)");
        if (!url) return;
        if (!/^(https?:\/\/|\/|tel:|mailto:)/i.test(url.trim())) { toast.error("Links must start with https://, / , tel: or mailto:"); return; }
        command("createLink", url.trim());
      }}><Link2 className="size-3.5" /></Tool>
      <Tool label="Remove link" onClick={() => need(command("unlink"))}><Unlink className="size-3.5" /></Tool>
      <Tool label="Insert a customer question and answer" onClick={insertQA}><MessageSquarePlus className="size-3.5" />Q&amp;A</Tool>
    </>
  );
}

/** Admin controls on portal pages: Edit Mode switch, Word-style formatting, one Save Changes button, history and Content Management. */
export function AdminBar() {
  const { role, canEdit, active, setActive, pending, saveAll, discard, saving, saveState, current, setCurrent, painter, setPainter, exitAsk, setExitAsk } = useEditMode();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => setCurrent(null), [pathname, setCurrent]);
  const [historyOpen, setHistoryOpen] = useState(false);
  if (!role) return null;
  const scope = pathname === "/" ? "home" : pathname.slice(1);
  const status = saving || saveState === "saving" ? { text: "Saving…", cls: "text-primary" }
    : pending.length ? { text: `● ${pending.length} unsaved change${pending.length > 1 ? "s" : ""}`, cls: "text-tone-red" }
    : saveState === "failed" ? { text: "Save failed — try again", cls: "text-destructive" }
    : saveState === "saved" ? { text: "✓ Saved successfully", cls: "text-primary" }
    : { text: "All changes saved", cls: "text-muted-foreground" };
  const startPainter = (locked: boolean) => {
    const fmt = readFormat();
    if (!fmt) { toast.message("Click inside formatted text first, then press Format Painter."); return; }
    setPainter({ fmt, locked });
    toast.message(locked ? "Format Painter locked — select text to apply, Esc to stop." : "Format Painter — select the text to apply the formatting to.");
  };
  return (
    <>
      {active && <div aria-hidden className="h-44 sm:h-32" />}
      <div className={cn("fixed z-40 border border-border bg-card/95 p-2 shadow-lift backdrop-blur", active ? "inset-x-2 bottom-2 rounded-2xl lg:start-auto lg:max-w-5xl" : "bottom-4 end-4 rounded-2xl")}>
        {active && (
          <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-border pb-2" role="toolbar" aria-label="Text formatting">
            <Tool label="Undo (Ctrl+Z)" onClick={() => need(command("undo"))}><Undo2 className="size-3.5" /></Tool>
            <Tool label="Redo (Ctrl+Y)" onClick={() => need(command("redo"))}><Redo2 className="size-3.5" /></Tool>
            <span className="mx-0.5 h-5 w-px bg-border" />
            <Menu label="Paragraph style" trigger={<Type className="size-3.5" />} className="hidden sm:inline-flex">
              {(close) => <div className="w-44">{STYLES.map((s) => <Item key={s.tag} onClick={() => { need(setBlockStyle(s.tag)); close(); }}><span className={s.cls}>{s.label}</span></Item>)}</div>}
            </Menu>
            <Menu label="Font" trigger={<span className="max-w-20 truncate">Font</span>} className="hidden sm:inline-flex" wide>
              {(close) => {
                ensureAllFonts();
                return <div className="max-h-72 overflow-y-auto">{FONTS.map((f) => <Item key={f.key} style={{ fontFamily: fontCss(f.key as FontKey) }} onClick={() => { need(setFontFamily(f.key)); close(); }}>{f.label} <span className="ms-auto text-muted-foreground">অআ Aa</span></Item>)}</div>;
              }}
            </Menu>
            <FontSize />
            <span className="mx-0.5 h-5 w-px bg-border" />
            <Tool label="Bold (Ctrl+B)" onClick={() => need(command("bold"))}><Bold className="size-3.5" /></Tool>
            <Tool label="Italic (Ctrl+I)" onClick={() => need(command("italic"))}><Italic className="size-3.5" /></Tool>
            <Tool label="Underline (Ctrl+U)" onClick={() => need(command("underline"))}><Underline className="size-3.5" /></Tool>
            <Menu label="Text colour" trigger={<Baseline className="size-3.5" />}>
              {(close) => (
                <div className="space-y-2">
                  <div className="flex gap-1.5">{TONES.map((t) => <button key={t} type="button" onMouseDown={keep} onClick={() => { need(setColor(TONE_HEX[t])); close(); }} title={`Portal ${t}`} aria-label={`Portal colour ${t}`} className={cn("grid size-7 place-items-center rounded-md border border-border", TONE_CLASS[t])}><span className="size-4 rounded-full bg-current" /></button>)}</div>
                  <Swatches colors={TEXT_COLORS} none noneLabel="Automatic" onPick={(c) => { need(setColor(c)); close(); }} />
                </div>
              )}
            </Menu>
            <Tool label="Bullet list (Ctrl+Shift+L)" onClick={() => need(command("insertUnorderedList"))}><List className="size-3.5" /></Tool>
            <Tool label="Numbered list" onClick={() => need(command("insertOrderedList"))}><ListOrdered className="size-3.5" /></Tool>
            <span className="hidden items-center gap-1 md:inline-flex"><SecondaryTools /></span>
            <Menu label="More formatting" trigger={<MoreHorizontal className="size-3.5" />} className="md:hidden">
              {() => (
                <div className="flex max-w-72 flex-wrap gap-1">
                  <Menu label="Paragraph style" trigger={<Type className="size-3.5" />} className="sm:hidden">
                    {(close) => <div className="w-44">{STYLES.map((s) => <Item key={s.tag} onClick={() => { need(setBlockStyle(s.tag)); close(); }}><span className={s.cls}>{s.label}</span></Item>)}</div>}
                  </Menu>
                  <Menu label="Font" trigger={<span>Font</span>} className="sm:hidden" wide>
                    {(close) => { ensureAllFonts(); return <div className="max-h-60 overflow-y-auto">{FONTS.map((f) => <Item key={f.key} style={{ fontFamily: fontCss(f.key) }} onClick={() => { need(setFontFamily(f.key)); close(); }}>{f.label}</Item>)}</div>; }}
                  </Menu>
                  <SecondaryTools />
                </div>
              )}
            </Menu>
            <span className="mx-0.5 h-5 w-px bg-border" />
            <Tool label="Format Painter — click once to apply once, double-click to keep it on (Esc stops)" pressed={!!painter}
              onClick={() => (painter ? setPainter(null) : startPainter(false))} onDoubleClick={() => startPainter(true)}>
              <Paintbrush className="size-3.5" /><span className="hidden lg:inline">Format Painter</span>
            </Tool>
            {current && (
              <span className="ms-auto flex flex-wrap items-center gap-1">
                <span className="max-w-40 truncate text-xs text-muted-foreground">{current.label}</span>
                {current.onPin && <Tool label={current.pinned ? "Unpin / change pin" : "Pin to Top"} pressed={current.pinned} onClick={current.onPin}>{current.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}{current.pinned ? "Pinned" : "Pin to Top"}</Tool>}
                {current.onMoveUp && <Tool label="Move section up" onClick={current.onMoveUp}><ArrowUp className="size-3.5" /></Tool>}
                {current.onMoveDown && <Tool label="Move section down" onClick={current.onMoveDown}><ArrowDown className="size-3.5" /></Tool>}
                {current.onAdd && <Tool label="New item" onClick={current.onAdd}><Plus className="size-3.5" />New item</Tool>}
                {current.onLink && <Tool label="Change link" onClick={current.onLink}><Link2 className="size-3.5" />Change link</Tool>}
                {current.onDelete && <Tool label="Remove" className="text-destructive" onClick={current.onDelete}><Trash2 className="size-3.5" />Remove</Tool>}
              </span>
            )}
          </div>
        )}
        {active && painter && (
          <p className="mb-2 flex items-center gap-2 rounded-lg bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary" role="status">
            <Paintbrush className="size-3.5" />Format Painter {painter.locked ? "locked" : "on"}: select text to apply. Press Esc to stop.
            <button type="button" className="ms-auto underline" onClick={() => setPainter(null)}>Stop</button>
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {active && <span className={cn("me-auto text-xs font-medium", status.cls)} role="status">{status.text}</span>}
          {active && pending.length > 0 && <Button size="sm" variant="ghost" disabled={saving} onClick={() => { if (window.confirm("Discard all unsaved changes?")) discard(); }}><Undo2 />Discard</Button>}
          {active && <Button size="sm" disabled={saving || !pending.length} onClick={() => void saveAll()}><Save />{saving ? "Saving…" : "Save Changes"}</Button>}
          {canEdit && (
            <Button size="sm" variant={active ? "outline" : "default"} aria-pressed={active} onClick={() => setActive(!active)}>
              {active ? <PencilOff /> : <Pencil />}{active ? "Exit" : "Edit Mode"}
            </Button>
          )}
          {active && <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}><History /><span className="hidden sm:inline">History</span></Button>}
          <Button size="sm" variant="ghost" asChild><Link to="/admin" aria-label="Content Management"><LayoutDashboard /><span className="hidden sm:inline">Content Management</span></Link></Button>
        </div>
      </div>
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>Change history</SheetTitle><SheetDescription>Changes made on this page, newest first</SheetDescription></SheetHeader>
          <div className="mt-4">{historyOpen && <HistoryList scope={scope} />}</div>
        </SheetContent>
      </Sheet>
      <Dialog open={exitAsk} onOpenChange={(o) => !o && setExitAsk(false)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Save your changes before leaving?</DialogTitle><DialogDescription>You have {pending.length} unsaved change{pending.length === 1 ? "" : "s"} on this page.</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setExitAsk(false)}>Keep editing</Button>
            <Button variant="destructive" onClick={() => { setExitAsk(false); setActive(false, true); }}>Discard &amp; exit</Button>
            <Button disabled={saving} onClick={async () => { if (await saveAll()) { setExitAsk(false); setActive(false, true); } }}><Save />{saving ? "Saving…" : "Save & exit"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
