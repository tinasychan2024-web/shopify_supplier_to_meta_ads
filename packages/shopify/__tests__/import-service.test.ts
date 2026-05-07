import { type PricingRule, type SupplierProduct } from "@ssa/domain";
import { describe, expect, it } from "vitest";

import { MockShopifyImportAdapter } from "../src/import-adapter.js";
import { importSupplierProduct } from "../src/import-service.js";
import { verifyShopifyWebhook } from "../src/webhook.js";

import { createHmac } from "node:crypto";

const supplier: SupplierProduct = {
  supplierCode: "mock",
  supplierProductId: "MK-1001",
  title: "Aurora LED Desk Lamp",
  description: "test",
  brand: "Aurora",
  category: "Home",
  tags: ["lamp"],
  media: [{ url: "https://example.com/i.png", kind: "image", position: 0 }],
  baseCost: { amount: 1899n, currency: "USD" },
  variants: [
    {
      supplierVariantId: "v1",
      sku: "SKU-1",
      title: "Black",
      baseCost: { amount: 1899n, currency: "USD" },
      optionValues: { Color: "Black" },
      inStock: true,
    },
    {
      supplierVariantId: "v2",
      sku: "SKU-2",
      title: "White",
      baseCost: { amount: 1899n, currency: "USD" },
      optionValues: { Color: "White" },
      inStock: true,
    },
  ],
  shipsToCountries: ["US"],
  estimatedShipDaysByCountry: { US: 8 },
  rawPayload: {},
};

const rule: PricingRule = {
  id: "r1",
  shopId: "s1",
  name: "default",
  markupMultiplier: 2.5,
  floorMinor: null,
  currency: "USD",
  rounding: "psychological_99",
  isDefault: true,
  version: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("importSupplierProduct + MockShopifyImportAdapter", () => {
  it("prices each variant via the rule and returns matching variant gids", async () => {
    const adapter = new MockShopifyImportAdapter();
    const result = await importSupplierProduct(adapter, {
      shopId: "s1",
      product: supplier,
      pricingRule: rule,
      status: "DRAFT",
    });

    expect(result.adapterMode).toBe("mock");
    expect(result.shopifyProductGid).toMatch(/MOCK-mock-MK-1001/);
    expect(result.variantGids).toHaveLength(2);
    // 1899 * 2.5 = 4747.5 → bigint scaled = 4747 → rounded to 4799
    expect(result.pricedVariants.every((p) => p.price.amount === 4799n)).toBe(true);
  });
});

describe("verifyShopifyWebhook", () => {
  const secret = "test-secret";
  const body = Buffer.from(JSON.stringify({ id: 1 }));
  const goodSig = createHmac("sha256", secret).update(body).digest("base64");

  it("accepts a valid HMAC", () => {
    expect(verifyShopifyWebhook({ rawBody: body, hmacHeader: goodSig, secret })).toBe(true);
  });

  it("rejects a tampered body", () => {
    const tampered = Buffer.from(JSON.stringify({ id: 2 }));
    expect(verifyShopifyWebhook({ rawBody: tampered, hmacHeader: goodSig, secret })).toBe(false);
  });

  it("rejects when header is missing", () => {
    expect(verifyShopifyWebhook({ rawBody: body, hmacHeader: "", secret })).toBe(false);
  });
});
