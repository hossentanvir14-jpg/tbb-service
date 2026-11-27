import { describe, expect, it } from "vitest";
import { applySuggestion, spellingSuggestions, suggestPlace } from "@/lib/place-spelling";
import { parseCustomerEntry } from "@/lib/customer-entry";
import { withTitle } from "@/lib/customer-name";
import { IP_RESTRICTED_MESSAGE } from "@/lib/ip-access";

describe("place spelling suggestions", () => {
  it("suggests the brief's corrections", () => {
    expect(suggestPlace("Motejeel")).toBe("Motijheel");
    expect(suggestPlace("Maimonshing")).toBe("Mymensingh");
    expect(suggestPlace("Chittagong")).toBe("Chattogram");
    expect(suggestPlace("Comilla")).toBe("Cumilla");
    expect(suggestPlace("Bogra")).toBe("Bogura");
    expect(suggestPlace("Jessor")).toBe("Jashore");
  });
  it("leaves correct places, names and address words alone", () => {
    expect(spellingSuggestions("House 12, Road 5, Dhanmondi, Mirpur, Dhaka, Tanvir Hossain, near Sonali Bank")).toEqual([]);
  });
  it("replaces only the flagged word", () => {
    const text = "House 5, Motejeel, Dhaka";
    const [hint] = spellingSuggestions(text);
    expect(hint && applySuggestion(text, hint)).toBe("House 5, Motijheel, Dhaka");
  });
});

describe("name, address and phone extraction", () => {
  const view = (s: string) => {
    const e = parseCustomerEntry(s);
    return { name: e?.name ? withTitle(e.name.title, e.name.name) : "", address: e?.address?.text, phone: e?.phone };
  };
  it("test 3: long male name", () => {
    expect(view("মোঃ আব্দুল্লাহ আল মামুন, মিরপুর ঢাকা, ০১৭১২৩৪৫৬৭৮").name).toBe("Mr. Abdullah Al Mamun");
  });
  it("test 4: female name", () => {
    expect(view("ফারজানা ইয়াসমিন, খিলক্ষেত ঢাকা, ০১৮১২৩৪৫৬৭৮").name).toBe("Ms. Farzana Yasmin");
  });
  it("test 5: house, road and phone kept apart", () => {
    expect(view("মোঃ তানভীর হোসেন, ১২/৩, রোড ১১১, মিরপুর-১০, ঢাকা, ০১৯২৯৯২৯২৯৯")).toEqual({
      name: "Mr. Tanvir Hossain", address: "House 12/3, Road 111, Mirpur-10, Dhaka", phone: "01929929299",
    });
  });
  it("+880 numbers become 01 numbers", () => {
    expect(view("Rahim, House 5, Road 3, Dhaka, +8801712345678").phone).toBe("01712345678");
  });
  it("two different numbers are both shown, never one picked silently", () => {
    expect(view("Karim, Mirpur, Dhaka, 01712345678, 01812345678").phone).toBe("01712345678 / 01812345678");
  });
  it("a place after a name is not pulled into the name", () => {
    expect(view("Rahim Shapla Chattar 01712345678").name).toBe("Mr. Rahim");
  });
});

describe("IP restriction message", () => {
  it("uses the required wording and never shows an address", () => {
    expect(IP_RESTRICTED_MESSAGE).toContain("Access Restricted");
    expect(IP_RESTRICTED_MESSAGE).toContain("Your current network is not authorized to access this Service Portal.");
    expect(IP_RESTRICTED_MESSAGE).not.toMatch(/\d+\.\d+/);
  });
});
