import { describe, expect, it } from "vitest";
import { FORMATTER_BATCH_LIMIT, normalizeOrderBatch } from "@/lib/nuport";

describe("Automatic Order Copy Creator batches", () => {
  it("normalizes Order IDs and processes duplicate entries only once", () => {
    expect(normalizeOrderBatch(["100018612", "pkg-100018612", "PKG100018612", "100018613"]))
      .toEqual({ orders: ["PKG-100018612", "PKG-100018613"], duplicates: ["PKG-100018612", "PKG-100018612"], invalid: [] });
  });

  it("keeps phone numbers and malformed IDs out of Nuport order requests", () => {
    expect(normalizeOrderBatch(["01712345678", "../users", "100018612"]))
      .toEqual({ orders: ["PKG-100018612"], duplicates: [], invalid: ["01712345678", "../users"] });
  });

  it("allows up to 20 unique orders in one run", () => {
    expect(FORMATTER_BATCH_LIMIT).toBe(20);
  });
});
