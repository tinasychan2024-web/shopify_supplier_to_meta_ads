import {
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  Divider,
  InlineGrid,
  InlineStack,
  Page,
  Spinner,
  Text,
} from "@shopify/polaris";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { StatusBadge } from "@ssa/ui";

import { api, ApiError } from "../lib/api.js";
import { formatMoneyMinor } from "../lib/format.js";

interface SupplierVariant {
  supplierVariantId: string;
  sku: string | null;
  title: string;
  baseCost: { amount: string; currency: string };
  inStock: boolean;
}

interface SupplierProduct {
  supplierCode: string;
  supplierProductId: string;
  title: string;
  description: string;
  brand: string | null;
  tags: string[];
  baseCost: { amount: string; currency: string };
  variants: SupplierVariant[];
  media: { url: string; kind: "image" | "video"; position: number }[];
  shipsToCountries: string[];
  estimatedShipDaysByCountry: Record<string, number>;
}

interface ImportResponse {
  importJobId: string;
  queueJobId: string;
  correlationId: string;
}

export const ProductReview = () => {
  const { supplierCode, productId } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState<SupplierProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [initialStatus, setInitialStatus] = useState<"DRAFT" | "ACTIVE">("DRAFT");
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!supplierCode || !productId) {
      return;
    }
    setLoading(true);
    api<SupplierProduct>("GET", `/api/suppliers/products/${supplierCode}/${productId}`)
      .then((p) => {
        if (!cancelled) {
          setProduct(p);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [supplierCode, productId]);

  const onImport = async () => {
    if (!product) {
      return;
    }
    setImporting(true);
    setError(null);
    try {
      const result = await api<ImportResponse>("POST", "/api/imports/shopify", {
        supplierCode: product.supplierCode,
        supplierProductId: product.supplierProductId,
        initialStatus,
      });
      navigate(`/imports/${result.importJobId}`);
    } catch (err) {
      setError(err instanceof ApiError ? `${err.status}: ${err.message}` : String(err));
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return (
      <Page title="Product Review">
        <Card>
          <InlineStack align="center">
            <Spinner accessibilityLabel="Loading product" />
          </InlineStack>
        </Card>
      </Page>
    );
  }

  if (error || !product) {
    return (
      <Page title="Product Review" backAction={{ content: "Back", onAction: () => navigate(-1) }}>
        <Banner tone="critical" title="Could not load product">
          {error ?? "not found"}
        </Banner>
      </Page>
    );
  }

  const shipsUS = product.shipsToCountries.includes("US");
  const days = product.estimatedShipDaysByCountry["US"];

  return (
    <Page
      title={product.title}
      subtitle={`${product.supplierCode} / ${product.supplierProductId}`}
      backAction={{ content: "Search", onAction: () => navigate("/search") }}
    >
      <BlockStack gap="400">
        <InlineGrid columns={{ xs: 1, md: ["twoThirds", "oneThird"] }} gap="400">
          <BlockStack gap="400">
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  Description
                </Text>
                <Text as="p" variant="bodyMd">
                  {product.description}
                </Text>
                {product.tags.length > 0 ? (
                  <InlineStack gap="200" wrap>
                    {product.tags.map((t) => (
                      <StatusBadge key={t} label={t} tone="info" />
                    ))}
                  </InlineStack>
                ) : null}
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  Variants
                </Text>
                {product.variants.map((v) => (
                  <Box
                    key={v.supplierVariantId}
                    paddingBlock="200"
                    borderColor="border"
                    borderBlockEndWidth="025"
                  >
                    <InlineStack align="space-between" blockAlign="center">
                      <BlockStack gap="100">
                        <Text as="span" variant="bodyMd" fontWeight="semibold">
                          {v.title}
                        </Text>
                        <Text as="span" variant="bodySm" tone="subdued">
                          {v.sku ?? "no SKU"}
                        </Text>
                      </BlockStack>
                      <InlineStack gap="200" blockAlign="center">
                        <Text as="span" variant="bodyMd">
                          {formatMoneyMinor(v.baseCost.amount, v.baseCost.currency)}
                        </Text>
                        <StatusBadge
                          label={v.inStock ? "in stock" : "out"}
                          tone={v.inStock ? "success" : "critical"}
                        />
                      </InlineStack>
                    </InlineStack>
                  </Box>
                ))}
              </BlockStack>
            </Card>

            {product.media.length > 0 ? (
              <Card>
                <BlockStack gap="300">
                  <Text as="h2" variant="headingMd">
                    Media
                  </Text>
                  <InlineStack gap="200" wrap>
                    {product.media.map((m) => (
                      <Box
                        key={m.url}
                        as="div"
                        background="bg-surface-secondary"
                        padding="100"
                        borderRadius="200"
                      >
                        <img
                          src={m.url}
                          alt=""
                          width={120}
                          height={120}
                          style={{ display: "block", objectFit: "cover" }}
                        />
                      </Box>
                    ))}
                  </InlineStack>
                </BlockStack>
              </Card>
            ) : null}
          </BlockStack>

          <BlockStack gap="400">
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  Sourcing
                </Text>
                <InlineStack align="space-between">
                  <Text as="span" tone="subdued" variant="bodyMd">
                    Base cost
                  </Text>
                  <Text as="span" variant="bodyMd" fontWeight="semibold">
                    {formatMoneyMinor(product.baseCost.amount, product.baseCost.currency)}
                  </Text>
                </InlineStack>
                <InlineStack align="space-between">
                  <Text as="span" tone="subdued" variant="bodyMd">
                    Brand
                  </Text>
                  <Text as="span" variant="bodyMd">
                    {product.brand ?? "—"}
                  </Text>
                </InlineStack>
                <InlineStack align="space-between">
                  <Text as="span" tone="subdued" variant="bodyMd">
                    Ships to US
                  </Text>
                  <StatusBadge
                    label={shipsUS ? "yes" : "no"}
                    tone={shipsUS ? "success" : "warning"}
                  />
                </InlineStack>
                <InlineStack align="space-between">
                  <Text as="span" tone="subdued" variant="bodyMd">
                    US ship days
                  </Text>
                  <Text as="span" variant="bodyMd">
                    {days ?? "—"}
                  </Text>
                </InlineStack>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  Import to Shopify
                </Text>
                <ChoiceList
                  title="Initial status"
                  selected={[initialStatus]}
                  onChange={(values) => setInitialStatus((values[0] as "DRAFT" | "ACTIVE") ?? "DRAFT")}
                  choices={[
                    {
                      label: "Draft (recommended)",
                      value: "DRAFT",
                      helpText: "Imported product is hidden until you publish.",
                    },
                    { label: "Active", value: "ACTIVE", helpText: "Live in your storefront." },
                  ]}
                />
                <Divider />
                <Button variant="primary" loading={importing} onClick={onImport}>
                  Import to Shopify
                </Button>
                <Text as="p" variant="bodySm" tone="subdued">
                  Phase 3 alpha imports run against the mock Shopify adapter — synthetic GIDs are
                  persisted and the full audit trail is recorded.
                </Text>
              </BlockStack>
            </Card>
          </BlockStack>
        </InlineGrid>
      </BlockStack>
    </Page>
  );
};
