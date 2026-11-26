import { describe, expect, it } from "vitest";
import { formatDeliveryAddress as format, formatDeliveryAddresses } from "@/lib/delivery-address";

describe("Standalone Bangladesh delivery formatter", () => {
  it("defaults to English with known Bangla spellings and digits", () => {
    expect(format("বাড়ি ১২, রোড ৫, মিরপুর ১০, পল্লবী, ঢাকা").text).toBe("House 12, Road 5, Mirpur 10, Pallabi, Dhaka");
  });
  it("English input always remains properly capitalized English", () => {
    expect(format("house 12, road 5, mirpur 10, dhaka").text).toBe("House 12, Road 5, Mirpur 10, Dhaka");
  });
  it("mixed input always becomes English, with English numerals", () => {
    expect(format("house 12, রোড ৫, mirpur 10, ঢাকা").text).toBe("House 12, Road 5, Mirpur 10, Dhaka");
  });
  it("normalizes capitalization without changing Sador spelling", () => {
    expect(format("kishoreganj sador").text).toBe("Kishoreganj Sador");
  });
  it("adds safe missing district separators", () => {
    expect(format("mirpur 10 dhaka").text).toBe("Mirpur 10, Dhaka");
    expect(format("sonargaon narayanganj").text).toBe("Sonargaon, Narayanganj");
  });
  it("fixes repeated spaces, commas and label hyphens", () => {
    expect(format("House-12,Road- 5,,Mirpur   10 ,Dhaka").text).toBe("House 12, Road 5, Mirpur 10, Dhaka");
    expect(format("Dhaka - Bangladesh").text).toBe("Dhaka, Bangladesh");
  });
  it("repairs missing house and road number spacing", () => {
    expect(format("House12 Road5, Mirpur10, Dhaka").text).toBe("House 12, Road 5, Mirpur 10, Dhaka");
  });
  it("arranges available components without adding any", () => {
    expect(format("Division: Dhaka, District: Dhaka, Thana: Pallabi, Post Office: Mirpur 1216, Uttar Para, Village: Mirpur, Road 5, House 12").text)
      .toBe("House 12, Road 5, Village: Mirpur, Uttar Para, Mirpur 1216, Pallabi, Dhaka");
  });
  it("removes duplicate districts and thanas across languages", () => {
    expect(format("ঢাকা, District: Dhaka, থানা: পল্লবী, Pallabi, মিরপুর ১০, mirpur 10").text).toBe("Mirpur 10, Pallabi, Dhaka");
  });
  it("moves Banglish pickup instructions to the Additional Note, keeping the places in the address", () => {
    const r = format("kishoreganj sador thekei product nibe,,kishoreganj sador,,kishoreganj");
    expect(r.text).toBe("Kishoreganj Sador, Kishoreganj");
    expect(r.notes).toEqual(["Customer Will Collect the Product from Kishoreganj Sador"]);
  });
  it("translates Bangla pickup instructions into the Additional Note", () => {
    const r = format("কিশোরগঞ্জ সদর থেকেই প্রোডাক্ট নিবে, কিশোরগঞ্জ সদর, কিশোরগঞ্জ");
    expect(r.text).toBe("Kishoreganj Sadar, Kishoreganj");
    expect(r.notes).toEqual(["Customer Will Collect the Product from Kishoreganj Sadar"]);
  });
  it("preserves landmarks, postal codes and standard abbreviations", () => {
    expect(format("Near By Mirpur Jame Mosque, House 12/A, Post Office: Mirpur (1216), Dhaka, Sonali Bank PLC").text)
      .toBe("House 12/A, Near Mirpur Jame Mosque, Sonali Bank PLC, Mirpur (1216), Dhaka");
  });
  it("does not fabricate incomplete or unclear location names", () => {
    const result = format("অচেনাস্থান, House 8");
    expect(result.text).toBe("House 8, Ochenasthan");
    expect(result.issues).toHaveLength(2);
    expect(result.issues[1]).toContain("transliterated, not translated");
    expect(format("Zyx Place").text).toBe("Zyx Place");
    expect(format("Zyx Place").issues).toHaveLength(1);
  });
  it("formats multiple addresses independently and preserves originals", () => {
    const rows = formatDeliveryAddresses("বাড়ি ১২, ঢাকা\n\nhouse 5, sylhet");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.original).toBe("বাড়ি ১২, ঢাকা");
    expect(rows.map((row) => row.result.text)).toEqual(["House 12, Dhaka", "House 5, Sylhet"]);
  });
});