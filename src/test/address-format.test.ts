import { describe, expect, it } from "vitest";
import { formatAddress } from "@/lib/address-format";
import { cleanAddress } from "@/lib/order-format";

describe("Auto Address Formatter", () => {
  it("removes repeated district (example 1)", () => {
    expect(cleanAddress("Sonali bank plc, uddabganj, sonargaon, narayanganj, Narayanganj District")).toBe("Sonali Bank PLC, Uddabganj, Sonargaon, Narayanganj");
  });
  it("removes labels, post office and duplicate thana (example 2)", () => {
    expect(cleanAddress("Horipur Boardghar, In Front of Horipur Jame Mosque, Post Office: Chapai Nawabganj (6300), Thana: Chapainawabganj Sadar, Chapai Nawabganj Sadar, Chapainawabganj District, District: Chapainawabganj"))
      .toBe("Horipur Boardghar, In Front Of Horipur Jame Mosque, Chapainawabganj Sadar, Chapainawabganj");
  });
  it("order copy: cleans symbols and puts the area before its thana", () => {
    expect(cleanAddress("খিলক্ষেত -- ডুমনী, /// ঢাকা,")).toBe("Dumni, Khilkhet, Dhaka");
  });
  it("order copy: adds a confirmed district, same as the Address Formatter", () => {
    expect(cleanAddress("ডুমনী, খিলক্ষেত")).toBe("Dumni, Khilkhet, Dhaka");
    expect(cleanAddress("House 5, Kaliganj")).toBe("House 5, Kaliganj");
  });
  it("order copy: keeps house numbers like 12/3 and Mirpur-10", () => {
    expect(cleanAddress("House 12/3, Mirpur-10, Dhaka")).toBe("House 12/3, Mirpur-10, Dhaka");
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
