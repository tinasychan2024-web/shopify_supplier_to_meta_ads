import {
  type InventorySnapshot,
  type SupplierConnector,
  type SupplierOrderInput,
  type SupplierOrderResult,
  type SupplierProduct,
  type SupplierSearchQuery,
  type TrackingResult,
} from "@ssa/domain";

import { MOCK_PRODUCTS } from "./fixtures.js";

export class MockSupplierConnector implements SupplierConnector {
  readonly supplierCode = "mock" as const;

  async searchProducts(query: SupplierSearchQuery): Promise<SupplierProduct[]> {
    const needle = query.text.toLowerCase();
    const matched = MOCK_PRODUCTS.filter((p) => {
      const haystack = [p.title, p.description, p.brand ?? "", ...p.tags]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
    if (query.shipsTo) {
      return matched.filter((p) => p.shipsToCountries.includes(query.shipsTo!));
    }
    const start = (query.page - 1) * query.pageSize;
    return matched.slice(start, start + query.pageSize);
  }

  async getProduct(productId: string): Promise<SupplierProduct> {
    const found = MOCK_PRODUCTS.find((p) => p.supplierProductId === productId);
    if (!found) {
      throw new Error(`mock: product not found: ${productId}`);
    }
    return found;
  }

  async syncInventory(productIds: string[]): Promise<InventorySnapshot[]> {
    const observedAt = new Date();
    return productIds.flatMap((id) => {
      const product = MOCK_PRODUCTS.find((p) => p.supplierProductId === id);
      if (!product) {
        return [];
      }
      return product.variants.map((v) => ({
        supplierCode: "mock" as const,
        supplierProductId: id,
        supplierVariantId: v.supplierVariantId,
        inStock: v.inStock,
        baseCost: v.baseCost,
        observedAt,
      }));
    });
  }

  async submitOrder(input: SupplierOrderInput): Promise<SupplierOrderResult> {
    return {
      supplierOrderId: `mock-order-${input.shopifyOrderId}`,
      acceptedAt: new Date(),
      totalCharged: { amount: 0n, currency: "USD" },
    };
  }

  async getTracking(orderId: string): Promise<TrackingResult> {
    return {
      carrier: "MockExpress",
      trackingNumber: `MOCK-${orderId}`,
      trackingUrl: `https://example.com/track/${orderId}`,
      shippedAt: new Date(),
    };
  }
}
