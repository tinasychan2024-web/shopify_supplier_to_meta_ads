---
name: implement-supplier
description: Replace a stubbed supplier connector with a real HTTP client (search + product detail at minimum). Use when the user says "implement <supplier>" or "wire up the real <supplier> API".
---

# Skill: Implement Supplier

Flip a Phase-1-scaffolded supplier connector from `not_implemented` stubs to a working HTTP client. The package has the credentials schema, rate limiter, and `SupplierConnector` interface in place — your job is to fill in the methods so the registry-registered connector returns real data.

## Scope

Minimum bar for "implemented":
1. `searchProducts(query)` — returns paginated, normalized hits.
2. `getProduct(productId)` — returns one fully-normalized `SupplierProduct` (with media, variants, base cost, ship-to-US flag, ship days).

Stretch (do these later):
3. `syncInventory(productIds)` — for the inventory-sync worker.
4. `submitOrder(input)` / `getTracking(orderId)` — order lifecycle.

## Implementation pattern

```ts
// packages/connectors/<slug>/src/client.ts        (new file)
import { type <Slug>Credentials } from "./credentials.js";

export class <Slug>Client {
  constructor(private readonly creds: <Slug>Credentials) {}

  async request<T>(path: string, init?: RequestInit): Promise<T> {
    const url = `${this.creds.apiBaseUrl.replace(/\/$/, "")}${path}`;
    const res = await fetch(url, {
      ...init,
      headers: {
        ...this.signedHeaders(init?.body),
        ...(init?.headers as Record<string, string>),
      },
    });
    const text = await res.text();
    const body: unknown = text ? JSON.parse(text) : null;
    if (!res.ok) {
      throw Object.assign(new Error(`<slug> ${res.status}`), {
        upstream: { status: res.status, body },
      });
    }
    return body as T;
  }

  private signedHeaders(body: unknown): Record<string, string> {
    // Per-platform: HMAC sig, bearer token, query-string sig, etc.
    return {};
  }
}
```

```ts
// packages/connectors/<slug>/src/mapper.ts        (new file)
import { type SupplierProduct } from "@ssa/domain";
import { moneyFromMajor, ensureUSShippingFlag } from "@ssa/connectors-core";

export const mapToSupplierProduct = (raw: <Slug>RawProduct): SupplierProduct =>
  ensureUSShippingFlag({
    supplierCode: "<slug>",
    supplierProductId: String(raw.id),
    title: raw.title,
    description: raw.description ?? "",
    brand: raw.brand ?? null,
    category: raw.category ?? null,
    tags: raw.tags ?? [],
    media: (raw.images ?? []).map((url, i) => ({ url, kind: "image", position: i })),
    baseCost: moneyFromMajor(raw.price, raw.currency ?? "USD"),
    variants: (raw.variants ?? []).map(toVariant),
    shipsToCountries: raw.shipping?.countries ?? ["US"],
    estimatedShipDaysByCountry: raw.shipping?.daysByCountry ?? { US: 14 },
    rawPayload: raw,
  });
```

```ts
// packages/connectors/<slug>/src/connector.ts     (replace the stub bodies)
async searchProducts(query: SupplierSearchQuery): Promise<SupplierProduct[]> {
  await this.limiter.take();
  const raw = await this.client.request<{ items: <Slug>RawProduct[] }>(
    `/search?q=${encodeURIComponent(query.text)}&page=${query.page}&size=${query.pageSize}`,
  );
  return raw.items.map(mapToSupplierProduct);
}

async getProduct(productId: string): Promise<SupplierProduct> {
  await this.limiter.take();
  const raw = await this.client.request<<Slug>RawProduct>(`/product/${productId}`);
  return mapToSupplierProduct(raw);
}
```

## Money handling

ALWAYS normalize prices through `@ssa/connectors-core`'s `moneyFromMajor()`:

```ts
import { moneyFromMajor } from "@ssa/connectors-core";
const cost = moneyFromMajor(19.99, "USD");   // { amount: 1999n, currency: "USD" }
```

NEVER store major-units numbers anywhere — the domain `Money` type is `bigint` minor units. Float drift breaks pricing-rule math downstream.

## Tests

Add at minimum:

```ts
// packages/connectors/<slug>/__tests__/connector.test.ts
import { describe, expect, it, vi } from "vitest";
import { <Slug>Connector } from "../src/connector.js";

describe("<Slug>Connector", () => {
  it("normalizes search hits to SupplierProduct shape", async () => {
    const c = new <Slug>Connector(validCreds);
    vi.spyOn(c["client"], "request").mockResolvedValue({
      items: [{ id: 1, title: "X", price: 19.99 }],
    });
    const hits = await c.searchProducts({ text: "x", page: 1, pageSize: 20 });
    expect(hits[0]?.baseCost.amount).toBe(1999n);
    expect(hits[0]?.baseCost.currency).toBe("USD");
  });

  it("respects rate limit", async () => {
    // verify limiter.take() is called once per HTTP request
  });
});
```

Add `"test": "vitest run"` to the package's `package.json` and `vitest@^2.1.0` to `devDependencies`.

## Smoke test against the live API

1. Set credentials in `.env` (`SUPPLIER_<SLUG>_ENABLED=true` + creds).
2. Restart the API and workers.
3. `curl -X POST http://localhost:3000/api/suppliers/search -H 'content-type: application/json' -H 'x-ssa-shop-id: dev-store.myshopify.com' -d '{"text":"<a real keyword>","supplierCodes":["<slug>"]}'`
4. Verify hits come back with `baseCost.amount` as a string-encoded bigint (Fastify serializes BigInt as string).

## Common mistakes

- **Forgetting to `await this.limiter.take()`.** The bucket isn't enforced if you skip it; you'll get rate-limit errors at runtime instead of locally-throttled queueing.
- **Returning floats in `baseCost.amount`.** The domain Zod schema rejects this; it'll fail the connector contract test.
- **Leaking raw vendor payloads beyond `rawPayload`.** Everything outside `rawPayload` should be normalized through `mapToSupplierProduct`.
- **Implementing in the live `connector.ts` what belongs in `client.ts`.** Keep transport (signing, retries, pagination loops) in the client, business mapping in the mapper, and the `SupplierConnector` interface methods thin.
