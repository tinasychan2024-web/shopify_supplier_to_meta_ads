import {
  Banner,
  BlockStack,
  Button,
  Card,
  ChoiceList,
  EmptyState,
  IndexTable,
  InlineStack,
  Modal,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { StatusBadge, type StatusTone } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

interface ApprovalRow {
  id: string;
  entityType: "ad_job" | "ad_template" | "publish_job";
  entityId: string;
  status: "pending" | "approved" | "rejected";
  requestedByUserId: string;
  approvedByUserId: string | null;
  rejectedByUserId: string | null;
  reason: string | null;
  createdAt: string;
  decidedAt: string | null;
}

const TONE: Record<ApprovalRow["status"], StatusTone> = {
  pending: "info",
  approved: "success",
  rejected: "critical",
};

export const ApprovalQueue = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<ApprovalRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string[]>(["pending"]);

  const [decideOpen, setDecideOpen] = useState(false);
  const [decideKind, setDecideKind] = useState<"approve" | "reject">("approve");
  const [decideTarget, setDecideTarget] = useState<ApprovalRow | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter[0] && statusFilter[0] !== "all" ? `?status=${statusFilter[0]}` : "";
      const result = await api<{ items: ApprovalRow[] }>("GET", `/api/approvals${qs}`);
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [statusFilter.join(",")]);

  const open = (kind: "approve" | "reject", target: ApprovalRow) => {
    setDecideKind(kind);
    setDecideTarget(target);
    setReason("");
    setDecideOpen(true);
  };

  const submit = async () => {
    if (!decideTarget) return;
    setSubmitting(true);
    try {
      await api(
        "POST",
        `/api/approvals/${decideTarget.id}/${decideKind === "approve" ? "approve" : "reject"}`,
        reason.trim() ? { reason: reason.trim() } : {},
      );
      setDecideOpen(false);
      setDecideTarget(null);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page
      title="Approval Queue"
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        <Banner tone="info">
          Approving an ad-job request enqueues the Marketing API hierarchy creation. Rejecting
          leaves the ad job in the queued state with the reason recorded in the audit log.
        </Banner>
        {error ? (
          <Banner tone="critical" title="Could not load approvals">
            {error}
          </Banner>
        ) : null}
        <Card>
          <ChoiceList
            title="Status"
            choices={[
              { label: "Pending", value: "pending" },
              { label: "Approved", value: "approved" },
              { label: "Rejected", value: "rejected" },
              { label: "All", value: "all" },
            ]}
            selected={statusFilter}
            onChange={(v) => setStatusFilter([v[0] ?? "pending"])}
          />
        </Card>
        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="Nothing to approve"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>Submit a new ad in the Ads Center to populate the queue.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "request", plural: "requests" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Status" },
                { title: "Entity" },
                { title: "Requested by" },
                { title: "Created" },
                { title: "Decided" },
                { title: "" },
              ]}
            >
              {items.map((row, index) => (
                <IndexTable.Row id={row.id} key={row.id} position={index}>
                  <IndexTable.Cell>
                    <StatusBadge label={row.status} tone={TONE[row.status]} />
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <InlineStack gap="100" blockAlign="center">
                      <Text as="span" variant="bodySm" fontWeight="semibold">
                        {row.entityType}
                      </Text>
                      <Button
                        variant="plain"
                        onClick={() =>
                          row.entityType === "ad_job"
                            ? navigate(`/ads/${row.entityId}`)
                            : undefined
                        }
                      >
                        {row.entityId.slice(0, 12)}…
                      </Button>
                    </InlineStack>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{row.requestedByUserId}</IndexTable.Cell>
                  <IndexTable.Cell>{formatDate(row.createdAt)}</IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.decidedAt ? formatDate(row.decidedAt) : "—"}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {row.status === "pending" ? (
                      <InlineStack gap="100">
                        <Button
                          variant="primary"
                          tone="success"
                          onClick={() => open("approve", row)}
                        >
                          Approve
                        </Button>
                        <Button tone="critical" onClick={() => open("reject", row)}>
                          Reject
                        </Button>
                      </InlineStack>
                    ) : null}
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>

        <Modal
          open={decideOpen}
          title={decideKind === "approve" ? "Approve request" : "Reject request"}
          onClose={() => setDecideOpen(false)}
          primaryAction={{
            content: decideKind === "approve" ? "Approve" : "Reject",
            onAction: () => void submit(),
            loading: submitting,
          }}
          secondaryActions={[{ content: "Cancel", onAction: () => setDecideOpen(false) }]}
        >
          <Modal.Section>
            <BlockStack gap="200">
              {decideKind === "approve" ? (
                <Banner tone="warning">
                  Approving this ad-job request will enqueue the Marketing API hierarchy creation
                  immediately. The created ad will still be PAUSED — activation happens elsewhere.
                </Banner>
              ) : (
                <Banner tone="info">
                  Rejecting records the reason in the audit log. The ad job stays queued; a new
                  approval can be requested later.
                </Banner>
              )}
              <TextField
                label="Reason (optional)"
                autoComplete="off"
                multiline={3}
                value={reason}
                onChange={setReason}
              />
            </BlockStack>
          </Modal.Section>
        </Modal>
      </BlockStack>
    </Page>
  );
};
