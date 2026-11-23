import type { CSSProperties } from "react";
import type { Align, Block, FontKey, Segment } from "./site";

/** Fonts offered in the editor; every stack falls back to Noto Sans Bengali so Bangla text always renders. */
export const FONTS: { key: FontKey; label: string; family: string; google?: string }[] = [
  { key: "inter", label: "Inter", family: "Inter", google: "Inter:wght@400;600;700" },
  { key: "arial", label: "Arial", family: "Arial" },
  { key: "roboto", label: "Roboto", family: "Roboto", google: "Roboto:wght@400;500;700" },
  { key: "poppins", label: "Poppins", family: "Poppins", google: "Poppins:wght@400;600;700" },
  { key: "manrope", label: "Manrope", family: "Manrope", google: "Manrope:wght@400;600;700" },
  { key: "noto-bengali", label: "Noto Sans Bengali", family: "Noto Sans Bengali" },
  { key: "hind-siliguri", label: "Hind Siliguri", family: "Hind Siliguri", google: "Hind+Siliguri:wght@400;600;700" },
];
export const FONT_KEYS = FONTS.map((f) => f.key) as [FontKey, ...FontKey[]];
export function fontCss(key: FontKey): string {
  const f = FONTS.find((x) => x.key === key);
  return f ? `"${f.family}", "Noto Sans Bengali", sans-serif` : "";
}
/** Font key from a CSS font-family value or a <font face>. */
export function fontFromCss(family: string | null | undefined): FontKey | undefined {
  const first = (family ?? "").split(",")[0]?.replace(/["']/g, "").trim().toLowerCase();
  return FONTS.find((f) => f.family.toLowerCase() === first)?.key;
}
export function googleFontHref(key: FontKey): string | null {
  const f = FONTS.find((x) => x.key === key);
  return f?.google ? `https://fonts.googleapis.com/css2?family=${f.google}&display=swap` : null;
}

export const FONT_SIZES = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 96;
export const clampSize = (n: number) => Math.round(Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, n)));
/** Next predefined size up (+1) or down (-1), like Word's Grow / Shrink Font. */
export function stepFontSize(current: number, dir: 1 | -1): number {
  if (dir > 0) return FONT_SIZES.find((s) => s > current) ?? MAX_FONT_SIZE;
  return [...FONT_SIZES].reverse().find((s) => s < current) ?? MIN_FONT_SIZE;
}

export const LINE_SPACINGS = [1, 1.15, 1.5, 2, 2.5, 3];
export const SPACE_AFTER = [0, 0.5, 1, 1.5, 2];
export const ALIGNS: Align[] = ["left", "center", "right", "justify"];
export const MAX_INDENT = 6;
export const HEX = /^#[0-9a-f]{6}$/i;

/** Text / highlight colours shown in the palettes (tones keep their own swatches). */
export const TEXT_COLORS = ["#073b2b", "#087a55", "#0b6b4b", "#1f5fbf", "#7a3fc4", "#d0312d", "#8a1c3a", "#c2410c", "#a16207", "#4b5563", "#000000", "#ffffff"];
export const HIGHLIGHTS = ["#fff59d", "#c8f7c5", "#b3e5fc", "#ffd6e7", "#ffe0b2", "#e1f2e7", "#eaf3ec", "#e5e7eb"];

/** Inline style for a run of text with the added formatting (bold / tone classes are applied separately). */
export function segmentStyle(s: Segment): CSSProperties | undefined {
  const st: CSSProperties = {};
  if (s.i) st.fontStyle = "italic";
  const deco = [s.u && "underline", s.s && "line-through"].filter(Boolean).join(" ");
  if (deco) st.textDecorationLine = deco;
  if (s.f) st.fontFamily = fontCss(s.f);
  if (s.z) st.fontSize = `${s.z}px`;
  if (s.fg && HEX.test(s.fg)) st.color = s.fg;
  if (s.bg && HEX.test(s.bg)) { st.backgroundColor = s.bg; st.borderRadius = "0.15em"; st.paddingInline = "0.05em"; }
  return Object.keys(st).length ? st : undefined;
}

/** Inline style for a paragraph's alignment, spacing and indent. */
export function blockStyle(b: Block): CSSProperties | undefined {
  if (b.type === "image" || b.type === "button") return undefined;
  const st: CSSProperties = {};
  if (b.align && b.align !== "left") st.textAlign = b.align;
  if (b.lh) st.lineHeight = b.lh;
  if (b.sa) st.paddingBottom = `${b.sa}rem`;
  if (b.type !== "li" && b.ind) st.marginInlineStart = `${b.ind * 2}rem`;
  return Object.keys(st).length ? st : undefined;
}

/** True when two runs carry identical formatting (so they can be merged). */
export function sameFormat(a: Segment, b: Segment): boolean {
  return !!a.b === !!b.b && a.c === b.c && a.h === b.h && !!a.i === !!b.i && !!a.u === !!b.u && !!a.s === !!b.s && a.f === b.f && a.z === b.z && a.fg === b.fg && a.bg === b.bg;
}
/** Copy of a run keeping only set formatting keys (in a stable order). */
export function cleanSegment(s: Segment): Segment {
  const n: Segment = { t: s.t };
  if (s.b) n.b = 1;
  if (s.c) n.c = s.c;
  if (s.h) n.h = s.h;
  if (s.i) n.i = 1;
  if (s.u) n.u = 1;
  if (s.s) n.s = 1;
  if (s.f) n.f = s.f;
  if (s.z) n.z = clampSize(s.z);
  if (s.fg && HEX.test(s.fg)) n.fg = s.fg.toLowerCase();
  if (s.bg && HEX.test(s.bg)) n.bg = s.bg.toLowerCase();
  return n;
}
/** Paragraph keys after cleaning (left alignment and zero values are dropped). */
export function cleanPara<T extends Block>(b: T): T {
  if (b.type === "image" || b.type === "button") return b;
  const out = { ...b } as Record<string, unknown>;
  for (const k of ["align", "lh", "sa", "ind"]) delete out[k];
  if (b.align && b.align !== "left" && ALIGNS.includes(b.align)) out["align"] = b.align;
  if (b.lh && b.lh > 0) out["lh"] = b.lh;
  if (b.sa && b.sa > 0) out["sa"] = b.sa;
  if (b.type !== "li" && b.ind && b.ind > 0) out["ind"] = Math.min(MAX_INDENT, Math.round(b.ind));
  return out as T;
}

/** Fonts used by some runs, so their web fonts can be loaded. */
export function fontsUsed(blocks: Block[]): FontKey[] {
  const set = new Set<FontKey>();
  for (const b of blocks) if ("content" in b) for (const s of b.content) if (s.f) set.add(s.f);
  return [...set];
}

/** Loads a web font once (client only); Arial and Noto Sans Bengali need no download. */
export function ensureFont(key: FontKey) {
  const href = googleFontHref(key);
  if (!href || typeof document === "undefined" || document.querySelector(`link[data-font="${key}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = href; l.dataset["font"] = key;
  document.head.appendChild(l);
}
