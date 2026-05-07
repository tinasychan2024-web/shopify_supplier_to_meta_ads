import { RateLimiter } from "@ssa/connectors-core";
import {
  type InventorySnapshot,
  type SupplierConnector,
  type SupplierOrderInput,
  type SupplierOrderResult,
  type SupplierProduct,
  type SupplierSearchQuery,
  type TrackingResult,
} from "@ssa/domain";

import { type AliExpressCredentials } from "./credentials.js";

const NOT_IMPLEMENTED = (op: string): Error =>
  new Error(`@ssa/connector-aliexpress: ${op} not implemented yet`);

export class AliExpressConnector implements SupplierConnector {
  readonly supplierCode = "aliexpress" as const;
  private readonly limiter: RateLimiter;

  constructor(private readonly credentials: AliExpressCredentials) {
    // AliExpress Open Platform: typical app tier is 5 QPS with daily windows.
    // Bucket capacity 20 absorbs short bursts; refill matches steady state.
    this.limiter = new RateLimiter({ capacity: 20, refillPerSecond: 5 });
    void this.credentials;
  }

  async searchProducts(_query: SupplierSearchQuery): Promise<SupplierProduct[]> {
    await this.limiter.take();
    throw NOT_IMPLEMENTED("searchProducts");
  }

  async getProduct(_productId: string): Promise<SupplierProduct> {
    throw NOT_IMPLEMENTED("getProduct");
  }

  async syncInventory(_productIds: string[]): Promise<InventorySnapshot[]> {
    throw NOT_IMPLEMENTED("syncInventory");
  }

  async submitOrder(_input: SupplierOrderInput): Promise<SupplierOrderResult> {
    throw NOT_IMPLEMENTED("submitOrder");
  }

  async getTracking(_orderId: string): Promise<TrackingResult> {
    throw NOT_IMPLEMENTED("getTracking");
  }
}
