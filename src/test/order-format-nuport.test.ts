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
    expect(r.text).toContain("Order id#100018612");
    expect(r.text).toContain("Phone: 01712345678");
    expect(r.text).toContain("Gift Facepack");
    expect(r.total).toBe(390 * 2 + 800 + 70 - 179);
  });
  it("Nuport delivery charge above zero overrides the zone fallback", () => {
    expect(formatOrder(parsedFromNuport(raw({ deliveryCharge: 150, discountAmount: 0 }))).total).toBe(780 + 800 + 150);
  });
});
