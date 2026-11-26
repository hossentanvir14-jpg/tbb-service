import { describe, expect, it } from "vitest";
import { addressToEnglish, transliterateUnknownAddressText } from "@/lib/address-language";
import { formatDeliveryAddress } from "@/lib/delivery-address";

describe("Verified Bangladesh locality spellings", () => {
  it.each([
    ["বসুন্ধরা", "Bosundhora"],
    ["বসুন্ধরা আবাসিক এলাকা", "Bosundhora Residential Area"],
    ["পূর্ব বসুন্ধরা", "East Bosundhora"],
    ["কিশোরগঞ্জ", "Kishoreganj"],
    ["নারায়ণগঞ্জ", "Narayanganj"],
    ["গাজীপুর", "Gazipur"],
    ["চাঁপাইনবাবগঞ্জ", "Chapainawabganj"],
    ["মিরপুর", "Mirpur"],
    ["উত্তরা", "Uttara"],
    ["সাভার", "Savar"],
    ["টঙ্গী", "Tongi"],
    ["কেরানীগঞ্জ", "Keraniganj"],
  ])("formats %s as %s in the actual engine", (bangla, english) => {
    expect(addressToEnglish(bangla)).toBe(english);
    expect(transliterateUnknownAddressText(bangla)).toEqual({ text: english, uncertain: [] });
    // A uniquely identified thana/area may now gain its district (e.g. "Savar, Dhaka").
    expect(formatDeliveryAddress(bangla).text.split(", ")[0]).toBe(english);
  });
  it("prioritizes whole locality names over generic directions and market translations", () => {
    expect(formatDeliveryAddress("গাবতলী বাজার, পূর্ব বসুন্ধরা, ঢাকা").text)
      .toBe("Gabtoli Bazar, East Bosundhora, Dhaka");
    expect(addressToEnglish("দক্ষিণখান, লালবাগ, নিকুঞ্জ")).toBe("Dakshinkhan, Lalbagh, Nikunja");
  });
  it("preserves correct English spellings and does not replace part of an unfamiliar proper noun", () => {
    expect(addressToEnglish("Bosundhora, East Bosundhora, Kishoreganj, Mirpur")).toBe("Bosundhora, East Bosundhora, Kishoreganj, Mirpur");
    expect(addressToEnglish("লালবাগপুর")).toBe("লালবাগপুর");
  });
  it("recognizes spelling variants, postal references, unions and residential areas", () => {
    expect(formatDeliveryAddress("Post Office: টঙ্গি, জিঞ্জিরা ইউনিয়ন, বসুন্ধরা আবাসিক এলাকা, গাজীপুর").text)
      .toBe("Zinjira Union, Bosundhora Residential Area, Tongi, Gazipur");
  });
  it("uses a Bengali phonetic fallback rather than Sanskrit final vowels and flags uncertainty", () => {
    expect(transliterateUnknownAddressText("কমলপুর")).toEqual({ text: "komolpur", uncertain: ["Komolpur"] });
    expect(transliterateUnknownAddressText("অচেনাস্থান")).toEqual({ text: "ochenasthan", uncertain: ["Ochenasthan"] });
  });
  it("keeps English output, cleanup and independent multi-part addresses", () => {
    const result = formatDeliveryAddress("বাড়ি ১২,রোড৫,,বসুন্ধরা আবাসিক এলাকা,ঢাকা, Dhaka");
    expect(result.text).toBe("House 12, Road 5, Bosundhora Residential Area, Dhaka");
    expect(result.issues).toEqual([]);
  });
});