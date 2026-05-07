import {
  Banner,
  BlockStack,
  Button,
  Card,
  EmptyState,
  IndexTable,
  Modal,
  Page,
  Select,
  Text,
} from "@shopify/polaris";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface AdJobRow {
  id: string;
  status: "queued" | "processing" | "paused" | "created" | "failed" | "timeout";
  retryCount: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  productMappingId: string;
  adTemplateId: string;
  results: Array<{
    id: string;
    status: "paused" | "created" | "failed" | "partial";
    campaignId: string | null;
    adId: string | null;
  }>;
}

interface ImportRow {
  id: string;
  status: string;
  productMappingId: string | null;
  supplierCode: string;
  supplierProductId: string;
}

interface AdTemplateRow {
  id: string;
  name: string;
  isActive: boolean;
}

const TONE: Record<AdJobRow["status"], StatusTone> = {
  queued: "info",
  processing: "attention",
  paused: "success",
  created: "success",
  failed: "critical",
  timeout: "warning",
};

interface MappingChoice {
  id: string;
  supplierCode: string;
  supplierProductId: string;
}

export const AdsCenter = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<AdJobRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [openCreate, setOpenCreate] = useState(false);
  const [mappings, setMappings] = useState<MappingChoice[]>([]);
  const [templates, setTemplates] = useState<AdTemplateRow[]>([]);
  const [selMapping, setSelMapping] = useState("");
  const [selTemplate, setSelTemplate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: AdJobRow[] }>("GET", "/api/ads/meta/jobs");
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

  const openModal = async () => {
    setOpenCreate(true);
    try {
      const [importsRes, tplRes] = await Promise.all([
        api<{ items: ImportRow[] }>("GET", "/api/imports?limit=200"),
        api<{ items: AdTemplateRow[] }>("GET", "/api/ads/meta/templates"),
      ]);
      const mapped: MappingChoice[] = importsRes.items
        .filter((j) => j.status === "completed" && j.productMappingId !== null)
        .map((j) => ({
          id: j.productMappingId as string,
          supplierCode: j.supplierCode,
          supplierProductId: j.supplierProductId,
        }));
      setMappings(mapped);
      setTemplates(tplRes.items.filter((t) => t.isActive));
      if (mapped.length > 0 && !selMapping) setSelMapping(mapped[0]!.id);
      if (tplRes.items[0] && !selTemplate) setSelTemplate(tplRes.items[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    }
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      await api("POST", "/api/ads/meta/create", {
        productMappingId: selMapping,
        adTemplateId: selTemplate,
      });
      setOpenCreate(false);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page
      title="Ads Center"
      primaryAction={
        <Button variant="primary" onClick={() => void openModal()}>
          New ad
        </Button>
      }
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        <Banner tone="info">
          Every ad created here defaults to <code>PAUSED</code>. Activation lives in the Meta UI
          after operator approval — the worker never flips status to active.
        </Banner>

        {error ? (
          <Banner tone="critical" title="Could not load ad jobs">
            {error}
          </Banner>
        ) : null}

        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="No ad jobs"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>Click &ldquo;New ad&rdquo; to submit a paused ad. It will sit in the approval queue until you approve.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "ad job", plural: "ad jobs" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Status" },
                { title: "Created" },
                { title: "Hierarchy" },
                { title: "Retries" },
                { title: "Error" },
              ]}
            >
              {items.map((row, index) => {
                const latest = row.results[0];
                return (
                  <IndexTable.Row
                    id={row.id}
                    key={row.id}
                    position={index}
                    onClick={() => navigate(`/ads/${row.id}`)}
                  >
                    <IndexTable.Cell>
                      <StatusBadge label={row.status} tone={TONE[row.status]} />
                    </IndexTable.Cell>
                    <IndexTable.Cell>{formatDate(row.createdAt)}</IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodySm">
                        {latest
                          ? `${latest.campaignId ? "C" : "·"}${latest.adId ? "→A" : ""}`
                          : "—"}
                      </Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>{row.retryCount}</IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodySm" tone="critical">
                        {row.errorMessage ?? ""}
                      </Text>
                    </IndexTable.Cell>
                  </IndexTable.Row>
                );
              })}
            </IndexTable>
          )}
        </Card>

        <Modal
          open={openCreate}
          title="New ad job"
          onClose={() => setOpenCreate(false)}
          primaryAction={{
            content: "Submit (will require approval)",
            onAction: () => void submit(),
            disabled: !selMapping || !selTemplate,
            loading: submitting,
          }}
          secondaryActions={[{ content: "Cancel", onAction: () => setOpenCreate(false) }]}
        >
          <Modal.Section>
            <BlockStack gap="300">
              <Select
                label="Imported product"
                options={mappings.map((m) => ({
                  label: `${m.supplierCode} / ${m.supplierProductId}`,
                  value: m.id,
                }))}
                value={selMapping}
                onChange={setSelMapping}
              />
              <Select
                label="Ad template"
                options={templates.map((t) => ({ label: t.name, value: t.id }))}
                value={selTemplate}
                onChange={setSelTemplate}
              />
              <Banner tone="warning">
                Submission creates a paused ad job and a pending approval request. The Marketing
                API is only called after you approve. No ad spend is incurred at submission.
              </Banner>
            </BlockStack>
          </Modal.Section>
        </Modal>
      </BlockStack>
    </Page>
  );
};
