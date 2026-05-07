import {
  type CurrencyCode,
  type Money,
  type SupplierProduct,
  type SupplierProductMedia,
} from "@ssa/domain";

export const toMinorUnits = (major: number): bigint => BigInt(Math.round(major * 100));

export const moneyFromMajor = (major: number, currency: CurrencyCode): Money => ({
  amount: toMinorUnits(major),
  currency,
});

export const sortMedia = (media: SupplierProductMedia[]): SupplierProductMedia[] =>
  [...media].sort((a, b) => a.position - b.position);

export const ensureUSShippingFlag = (product: SupplierProduct): SupplierProduct => ({
  ...product,
  shipsToCountries: product.shipsToCountries.includes("US")
    ? product.shipsToCountries
    : [...product.shipsToCountries, "US"].sort(),
});
