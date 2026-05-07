import { z } from "zod";

export const OAuthProvider = z.enum(["shopify", "meta"]);
export type OAuthProvider = z.infer<typeof OAuthProvider>;

export const OAuthToken = z.object({
  id: z.string(),
  shopId: z.string(),
  provider: OAuthProvider,
  // Stored encrypted in DB; the cleartext form only flows through service-layer code.
  accessTokenCipher: z.string(),
  refreshTokenCipher: z.string().nullable(),
  scope: z.array(z.string()),
  expiresAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type OAuthToken = z.infer<typeof OAuthToken>;
