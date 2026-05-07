import {
  Banner,
  BlockStack,
  Box,
  Button,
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

interface PublishAttempt {
  id: string;
  attemptNumber: number;
  status: "started" | "processing" | "succeeded" | "failed" | "timeout";
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

interface PublishResultDetailData {
  id: string;
  publishJobId: string;
  shopId: string;
  channel: "facebook" | "instagram";
  status: "queued" | "processing" | "published" | "failed" | "timeout";
  externalPostId: string | null;
  externalCreationId: string | null;
  containerStatus: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  rawResponse: unknown;
  createdAt: string;
  updatedAt: string;
  job: {
    id: string;
    status: "queued" | "processing" | "published" | "failed" | "timeout";
    retryCount: number;
    maxRetries: number;
    attempts: PublishAttempt[];
  };
}

const TONE: Record<PublishResultDetailData["status"], StatusTone> = {
  queued: "info",
  processing: "attention",
  published: "success",
  failed: "critical",
  timeout: "warning",
};

const ATTEMPT_TONE: Record<PublishAttempt["status"], StatusTone> = {
  started: "info",
  processing: "attention",
  succeeded: "success",
  failed: "critical",
  timeout: "warning",
};

export const PublishResultDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<PublishResultDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const refresh = async () => {
    if (!id) return;
    try {
      const result = await api<PublishResultDetailData>("GET", `/api/publish/results/${id}`);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    }
  };

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 2500);
    return () => clearInterval(t);
  }, [id]);

  const onRetry = async () => {
    if (!data) return;
    setRetrying(true);
    try {
      const jobType =
        data.channel === "facebook" ? "meta.publish.facebook" : "meta.publish.instagram";
      await api("POST", `/api/jobs/${jobType}/${data.publishJobId}/retry`);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setRetrying(false);
    }
  };

  if (!data && !error) {
    return (
      <Page title="Publish result">
        <Card>
          <InlineStack align="center">
            <Spinner accessibilityLabel="Loading" />
          </InlineStack>
        </Card>
      </Page>
    );
  }

  if (!data) {
    return (
      <Page title="Publish result" backAction={{ content: "Back", onAction: () => navigate("/publish") }}>
        <Banner tone="critical" title="Could not load result">
          {error}
        </Banner>
      </Page>
    );
  }

  const retryEligible =
    (data.job.status === "failed" || data.job.status === "timeout") &&
    data.job.retryCount < data.job.maxRetries;

  return (
    <Page
      title={`Publish result ${data.id.slice(0, 10)}…`}
      subtitle={data.channel}
      backAction={{ content: "Publish Center", onAction: () => navigate("/publish") }}
      primaryAction={
        retryEligible ? (
          <Button variant="primary" onClick={() => void onRetry()} loading={retrying}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <BlockStack gap="400">
        {error ? <Banner tone="warning">Refresh failed: {error}</Banner> : null}

        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Status
              </Text>
              <StatusBadge label={data.status} tone={TONE[data.status]} />
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                External post id
              </Text>
              <Text as="span" variant="bodyMd">
                {data.externalPostId ?? "—"}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                External creation id (IG)
              </Text>
              <Text as="span" variant="bodyMd">
                {data.externalCreationId ?? "—"}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Container status (IG)
              </Text>
              <Text as="span" variant="bodyMd">
                {data.containerStatus ?? "—"}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Retries
              </Text>
              <Text as="span" variant="bodyMd">
                {data.job.retryCount} / {data.job.maxRetries}
              </Text>
            </InlineStack>
            {data.errorMessage ? (
              <Banner tone="critical" title={data.errorCode ?? "Last error"}>
                {data.errorMessage}
              </Banner>
            ) : null}
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="200">
            <Text as="h2" variant="headingMd">
              Attempts
            </Text>
            {data.job.attempts.length === 0 ? (
              <Text as="p" tone="subdued" variant="bodyMd">
                No attempts recorded yet.
              </Text>
            ) : (
              data.job.attempts.map((a) => (
                <Box
                  key={a.id}
                  paddingBlock="200"
                  borderColor="border"
                  borderBlockEndWidth="025"
                >
                  <InlineStack align="space-between" blockAlign="center">
                    <InlineStack gap="200" blockAlign="center">
                      <Text as="span" variant="bodyMd" fontWeight="semibold">
                        #{a.attemptNumber}
                      </Text>
                      <StatusBadge label={a.status} tone={ATTEMPT_TONE[a.status]} />
                    </InlineStack>
                    <Text as="span" variant="bodySm" tone="subdued">
                      {formatDate(a.startedAt)} → {a.finishedAt ? formatDate(a.finishedAt) : "—"}
                    </Text>
                  </InlineStack>
                  {a.errorMessage ? (
                    <Box paddingBlockStart="100">
                      <Text as="p" variant="bodySm" tone="critical">
                        {a.errorCode}: {a.errorMessage}
                      </Text>
                    </Box>
                  ) : null}
                </Box>
              ))
            )}
          </BlockStack>
        </Card>

        {data.rawResponse ? (
          <Card>
            <BlockStack gap="200">
              <Text as="h2" variant="headingMd">
                Latest response
              </Text>
              <pre style={{ margin: 0, fontSize: 12, overflowX: "auto" }}>
                {JSON.stringify(data.rawResponse, null, 2)}
              </pre>
            </BlockStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
};
