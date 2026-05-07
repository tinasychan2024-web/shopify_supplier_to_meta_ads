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
  TextField,
} from "@shopify/polaris";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface PublishResultRow {
  id: string;
  publishJobId: string;
  channel: "facebook" | "instagram";
  status: "queued" | "processing" | "published" | "failed" | "timeout";
  externalPostId: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ImportRow {
  id: string;
  status: string;
  productMappingId: string | null;
  supplierCode: string;
  supplierProductId: string;
}

interface MappingChoice {
  id: string;
  supplierCode: string;
  supplierProductId: string;
}

const TONE: Record<PublishResultRow["status"], StatusTone> = {
  queued: "info",
  processing: "attention",
  published: "success",
  failed: "critical",
  timeout: "warning",
};

export const PublishCenter = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<PublishResultRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [channelFilter, setChannelFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  const [openModal, setOpenModal] = useState(false);
  const [mappings, setMappings] = useState<MappingChoice[]>([]);
  const [selectedMappingId, setSelectedMappingId] = useState<string>("");
  const [submittingChannel, setSubmittingChannel] = useState<"facebook" | "instagram">("facebook");
  const [captionOverride, setCaptionOverride] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: PublishResultRow[] }>("GET", "/api/publish/results");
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

  const openSubmit = async () => {
    setOpenModal(true);
    try {
      const list = await api<{ items: ImportRow[] }>("GET", "/api/imports?limit=200");
      const mapped: MappingChoice[] = list.items
        .filter((j) => j.status === "completed" && j.productMappingId !== null)
        .map((j) => ({
          id: j.productMappingId as string,
          supplierCode: j.supplierCode,
          supplierProductId: j.supplierProductId,
        }));
      setMappings(mapped);
      if (mapped.length > 0 && !selectedMappingId) {
        setSelectedMappingId(mapped[0]!.id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    }
  };

  const submit = async () => {
    if (!selectedMappingId) {
      return;
    }
    setSubmitting(true);
    try {
      const path =
        submittingChannel === "facebook" ? "/api/publish/facebook" : "/api/publish/instagram";
      await api("POST", path, {
        productMappingId: selectedMappingId,
        ...(captionOverride.trim().length > 0 ? { caption: captionOverride.trim() } : {}),
      });
      setOpenModal(false);
      setCaptionOverride("");
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = items.filter(
    (i) =>
      (channelFilter.length === 0 || channelFilter.includes(i.channel)) &&
      (statusFilter.length === 0 || statusFilter.includes(i.status)),
  );

  return (
    <Page
      title="Publish Center"
      primaryAction={
        <Button variant="primary" onClick={() => void openSubmit()}>
          New publish
        </Button>
      }
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load results">
            {error}
          </Banner>
        ) : null}
        <Card>
          <BlockStack gap="200">
            <ChoiceList
              allowMultiple
              title="Channel"
              choices={[
                { label: "Facebook", value: "facebook" },
                { label: "Instagram", value: "instagram" },
              ]}
              selected={channelFilter}
              onChange={setChannelFilter}
            />
            <ChoiceList
              allowMultiple
              title="Status"
              choices={[
                { label: "Queued", value: "queued" },
                { label: "Processing", value: "processing" },
                { label: "Published", value: "published" },
                { label: "Failed", value: "failed" },
                { label: "Timeout", value: "timeout" },
              ]}
              selected={statusFilter}
              onChange={setStatusFilter}
            />
          </BlockStack>
        </Card>

        <Card>
          {filtered.length === 0 ? (
            <EmptyState
              heading="No publish results"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>
                Click &ldquo;New publish&rdquo; to send a mapped product to Facebook or Instagram.
              </p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "result", plural: "results" }}
              itemCount={filtered.length}
              selectable={false}
              headings={[
                { title: "Status" },
                { title: "Channel" },
                { title: "External post" },
                { title: "Updated" },
              ]}
            >
              {filtered.map((row, index) => (
                <IndexTable.Row
                  id={row.id}
                  key={row.id}
                  position={index}
                  onClick={() => navigate(`/publish/${row.id}`)}
                >
                  <IndexTable.Cell>
                    <StatusBadge label={row.status} tone={TONE[row.status]} />
                  </IndexTable.Cell>
                  <IndexTable.Cell>{row.channel}</IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodySm">
                      {row.externalPostId ?? row.errorMessage ?? "—"}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{formatDate(row.updatedAt)}</IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>

        <Modal
          open={openModal}
          title="New publish"
          onClose={() => setOpenModal(false)}
          primaryAction={{
            content: "Submit",
            onAction: () => void submit(),
            disabled: !selectedMappingId,
            loading: submitting,
          }}
          secondaryActions={[{ content: "Cancel", onAction: () => setOpenModal(false) }]}
        >
          <Modal.Section>
            <BlockStack gap="300">
              <Select
                label="Channel"
                options={[
                  { label: "Facebook", value: "facebook" },
                  { label: "Instagram", value: "instagram" },
                ]}
                value={submittingChannel}
                onChange={(v) => setSubmittingChannel(v as "facebook" | "instagram")}
              />
              <Select
                label="Imported product"
                options={mappings.map((m) => ({
                  label: `${m.supplierCode} / ${m.supplierProductId}`,
                  value: m.id,
                }))}
                value={selectedMappingId}
                onChange={setSelectedMappingId}
              />
              <TextField
                label="Caption override (optional)"
                multiline={3}
                autoComplete="off"
                value={captionOverride}
                onChange={setCaptionOverride}
                helpText="Leave blank to auto-generate from the product."
              />
            </BlockStack>
          </Modal.Section>
        </Modal>
      </BlockStack>
    </Page>
  );
};
