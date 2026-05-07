import { findShopByDomainOrId, type DbClient } from "@ssa/db";
import { type FastifyReply, type FastifyRequest } from "fastify";

const SHOP_HEADER = "x-ssa-shop-id";

export interface ShopSession {
  readonly shopId: string;
  readonly shopDomain: string;
}

// Phase 3 alpha: session is identified by the `x-ssa-shop-id` header (Shop ID
// or shop domain). Real App Bridge session-token verification lands in a Phase
// 3.5 follow-up alongside Shopify OAuth.
export const requireShopSession = async (
  db: DbClient,
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<ShopSession | null> => {
  const headerValue = req.headers[SHOP_HEADER];
  const idOrDomain = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (!idOrDomain) {
    void reply.code(401).send({ error: "missing_shop_session", header: SHOP_HEADER });
    return null;
  }
  const shop = await findShopByDomainOrId(db, idOrDomain);
  if (!shop) {
    void reply.code(404).send({ error: "shop_not_found" });
    return null;
  }
  return { shopId: shop.id, shopDomain: shop.shopDomain };
};
