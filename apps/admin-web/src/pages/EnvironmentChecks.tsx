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

interface EnvCheckRow {
  id: string;
  environment: "local" | "staging" | "production";
  provider: "shopify" | "meta" | "supplier" | "database" | "queue";
  status: "healthy" | "warning" | "error";
  summary: string;
  details: unknown;
  checkedAt: string;
}

const TONE: Record<EnvCheckRow["status"], StatusTone> = {
  healthy: "success",
  warning: "warning",
  error: "critical",
};

export const EnvironmentChecks = () => {
  const [items, setItems] = useState<EnvCheckRow[]>([]);
  const [environment, setEnvironment] = useState<"local" | "staging" | "production">("local");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ environment: typeof environment; items: EnvCheckRow[] }>(
        "GET",
        "/api/environment/checks",
      );
      setItems(result.items);
      setEnvironment(result.environment);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  const run = async () => {
    setRunning(true);
    try {
      await api("POST", "/api/environment/checks/run");
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <Page
      title="Environment Checks"
      subtitle={`environment: ${environment}`}
      primaryAction={
        <Button variant="primary" onClick={() => void run()} loading={running}>
          Run all checks
        </Button>
      }
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load checks">
            {error}
          </Banner>
        ) : null}
        {items.length === 0 ? (
          <Card>
            <EmptyState
              heading="No checks recorded yet"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              action={{ content: "Run all checks", onAction: () => void run() }}
            >
              <p>
                Click &ldquo;Run all checks&rdquo; to evaluate database, queue, Shopify, Meta and
                supplier configuration.
              </p>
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
                    {formatDate(row.checkedAt)}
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
