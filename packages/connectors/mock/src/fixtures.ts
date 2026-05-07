import { type SupplierProduct } from "@ssa/domain";

export const MOCK_PRODUCTS: SupplierProduct[] = [
  {
    supplierCode: "mock",
    supplierProductId: "MK-1001",
    title: "Aurora LED Desk Lamp",
    description:
      "Adjustable RGB LED desk lamp with USB-C charging port and touch dimmer.",
    brand: "Aurora",
    category: "Home & Office",
    tags: ["lamp", "usb-c", "rgb", "desk"],
    media: [
      { url: "https://placehold.co/800x800?text=lamp-front", kind: "image", position: 0 },
      { url: "https://placehold.co/800x800?text=lamp-side", kind: "image", position: 1 },
    ],
    baseCost: { amount: 1899n, currency: "USD" },
    variants: [
      {
        supplierVariantId: "MK-1001-BLK",
        sku: "AUR-LMP-BLK",
        title: "Black",
        baseCost: { amount: 1899n, currency: "USD" },
        optionValues: { Color: "Black" },
        inStock: true,
      },
      {
        supplierVariantId: "MK-1001-WHT",
        sku: "AUR-LMP-WHT",
        title: "White",
        baseCost: { amount: 1899n, currency: "USD" },
        optionValues: { Color: "White" },
        inStock: true,
      },
    ],
    shipsToCountries: ["US", "CA"],
    estimatedShipDaysByCountry: { US: 8, CA: 12 },
    rawPayload: { source: "mock-fixture" },
  },
  {
    supplierCode: "mock",
    supplierProductId: "MK-2042",
    title: "Trail Hydration Backpack 18L",
    description:
      "Lightweight running pack with 2L bladder, reflective trim, and adjustable harness.",
    brand: "Ridgeline",
    category: "Outdoor",
    tags: ["hydration", "running", "trail", "18l"],
    media: [
      { url: "https://placehold.co/800x800?text=pack-1", kind: "image", position: 0 },
    ],
    baseCost: { amount: 2299n, currency: "USD" },
    variants: [
      {
        supplierVariantId: "MK-2042-S",
        sku: "RDG-PK-S",
        title: "Small",
        baseCost: { amount: 2299n, currency: "USD" },
        optionValues: { Size: "S" },
        inStock: true,
      },
      {
        supplierVariantId: "MK-2042-M",
        sku: "RDG-PK-M",
        title: "Medium",
        baseCost: { amount: 2299n, currency: "USD" },
        optionValues: { Size: "M" },
        inStock: true,
      },
    ],
    shipsToCountries: ["US"],
    estimatedShipDaysByCountry: { US: 10 },
    rawPayload: { source: "mock-fixture" },
  },
  {
    supplierCode: "mock",
    supplierProductId: "MK-3007",
    title: "Cold Brew Glass Carafe 1L",
    description:
      "Borosilicate glass carafe with stainless mesh filter for overnight cold brew.",
    brand: "Brewline",
    category: "Kitchen",
    tags: ["coffee", "cold-brew", "glass", "kitchen"],
    media: [
      { url: "https://placehold.co/800x800?text=carafe", kind: "image", position: 0 },
    ],
    baseCost: { amount: 1499n, currency: "USD" },
    variants: [
      {
        supplierVariantId: "MK-3007-DEFAULT",
        sku: "BRW-CB-1L",
        title: "1L",
        baseCost: { amount: 1499n, currency: "USD" },
        optionValues: { Size: "1L" },
        inStock: true,
      },
    ],
    shipsToCountries: ["US", "CA", "GB"],
    estimatedShipDaysByCountry: { US: 7, CA: 11, GB: 14 },
    rawPayload: { source: "mock-fixture" },
  },
];
