import { describe, expect, it } from "vitest";

import { applyHianList, classifyAddress } from "@/lib/courier";
import { checkDeliveryRows, DEFAULT_DELIVERY as cfg, deliveryFor, normalizeDelivery, quickDeliveryCheck } from "@/lib/delivery";

const charge = (a: string) => {
  const d = quickDeliveryCheck(a, cfg).delivery;
  return `${d.charge} ${d.time}`;
};
const courier = (a: string) => quickDeliveryCheck(a, cfg).courier;

// TBB charges: Inside Dhaka ৳50, Dhaka sub-area ৳80, Outside Dhaka ৳100 (areas and times unchanged).
describe("Official delivery charges", () => {
  it.each([
    ["Uttara", "৳50 Maximum 24 Hours"],
    ["Mirpur", "৳50 1–2 Days"],
    ["Dhanmondi", "৳50 1–2 Days"],
    ["Savar", "৳80 1–3 Days"],
    ["Tongi", "৳80 Maximum 24 Hours"],
    ["Narayanganj", "৳80 1–3 Days"],
    ["Chattogram", "৳100 1–3 Days"],
  ])("%s = %s", (place, want) => {
    expect(charge(place)).toBe(want);
  });

  it("charge does not follow the courier (Tongi is HIAN but ৳80; Savar is Pathao and ৳80)", () => {
    expect(courier("Tongi, Gazipur")).toBe("Hian Courier");
    expect(charge("Tongi, Gazipur")).toBe("৳80 Maximum 24 Hours");
    expect(courier("Savar bazar")).toBe("Pathao");
    expect(charge("Savar bazar")).toBe("৳80 1–3 Days");
    expect(courier("Agrabad, Chattogram")).toBe("Pathao");
    expect(charge("Agrabad, Chattogram")).toBe("৳100 1–3 Days");
    for (const a of ["Turag", "Badda", "Gulshan"]) expect(charge(a)).toBe("৳50 Maximum 24 Hours");
  });

  it("not every Dhaka address is metro — Mirpur in Kushtia is outside Dhaka", () => {
    expect(charge("Mirpur, Kushtia")).toBe("৳100 1–3 Days");
  });

  it("an address naming only Dhaka needs more information", () => {
    const d = deliveryFor("Dhaka", cfg);
    expect(d.status).toBe("needs_info");
    expect(d.charge).toBeNull();
  });

  it("admin-edited charges are used everywhere", () => {
    const edited = normalizeDelivery({ ...cfg, categories: { ...cfg.categories, inside: { ...cfg.categories.inside, charge: "80" } } });
    expect(quickDeliveryCheck("Uttara", edited).delivery.charge).toBe("৳80");
    const rows = checkDeliveryRows([{ "Customer Address": "Dhanmondi 15" }], edited);
    expect(rows?.[0]?.charge).toBe("৳80");
  });
});

describe("HIAN Select police stations", () => {
  it("lists exactly 19 police stations", () => {
    expect(cfg.hianThanas).toHaveLength(19);
  });

  it.each([
    "Uttara East", "Uttara West", "Turag", "Tongi East", "Tongi West", "Gulshan", "Badda", "Rampura",
    "Uttarkhan", "Dakshinkhan", "Airport", "Khilkhet", "Vatara", "Banani", "Pallabi", "Rupnagar", "Kafrul", "Shah Ali", "Cantonment",
  ])("%s thana = HIAN Select", (thana) => {
    expect(courier(`${thana} thana, Dhaka`)).toBe("Hian Courier");
  });

  it("a thana removed by an admin goes back to Pathao", () => {
    const list = cfg.hianThanas.filter((e) => !e.startsWith("Gulshan"));
    expect(applyHianList(classifyAddress("Gulshan 2"), "Gulshan 2", list).courier).toBe("Pathao");
  });

  it("a thana added by an admin becomes HIAN Select", () => {
    const list = [...cfg.hianThanas, "Khilgaon | খিলগাঁও"];
    expect(applyHianList(classifyAddress("Khilgaon, Dhaka"), "Khilgaon, Dhaka", list).courier).toBe("Hian Courier");
  });
});

describe("Areas missing from the official charge lists", () => {
  it("Rampura (HIAN Select, not on the charge list) shows no charge and asks for confirmation", () => {
    const r = quickDeliveryCheck("Rampura", cfg);
    expect(r.courier).toBe("Hian Courier");
    expect(r.delivery.status).toBe("needs_info");
    expect(r.delivery.charge).toBeNull();
    expect(r.delivery.note).toContain("তালিকায় নেই");
  });
});
