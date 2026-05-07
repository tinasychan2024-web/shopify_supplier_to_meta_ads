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

interface JobEventRow {
  id: string;
  jobType: string;
  jobId: string;
  eventName: string;
  eventPayload: unknown;
  createdAt: string;
}

export const JobTimeline = () => {
  const [items, setItems] = useState<JobEventRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: JobEventRow[] }>("GET", "/api/jobs/recent?limit=200");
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
      title="Job Timeline"
      subtitle="Latest job events across imports, publishing, and ads"
      primaryAction={
        <Button onClick={() => void refresh()} loading={loading}>
          Refresh
        </Button>
      }
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load events">
            {error}
          </Banner>
        ) : null}
        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="No events yet"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>Trigger an import to see the worker emit events.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "event", plural: "events" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Time" },
                { title: "Job type" },
                { title: "Job id" },
                { title: "Event" },
              ]}
            >
              {items.map((row, index) => (
                <IndexTable.Row id={row.id} key={row.id} position={index}>
                  <IndexTable.Cell>{formatDate(row.createdAt)}</IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodySm" fontWeight="semibold">
                      {row.jobType}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{row.jobId.slice(0, 12)}…</IndexTable.Cell>
                  <IndexTable.Cell>{row.eventName}</IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>
      </BlockStack>
    </Page>
  );
};
