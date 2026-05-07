import {
  Banner,
  BlockStack,
  Button,
  Card,
  EmptyState,
  IndexTable,
  Page,
  Text,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface AuditLogRow {
  id: string;
  shopId: string;
  actorKind: "user" | "system";
  actorId: string;
  actorLabel: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: unknown;
  createdAt: string;
}

export const AuditTrail = () => {
  const [items, setItems] = useState<AuditLogRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: AuditLogRow[] }>("GET", "/api/audit-logs?limit=200");
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <Page
      title="Audit Trail"
      primaryAction={
        <Button onClick={() => void refresh()} loading={loading}>
          Refresh
        </Button>
      }
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load audit log">
            {error}
          </Banner>
        ) : null}
        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="No audit entries yet"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>Audit rows are written automatically when imports, publishes, or ads run.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "entry", plural: "entries" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Time" },
                { title: "Actor" },
                { title: "Action" },
                { title: "Entity" },
              ]}
            >
              {items.map((row, index) => (
                <IndexTable.Row id={row.id} key={row.id} position={index}>
                  <IndexTable.Cell>{formatDate(row.createdAt)}</IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodySm">
                      {row.actorKind}: {row.actorLabel ?? row.actorId}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" fontWeight="semibold">
                      {row.action}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.entityType} / {row.entityId.slice(0, 32)}
                    {row.entityId.length > 32 ? "…" : ""}
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>
      </BlockStack>
    </Page>
  );
};
