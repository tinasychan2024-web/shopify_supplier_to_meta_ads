import {
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  EmptyState,
  InlineStack,
  Page,
  Text,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface HealthRow {
  id: string;
  provider: "shopify" | "meta" | "supplier";
  status: "healthy" | "warning" | "error";
  summary: string;
  details: unknown;
  checkedAt: string;
}

const TONE: Record<HealthRow["status"], StatusTone> = {
  healthy: "success",
  warning: "warning",
  error: "critical",
};

export const ConnectionsHealth = () => {
  const [items, setItems] = useState<HealthRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [validating, setValidating] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: HealthRow[] }>("GET", "/api/settings/connections/health");
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  const validate = async () => {
    setValidating(true);
    try {
      await api("POST", "/api/settings/connections/validate");
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <Page
      title="Connections Health"
      primaryAction={
        <Button variant="primary" onClick={() => void validate()} loading={validating}>
          Re-validate
        </Button>
      }
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load health">
            {error}
          </Banner>
        ) : null}
        {items.length === 0 ? (
          <Card>
            <EmptyState
              heading="No checks recorded yet"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              action={{ content: "Run validation", onAction: () => void validate() }}
            >
              <p>Click &ldquo;Run validation&rdquo; to record a health snapshot.</p>
            </EmptyState>
          </Card>
        ) : (
          items.map((row) => (
            <Card key={row.id}>
              <BlockStack gap="200">
                <InlineStack align="space-between" blockAlign="center">
                  <InlineStack gap="200" blockAlign="center">
                    <Text as="h2" variant="headingMd">
                      {row.provider}
                    </Text>
                    <StatusBadge label={row.status} tone={TONE[row.status]} />
                  </InlineStack>
                  <Text as="span" variant="bodySm" tone="subdued">
                    checked {formatDate(row.checkedAt)}
                  </Text>
                </InlineStack>
                <Text as="p" variant="bodyMd">
                  {row.summary}
                </Text>
                {row.details ? (
                  <Box paddingBlockStart="100">
                    <pre style={{ margin: 0, fontSize: 12, overflowX: "auto" }}>
                      {JSON.stringify(row.details, null, 2)}
                    </pre>
                  </Box>
                ) : null}
              </BlockStack>
            </Card>
          ))
        )}
      </BlockStack>
    </Page>
  );
};
