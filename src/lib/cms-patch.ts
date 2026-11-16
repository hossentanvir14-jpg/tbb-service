import type { Block, Segment, Tone } from "./site";

/** A location inside a CMS document, e.g. ["pages", 3, "nodes", 1, "columns", 0]. */
export type CmsPath = (string | number)[];

export function getAt(root: unknown, path: CmsPath): unknown {
  let cur: unknown = root;
  for (const p of path) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string | number, unknown>)[p];
  }
  return cur;
}

/** Returns a copy of root with the value at path replaced; the path must already exist. */
export function setAt<T>(root: T, path: CmsPath, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const i = Number(head);
    if (!Number.isInteger(i) || i < 0 || i >= root.length) throw new Error("Content location not found");
    const copy = root.slice();
    copy[i] = setAt(copy[i], rest, value);
    return copy as T;
  }
  if (root && typeof root === "object" && head !== undefined && String(head) in (root as object)) {
    const obj = root as Record<string, unknown>;
    return { ...obj, [head]: setAt(obj[String(head)], rest, value) } as T;
  }
  throw new Error("Content location not found");
}

export function replaceBlock(blocks: Block[], index: number, block: Block): Block[] {
  if (index < 0 || index >= blocks.length) throw new Error("Content location not found");
  return blocks.map((b, i) => (i === index ? block : b));
}
/** Inserts new blocks after index (use -1 to insert at the start). */
export function insertBlocks(blocks: Block[], after: number, added: Block[]): Block[] {
  const at = Math.max(0, Math.min(blocks.length, after + 1));
  return [...blocks.slice(0, at), ...added, ...blocks.slice(at)];
}
export function removeBlock(blocks: Block[], index: number): Block[] {
  if (index < 0 || index >= blocks.length) throw new Error("Content location not found");
  return blocks.filter((_, i) => i !== index);
}

/** Merge neighbouring runs with identical formatting; drop empty runs (keeps one empty run for an empty block). */
export function normalizeSegments(segs: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const s of segs) {
    if (!s.t) continue;
    const prev = out[out.length - 1];
    if (prev && !!prev.b === !!s.b && prev.c === s.c && prev.h === s.h) prev.t += s.t;
    else {
      const n: Segment = { t: s.t };
      if (s.b) n.b = 1;
      if (s.c) n.c = s.c;
      if (s.h) n.h = s.h;
      out.push(n);
    }
  }
  return out.length ? out : [{ t: "" }];
}

/** Formatting used by existing FAQ entries: customer question in bold red, answer as plain text. */
export function questionAnswerBlocks(question: Segment[], answer: Segment[]): Block[] {
  const q = normalizeSegments(question).map((s) => ({ ...s, b: 1, c: (s.c ?? "red") as Tone }));
  return [
    { type: "p", content: q },
    { type: "p", content: normalizeSegments(answer) },
  ];
}

/** JSON equality that ignores object key order (the database reorders keys). */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a as object), kb = Object.keys(b as object);
    return ka.length === kb.length && ka.every((k) => k in (b as object) && sameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return false;
}
