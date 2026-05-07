import { createHmac, timingSafeEqual } from "node:crypto";

export interface VerifyWebhookInput {
  rawBody: Buffer;
  hmacHeader: string;
  secret: string;
}

// Shopify webhook HMAC verification.
// `rawBody` MUST be the original bytes received over the wire — JSON-parsing
// first will produce a different signature. The Fastify route uses
// `addContentTypeParser` to keep the raw buffer.
export const verifyShopifyWebhook = (input: VerifyWebhookInput): boolean => {
  if (!input.hmacHeader) {
    return false;
  }
  const expected = createHmac("sha256", input.secret).update(input.rawBody).digest();
  let received: Buffer;
  try {
    received = Buffer.from(input.hmacHeader, "base64");
  } catch {
    return false;
  }
  if (received.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(expected, received);
};
