import { describe, expect, it } from "vitest";
import { getPage, home, imageUrl, pages, pageText } from "@/lib/site";

describe("Acne Pack FAQ addition", () => {
  it("adds exactly one FAQ under the existing Face FAQ category", () => {
    expect(pages.filter((p) => p.slug === "acne-pack-faq")).toHaveLength(1);
    expect(home.faqGroups.filter((g) => g.label === "Face FAQ")).toHaveLength(1);
    expect(home.faqGroups.find((g) => g.label === "Face FAQ")?.links).toEqual([
      { label: "Melasma Pack FAQ", href: "/melasma-remover-pack-faq" },
      { label: "Acne Pack FAQ", href: "/acne-pack-faq" },
    ]);
  });

  it("uses the existing FAQ model with every source block and both photos", () => {
    const page = getPage("acne-pack-faq");
    expect(page?.kind).toBe("faq");
    expect(page?.source).toBe("https://sites.google.com/view/paikarighorfaq/home/acne-pack-faq");
    expect(page?.nodes.map((n) => n.kind)).toEqual(getPage("hairpack-faq")?.nodes.map((n) => n.kind));
    const text = page?.nodes[1];
    expect(text?.kind === "row" ? text.columns[0]?.length : 0).toBe(38);
    expect(imageUrl("acne-faq-1")).toBeTruthy();
    expect(imageUrl("acne-faq-2")).toBeTruthy();
  });

  it("preserves the source price of ৪২০ টাকা", () => {
    const page = getPage("acne-pack-faq");
    expect(page ? pageText(page) : "").toContain("স্যার / ম্যাম, আমাদের একনি প্যাক এর দাম মাত্র ৪২০ টাকা।");
  });
});
describe("Acne Pack FAQ updated customer scripts", () => {
  const text = () => {
    const page = getPage("acne-pack-faq");
    return page ? pageText(page) : "";
  };
  it("uses the new long-term acne script without 'পার্মানেন্টভাবে'", () => {
    expect(text()).toContain(
      "স্যার / ম্যাম, যেহেতু আপনি দীর্ঘদিন ধরে একনি সমস্যা ফেইস করছেন এক্ষেত্রে আপনি আমাদের একনি প্যাকটি ব্যবহার করুন, ইনশা আল্লাহ আপনার একনি সমস্যাটি সমাধান করে সকল ধরনের দাগও দূর করে দিবে।",
    );
    expect(text()).not.toMatch(/সমস্যাটি পার্মানেন্টভাবে\s+সমাধান করে সকল/);
  });
  it("ends the 'what do you have for acne' answer with 'ইনশা আল্লাহ সমাধান হয়ে যাবে।'", () => {
    expect(text()).toContain("তাই ব্রণ বা একনি যে কোন সমস্যা সমাধানে আমাদের একনি প্যাকটি ব্যবহার করুন ইনশা আল্লাহ সমাধান হয়ে যাবে।");
    expect(text()).not.toContain("পার্মানেন্ট একটি রেজাল্ট পাবেন");
  });
});
describe("Acne Pack FAQ final script wording", () => {
  const text = () => {
    const page = getPage("acne-pack-faq");
    return (page ? pageText(page) : "").normalize("NFC");
  };
  it("uses the updated 'first use' script with no permanent-result wording", () => {
    expect(text()).toContain(
      "স্যার / ম্যাম, প্রথম ব্যবহার থেকেই আপনি পরিবর্তন দেখতে পারবেন এবং সম্পুর্ন প্যাকটি ব্যবহার করলে আপনার বর্তমান সমস্যা গুলো সমাধান হয়ে যাবে ইনশা আল্লাহ।".normalize("NFC"),
    );
    expect(text()).not.toContain("পার্মানেন্ট রেজাল্ট পাবেন");
  });
  it("keeps the 8-years script in the stated wording", () => {
    expect(text()).toContain(
      "আলহামদুলিল্লাহ স্যার / ম্যাম, আমরা দীর্ঘ ৮ বছর ধরে অর্গানিক প্রোডাক্ট নিয়ে কাজ করছি, ইনশা আল্লাহ সবার মতো আপনার সমস্যাটিও সমাধান হয়ে যাবে, কাইন্ডলি আমাদের পেইজ ভিজিট করুন হাজার হাজার রিভিউ রয়েছে।".normalize("NFC"),
    );
  });
});
