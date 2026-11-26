import { describe, expect, it } from "vitest";
import { formatDeliveryAddress } from "@/lib/delivery-address";
import { formatFormatterInput, parseCustomerEntry } from "@/lib/customer-entry";
import { formatCustomerName } from "@/lib/customer-name";
import { transliterateBanglaWord } from "@/lib/address-language";

const name = (s: string) => formatCustomerName(s, transliterateBanglaWord);

describe("Auto Address Formatter — Bangla/Banglish meaning", () => {
  it("moves Bangla postpositions in front and keeps proper names", () => {
    expect(formatDeliveryAddress("পোলি মঙ্গল ব্যাংকের পাশে, কলকাতা বগদিয়া, লৌহজং, মুন্সিগঞ্জ।").text)
      .toBe("Near Poli Mongol Bank, Kolkata Bogdia, Louhajang, Munshiganj");
  });
  it("never turns পিছনে into Beside", () => {
    expect(formatDeliveryAddress("স্কুলের পিছনে, উত্তরা, ঢাকা").text).toBe("Behind School, Uttara, Dhaka");
    expect(formatDeliveryAddress("মসজিদের সামনে, ঢাকা").text).toBe("In Front Of Mosque, Dhaka");
  });
  it("understands Banglish directions and administrative labels", () => {
    expect(formatDeliveryAddress("Sonali bank er pashe, Zilla: Bogura").text).toBe("Near Sonali Bank, Bogura");
    expect(formatDeliveryAddress("school er pichone, Shahjadpur, Jela Sirajganj").text).toBe("Behind School, Shahjadpur, Sirajganj");
  });
});

describe("Missing district", () => {
  it("adds the district of a uniquely identified thana/upazila", () => {
    expect(formatDeliveryAddress("Taltola Primary School, Taltola, Shahjadpur Thana").text)
      .toBe("Taltola Primary School, Taltola, Shahjadpur, Sirajganj");
    expect(formatDeliveryAddress("ডুমনী, খিলক্ষেত").text).toBe("Dumni, Khilkhet, Dhaka");
  });
  it("keeps an existing district and never guesses for an ambiguous name", () => {
    expect(formatDeliveryAddress("Taltola Primary School, Taltola, Shahjadpur Thana, Sirajganj").text)
      .toBe("Taltola Primary School, Taltola, Shahjadpur, Sirajganj");
    const ambiguous = formatDeliveryAddress("House 5, Kaliganj"); // Gazipur, Jhenaidah, Satkhira, Lalmonirhat
    expect(ambiguous.text).toBe("House 5, Kaliganj");
    expect(ambiguous.issues[0]).toContain("District not found");
  });
});

describe("Customer name titles", () => {
  it.each([
    ["Tanvir Hossain", "Mr.", "Tanvir Hossain"],
    ["sadia  akter", "Ms.", "Sadia Akter"],
    ["Arisha Jannat Ankhi", "Ms.", "Arisha Jannat Ankhi"],
    ["তানভীর হোসেন", "Mr.", "Tanvir Hossain"],
  ])("%s → %s %s", (input, title, full) => {
    expect(name(input)).toMatchObject({ title, name: full, detected: true });
  });
  it("does not duplicate an existing title and does not guess unknown names", () => {
    expect(name("Mrs. Sadia Akter")).toMatchObject({ title: "Mrs.", name: "Sadia Akter" });
    expect(name("Abc Xyz")).toMatchObject({ title: "", detected: false });
  });
});

describe("Name, address and phone entry", () => {
  it("example 1: labelled Bangla name, address and Bangla phone digits", () => {
    const e = parseCustomerEntry("নামঃ তানভীর হোসেন\nঠিকানাঃ ডুমনী, খিলক্ষেত ঢাকা।\n০১৮৩০১৮৯৯৯৯");
    expect(e?.name).toMatchObject({ title: "Mr.", name: "Tanvir Hossain" });
    expect(e?.address?.text).toBe("Dumni, Khilkhet, Dhaka");
    expect(e?.phone).toBe("01830189999");
  });
  it("example 2: labels on their own lines", () => {
    const e = parseCustomerEntry("Address:\nTaltola Primary School, Taltola, Shahjadpur Thana, Sirajganj\n\nName:\nArisha Jannat Ankhi");
    expect(e?.name).toMatchObject({ title: "Ms.", name: "Arisha Jannat Ankhi" });
    expect(e?.address?.text).toBe("Taltola Primary School, Taltola, Shahjadpur, Sirajganj");
  });
  it("example 3: Bangla labels with house/road numbers kept out of the phone", () => {
    const e = parseCustomerEntry("নাম: সাদিয়া আক্তার\nঠিকানা: বাড়ি ১২, রোড ৫, মিরপুর ১০, ঢাকা\nফোন: ০১৭১২৩৪৫৬৭৮");
    expect(e?.name).toMatchObject({ title: "Ms.", name: "Sadia Akter" });
    expect(e?.address?.text).toBe("House 12, Road 5, Mirpur 10, Dhaka");
    expect(e?.phone).toBe("01712345678");
  });
  it("unlabelled name and phone on one line become separate fields", () => {
    const e = parseCustomerEntry("তানভীর হোসেন, ০১৮৩০১৮৯৯৯৯");
    expect(e?.name).toMatchObject({ title: "Mr.", name: "Tanvir Hossain" });
    expect(e?.phone).toBe("01830189999");
    expect(e?.address).toBeNull();
  });
  it("plain address lines still format one per line", () => {
    const rows = formatFormatterInput("বাড়ি ১২, ঢাকা\nhouse 5, sylhet");
    expect(rows.map((r) => r.kind)).toEqual(["address", "address"]);
  });
});
