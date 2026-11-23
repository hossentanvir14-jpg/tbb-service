import { describe, it, expect } from "vitest";
import { mediaUrl, MEDIA_ORIGIN } from "@/lib/media-url";
describe("mediaUrl", () => {
  it("makes stored pictures absolute so they load on any host", () => {
    expect(mediaUrl("/__l5e/assets-v1/a/b.webp")).toBe(MEDIA_ORIGIN + "/__l5e/assets-v1/a/b.webp");
    expect(mediaUrl("/api/public/cms-media/x.jpg")).toBe(MEDIA_ORIGIN + "/api/public/cms-media/x.jpg");
  });
  it("leaves other addresses alone", () => {
    expect(mediaUrl("https://x.com/a.png")).toBe("https://x.com/a.png");
    expect(mediaUrl("blob:abc")).toBe("blob:abc");
  });
});
