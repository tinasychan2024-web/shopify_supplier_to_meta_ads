import {
  Banner,
  BlockStack,
  Button,
  Card,
  EmptyState,
  IndexTable,
  InlineStack,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { StatusBadge } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatMoneyMinor } from "../lib/format.js";

interface SupplierProductHit {
  supplierCode: string;
  supplierProductId: string;
  title: string;
  description: string;
  baseCost: { amount: string; currency: string };
  shipsToCountries: string[];
  estimatedShipDaysByCountry: Record<string, number>;
  media: { url: string; kind: string }[];
}

interface SearchResponse {
  items: SupplierProductHit[];
}

export const SupplierSearch = () => {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [items, setItems] = useState<SupplierProductHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSearch = async () => {
    if (text.trim().length === 0) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api<SearchResponse>("POST", "/api/suppliers/search", {
        text,
        page: 1,
        pageSize: 20,
      });
      setItems(result.items);
    } catch (err) {
      const message = err instanceof ApiError ? `${err.status}: ${err.message}` : String(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page title="Supplier Search">
      <BlockStack gap="400">
        {error ? (
          <Banner tone="critical" title="Search failed">
            {error}
          </Banner>
        ) : null}

        <Card>
          <BlockStack gap="300">
            <TextField
              label="Search query"
              autoComplete="off"
              value={text}
              onChange={setText}
              placeholder='e.g. "lamp", "hydration pack", "cold brew"'
              connectedRight={
                <Button
                  variant="primary"
                  onClick={onSearch}
                  loading={loading}
                  disabled={!text.trim()}
                >
                  Search
                </Button>
              }
            />
            <Text as="p" variant="bodySm" tone="subdued">
              Phase 3 searches the mock supplier connector. Real connectors land per-supplier in
              later phases.
            </Text>
          </BlockStack>
        </Card>

        <Card>
          {items.length === 0 ? (
            <EmptyState
              heading={loading ? "Searching..." : "No results yet"}
              image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
            >
              <p>
                Try searching for &ldquo;lamp&rdquo;, &ldquo;hydration&rdquo;, or &ldquo;cold
                brew&rdquo;.
              </p>
            </EmptyState>
          ) : (
            <IndexTable
              resourceName={{ singular: "product", plural: "products" }}
              itemCount={items.length}
              selectable={false}
              headings={[
                { title: "Title" },
                { title: "Supplier" },
                { title: "Base cost" },
                { title: "Ship days (US)" },
                { title: "Media" },
                { title: "Status" },
              ]}
            >
              {items.map((hit, index) => {
                const shipsUS = hit.shipsToCountries.includes("US");
                const days = hit.estimatedShipDaysByCountry["US"];
                const id = `${hit.supplierCode}-${hit.supplierProductId}`;
                return (
                  <IndexTable.Row
                    id={id}
                    key={id}
                    position={index}
                    onClick={() =>
                      navigate(`/products/${hit.supplierCode}/${hit.supplierProductId}`)
                    }
                  >
                    <IndexTable.Cell>
                      <InlineStack gap="200" blockAlign="center">
                        <Text as="span" variant="bodyMd" fontWeight="semibold">
                          {hit.title}
                        </Text>
                      </InlineStack>
                    </IndexTable.Cell>
                    <IndexTable.Cell>{hit.supplierCode}</IndexTable.Cell>
                    <IndexTable.Cell>
                      {formatMoneyMinor(hit.baseCost.amount, hit.baseCost.currency)}
                    </IndexTable.Cell>
                    <IndexTable.Cell>{days ?? "—"}</IndexTable.Cell>
                    <IndexTable.Cell>{hit.media.length}</IndexTable.Cell>
                    <IndexTable.Cell>
                      <StatusBadge
                        label={shipsUS ? "ships to US" : "no US shipping"}
                        tone={shipsUS ? "success" : "warning"}
                      />
                    </IndexTable.Cell>
                  </IndexTable.Row>
                );
              })}
            </IndexTable>
          )}
        </Card>
      </BlockStack>
    </Page>
  );
};
