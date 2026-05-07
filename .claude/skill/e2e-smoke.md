---
name: e2e-smoke
description: Drive the full happy path — search → import → publish → ad-with-approval — from the command line to verify the stack is wired up. Use when the user says "smoke test", "is it actually working?", or after a non-trivial change.
---

# Skill: End-to-End Smoke

Exercises every async pipeline in the system using the dev-mode adapters. Runs in under a minute. The dev shop seeded into the DB is `dev-store.myshopify.com`; all requests use that as the session header.

## Preconditions

```bash
docker ps | grep ssa-postgres                 # postgres running
docker ps | grep ssa-redis                    # redis running
pnpm --filter @ssa/db prisma:migrate:deploy   # schema up to date
```

API on :3000 and workers running. The admin-web is optional for this test.

## Curl-driven happy path

```bash
SHOP='x-ssa-shop-id: dev-store.myshopify.com'
JSON='content-type: application/json'

# 1. Health
curl -s http://localhost:3000/health
curl -s http://localhost:3000/ready

# 2. Supplier search (mock connector)
curl -s -X POST http://localhost:3000/api/suppliers/search \
  -H "$JSON" -H "$SHOP" \
  -d '{"text":"lamp"}' | jq '.items[0].supplierProductId'
# expect: "MK-1001"

# 3. Trigger an import
IMPORT=$(curl -s -X POST http://localhost:3000/api/imports/shopify \
  -H "$JSON" -H "$SHOP" \
  -d '{"supplierCode":"mock","supplierProductId":"MK-1001","initialStatus":"DRAFT"}')
IMPORT_ID=$(echo "$IMPORT" | jq -r '.importJobId')
echo "import job: $IMPORT_ID"

# 4. Poll the import to completion
for i in 1 2 3 4 5; do
  S=$(curl -s -H "$SHOP" "http://localhost:3000/api/imports/$IMPORT_ID" | jq -r '.job.status')
  echo "[$i] $S"
  [ "$S" = "completed" ] && break
  sleep 1
done

# 5. Get the productMappingId for downstream publish + ad
MAPPING=$(curl -s -H "$SHOP" "http://localhost:3000/api/imports/$IMPORT_ID" | jq -r '.job.productMappingId')
echo "mapping: $MAPPING"

# 6. Publish to Facebook (dev mode — synthetic external post id)
PUB=$(curl -s -X POST http://localhost:3000/api/publish/facebook \
  -H "$JSON" -H "$SHOP" \
  -d "{\"productMappingId\":\"$MAPPING\"}")
echo "publish job: $(echo "$PUB" | jq -r '.publishJobId')"

# 7. Inventory sync (mock connector)
curl -s -X POST http://localhost:3000/api/inventory/sync \
  -H "$JSON" -H "$SHOP" \
  -d '{"supplierCode":"mock"}' | jq

# 8. Connection health
curl -s -X POST http://localhost:3000/api/settings/connections/validate \
  -H "$SHOP" | jq '.items[] | {provider, status}'

# 9. Ad template + ad job (paused-by-default, requires approval)
TPL=$(curl -s -X POST http://localhost:3000/api/ads/meta/templates \
  -H "$JSON" -H "$SHOP" \
  -d '{"name":"Smoke","description":"","objective":"OUTCOME_SALES","targetCountry":"US","dailyBudgetMinor":1000,"currency":"USD","defaultStatus":"PAUSED","placements":["AUTOMATIC"],"targeting":{},"creativeRules":{},"isActive":true}')
TPL_ID=$(echo "$TPL" | jq -r '.id')

AD=$(curl -s -X POST http://localhost:3000/api/ads/meta/create \
  -H "$JSON" -H "$SHOP" \
  -d "{\"productMappingId\":\"$MAPPING\",\"adTemplateId\":\"$TPL_ID\"}")
APPROVAL_ID=$(echo "$AD" | jq -r '.approvalRequestId')

# 10. Approve — this enqueues meta.ad.create
curl -s -X POST "http://localhost:3000/api/approvals/$APPROVAL_ID/approve" \
  -H "$JSON" -H "$SHOP" \
  -d '{"reason":"smoke test"}' | jq

# 11. Ad job should transition to paused with hierarchy IDs
sleep 2
AD_JOB_ID=$(echo "$AD" | jq -r '.adJobId')
curl -s -H "$SHOP" "http://localhost:3000/api/ads/meta/jobs/$AD_JOB_ID" \
  | jq '{status, results: .results[0] | {campaignId, adSetId, adCreativeId, adId}}'

# 12. Audit trail should show every action above
curl -s -H "$SHOP" "http://localhost:3000/api/audit-logs?limit=20" \
  | jq '.items[] | {action, entityType}'
```

## What "good" looks like

- Step 4 ends with `completed`.
- Step 6 returns 202 with a `publishJobId`.
- Step 7 returns 202.
- Step 8 shows `database: healthy`, `queue: healthy`, others `warning` if no real creds.
- Step 11 shows `status: "paused"` and four non-null hierarchy IDs starting `DEV-CAMPAIGN-…`.
- Step 12 shows at least: `import.requested`, `import.completed`, `publish.requested`, `publish.published`, `ad_job.created`, `approval.requested`, `approval.granted`, `ad_job.paused`.

## When it fails

- **Step 2 returns empty `items`.** The mock connector isn't registered. Check workers boot log for `suppliers: ["mock", …]`. Most common cause: env wasn't loaded (`SUPPLIER_MOCK_ENABLED` defaults to `true`, so this means env validation crashed before that log line).
- **Step 4 stays `queued`.** Workers aren't consuming. Check `pnpm --filter @ssa/workers dev` output.
- **Step 4 hits `failed` immediately.** Check the workers' log — the catch path records `errorMessage` to the row. Common cause: missing pricing rule (re-run `pnpm --filter @ssa/db db:seed`).
- **Step 11 shows `null` hierarchy.** Approval didn't enqueue. Verify the approve response had `enqueuedQueueJobId` set. If not, the approval was for a non-`ad_job` entity type or the underlying `AdJob` row vanished.

## Vitest smoke

```bash
pnpm test
```

Should report passing tests in `@ssa/domain`, `@ssa/connector-mock`, `@ssa/shopify`, `@ssa/meta-publish-instagram`, `@ssa/meta-ads`. No failures expected.
