import { describe, expect, it } from "vitest";
import { generateOrderText } from "@/lib/order-format";

const NUPORT = `Nuport Order ID: PKG-100102507
Customer: ms.Saiba Newaz
Phone: +8801746695786
Drop-off: Kutub Bari, North Kattali, Akbar Shah, Chattogram
Product: সিক্রেট হেয়ারপ্যাক
SKU: HAIRPACK
Requested Qty: 1
Nuport Delivery Fee: 120
Discount: 0
Advance Payment: 0
Total Receivable: 510`;

const PAGE = `# Order PKG-100102507
Source: Facebook
Assignee: Rahim
## Customer
Name: Nadia Islam
Phone: 01711223344
[Profile](https://app.nuport.io/customers/1)
## Pick Up Location
Warehouse, Mirpur, Dhaka
## Drop-off Location
House 5, Road 2, Board Bazar, Gazipur
| Image | Product Name | SKU | Requested Qty | Price |
|---|---|---|---|---|
| <img src="https://x/y.png"> | সিক্রেট হেয়ারপ্যাক | HAIRPACK | 2 | 400 |
| ![](https://x/z.png) | সিক্রেট ফেসপ্যাক | FACEPACK | 1 | 400 |
| Delivery Fee | 100 |
| Discount | 50 |
| Advance Payment | 200 |
## Associated Costs
Courier Delivery Cost: 90
COD Cost: 10`;

describe("order formatter (local parser)", () => {
  it("final brief example format", () => {
    const r = generateOrderText("Order ID: PKG-100102455\nCustomer: Mr. Shanto\nPhone: +8801861850302\nAddress: Kaunshilar Market, Chowrasta, Thana: Gazipur Sadar, District: Gazipur\nProduct: Secret Hair Oil 100 ml\nProduct: সিক্রেট হেয়ারপ্যাক\nProduct: 100 gm Hairpack Gift\nDelivery Fee: 100\nDiscount: 20\nAdvance Payment: 500");
    expect(r.text).toBe("Order id#PKG-100102455\nCustomer Name: Mr. Shanto\nPhone: +8801861850302\nFull address: Kaunshilar Market, Chowrasta, Thana: Gazipur Sadar, District: Gazipur\nProduct list: Secret Hairpack, Secret Hair Oil 100 ml, Gift Hairpack\n(390 + 800 + delivery cost 100 TK – discount 20 TK)\nTotal: 1270 TK");
  });
  it("brief test case gives the exact expected output", () => {
    expect(generateOrderText(NUPORT).text).toBe(
      "Order id#PKG-100102507\nCustomer Name: Ms. Saiba Newaz\nPhone: +8801746695786\nFull address: Kutub Bari, North Kattali, Akbar Shah, Chattogram\nProduct list: Secret Hairpack\n(390 + delivery cost 120 TK)\nTotal: 510 TK",
    );
  });
  it("full Nuport page: table products, qty multiply, Nuport fee and discount, pickup and costs ignored", () => {
    const r = generateOrderText(PAGE);
    expect(r.text).toBe(
      "Order id#PKG-100102507\nCustomer Name: Nadia Islam\nPhone: 01711223344\nFull address: House 5, Road 2, Board Bazar, Gazipur\nProduct list: Secret Facepack, Secret Hairpack × 2\n(380 + 390 × 2 + delivery cost 100 TK – discount 50 TK)\nTotal: 1210 TK",
    );
  });
  it("plain order: products in price-list order, Dhaka 70 tk", () => {
    expect(generateOrderText("order id#353447\nDiya Chowdhury\n01603532917\nUttar Khan Atipara, Dhaka\nFacepack + Acnepack + Bodypack").total).toBe(1320);
  });
  it("special zone without Nuport fee is 100 tk", () => {
    expect(generateOrderText("order id#1\nRina\n01603532917\nSector 4, Savar\nFacepack").total).toBe(480);
  });
  it("other district without fee is 120 tk", () => {
    expect(generateOrderText("order id#1\nRina\n01603532917\nAgrabad, Chattogram\nFacepack").total).toBe(500);
  });
  it("gift is free", () => {
    expect(generateOrderText("order id#1\nRina\n01603532917\nMirpur, Dhaka\nFacepack + 100 gm gift").total).toBe(450);
  });
  it("missing order id and phone show messages and no total", () => {
    const r = generateOrderText("Customer: Rina\nAddress: Mirpur, Dhaka\nProduct: Facepack");
    expect(r.total).toBeNull();
    expect(r.text).toContain("Missing: Order ID");
    expect(r.text).toContain("Missing: Phone");
  });
  it("unknown product asks for clarification", () => {
    const r = generateOrderText(NUPORT.replace("সিক্রেট হেয়ারপ্যাক", "Magic Serum").replace("HAIRPACK", "SERUM"));
    expect(r.total).toBeNull();
    expect(r.issues.length).toBe(1);
  });
});
