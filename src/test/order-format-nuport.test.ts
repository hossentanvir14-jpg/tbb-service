import { describe, expect, it } from "vitest";
import { formatOrder, parsedFromNuport } from "@/lib/order-format";

const raw = (over: Record<string, unknown> = {}) => ({
  shortId: "100018612", internalId: "PKG-100018612", deliveryCharge: 0, discountAmount: 179,
  distributor: { name: "test customer", phone: "+8801712345678" },
  location: { address: "House 5, Road 2, Mirpur", thana: "Mirpur", district: "Dhaka" },
  salesOrderItems: [
    { quantity: 1, discountAmount: "0", product: { name: "Gift Facepack", sku: "FACEP100GM" } },
    { quantity: 1, discountAmount: "0", product: { name: "সিক্রেট হেয়ারঅয়েল - 100 ml", sku: "HO-100ML" } },
    { quantity: 2, discountAmount: "0", product: { name: "সিক্রেট হেয়ারপ্যাক", sku: "HAIRPACK" } },
  ],
  ...over,
});

describe("Nuport order -> formatter", () => {
  it("uses Nuport fields, excludes gifts from the price and applies the discount", () => {
    const r = formatOrder(parsedFromNuport(raw()));
    expect(r.text).toContain("Order ID#100018612");
    expect(r.text).toContain("Phone: 01712345678");
    expect(r.text).toContain("Gift Facepack");
    expect(r.text).toContain("Delivery Charge Free");
    expect(r.total).toBe(390 * 2 + 800 - 179);
  });
  it("Nuport delivery charge above zero overrides the zone fallback", () => {
    expect(formatOrder(parsedFromNuport(raw({ deliveryCharge: 150, discountAmount: 0 }))).total).toBe(780 + 800 + 150);
  });
  it("brief sample: actual prices, free delivery, order discount 190 -> 1000 TK", () => {
    const item = (name: string, sku: string, price: string) => ({ quantity: 1, price, discountAmount: "0", product: { name, sku } });
    const r = formatOrder(parsedFromNuport(raw({
      deliveryCharge: "0.00", discountAmount: "190", distributorAdvancePayment: "0",
      salesOrderItems: [item("Secret Hairpack", "HAIRPACK", "390"), item("Secret Acnepack", "ACNEPACK", "420"), item("Secret Facepack", "FACEPACK", "380"), item("Gift Facepack", "FACEP100GM", "50")],
    })));
    expect(r.text).toContain("Product list: Secret Facepack, Secret Hairpack, Secret Acnepack, Gift Facepack");
    expect(r.text).toContain("(380 + 390 + 420 – discount 190 TK)\nDelivery Charge Free\nTotal: 1000 TK");
    expect(r.total).toBe(1000);
  });
  it("uses Nuport's actual price over the price list and ignores product-level discount as order discount", () => {
    const r = formatOrder(parsedFromNuport(raw({ deliveryCharge: 100, discountAmount: "0",
      salesOrderItems: [{ quantity: 2, price: "350", discountAmount: "0", product: { name: "Secret Hairpack", sku: "HAIRPACK" } }] })));
    expect(r.total).toBe(700 + 100);
  });
});
