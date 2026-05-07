import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const main = async (): Promise<void> => {
  const merchant = await prisma.merchant.upsert({
    where: { email: "dev@example.com" },
    update: {},
    create: {
      email: "dev@example.com",
      name: "Dev Merchant",
    },
  });

  const shop = await prisma.shop.upsert({
    where: { shopDomain: "dev-store.myshopify.com" },
    update: {},
    create: {
      merchantId: merchant.id,
      shopDomain: "dev-store.myshopify.com",
      countryCode: "US",
    },
  });

  await prisma.supplierConnection.upsert({
    where: {
      shopId_supplierCode: { shopId: shop.id, supplierCode: "mock" },
    },
    update: {},
    create: {
      shopId: shop.id,
      supplierCode: "mock",
      status: "connected",
    },
  });

  await prisma.pricingRule.upsert({
    where: {
      // No natural key; rely on isDefault uniqueness via explicit lookup.
      id: `${shop.id}-default`,
    },
    update: {},
    create: {
      id: `${shop.id}-default`,
      shopId: shop.id,
      name: "Default 2.5x with .99 rounding",
      markupMultiplier: 2.5,
      floorMinor: 999n,
      currency: "USD",
      rounding: "psychological_99",
      isDefault: true,
    },
  });

  // Default publish targets so Phase 4 publishing routes work without OAuth.
  // pageId/igUserId are env-driven in the worker if these stay null.
  await prisma.publishTarget.upsert({
    where: { id: `${shop.id}-fb-default` },
    update: {},
    create: {
      id: `${shop.id}-fb-default`,
      shopId: shop.id,
      channel: "facebook",
      pageId: process.env.META_PAGE_ID ?? null,
      isDefault: true,
    },
  });
  await prisma.publishTarget.upsert({
    where: { id: `${shop.id}-ig-default` },
    update: {},
    create: {
      id: `${shop.id}-ig-default`,
      shopId: shop.id,
      channel: "instagram",
      igUserId: process.env.META_IG_USER_ID ?? null,
      isDefault: true,
    },
  });

  // eslint-disable-next-line no-console
  console.log("Seeded dev data:", { merchantId: merchant.id, shopId: shop.id });
};

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
