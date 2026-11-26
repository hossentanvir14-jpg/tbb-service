import { describe, expect, it } from "vitest";
import { formatFormatterInput, parseCustomerEntry } from "@/lib/customer-entry";
import { formatDeliveryAddress } from "@/lib/delivery-address";
import { translateInstruction } from "@/lib/delivery-note";

describe("Delivery instructions are translated, not transliterated", () => {
  it.each([
    ["কালকে প্রোডাক্ট দিবেন", "Please Deliver the Product Tomorrow"],
    ["আজকে প্রোডাক্ট দিবেন", "Please Deliver the Product Today"],
    ["সকালে দিবেন", "Please Deliver in the Morning"],
    ["বিকালে দিবেন", "Please Deliver in the Afternoon"],
    ["সন্ধ্যায় দিবেন", "Please Deliver in the Evening"],
    ["ফোন করে যাবেন", "Please Call Before Delivery"],
    ["আসার আগে ফোন দিবেন", "Please Call Before Arriving"],
    ["বাসায় না পেলে ফোন দিবেন", "Please Call If Not Found at Home"],
    ["kalke product diben", "Please Deliver the Product Tomorrow"],
    ["phone kore jaben", "Please Call Before Delivery"],
    ["basay na pele phone diben", "Please Call If Not Found at Home"],
  ])("%s → %s", (input, english) => {
    expect(translateInstruction(input).notes).toEqual([english]);
  });
  it("keeps an untranslatable instruction in its original words for verification", () => {
    expect(translateInstruction("অদ্ভুত কিছু করবেন")).toEqual({ notes: ["অদ্ভুত কিছু করবেন"], unknown: "অদ্ভুত কিছু করবেন" });
  });
});

describe("Additional Note is separate from the address", () => {
  it("final test input from the brief", () => {
    const e = parseCustomerEntry("নাম: তানভীর হোসেন\nঠিকানা: বাড়ি ১৫, মিরপুর ১০, কালকে প্রোডাক্ট দিবেন, ফোন করে যাবেন, ঢাকা\nফোন: ০১৮৩০১৮৯৯৯৯");
    expect(e?.name).toMatchObject({ title: "Mr.", name: "Tanvir Hossain" });
    expect(e?.address?.text).toBe("House 15, Mirpur 10, Dhaka");
    expect(e?.phone).toBe("01830189999");
    expect(e?.additionalNote).toEqual(["Please Deliver the Product Tomorrow", "Please Call Before Delivery"]);
  });
  it("an instruction at the end of a plain address goes to the note", () => {
    const r = formatDeliveryAddress("House 5, Uttara, Dhaka, আজকে প্রোডাক্ট দিবেন");
    expect(r.text).toBe("House 5, Uttara, Dhaka");
    expect(r.notes).toEqual(["Please Deliver the Product Today"]);
  });
  it("an instruction on its own line joins the address above it", () => {
    const rows = formatFormatterInput("House 2, Dhaka\nসকালে দিবেন");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.kind === "address" && rows[0].result.notes).toEqual(["Please Deliver in the Morning"]);
  });
  it("ordinary address parts and landmarks are never notes", () => {
    const r = formatDeliveryAddress("Phone Market, Road 3, স্কুলের পিছনে, ঢাকা");
    expect(r.notes).toEqual([]);
    expect(r.text).toContain("Phone Market");
    expect(r.text).toContain("Behind School");
  });
  it("a labelled Note line is kept as the Additional Note", () => {
    const e = parseCustomerEntry("Name: Sadia Akter\nAddress: House 3, Dhaka\nNote: call before delivery");
    expect(e?.address?.text).toBe("House 3, Dhaka");
    expect(e?.additionalNote).toEqual(["Please Call Before Delivery"]);
  });
  it("no instruction means an empty note", () => {
    expect(parseCustomerEntry("তানভীর হোসেন, ০১৮৩০১৮৯৯৯৯")?.additionalNote).toEqual([]);
  });
});
