import { z } from "zod";

export const AliExpressCredentials = z.object({
  apiBaseUrl: z.string().url().default("https://api-sg.aliexpress.com/sync"),
  appKey: z.string().min(1),
  appSecret: z.string().min(1),
  // Per-merchant OAuth token for the AliExpress Dropshipping API. Some
  // Affiliate API calls work without it (search), but order creation and
  // detail fetches against an authorised seller account require it.
  accessToken: z.string().optional(),
});
export type AliExpressCredentials = z.infer<typeof AliExpressCredentials>;
