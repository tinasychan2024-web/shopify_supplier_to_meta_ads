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

interface AdAttempt {
  id: string;
  attemptNumber: number;
  status: "started" | "processing" | "succeeded" | "failed" | "timeout";
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

interface AdResult {
  id: string;
  status: "paused" | "created" | "failed" | "partial";
  campaignId: string | null;
  adSetId: string | null;
  adCreativeId: string | null;
  adId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

interface AdJobDetailData {
  id: string;
  shopId: string;
  productMappingId: string;
  adTemplateId: string;
  status: "queued" | "processing" | "paused" | "created" | "failed" | "timeout";
  retryCount: number;
  maxRetries: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  template: { id: string; name: string; objective: string };
  attempts: AdAttempt[];
  results: AdResult[];
}

const TONE: Record<AdJobDetailData["status"], StatusTone> = {
  queued: "info",
  processing: "attention",
  paused: "success",
  created: "success",
  failed: "critical",
  timeout: "warning",
};

const ATTEMPT_TONE: Record<AdAttempt["status"], StatusTone> = {
  started: "info",
  processing: "attention",
  succeeded: "success",
  failed: "critical",
  timeout: "warning",
};

const RESULT_TONE: Record<AdResult["status"], StatusTone> = {
  paused: "success",
  created: "success",
  failed: "critical",
  partial: "warning",
};

export const AdJobDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<AdJobDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!id) return;
    try {
      const result = await api<AdJobDetailData>("GET", `/api/ads/meta/jobs/${id}`);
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

  if (!data && !error) {
    return (
      <Page title="Ad job">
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
      <Page title="Ad job" backAction={{ content: "Back", onAction: () => navigate("/ads") }}>
        <Banner tone="critical" title="Could not load ad job">
          {error}
        </Banner>
      </Page>
    );
  }

  const latest = data.results[0];

  return (
    <Page
      title={`Ad job ${data.id.slice(0, 10)}…`}
      subtitle={data.template?.name}
      backAction={{ content: "Ads Center", onAction: () => navigate("/ads") }}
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
                Template / objective
              </Text>
              <Text as="span" variant="bodyMd">
                {data.template?.name} / {data.template?.objective}
              </Text>
            </InlineStack>
            <InlineStack align="space-between">
              <Text as="span" tone="subdued" variant="bodyMd">
                Retries
              </Text>
              <Text as="span" variant="bodyMd">
                {data.retryCount} / {data.maxRetries}
              </Text>
            </InlineStack>
            {data.errorMessage ? (
              <Banner tone="critical" title="Last error">
                {data.errorMessage}
              </Banner>
            ) : null}
          </BlockStack>
        </Card>

        {latest ? (
          <Card>
            <BlockStack gap="300">
              <InlineStack gap="200" blockAlign="center">
                <Text as="h2" variant="headingMd">
                  Latest result
                </Text>
                <StatusBadge label={latest.status} tone={RESULT_TONE[latest.status]} />
              </InlineStack>
              <Box paddingBlockStart="100">
                <BlockStack gap="100">
                  <InlineStack align="space-between">
                    <Text as="span" tone="subdued" variant="bodySm">
                      Campaign
                    </Text>
                    <Text as="span" variant="bodySm">
                      {latest.campaignId ?? "—"}
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between">
                    <Text as="span" tone="subdued" variant="bodySm">
                      Ad set
                    </Text>
                    <Text as="span" variant="bodySm">
                      {latest.adSetId ?? "—"}
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between">
                    <Text as="span" tone="subdued" variant="bodySm">
                      Creative
                    </Text>
                    <Text as="span" variant="bodySm">
                      {latest.adCreativeId ?? "—"}
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between">
                    <Text as="span" tone="subdued" variant="bodySm">
                      Ad
                    </Text>
                    <Text as="span" variant="bodySm">
                      {latest.adId ?? "—"}
                    </Text>
                  </InlineStack>
                </BlockStack>
              </Box>
              {latest.errorMessage ? (
                <Banner tone="critical" title={latest.errorCode ?? "error"}>
                  {latest.errorMessage}
                </Banner>
              ) : null}
            </BlockStack>
          </Card>
        ) : null}

        <Card>
          <BlockStack gap="200">
            <Text as="h2" variant="headingMd">
              Attempts
            </Text>
            {data.attempts.length === 0 ? (
              <Text as="p" tone="subdued" variant="bodyMd">
                No attempts yet — waiting for approval before the worker runs.
              </Text>
            ) : (
              data.attempts.map((a) => (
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
      </BlockStack>
    </Page>
  );
};
