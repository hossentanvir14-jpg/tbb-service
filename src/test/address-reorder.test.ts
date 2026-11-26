import { describe, expect, it } from "vitest";
import { formatDeliveryAddress } from "@/lib/delivery-address";

const out = (s: string) => formatDeliveryAddress(s).text;

describe("Address Formatter: translation, parsing and reordering", () => {
  it("cleans --, /// and trailing commas and puts the area before its thana", () => {
    expect(out("খিলক্ষেত -- ডুমনী, /// ঢাকা,")).toBe("Dumni, Khilkhet, Dhaka");
  });
  it("never adds a missing district", () => {
    const r = formatDeliveryAddress("ডুমনী, খিলক্ষেত");
    expect(r.text).toBe("Dumni, Khilkhet");
    expect(r.issues.join(" ")).not.toContain("added automatically");
  });
  it("keeps a district the customer wrote, at the end", () => {
    expect(out("ডুমনী, খিলক্ষেত, ঢাকা")).toBe("Dumni, Khilkhet, Dhaka");
  });
  it("uses proper English spellings for known places", () => {
    expect(out("নতুন বাজার, চরফ্যাশন, ভোলা")).toBe("Notun Bazar, Char Fasson, Bhola");
    expect(out("জিন্দাবাজার, সিলেট সদর")).toBe("Zindabazar, Sylhet Sadar");
  });
  it("keeps single slashes and dashes inside house numbers", () => {
    expect(out("House 12/3, Mirpur-10, Dhaka")).toBe("House 12/3, Mirpur-10, Dhaka");
  });
});
