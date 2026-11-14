import { describe, expect, it } from "vitest";

import { checkOrderRows, classifyAddress, HIAN_THANAS, isTooVague, matchAddress, partnerCourier } from "@/lib/courier";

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

  it("bulk check recommends a courier for every row and marks Right/Wrong", () => {
    const rows = checkOrderRows([
      { Invoice: "1", "Customer Address": "Sector 7, Uttara", "Delivery Partner": "Hian" },
      { Invoice: "2", "Customer Address": "Mirpur 10", "Delivery Partner": "Hian Courier" },
      { Invoice: "3", "Customer Address": "Kalikapur, Chandina", "Delivery Partner": "Pathao" },
      { Invoice: "4", "Customer Address": "Station road, Pabna", "Delivery Partner": "Pathao" },
    ]);
    expect(rows?.map((r) => r.expected)).toEqual(["Hian Courier", "Pathao", "Pathao", "Pathao"]);
    expect(rows?.map((r) => r.match)).toEqual([true, false, true, true]);
  });

  it("bulk check works without a Delivery Partner column", () => {
    const rows = checkOrderRows([{ "Customer Address": "Tongi, Gazipur" }]);
    expect(rows?.[0]?.expected).toBe("Hian Courier");
    expect(rows?.[0]?.match).toBeNull();
  });

  it("bulk check needs a Customer Address column", () => {
    expect(checkOrderRows([{ Invoice: "1", Name: "x" }])).toBeNull();
  });

  it("addresses in other districts go to Pathao (Bangla and English)", () => {
    expect(matchAddress("পাবনা সদর")?.courier).toBe("Pathao");
    expect(matchAddress("Comilla, Laksam")?.courier).toBe("Pathao");
  });

  it("Bangla and spelling variants of Hian thanas go to Hian", () => {
    expect(matchAddress("উত্তরা সেক্টর ১০")?.courier).toBe("Hian Courier");
    expect(matchAddress("টঙ্গী")?.courier).toBe("Hian Courier");
    expect(matchAddress("তুরাগ")?.courier).toBe("Hian Courier");
    expect(matchAddress("Uttara Sector 10")?.courier).toBe("Hian Courier");
    expect(matchAddress("Rana Bhola, Turag")?.courier).toBe("Hian Courier");
  });

  it("Dhaka-Mymensingh highway in Uttara is not read as Mymensingh district", () => {
    expect(matchAddress("Jasimuddin, Dhaka Mymensingh highway, Uttara")?.courier).toBe("Hian Courier");
  });

  it("only 'Dhaka' needs address verification", () => {
    expect(isTooVague("Dhaka")).toBe(true);
    expect(isTooVague("ঢাকা, বাংলাদেশ")).toBe(true);
    expect(matchAddress("Dhaka")).toBeNull();
    expect(isTooVague("Uttara, Dhaka")).toBe(false);
  });

  it("reads the courier from the Delivery Partner column", () => {
    expect(partnerCourier("পাঠাও")).toBe("Pathao");
    expect(partnerCourier("Hian Courier")).toBe("Hian Courier");
    expect(partnerCourier("Steadfast")).toBeNull();
  });

  it("Agargaon is Sher-e-Bangla Nagar thana and goes to Pathao (Bangla and English)", () => {
    for (const a of ["Agargaon, Dhaka", "আগারগাঁও", "Agargaon Taltola, Sher-e-Bangla Nagar"]) {
      const r = matchAddress(a);
      expect(r?.courier).toBe("Pathao");
      expect(r?.thana).toBe("শেরেবাংলা নগর");
    }
  });

  it("bulk check gives Agargaon to Pathao", () => {
    expect(checkOrderRows([{ "Customer Address": "Agargaon" }])?.[0]?.expected).toBe("Pathao");
  });

  it("every address gets HIAN or Pathao — no unrecognised result", () => {
    for (const a of ["Dhaka", "asdfgh qwerty", "", "ঢাকা, বাংলাদেশ", "Kalikapur bazar"])
      expect(["Hian Courier", "Pathao"]).toContain(classifyAddress(a).courier);
    expect(classifyAddress("Dhaka").courier).toBe("Pathao");
  });

  it("bulk rows with vague or empty addresses still get a courier", () => {
    const rows = checkOrderRows([{ "Customer Address": "Dhaka" }, { "Customer Address": "" }]);
    expect(rows?.map((r) => r.expected)).toEqual(["Pathao", "Pathao"]);
  });

  it("small spelling mistakes in HIAN areas still go to HIAN", () => {
    expect(classifyAddress("House 4, Khilkhetu bazar").courier).toBe("Hian Courier");
    expect(classifyAddress("Dakkhinkhan").courier).toBe("Hian Courier");
    expect(classifyAddress("Uttra sector 4").courier).toBe("Hian Courier");
  });

  it("Agargaon stays Pathao under Sher-e-Bangla Nagar", () => {
    const r = classifyAddress("Agargaon");
    expect(r.courier).toBe("Pathao");
    expect(r.thana).toBe("শেরেবাংলা নগর");
  });
});
