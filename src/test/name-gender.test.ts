import { describe, expect, it } from "vitest";
import { parseCustomerEntry } from "@/lib/customer-entry";
import { genderFromReference } from "@/lib/name-gender";

const entry = (input: string) => {
  const e = parseCustomerEntry(input);
  return [e?.name?.title, e?.name?.name, e?.phone];
};

describe("Bangladesh name gender reference", () => {
  it("matches the brief's three examples", () => {
    expect(entry("তানভীর হোসেন, ০১৮৩০১৮৯৯৯৯")).toEqual(["Mr.", "Tanvir Hossain", "01830189999"]);
    expect(entry("ফারজানা আক্তার, ০১৭১২৩৪৫৬৭৮")).toEqual(["Ms.", "Farzana Akter", "01712345678"]);
    expect(entry("সুমাইয়া ইসলাম, ০১৯১২৩৪৫৬৭৮")).toEqual(["Ms.", "Sumaiya Islam", "01912345678"]);
  });

  it("recognises listed names written in Bangla", () => {
    expect(entry("ফারিহা রহমান, ০১৭১২৩৪৫৬৭৮")).toEqual(["Ms.", "Fariha Rahman", "01712345678"]);
    expect(entry("ইফতেখার আহমেদ, বনানী, ০১৭১২৩৪৫৬৭৮")).toEqual(["Mr.", "Iftekhar Ahmed", "01712345678"]);
  });

  it("uses an exact listed full name before the first name", () => {
    expect(genderFromReference("Rifat Hossain")).toBe("m");
    expect(genderFromReference("Rifat Jahan")).toBe("f");
  });

  it("does not guess for names in both lists or family names alone", () => {
    expect(genderFromReference("Tanjim")).toBeNull();
    expect(genderFromReference("Kazi")).toBeNull();
    expect(genderFromReference("Hossain")).toBeNull();
    expect(entry("Tanjim Hossain, 01712345678")[0]).toBe("");
  });

  it("never splits a place that starts with a listed name", () => {
    const e = parseCustomerEntry("Shapla Chattar, Motijheel, 01712345678");
    expect(e?.name).toBeNull();
    expect(e?.address?.text).toBe("Shapla Chattar, Motijheel, Dhaka");
  });
});
