import { z } from "zod";

export const Merchant = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().min(1),
  createdAt: z.date(),
});
export type Merchant = z.infer<typeof Merchant>;

export const Shop = z.object({
  id: z.string(),
  merchantId: z.string(),
  shopDomain: z.string().regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i, "invalid shopify domain"),
  countryCode: z.string().length(2).default("US"),
  installedAt: z.date(),
  uninstalledAt: z.date().nullable(),
});
export type Shop = z.infer<typeof Shop>;
