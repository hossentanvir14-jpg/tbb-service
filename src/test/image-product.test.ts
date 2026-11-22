import { describe, expect, it } from "vitest";
import { appendGalleryImages, buildProductPage, imageFileProblem, menuOrder, productSlug, galleryCells } from "@/lib/images";
import { canAddProduct } from "@/lib/access";
import { DEFAULT_DELIVERY, quickDeliveryCheck } from "@/lib/delivery";

describe("picture uploads", () => {
  it("accepts JPG, JPEG, PNG and WEBP only", () => {
    expect(imageFileProblem({ name: "a.jpg", type: "image/jpeg", size: 100 })).toBeNull();
    expect(imageFileProblem({ name: "a.png", type: "image/png", size: 100 })).toBeNull();
    expect(imageFileProblem({ name: "a.webp", type: "image/webp", size: 100 })).toBeNull();
    expect(imageFileProblem({ name: "a.gif", type: "image/gif", size: 100 })).not.toBeNull();
    expect(imageFileProblem({ name: "a.pdf", type: "application/pdf", size: 100 })).not.toBeNull();
  });
  it("refuses pictures over 10 MB", () => {
    expect(imageFileProblem({ name: "a.jpg", type: "image/jpeg", size: 10 * 1024 * 1024 + 1 })).not.toBeNull();
  });
  it("new gallery pictures get a picture and caption cell", () => {
    expect(galleryCells([{ url: "/api/public/cms-media/x.jpg", caption: "X" }])[0]?.[0]).toEqual({ type: "image", src: "/api/public/cms-media/x.jpg" });
  });
});

describe("gallery rows", () => {
  it("rows keep at most 4 pictures; extra pictures start a new row right after", () => {
    const cell = (s: string) => [{ type: "image" as const, src: s }];
    const nodes = [{ kind: "row" as const, columns: [cell("a"), cell("b"), cell("c")] }, { kind: "row" as const, columns: [] }];
    const out = appendGalleryImages(nodes, 0, [cell("d"), cell("e")]);
    expect(out).toHaveLength(3);
    expect((out[0] as { columns: unknown[] }).columns).toHaveLength(4);
    expect((out[1] as { columns: unknown[] }).columns).toEqual([cell("e")]);
    expect(out[2]).toBe(nodes[1]);
  });
});

describe("new products", () => {
  it("only Super Admins or admins with edit product + add + publish can add products", () => {
    expect(canAddProduct("super_admin", [])).toBe(true);
    expect(canAddProduct("content_admin", ["edit_product", "add_content", "publish"])).toBe(true);
    expect(canAddProduct("content_admin", ["edit_product", "add_content"])).toBe(false);
    expect(canAddProduct("editor", ["edit_product", "add_content"])).toBe(false);
    expect(canAddProduct("viewer", ["edit_product", "add_content", "publish"])).toBe(false);
    expect(canAddProduct(null, [])).toBe(false);
  });
  it("page addresses are unique", () => {
    expect(productSlug("Neem Face Wash", ["neem-face-wash"])).toBe("neem-face-wash-2");
    expect(productSlug("নিম ফেস ওয়াশ", [], () => "ab12c")).toBe("product-ab12c");
  });
  it("product page keeps the product field layout with no ingredient rows", () => {
    const p = buildProductPage({ name: "Neem Wash", description: "Line 1\nLine 2", price: "390", photo: "/api/public/cms-media/a.jpg", extraPhotos: ["/api/public/cms-media/b.jpg"], hidden: false, slug: "neem-wash" });
    expect(p.kind).toBe("product");
    expect(p.nodes).toHaveLength(1);
    const f = p.nodes[0] as { kind: "fields"; items: { label: string }[] };
    expect(f.items.map((i) => i.label)).toEqual(["Product Name", "Product Description", "দাম + পরিমাণ", "Product Pictures"]);
    expect(p.hidden).toBeUndefined();
  });
  it("added products appear in the menu right after the original products", () => {
    const order = menuOrder([{ kind: "product", s: 1 }, { kind: "faq", s: 2 }, { kind: "product", s: 3, added: true }] as { kind: string; s: number; added?: boolean }[]);
    expect(order.map((x) => x.s)).toEqual([1, 3, 2]);
  });
});

describe("HIAN delivery time", () => {
  it("HIAN deliveries show Maximum 24 Hours", () => {
    const r = quickDeliveryCheck("House 5, Road 7, Sector 4, Uttara, Dhaka", DEFAULT_DELIVERY);
    expect(r.courier).toBe("Hian Courier");
    expect(r.delivery.time).toBe("Maximum 24 Hours");
  });
  it("Pathao deliveries keep their original times and charges", () => {
    const r = quickDeliveryCheck("Mirpur 10, Dhaka", DEFAULT_DELIVERY);
    expect(r.courier).toBe("Pathao");
    expect(r.delivery.time).toBe("1–2 Days");
    expect(r.delivery.charge).toBe("৳70");
    const o = quickDeliveryCheck("Agrabad, Chattogram", DEFAULT_DELIVERY);
    expect(o.delivery.time).toBe("1–3 Days");
    expect(o.delivery.charge).toBe("৳120");
  });
});
