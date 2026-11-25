import { describe, expect, it } from "vitest";
import { formatOrder, type Extracted } from "@/lib/order-format";

const base: Extracted = { orderId: "353447", name: "Diya Chowdhury", phone: "01603532917", address: "Uttar Khan Atipara, Dhaka", zone: "dhaka",
  products: [{ name: "Secret Bodypack", qty: 1 }, { name: "Secret Facepack", qty: 1 }, { name: "Secret Acnepack", qty: 1 }], gifts: [], unclearProducts: [], discount: 0 };

describe("order formatter", () => {
  it("matches the brief example, products in price-list order", () => {
    expect(formatOrder(base).text).toBe("Order ID#353447\nDiya Chowdhury\n01603532917\nUttar Khan Atipara, Dhaka\nSecret Facepack + Secret Acnepack + Secret Bodypack\n380 + 420 + 450 + delivery cost 70 tk\nTotal: 1320 tk");
  });
  it("special zones are always 100 tk", () => {
    expect(formatOrder({ ...base, address: "Board Bazar, Gazipur", zone: "outside" }).total).toBe(1350);
  });
  it("outside Dhaka is 120 tk and discount subtracts", () => {
    expect(formatOrder({ ...base, address: "Agrabad, Chattogram", zone: "outside", discount: 50 }).total).toBe(1320);
  });
  it("gifts are free", () => {
    expect(formatOrder({ ...base, gifts: ["100 gm Facepack"] }).total).toBe(1320);
  });
  it("missing phone gives no total", () => {
    const r = formatOrder({ ...base, phone: "" });
    expect(r.total).toBeNull();
    expect(r.text).toContain("Missing: Phone");
  });
  it("unclear area gives no total", () => {
    expect(formatOrder({ ...base, zone: "unknown" }).total).toBeNull();
  });
});
