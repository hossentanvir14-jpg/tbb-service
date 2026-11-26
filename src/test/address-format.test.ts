import { describe, expect, it } from "vitest";
import { formatAddress } from "@/lib/address-format";
import { cleanAddress } from "@/lib/order-format";

describe("Auto Address Formatter", () => {
  it("removes repeated district (example 1)", () => {
    expect(cleanAddress("Sonali bank plc, uddabganj, sonargaon, narayanganj, Narayanganj District")).toBe("Sonali bank plc, Uddabganj, Sonargaon, Narayanganj");
  });
  it("removes labels, post office and duplicate thana (example 2)", () => {
    expect(cleanAddress("Horipur Boardghar, In Front of Horipur Jame Mosque, Post Office: Chapai Nawabganj (6300), Thana: Chapainawabganj Sadar, Chapai Nawabganj Sadar, Chapainawabganj District, District: Chapainawabganj"))
      .toBe("Horipur Boardghar, In Front of Horipur Jame Mosque, Chapainawabganj Sadar, Chapainawabganj");
  });
  it("example 3", () => {
    expect(cleanAddress("Binajuri Bus Stand, Ghior, Manikganj District, Manikganj")).toBe("Binajuri Bus Stand, Ghior, Manikganj");
  });
  it("Near By → Near", () => {
    expect(formatAddress("Near By Daulatkhan Fire Service Mor, Daulatkhan, Bhola District, Bhola").text).toBe("Near Daulatkhan Fire Service Mor, Daulatkhan, Bhola");
  });
  it("orders house, road, area, district", () => {
    expect(formatAddress("Dhaka, House 12, Mirpur 10, Road 5").text).toBe("House 12, Road 5, Mirpur 10, Dhaka");
  });
  it("flags missing district without guessing", () => {
    const r = formatAddress("Kalibari Mor, Uttar Para");
    expect(r.text).toBe("Kalibari Mor, Uttar Para");
    expect(r.issues.length).toBe(1);
  });
});
