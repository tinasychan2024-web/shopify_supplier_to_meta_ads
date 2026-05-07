import {
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  EmptyState,
  IndexTable,
  InlineStack,
  Modal,
  Page,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { StatusBadge } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatMoneyMinor } from "../lib/format.js";

interface AdTemplateRow {
  id: string;
  name: string;
  description: string;
  objective: string;
  targetCountry: string;
  dailyBudgetMinor: string;
  currency: string;
  defaultStatus: string;
  isActive: boolean;
}

const OBJECTIVES = [
  { label: "Sales", value: "OUTCOME_SALES" },
  { label: "Traffic", value: "OUTCOME_TRAFFIC" },
  { label: "Awareness", value: "OUTCOME_AWARENESS" },
  { label: "Engagement", value: "OUTCOME_ENGAGEMENT" },
  { label: "Leads", value: "OUTCOME_LEADS" },
];

interface DraftTemplate {
  name: string;
  description: string;
  objective: string;
  targetCountry: string;
  dailyBudgetMajor: string;
  currency: string;
}

const blankDraft = (): DraftTemplate => ({
  name: "",
  description: "",
  objective: "OUTCOME_SALES",
  targetCountry: "US",
  dailyBudgetMajor: "10",
  currency: "USD",
});

export const AdTemplates = () => {
  const [items, setItems] = useState<AdTemplateRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [draft, setDraft] = useState<DraftTemplate>(blankDraft());
  const [submitting, setSubmitting] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ items: AdTemplateRow[] }>("GET", "/api/ads/meta/templates");
      setItems(result.items);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const create = async () => {
    setSubmitting(true);
    try {
      const dailyBudgetMinor = String(BigInt(Math.round(Number(draft.dailyBudgetMajor) * 100)));
      await api("POST", "/api/ads/meta/templates", {
        name: draft.name,
        description: draft.description,
        objective: draft.objective,
        targetCountry: draft.targetCountry,
        dailyBudgetMinor,
        currency: draft.currency,
        defaultStatus: "PAUSED",
        placements: ["AUTOMATIC"],
        targeting: {},
        creativeRules: {},
        isActive: true,
      });
      setOpenCreate(false);
      setDraft(blankDraft());
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api("DELETE", `/api/ads/meta/templates/${id}`);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    }
  };

  return (
    <Page
      title="Ad Templates"
      primaryAction={
        <Button variant="primary" onClick={() => setOpenCreate(true)}>
          New template
        </Button>
      }
      secondaryActions={[{ content: "Refresh", onAction: () => void refresh(), loading }]}
    >
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Could not load templates">
            {error}
          </Banner>
        ) : null}
        <Card>
          <Box padding="200">
            <Text as="p" variant="bodySm" tone="subdued">
              All templates default to <code>PAUSED</code>. The API rejects any other default
              status, even for updates.
            </Text>
          </Box>
        </Card>
        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading="No templates yet"
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              action={{ content: "Create one", onAction: () => setOpenCreate(true) }}
            >
              <p>Create a reusable ad template before submitting an ad job.</p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "template", plural: "templates" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Name" },
                { title: "Objective" },
                { title: "Country" },
                { title: "Daily budget" },
                { title: "Default status" },
                { title: "Active" },
                { title: "" },
              ]}
            >
              {items.map((row, index) => (
                <IndexTable.Row id={row.id} key={row.id} position={index}>
                  <IndexTable.Cell>
                    <InlineStack gap="200" blockAlign="center">
                      <Text as="span" variant="bodyMd" fontWeight="semibold">
                        {row.name}
                      </Text>
                    </InlineStack>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{row.objective}</IndexTable.Cell>
                  <IndexTable.Cell>{row.targetCountry}</IndexTable.Cell>
                  <IndexTable.Cell>
                    {formatMoneyMinor(row.dailyBudgetMinor, row.currency)}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <StatusBadge label={row.defaultStatus} tone="info" />
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <StatusBadge
                      label={row.isActive ? "active" : "inactive"}
                      tone={row.isActive ? "success" : "warning"}
                    />
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Button tone="critical" onClick={() => void remove(row.id)} variant="plain">
                      Delete
                    </Button>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
        </Card>

        <Modal
          open={openCreate}
          title="New ad template"
          onClose={() => setOpenCreate(false)}
          primaryAction={{
            content: "Create",
            onAction: () => void create(),
            disabled: !draft.name.trim(),
            loading: submitting,
          }}
          secondaryActions={[{ content: "Cancel", onAction: () => setOpenCreate(false) }]}
        >
          <Modal.Section>
            <BlockStack gap="300">
              <TextField
                label="Name"
                autoComplete="off"
                value={draft.name}
                onChange={(v) => setDraft({ ...draft, name: v })}
              />
              <TextField
                label="Description"
                autoComplete="off"
                multiline={2}
                value={draft.description}
                onChange={(v) => setDraft({ ...draft, description: v })}
              />
              <Select
                label="Objective"
                options={OBJECTIVES}
                value={draft.objective}
                onChange={(v) => setDraft({ ...draft, objective: v })}
              />
              <TextField
                label="Target country (ISO 3166-1 alpha-2)"
                autoComplete="off"
                maxLength={2}
                value={draft.targetCountry}
                onChange={(v) => setDraft({ ...draft, targetCountry: v.toUpperCase() })}
              />
              <TextField
                label="Daily budget (major units)"
                type="number"
                autoComplete="off"
                value={draft.dailyBudgetMajor}
                onChange={(v) => setDraft({ ...draft, dailyBudgetMajor: v })}
                helpText="Stored as bigint minor units. e.g. 10 → 1000."
              />
              <Select
                label="Currency"
                options={["USD", "EUR", "GBP", "CAD", "AUD"].map((c) => ({ label: c, value: c }))}
                value={draft.currency}
                onChange={(v) => setDraft({ ...draft, currency: v })}
              />
              <Banner tone="info">
                Default status is locked to <code>PAUSED</code>. Activation happens via approval +
                external Meta UI; never automatic.
              </Banner>
            </BlockStack>
          </Modal.Section>
        </Modal>
      </BlockStack>
    </Page>
  );
};
