import {
  type Money,
  type ShopifyProductStatus,
  type SupplierProduct,
  type SupplierVariant,
} from "@ssa/domain";
import { type GraphQLClient } from "graphql-request";

export interface AdapterVariantInput {
  readonly title: string;
  readonly sku: string | null;
  readonly price: Money;
  readonly inStock: boolean;
  readonly supplierVariantId: string;
}

export interface AdapterProductInput {
  readonly title: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly vendor: string | null;
  readonly status: ShopifyProductStatus;
  readonly imageUrls: readonly string[];
  readonly variants: readonly AdapterVariantInput[];
  readonly originSupplierCode: string;
  readonly originSupplierProductId: string;
}

export interface AdapterVariantResult {
  shopifyVariantGid: string;
  sku: string | null;
  price: Money;
  supplierVariantId: string;
}

export interface AdapterProductResult {
  shopifyProductGid: string;
  variants: AdapterVariantResult[];
}

export interface ShopifyImportAdapter {
  readonly mode: "mock" | "graphql";
  createProduct(input: AdapterProductInput): Promise<AdapterProductResult>;
}

// Mock adapter — synthesises Shopify GIDs deterministically so the rest of the
// import flow can be exercised without a real Shopify shop. Used when the API
// is booted without a `SHOPIFY_API_SECRET` or with `IMPORT_MODE=mock`.
export class MockShopifyImportAdapter implements ShopifyImportAdapter {
  readonly mode = "mock" as const;

  async createProduct(input: AdapterProductInput): Promise<AdapterProductResult> {
    const productSeed = `${input.originSupplierCode}-${input.originSupplierProductId}`;
    const productGid = `gid://shopify/Product/MOCK-${productSeed}`;
    return {
      shopifyProductGid: productGid,
      variants: input.variants.map((v, idx) => ({
        shopifyVariantGid: `gid://shopify/ProductVariant/MOCK-${productSeed}-${idx}`,
        sku: v.sku,
        price: v.price,
        supplierVariantId: v.supplierVariantId,
      })),
    };
  }
}

export class GraphQLShopifyImportAdapter implements ShopifyImportAdapter {
  readonly mode = "graphql" as const;

  constructor(private readonly _client: GraphQLClient) {}

  async createProduct(_input: AdapterProductInput): Promise<AdapterProductResult> {
    // Phase 4 wires the productCreate + productVariantsBulkCreate + media
    // mutations. Phase 3 alpha runs against the mock adapter.
    void this._client;
    throw new Error("@ssa/shopify: GraphQL import adapter not implemented yet");
  }
}

// Helper used by the import service.
export const variantInputsFromSupplier = (
  variants: readonly SupplierVariant[],
  pricedVariants: ReadonlyMap<string, Money>,
): AdapterVariantInput[] =>
  variants.map((v) => {
    const price = pricedVariants.get(v.supplierVariantId);
    if (!price) {
      throw new Error(`pricing missing for variant ${v.supplierVariantId}`);
    }
    return {
      title: v.title,
      sku: v.sku,
      price,
      inStock: v.inStock,
      supplierVariantId: v.supplierVariantId,
    };
  });

export const productInputFromSupplier = (
  supplier: SupplierProduct,
  status: ShopifyProductStatus,
  variants: readonly AdapterVariantInput[],
): AdapterProductInput => ({
  title: supplier.title,
  description: supplier.description,
  tags: supplier.tags,
  vendor: supplier.brand,
  status,
  imageUrls: supplier.media.filter((m) => m.kind === "image").map((m) => m.url),
  variants,
  originSupplierCode: supplier.supplierCode,
  originSupplierProductId: supplier.supplierProductId,
});
