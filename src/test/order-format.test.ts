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

const rows = (r: string[]) => `| Image | Product Name | SKU | Price | Requested Qty |\n|---|---|---|---|---|\n${r.join("\n")}`;
const page = (o: { cust: string; drop: string; table: string; fee?: string; discount?: string }) => `Orders
Dashboard
Details
Logs
Order Overview
PKG-100102530
Source: Facebook
Assignee: Karim
Creation Date: 25 Nov 2026
Delivery Partner: Pathao
Customer and Locations
${o.cust}
Pick Up Location
PKG Warehouse, Mirpur 10, Dhaka
Drop-off Location
Billing
Shipping
${o.drop}
${o.table}
Delivery Fee: ${o.fee ?? "0"}
Discount: ${o.discount ?? "0"}
Advance Payment: 200
Total Receivable: 9999
Payments History
Associated Costs
Courier Delivery Cost: 95
COD Cost: 12
Attachments
Messenger`;
const head = (r: string) => r.split("\n").slice(0, 4).join("\n");

describe("intelligent Nuport parser scenarios", () => {
  it("A: one product, Dhaka, Nuport fee 0 -> 70 TK", () => {
    const r = generateOrderText(page({ cust: "Rafiq Hasan\n01712345678", drop: "House 12, Road 5, Dhanmondi, Dhaka", table: rows(["| ![](https://i/x.png) | সিক্রেট ফেসপ্যাক | FACEPACK | 380 | 1 |"]) }));
    expect(r.text).toBe("Order id#PKG-100102530\nCustomer Name: Rafiq Hasan\nPhone: 01712345678\nFull address: House 12, Road 5, Dhanmondi, Dhaka\nProduct list: Secret Facepack\n(380 + delivery cost 70 TK)\nTotal: 450 TK");
  });
  it("B: multiple products, special zone, discount", () => {
    const r = generateOrderText(page({ cust: "Nusrat Jahan\n+8801812345678", drop: "Hemayetpur, Savar", discount: "30", table: rows(["| | সিক্রেট বডিপ্যাক | BODY PACK | 450 | 1 |", "| | একনি জেল | PKG-AGC | 850 | 1 |"]) }));
    expect(r.text.split("\n").slice(4).join("\n")).toBe("Product list: Secret Bodypack, Acne Gel/Cream\n(450 + 850 + delivery cost 100 TK – discount 30 TK)\nTotal: 1370 TK");
  });
  it("C: outside Dhaka with fee 0 -> 120 TK", () => {
    expect(generateOrderText(page({ cust: "Sumi Akter\n01911223344", drop: "Zindabazar, Sylhet", table: rows(["| | Melasma | PKG-MRP | 650 | 1 |"]) })).total).toBe(770);
  });
  it("D: 100 gm gift row is listed but free", () => {
    const r = generateOrderText(page({ cust: "Mr. Shanto\n+8801861850302", drop: "Kaunshilar Market, Chowrasta, Thana: Gazipur Sadar, District: Gazipur", fee: "100", discount: "20", table: rows(["| | সিক্রেট হেয়ারপ্যাক | HAIRPACK | 390 | 1 |", "| | হেয়ার অয়েল ১০০ মিলি | HAIR OIL 100ML | 800 | 1 |", "| | হেয়ারপ্যাক 100gm | HAIRP100GM | 0 | 1 |"]) }));
    expect(r.text).toBe("Order id#PKG-100102530\nCustomer Name: Mr. Shanto\nPhone: +8801861850302\nFull address: Kaunshilar Market, Chowrasta, Thana: Gazipur Sadar, District: Gazipur\nProduct list: Secret Hairpack, Secret Hair Oil 100 ml, Gift Hairpack\n(390 + 800 + delivery cost 100 TK – discount 20 TK)\nTotal: 1270 TK");
  });
  it("E: Bengali names with English SKUs", () => {
    const r = generateOrderText(page({ cust: "Tania\n01556677889", drop: "Uttara Sector 7, Dhaka", table: rows(["| | সিক্রেট ড্যানড্রাফপ্যাক | DANDRUFFPACK | 450 | 1 |", "| | সিক্রেট একনিপ্যাক | ACNEPACK | 420 | 1 |"]) }));
    expect(r.text).toContain("Product list: Secret Dandruffpack, Secret Acnepack\n(450 + 420 + delivery cost 70 TK)");
  });
  it("F: details in a different order, entities, district moved last", () => {
    const r = generateOrderText("Phone: 01811112222\nDrop-off Location: Shipping\nChattogram, Agrabad &amp; Chowmuhoni\nProduct Name: Lip Balm\nOrder ID: PKG-100102999\nCustomer Name: Lima Das");
    expect(head(r.text)).toBe("Order id#PKG-100102999\nCustomer Name: Lima Das\nPhone: 01811112222\nFull address: Agrabad & Chowmuhoni, Chattogram");
    expect(r.total).toBe(670);
  });
  it("G: different quantities multiply, gifts never priced", () => {
    const r = generateOrderText(page({ cust: "Jamal\n01700000000", drop: "Mirpur 2, Dhaka", table: rows(["| | সিক্রেট হেয়ারপ্যাক | HAIRPACK | 390 | 2 |", "| | সিক্রেট ফেসপ্যাক | FACEPACK | 380 | 3 |", "| | Gift item | | 0 | 2 |"]) }));
    expect(r.text.split("\n").slice(4).join("\n")).toBe("Product list: Secret Facepack × 3, Secret Hairpack × 2, Gift Item × 2\n(380 × 3 + 390 × 2 + delivery cost 70 TK)\nTotal: 1990 TK");
  });
  it("H: missing name and unclear address -> no total", () => {
    const r = generateOrderText("PKG-100102000\nPhone: 01700000000\nDrop-off Location: Road 4\nProduct: Facepack");
    expect(r.text).toContain("Missing: Customer Name");
    expect(r.total).toBeNull();
    expect(r.issues.join(" ")).toMatch(/delivery area/);
  });
  it("regular Secret Hairpack 100gm is not a gift", () => {
    expect(generateOrderText("PKG-1\nCustomer: A B\nPhone: 01700000000\nAddress: Mirpur, Dhaka\nProduct: সিক্রেট হেয়ারপ্যাক 100gm").total).toBe(460);
  });
});
