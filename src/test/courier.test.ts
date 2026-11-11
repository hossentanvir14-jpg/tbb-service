import { describe, expect, it } from "vitest";

import { checkOrderRows, HIAN_THANAS, matchAddress, partnerCourier } from "@/lib/courier";

describe("Delivery Courier Check rules", () => {
  it("Hian Courier covers exactly 19 thanas", () => {
    expect(HIAN_THANAS).toHaveLength(19);
  });

  it("Uttara sector 7 goes to Hian Courier under Uttara East", () => {
    const r = matchAddress("House 12, Road 5, Sector 7, Uttara");
    expect(r?.courier).toBe("Hian Courier");
    expect(r?.thana).toBe("উত্তরা পূর্ব");
  });

  it("Pallabi goes to Hian Courier", () => {
    expect(matchAddress("Rupnagar abasik, Pallabi")?.courier).toBe("Hian Courier");
  });

  it("Mirpur 10 and Mohammadpur go to Pathao", () => {
    expect(matchAddress("Mirpur 10, Dhaka")?.courier).toBe("Pathao");
    expect(matchAddress("Mohammadpur Tajmahal road")?.courier).toBe("Pathao");
  });

  it("Savar goes to Pathao", () => {
    expect(matchAddress("Savar bazar")?.courier).toBe("Pathao");
  });

  it("an unknown address has no instant answer", () => {
    expect(matchAddress("Kalikapur bazar, Chandina")).toBeNull();
  });

  it("bulk check marks rows Right/Wrong and treats unknown addresses as Pathao", () => {
    const rows = checkOrderRows([
      { Invoice: "1", "Customer Address": "Sector 7, Uttara", "Delivery Partner": "Hian" },
      { Invoice: "2", "Customer Address": "Mirpur 10", "Delivery Partner": "Hian Courier" },
      { Invoice: "3", "Customer Address": "Kalikapur, Chandina", "Delivery Partner": "Pathao" },
    ]);
    expect(rows?.map((r) => r.match)).toEqual([true, false, true]);
    expect(rows?.[2]?.expected).toBe("Pathao");
  });

  it("bulk check needs Customer Address and Delivery Partner columns", () => {
    expect(checkOrderRows([{ Invoice: "1", Name: "x" }])).toBeNull();
  });

  it("reads the courier from the Delivery Partner column", () => {
    expect(partnerCourier("পাঠাও")).toBe("Pathao");
    expect(partnerCourier("Hian Courier")).toBe("Hian Courier");
    expect(partnerCourier("Steadfast")).toBeNull();
  });
});
