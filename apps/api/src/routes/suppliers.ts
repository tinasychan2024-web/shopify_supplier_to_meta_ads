import { SupplierCode, SupplierSearchQuery } from "@ssa/domain";
import { type FastifyInstance } from "fastify";
import { z } from "zod";

import { type ServerDeps } from "../server.js";
import { requireShopSession } from "../session.js";

export const registerSupplierRoutes = async (
  app: FastifyInstance,
  deps: ServerDeps,
): Promise<void> => {
  app.post("/api/suppliers/search", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }

    const parsed = SupplierSearchQuery.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request", details: parsed.error.issues });
    }

    const codes = parsed.data.supplierCodes ?? deps.registry.list().map((c) => c.supplierCode);
    const results = await Promise.all(
      codes
        .filter((c) => deps.registry.has(c))
        .map(async (code) => {
          const connector = deps.registry.get(code);
          try {
            return await connector.searchProducts(parsed.data);
          } catch (err) {
            req.log.warn({ err, supplierCode: code }, "supplier search failed");
            return [];
          }
        }),
    );
    return reply.send({ items: results.flat() });
  });

  const ProductParams = z.object({
    supplierCode: SupplierCode,
    productId: z.string().min(1),
  });

  app.get("/api/suppliers/products/:supplierCode/:productId", async (req, reply) => {
    const session = await requireShopSession(deps.db, req, reply);
    if (!session) {
      return;
    }
    const parsed = ProductParams.safeParse(req.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    if (!deps.registry.has(parsed.data.supplierCode)) {
      return reply.code(404).send({ error: "supplier_not_registered" });
    }
    try {
      const product = await deps.registry
        .get(parsed.data.supplierCode)
        .getProduct(parsed.data.productId);
      return reply.send(product);
    } catch (err) {
      req.log.warn({ err }, "supplier product lookup failed");
      return reply.code(404).send({ error: "not_found" });
    }
  });
};
