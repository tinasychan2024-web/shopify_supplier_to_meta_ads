import { describe, expect, it } from "vitest";

import { prepareContent, MAX_CAPTION_LENGTH } from "../src/content-prep.js";

const baseProduct = {
  title: "Aurora LED Desk Lamp",
  description: "Adjustable RGB LED desk lamp with USB-C charging port and touch dimmer.",
  brand: "Aurora",
  tags: ["lamp", "rgb", "usb-c"],
  media: [
    { url: "https://example.com/a.jpg", kind: "image" as const, position: 1 },
    { url: "https://example.com/b.mp4", kind: "video" as const, position: 0 },
    { url: "https://example.com/c.jpg", kind: "image" as const, position: 2 },
  ],
};

describe("prepareContent", () => {
  it("picks the first image by position (skipping video)", () => {
    const result = prepareContent({ product: baseProduct });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.imageUrl).toBe("https://example.com/a.jpg");
      expect(result.value.imageMedia.kind).toBe("image");
    }
  });

  it("builds a caption from title + description + hashtags", () => {
    const result = prepareContent({ product: baseProduct });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.caption).toContain("Aurora LED Desk Lamp");
      expect(result.value.caption).toContain("#lamp");
      expect(result.value.caption).toContain("#rgb");
      expect(result.value.caption).toContain("#usbc"); // hyphen stripped
    }
  });

  it("includes storefront url when provided", () => {
    const result = prepareContent({
      product: baseProduct,
      storefrontUrl: "https://shop.example.com/p/lamp",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.caption).toContain("https://shop.example.com/p/lamp");
    }
  });

  it("rejects when there is no image", () => {
    const result = prepareContent({
      product: { ...baseProduct, media: [{ url: "https://x/v.mp4", kind: "video", position: 0 }] },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("no_image");
    }
  });

  it("trims long descriptions while preserving title and hashtags", () => {
    const longDesc = "x".repeat(3000);
    const result = prepareContent({
      product: { ...baseProduct, description: longDesc },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.caption.length).toBeLessThanOrEqual(MAX_CAPTION_LENGTH);
      expect(result.value.caption).toContain("Aurora LED Desk Lamp");
      expect(result.value.caption).toContain("#lamp");
    }
  });
});
