import { describe, expect, it } from "vitest";
import { normalizeLinkUrl } from "@/lib/links";
describe("portal link address validation", () => {
  it("keeps full web addresses as typed", () => expect(normalizeLinkUrl("http://202.51.191.180/dialer/agent/index.php")).toBe("http://202.51.191.180/dialer/agent/index.php"));
  it("adds https to a bare domain", () => expect(normalizeLinkUrl("app.nuport.io")).toBe("https://app.nuport.io/"));
  it("accepts portal page paths", () => expect(normalizeLinkUrl("/voice-faq")).toBe("/voice-faq"));
  it("rejects empty, script and junk addresses", () => {
    expect(normalizeLinkUrl("")).toBeNull();
    expect(normalizeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeLinkUrl("not a link")).toBeNull();
  });
});
