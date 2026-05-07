import {
  applyPricingRule,
  type Money,
  type PricingRule,
  type ShopifyProductStatus,
  type SupplierProduct,
} from "@ssa/domain";

import {
  type AdapterProductResult,
  type ShopifyImportAdapter,
  productInputFromSupplier,
  variantInputsFromSupplier,
} from "./import-adapter.js";

export interface ImportSupplierProductInput {
  shopId: string;
  product: SupplierProduct;
  pricingRule: PricingRule;
  status: ShopifyProductStatus;
}

export interface ImportSupplierProductResult {
  adapterMode: "mock" | "graphql";
  shopifyProductGid: string;
  variantGids: string[];
  pricedVariants: { supplierVariantId: string; price: Money }[];
}

const priceVariants = (
  product: SupplierProduct,
  rule: PricingRule,
): Map<string, Money> => {
  const out = new Map<string, Money>();
  for (const v of product.variants) {
    const { price } = applyPricingRule(v.baseCost, rule);
    out.set(v.supplierVariantId, price);
  }
  return out;
};

export const importSupplierProduct = async (
  adapter: ShopifyImportAdapter,
  input: ImportSupplierProductInput,
): Promise<ImportSupplierProductResult> => {
  const priced = priceVariants(input.product, input.pricingRule);
  const variants = variantInputsFromSupplier(input.product.variants, priced);
  const productInput = productInputFromSupplier(input.product, input.status, variants);
  const result: AdapterProductResult = await adapter.createProduct(productInput);
  return {
    adapterMode: adapter.mode,
    shopifyProductGid: result.shopifyProductGid,
    variantGids: result.variants.map((v) => v.shopifyVariantGid),
    pricedVariants: [...priced.entries()].map(([supplierVariantId, price]) => ({
      supplierVariantId,
      price,
    })),
  };
};
