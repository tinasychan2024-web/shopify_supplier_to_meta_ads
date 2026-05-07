import {
  Banner,
  BlockStack,
  Box,
  Card,
  InlineStack,
  Page,
  Spinner,
  Text,
} from "@shopify/polaris";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface ImportJob {
  id: string;
  supplierCode: string;
  supplierProductId: string;
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  initialStatus: "DRAFT" | "ACTIVE";
  retryCount: number;
  errorMessage: string | null;
  shopifyProductId: string | null;
  productMappingId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface JobEvent {
  id: string;
  jobType: string;
  jobId: string;
  eventName: string;
  eventPayload: unknown;
  createdAt: string;
}

const STATUS_TONE: Record<ImportJob["status"], StatusTone> = {
  queued: "info",
  processing: "attention",
  completed: "success",
  failed: "critical",
  cancelled: "warning",
};

export const ImportDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<{ job: ImportJob; events: JobEvent[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      return;
    }
    let cancelled = false;
    const tick = async () => {
      try {
        const result = await api<{ job: ImportJob; events: JobEvent[] }>(
          "GET",
          `/api/imports/${id}`,
        );
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
        }
      }
    };
    void tick();
    const t = setInterval(() => void tick(), 2000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [id]);

  if (error && !data) {
    return (
      <Page title="Import" backAction={{ content: "Back", onAction: () => navigate("/imports") }}>
        <Banner tone="critical" title="Could not load import">
          {error}
        </Banner>
      </Page>
    );
  }

  if (!data) {
    return (
      <Page title="Import">
        <Card>
          <InlineStack align="center">
            <Spinner accessibilityLabel="Loading import" />
          </InlineStack>
        </Card>
      </Page>
    );
  }

  const { job, events } = data;
  const stop = job.status === "completed" || job.status === "failed";

  return (
    <Page
      title={`Import ${job.id.slice(0, 10)}…`}
      subtitle={`${job.supplierCode} / ${job.supplierProductId}`}
      backAction={{ content: "Imports", onAction: () => navigate("/imports") }}
    >
      <BlockStack gap="400">
        {stop ? null : <Banner tone="info">Polling every 2s for live status updates.</Banner>}
        {error ? <Banner tone="warning">Refresh failed: {error}</Banner> : null}

        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Status
              </Text>
              <StatusBadge label={job.status} tone={STATUS_TONE[job.status]} />
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Initial status
              </Text>
              <Text as="span" variant="bodyMd">
                {job.initialStatus}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Retries
              </Text>
              <Text as="span" variant="bodyMd">
                {job.retryCount}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Created
              </Text>
              <Text as="span" variant="bodyMd">
                {formatDate(job.createdAt)}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Updated
              </Text>
              <Text as="span" variant="bodyMd">
                {formatDate(job.updatedAt)}
              </Text>
            </InlineStack>
            {job.errorMessage ? (
              <Banner tone="critical" title="Last error">
                {job.errorMessage}
              </Banner>
            ) : null}
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="200">
            <Text as="h2" variant="headingMd">
              Timeline
            </Text>
            {events.length === 0 ? (
              <Text as="p" tone="subdued" variant="bodyMd">
                No events yet.
              </Text>
            ) : (
              events.map((e) => (
                <Box
                  key={e.id}
                  paddingBlock="200"
                  borderColor="border"
                  borderBlockEndWidth="025"
                >
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="span" variant="bodyMd" fontWeight="semibold">
                      {e.eventName}
                    </Text>
                    <Text as="span" variant="bodySm" tone="subdued">
                      {formatDate(e.createdAt)}
                    </Text>
                  </InlineStack>
                  {e.eventPayload ? (
                    <Box paddingBlockStart="100">
                      <pre style={{ margin: 0, fontSize: 12, overflowX: "auto" }}>
                        {JSON.stringify(e.eventPayload, null, 2)}
                      </pre>
                    </Box>
                  ) : null}
                </Box>
              ))
            )}
          </BlockStack>
        </Card>
      </BlockStack>
    </Page>
  );
};
