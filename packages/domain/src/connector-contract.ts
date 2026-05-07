import {
  type InventorySnapshot,
  type SupplierCode,
  type SupplierOrderInput,
  type SupplierOrderResult,
  type SupplierProduct,
  type SupplierSearchQuery,
  type TrackingResult,
} from "./supplier.js";

export interface SupplierProductDetail extends SupplierProduct {}

export interface SupplierConnector {
  readonly supplierCode: SupplierCode;

  searchProducts(query: SupplierSearchQuery): Promise<SupplierProduct[]>;
  getProduct(productId: string): Promise<SupplierProductDetail>;
  syncInventory(productIds: string[]): Promise<InventorySnapshot[]>;
  submitOrder(input: SupplierOrderInput): Promise<SupplierOrderResult>;
  getTracking(orderId: string): Promise<TrackingResult>;
}

export interface SupplierConnectorFactory {
  readonly supplierCode: SupplierCode;
  create(credentials: unknown): SupplierConnector;
}
