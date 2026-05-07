// Phase 2: define flag names and a resolver shape. Implementation lives in DB
// and is wired up in Phase 3.

export const FeatureFlags = {
  // Supplier connector kill-switches (per shop).
  SupplierMock: "supplier.mock",
  SupplierCJ: "supplier.cj",
  SupplierSpocket: "supplier.spocket",
  SupplierAutoDS: "supplier.autods",
  SupplierZendrop: "supplier.zendrop",
  SupplierAliExpress: "supplier.aliexpress",

  // Channel kill-switches.
  PublishFacebook: "publish.facebook",
  PublishInstagram: "publish.instagram",
  AdsMeta: "ads.meta",

  // Ops affordances.
  DeadLetterMerchantUI: "ops.dlq.merchant_ui",
} as const;

export type FeatureFlagName = (typeof FeatureFlags)[keyof typeof FeatureFlags];

export interface FeatureFlagResolver {
  isEnabled(shopId: string, flag: FeatureFlagName): Promise<boolean>;
}
