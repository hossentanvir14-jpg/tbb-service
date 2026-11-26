import { describe, expect, it } from "vitest";
import { formatDeliveryAddress } from "@/lib/delivery-address";

const out = (s: string) => formatDeliveryAddress(s).text;

describe("Address Formatter: translation, parsing and reordering", () => {
  it("cleans --, /// and trailing commas and puts the area before its thana", () => {
    expect(out("খিলক্ষেত -- ডুমনী, /// ঢাকা,")).toBe("Dumni, Khilkhet, Dhaka");
  });
  it("adds a missing district when the thana belongs to exactly one district", () => {
    const r = formatDeliveryAddress("ডুমনী, খিলক্ষেত");
    expect(r.text).toBe("Dumni, Khilkhet, Dhaka");
    expect(out("জিন্দাবাজার, সিলেট সদর")).toBe("Zindabazar, Sylhet Sadar, Sylhet");
  });
  it("does not add a district when the thana name exists in several districts", () => {
    expect(out("House 5, Kaliganj")).toBe("House 5, Kaliganj"); // Gazipur, Jhenaidah, Satkhira, Lalmonirhat
  });
  it("keeps the district the customer wrote", () => {
    expect(out("বাসস্ট্যান্ড, শিবগঞ্জ, বগুড়া")).toBe("Bus Stand, Shibganj, Bogura");
  });
  it("keeps a district the customer wrote, at the end", () => {
    expect(out("ডুমনী, খিলক্ষেত, ঢাকা")).toBe("Dumni, Khilkhet, Dhaka");
  });
  it("uses proper English spellings for known places", () => {
    expect(out("নতুন বাজার, চরফ্যাশন, ভোলা")).toBe("Notun Bazar, Char Fasson, Bhola");
  });
  it("keeps identifiers like 12/3, Mirpur-10, Block-C and Sector-11", () => {
    expect(out("১২/৩, মিরপুর-১০, ঢাকা")).toBe("12/3, Mirpur-10, Dhaka");
    expect(out("Block-C, Sector-11, Uttara, Dhaka")).toBe("Block-C, Sector-11, Uttara, Dhaka");
  });
  it("keeps single slashes and dashes inside house numbers", () => {
    expect(out("House 12/3, Mirpur-10, Dhaka")).toBe("House 12/3, Mirpur-10, Dhaka");
  });
});
