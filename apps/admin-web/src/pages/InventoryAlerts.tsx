import {
  Banner,
  BlockStack,
  Button,
  Card,
  ChoiceList,
  EmptyState,
  IndexTable,
  Modal,
  Page,
  Select,
  Text,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface AlertRow {
  id: string;
  supplierCode: string;
  supplierProductId: string;
  alertType: "out_of_stock" | "price_changed" | "shipping_risk" | "unavailable";
  severity: "low" | "medium" | "high";
  message: string;
  resolvedAt: string | null;
  createdAt: string;
}

const SEVERITY_TONE: Record<AlertRow["severity"], StatusTone> = {
  low: "info",
  medium: "warning",
  high: "critical",
};

const SUPPLIERS = ["mock", "cj", "spocket", "autods", "zendrop", "aliexpress"];

export const InventoryAlerts = () => {
  const [items, setItems] = useState<AlertRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [resolvedFilter, setResolvedFilter] = useState<string[]>(["false"]);

  const [openSync, setOpenSync] = useState(false);
  const [supplier, setSupplier] = useState<string>("mock");
  const [submitting, setSubmitting] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = resolvedFilter.length === 1 ? `?resolved=${resolvedFilter[0]}` : "";
      const result = await api<{ items: AlertRow[] }>("GET", `/api/inventory/alerts${qs}`);
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [resolvedFilter.join(",")]);

  const submitSync = async () => {
    setSubmitting(true);
    try {
      await api("POST", "/api/inventory/sync", { supplierCode: supplier });
      setOpenSync(false);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page
      title="Inventory Alerts"
      primaryAction={
        <Button variant="primary" onClick={() => setOpenSync(true)}>
          Run inventory sync
        </Button>
      }
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load alerts">
            {error}
          </Banner>
        ) : null}
        <Card>
          <ChoiceList
            title="Show"
            choices={[
              { label: "Open only", value: "false" },
              { label: "Resolved only", value: "true" },
              { label: "All", value: "all" },
            ]}
            selected={resolvedFilter}
            onChange={(values) =>
              setResolvedFilter(values[0] === "all" ? [] : [values[0] ?? "false"])
            }
          />
        </Card>

        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="No alerts"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>Run an inventory sync to populate alerts for mapped products.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "alert", plural: "alerts" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Severity" },
                { title: "Type" },
                { title: "Supplier / Product" },
                { title: "Message" },
                { title: "Created" },
                { title: "Resolved" },
              ]}
            >
              {items.map((row, index) => (
                <IndexTable.Row id={row.id} key={row.id} position={index}>
                  <IndexTable.Cell>
                    <StatusBadge label={row.severity} tone={SEVERITY_TONE[row.severity]} />
                  </IndexTable.Cell>
                  <IndexTable.Cell>{row.alertType}</IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.supplierCode} / {row.supplierProductId}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodySm">
                      {row.message}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{formatDate(row.createdAt)}</IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.resolvedAt ? formatDate(row.resolvedAt) : "—"}
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>

        <Modal
          open={openSync}
          title="Run inventory sync"
          onClose={() => setOpenSync(false)}
          primaryAction={{
            content: "Run sync",
            onAction: () => void submitSync(),
            loading: submitting,
          }}
          secondaryActions={[{ content: "Cancel", onAction: () => setOpenSync(false) }]}
        >
          <Modal.Section>
            <Select
              label="Supplier"
              options={SUPPLIERS.map((s) => ({ label: s, value: s }))}
              value={supplier}
              onChange={setSupplier}
            />
          </Modal.Section>
        </Modal>
      </BlockStack>
    </Page>
  );
};
