import {
  Banner,
  BlockStack,
  Button,
  Card,
  EmptyState,
  IndexTable,
  Page,
} from "@shopify/polaris";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface ImportJobRow {
  id: string;
  supplierCode: string;
  supplierProductId: string;
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  initialStatus: "DRAFT" | "ACTIVE";
  retryCount: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

const STATUS_TONE: Record<ImportJobRow["status"], StatusTone> = {
  queued: "info",
  processing: "attention",
  completed: "success",
  failed: "critical",
  cancelled: "warning",
};

export const ImportCenter = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<ImportJobRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: ImportJobRow[] }>("GET", "/api/imports?limit=100");
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 5000);
    return () => clearInterval(t);
  }, []);

  return (
    <Page
      title="Import Center"
      primaryAction={
        <Button onClick={() => void refresh()} loading={loading}>
          Refresh
        </Button>
      }
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load imports">
            {error}
          </Banner>
        ) : null}

        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="No imports yet"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              action={{ content: "Search suppliers", onAction: () => navigate("/search") }}
            >
              <p>Run a supplier search and click &ldquo;Import to Shopify&rdquo; on a product.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "import", plural: "imports" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Status" },
                { title: "Supplier / Product" },
                { title: "Initial status" },
                { title: "Retries" },
                { title: "Updated" },
              ]}
            >
              {items.map((row, index) => (
                <IndexTable.Row
                  id={row.id}
                  key={row.id}
                  position={index}
                  onClick={() => navigate(`/imports/${row.id}`)}
                >
                  <IndexTable.Cell>
                    <StatusBadge label={row.status} tone={STATUS_TONE[row.status]} />
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.supplierCode} / {row.supplierProductId}
                  </IndexTable.Cell>
                  <IndexTable.Cell>{row.initialStatus}</IndexTable.Cell>
                  <IndexTable.Cell>{row.retryCount}</IndexTable.Cell>
                  <IndexTable.Cell>{formatDate(row.updatedAt)}</IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>
      </BlockStack>
    </Page>
  );
};
