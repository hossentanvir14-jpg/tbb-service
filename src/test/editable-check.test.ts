import { describe, expect, it } from "vitest";
import { checkValue } from "@/components/cms/Editable";

describe("on-page form checks", () => {
  it("refuses an offer without a name", () => {
    expect(checkValue({ id: "offer-19", name: " ", details: [] }, false)).toBe("Offer name can't be empty");
  });
  it("refuses a home link with an unsafe address", () => {
    expect(checkValue({ label: "Portal", href: "javascript:alert(1)" }, true)).toMatch(/Links must start/);
  });
  it("accepts a normal link", () => {
    expect(checkValue({ label: "Portal", href: "https://upsale-break-portal.lovable.app/" }, true)).toBeNull();
  });
});
