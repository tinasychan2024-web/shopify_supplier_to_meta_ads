// Single source of truth for event names emitted across the system.
// Both producers (api) and consumers (workers) must reference these constants
// rather than string literals so renames are typesafe.

export const Events = {
  SupplierProductSynced: "supplier.product.synced",
  SupplierProductScored: "supplier.product.scored",

  ShopifyProductImportRequested: "shopify.product.import.requested",
  ShopifyProductImported: "shopify.product.imported",
  ShopifyProductImportFailed: "shopify.product.import.failed",

  MetaPublishFacebookRequested: "meta.publish.facebook.requested",
  MetaPublishInstagramRequested: "meta.publish.instagram.requested",
  MetaPublishCompleted: "meta.publish.completed",
  MetaPublishFailed: "meta.publish.failed",

  MetaAdCreateRequested: "meta.ad.create.requested",
  MetaAdCreated: "meta.ad.created",
  MetaAdFailed: "meta.ad.failed",

  InventorySyncRequested: "inventory.sync.requested",
  InventorySyncCompleted: "inventory.sync.completed",
  InventoryAlertOpened: "inventory.alert.opened",
  InventoryAlertResolved: "inventory.alert.resolved",

  TrackingSyncRequested: "tracking.sync.requested",
  TrackingSyncCompleted: "tracking.sync.completed",

  ApprovalRequested: "approval.requested",
  ApprovalGranted: "approval.granted",
  ApprovalRejected: "approval.rejected",

  EnvironmentCheckRun: "environment.check.run",
} as const;

export type EventName = (typeof Events)[keyof typeof Events];
