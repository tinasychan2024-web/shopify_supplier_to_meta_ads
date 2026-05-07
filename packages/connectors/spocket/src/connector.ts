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

import { type SpocketCredentials } from "./credentials.js";

const NOT_IMPLEMENTED = (op: string): Error =>
  new Error(`@ssa/connector-spocket: ${op} not implemented in Phase 2`);

export class SpocketConnector implements SupplierConnector {
  readonly supplierCode = "spocket" as const;
  private readonly limiter: RateLimiter;

  constructor(private readonly credentials: SpocketCredentials) {
    this.limiter = new RateLimiter({ capacity: 10, refillPerSecond: 2 });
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
