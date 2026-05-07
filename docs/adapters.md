# Adapter Contracts

Placeholder for the precise interface and behaviour each adapter must satisfy.
Filled in alongside the corresponding Phase 1 build steps.

## Supplier connectors (`packages/connectors/core`)

Stub interface — finalized in Phase 1, step 6.

```ts
export interface SupplierConnector {
  readonly supplierCode: SupplierCode; // mock | cj | spocket | autods | zendrop | aliexpress

  searchProducts(query: SupplierSearchQuery): Promise<SupplierProduct[]>;
  getProduct(productId: string): Promise<SupplierProductDetail>;
  syncInventory(productIds: string[]): Promise<InventorySnapshot[]>;
  submitOrder(input: SupplierOrderInput): Promise<SupplierOrderResult>;
  getTracking(orderId: string): Promise<TrackingResult>;
}
```

Each connector folder must include:

- `client.ts` — HTTP client with rate-limit awareness (per-supplier shape)
- `mapper.ts` — supplier-payload → normalized domain mapping
- `connector.ts` — `SupplierConnector` implementation
- `credentials.ts` — Zod schema for the supplier's credentials
- `index.ts` — exports
- contract tests against the shared suite in `connectors/core`

## Shopify (`packages/shopify`)

- OAuth (classic install) helpers
- App Bridge session token verification
- GraphQL Admin client with retry + idempotency-aware mutations
- Webhook HMAC verifier (raw body)
- Import primitives: create product, attach media, create variants, set tags

GraphQL Admin only for MVP. No REST.

## Meta (`packages/meta`)

- `graph` — base Graph API client + token introspection
- `publish-facebook` — Page image/link post
- `publish-instagram` — two-step container/publish flow with media-processing
  poll loop
- `ads` — Marketing API for campaign / ad set / creative / ad. **All ad creation
  paths force `status: PAUSED` at the function level**; callers cannot opt out
  in MVP.

## Job/queue conventions (`packages/queue`)

Every job carries `correlationId`, `shopId`, `idempotencyKey`, `attempt`. Every
consumer writes an `AuditLog` row at start and end. Failures past the configured
attempt count route to the `dead-letter.replay` queue with the original payload
preserved.
