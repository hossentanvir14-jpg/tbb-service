import { describe, expect, it } from "vitest";
import data from "@/content/november-picture-import.json";
import { validateDocument } from "@/lib/cms-model";
import { defaults } from "@/lib/cms-defaults";

describe("uploaded product pictures", () => {
  it("keeps the first 15 pictures single-product and the last 10 combo", () => {
    expect(data.pictures).toHaveLength(25);
    expect(data.pictures.slice(0, 15).every((p) => p.imageType === "Single Product")).toBe(true);
    expect(data.pictures.slice(15).every((p) => p.imageType === "Combo")).toBe(true);
  });
  it("uses all 25 unique images exactly once in the new gallery entries", () => {
    expect(new Set(data.pictures.map((p) => p.sha256)).size).toBe(25);
    expect(new Set(data.pictures.map((p) => p.imageName)).size).toBe(25);
    const originals = data.galleryNodes.slice(0, 4).flatMap((n) => n.columns);
    expect(originals).toHaveLength(15);
    const imported = data.galleryNodes.slice(4).flatMap((n) => n.columns).map((c) => c[0]);
    expect(imported.map((b) => b && "src" in b ? b.src : "")).toEqual(data.pictures.map((p) => p.url));
  });
  it("classifies the body-pack and lotion combo by actual products, not the misleading printed caption", () => {
    expect(data.pictures[16]?.name).toBe("Body Pack & Body Lotion Combo");
    expect(data.pictures[16]?.category).toBe("Body");
  });
  it("preserves the two separate hair-oil photo variations", () => {
    expect(data.pictures[9]?.name).toBe("Secret Hair Oil — Upright Box");
    expect(data.pictures[14]?.name).toBe("Secret Hair Oil — Flat Box");
    expect(data.pictures[9]?.url).not.toBe(data.pictures[14]?.url);
  });
  it("keeps the updated content compatible with the existing CMS", () => {
    expect(() => validateDocument("site", defaults.site)).not.toThrow();
  });
});