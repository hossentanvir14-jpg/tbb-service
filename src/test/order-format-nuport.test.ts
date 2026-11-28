import { describe, expect, it } from "vitest";
import { formatOrder, nuportDisplayName, nuportFee, parsedFromNuport } from "@/lib/order-format";

const item = (name: string, sku: string, price: string, quantity = 1) => ({ quantity, price, discountAmount: "0", product: { name, sku } });
const raw = (over: Record<string, unknown> = {}) => ({
  shortId: 100018612, internalId: "PKG-100018612", deliveryCharge: "0", discountAmount: "179",
  distributorAdvancePayment: "0", totalAmount: "1011", totalDueAmount: "1011",
  distributor: { name: "test customer", phone: "+8801712345678" },
  location: { address: "House 5, Road 2, Mirpur", thana: "Mirpur", district: "Dhaka" },
  salesOrderItems: [
    item("Gift Facepack", "FACEP100GM", "0"),
    item("সিক্রেট হেয়ারঅয়েল - 100 ml", "HO-100ML", "800"),
    item("সিক্রেট হেয়ারপ্যাক", "HAIRPACK", "390"),
  ],
  ...over,
});

describe("Nuport order -> order copy (Nuport is the only source of names and amounts)", () => {
  it("uses Customer Address only, without appending any Administrative Area field", () => {
    const parsed = parsedFromNuport(raw({ location: {
      address: "House 5, Road 2, Mirpur", label: "Administrative Location",
      thana: "Pallabi", upazila: "Savar", district: "Dhaka", division: "Dhaka Division", postOffice: "Uttara",
      administrativeArea: "Gazipur",
    }, administrativeArea: "Narayanganj" }));
    expect(parsed.address).toBe("House 5, Road 2, Mirpur");
    expect(formatOrder(parsed).text.split("\n").find((line) => line.startsWith("Full address:")))
      .toBe("Full address: House 5, Road 2, Mirpur");
    expect(formatOrder(parsed).total).toBe(1011);
  });
  it("does not fill incomplete Customer Address from administrative details", () => {
    const parsed = parsedFromNuport(raw({ location: { address: "Near Kalibari Mosque", thana: "Sadar", district: "Sylhet" } }));
    expect(parsed.address).toBe("Near Kalibari Mosque");
    expect(formatOrder(parsed).text).toContain("Full address: Near Kalibari Mosque\n");
  });
  it.each([undefined, null, "", "   "])("never falls back when Customer Address is %s", (address) => {
    const parsed = parsedFromNuport(raw({ location: { address, label: "Fallback Label", thana: "Mirpur", district: "Dhaka" },
      distributor: { name: "test customer", phone: "+8801712345678", address: "Another Address" } }));
    expect(parsed.address).toBe("");
    const result = formatOrder(parsed);
    expect(result.text).toContain("Missing: Address");
    expect(result.text).not.toContain("Fallback Label");
    expect(result.total).toBeNull();
  });
  it("cleans only Customer Address while preserving its own landmarks and district", () => {
    const parsed = parsedFromNuport(raw({ location: {
      address: "Binajuri   Bus Stand,, Ghior, Manikganj District, Manikganj",
      district: "Dhaka", thana: "Pallabi",
    } }));
    const result = formatOrder(parsed);
    expect(result.text).toContain("Full address: Binajuri Bus Stand, Ghior, Manikganj\n");
    expect(result.text).toContain("Product list: Secret Hairpack, Secret Hair Oil 100 ml, Gift Facepack");
    expect(result.text).toContain("(390 + 800 – discount 179 TK) Delivery Charge Free\nTotal: 1011 TK");
  });
  it("keeps Nuport's real status beside, not inside, the order copy", () => {
    const parsed = parsedFromNuport(raw({ status: "READY_TO_SHIP" }));
    expect(parsed.orderStatus).toBe("READY_TO_SHIP");
    expect(formatOrder(parsed).text).not.toContain("READY_TO_SHIP");
  });
  it("real order 100018612: Nuport names, free delivery, Nuport receivable as total", () => {
    const r = formatOrder(parsedFromNuport(raw()));
    expect(r.text).toContain("Order ID#100018612");
    expect(r.text).toContain("Phone: 01712345678");
    expect(r.text).toContain("Product list: Secret Hairpack, Secret Hair Oil 100 ml, Gift Facepack");
    expect(r.text).toContain("(390 + 800 – discount 179 TK) Delivery Charge Free\nTotal: 1011 TK");
    expect(r.total).toBe(1011);
  });
  it("brief sample: total is Nuport's receivable 1000 TK, gift price never shown", () => {
    const r = formatOrder(parsedFromNuport(raw({
      discountAmount: "190", totalAmount: "1000", totalDueAmount: "1000",
      salesOrderItems: [item("Secret Hairpack", "X1", "390"), item("Secret Acnepack", "X2", "420"), item("Secret Facepack", "X3", "380"), item("Free Lip Balm", "X4", "50")],
    })));
    expect(r.text).toContain("Product list: Secret Facepack, Secret Hairpack, Secret Acnepack, Free Lip Balm");
    expect(r.text).toContain("(380 + 390 + 420 – discount 190 TK) Delivery Charge Free\nTotal: 1000 TK");
  });
  it("uses Nuport's exact receivable even when it differs from a sum, and never subtracts advance again", () => {
    const r = formatOrder(parsedFromNuport(raw({ deliveryCharge: "150", discountAmount: "0", distributorAdvancePayment: "200", totalDueAmount: "1140",
      salesOrderItems: [item("Secret Hairpack", "HAIRPACK", "350", 2)] })));
    expect(r.text).toContain("(350 × 2 + delivery cost 150 TK – advance payment 200 TK)");
    expect(r.total).toBe(1140);
  });
  it("SKU never decides the product name", () => {
    const r = formatOrder(parsedFromNuport(raw({ salesOrderItems: [item("Night Cream", "HAIRPACK", "950")], discountAmount: "0", totalDueAmount: "950" })));
    expect(r.text).toContain("Product list: Night Cream");
  });
  it("missing Nuport financial field shows an error and no total", () => {
    const r = formatOrder(parsedFromNuport(raw({ totalDueAmount: null })));
    expect(r.total).toBeNull();
    expect(r.issues.join(" ")).toContain("Total Receivable");
  });
  it("Bengali names become standard English names", () => {
    const names = ["সিক্রেট ফেসপ্যাক", "সিক্রেট হেয়ারপ্যাক", "সিক্রেট একনিপ্যাক", "সিক্রেট ড্যানড্রাফপ্যাক", "সিক্রেট বডিপ্যাক"];
    expect(names.map(nuportDisplayName)).toEqual(["Secret Facepack", "Secret Hairpack", "Secret Acnepack", "Secret Dandruffpack", "Secret Bodypack"]);
  });
  it("PKG is removed only at the start of a name", () => {
    expect(nuportDisplayName("PKG Rice Water with Herbs Shampoo")).toBe("Rice Water with Herbs Shampoo");
    expect(nuportDisplayName("PKG Melasma Remover Pack")).toBe("Melasma Remover Pack");
    expect(nuportDisplayName("PKG Acne Gel Cream")).toBe("Acne Gel Cream");
    expect(nuportDisplayName("Hair Oil PKG Edition")).toBe("Hair Oil PKG Edition");
  });
  it("an unknown Bengali name is never shown and blocks the total", () => {
    const r = formatOrder(parsedFromNuport(raw({ salesOrderItems: [item("অজানা পণ্য", "X", "100")] })));
    expect(r.text).not.toMatch(/[\u0980-\u09FF]/);
    expect(r.total).toBeNull();
  });
  it("Nuport fee 0.00 shows Delivery Charge Free and no zone charge, even for a special-zone address", () => {
    const r = formatOrder(parsedFromNuport(raw({ deliveryCharge: "0.00", isDeliveryFree: true, discountAmount: "0", totalDueAmount: "390",
      location: { address: "Savar Bazar", district: "Dhaka" }, salesOrderItems: [item("Secret Hairpack", "H", "390")] })));
    expect(r.text).toContain("(390) Delivery Charge Free\nTotal: 390 TK");
    expect(r.text).not.toMatch(/delivery cost|100 TK/);
  });
  it("Free flag with no charge field is free; Free flag with a charge is ambiguous and blocks the total", () => {
    expect(nuportFee(null, true)).toBe(0);
    expect(nuportFee(100, true)).toBeNull();
    expect(nuportFee(100, false)).toBe(100);
    expect(formatOrder(parsedFromNuport(raw({ deliveryCharge: null, isDeliveryFree: false }))).total).toBeNull();
  });
});
