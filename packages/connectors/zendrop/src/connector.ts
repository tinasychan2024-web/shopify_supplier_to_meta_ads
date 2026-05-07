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

import { type ZendropCredentials } from "./credentials.js";

const NOT_IMPLEMENTED = (op: string): Error =>
  new Error(`@ssa/connector-zendrop: ${op} not implemented in Phase 2`);

export class ZendropConnector implements SupplierConnector {
  readonly supplierCode = "zendrop" as const;
  private readonly limiter: RateLimiter;

  constructor(private readonly credentials: ZendropCredentials) {
    this.limiter = new RateLimiter({ capacity: 15, refillPerSecond: 3 });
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
