import { describe, expect, it } from "vitest";
import { normalizeFormatterOrderInput } from "@/lib/nuport";

describe("Automatic Order Copy Creator single-invoice input", () => {
  it("normalizes one Order ID", () => {
    expect(normalizeFormatterOrderInput("100018612")).toEqual({ kind: "order", order: "PKG-100018612" });
    expect(normalizeFormatterOrderInput("pkg-100018612")).toEqual({ kind: "order", order: "PKG-100018612" });
  });

  it("allows the blank line left by Shift+Enter", () => {
    expect(normalizeFormatterOrderInput("100018612\n")).toEqual({ kind: "order", order: "PKG-100018612" });
  });

  it("refuses two invoices even when they are identical", () => {
    expect(normalizeFormatterOrderInput("100018612\n100018612")).toEqual({ kind: "multiple" });
    expect(normalizeFormatterOrderInput("100018612,100018613")).toEqual({ kind: "multiple" });
  });

  it("keeps phone numbers and malformed IDs out of Nuport order requests", () => {
    expect(normalizeFormatterOrderInput("01712345678")).toEqual({ kind: "invalid", value: "01712345678" });
    expect(normalizeFormatterOrderInput("../users")).toEqual({ kind: "invalid", value: "../users" });
  });

  it("does not search an empty input", () => {
    expect(normalizeFormatterOrderInput(" \n ")).toEqual({ kind: "empty" });
  });
});
