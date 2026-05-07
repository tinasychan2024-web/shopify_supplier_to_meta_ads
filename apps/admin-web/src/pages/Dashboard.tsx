import { BlockStack, Card, InlineGrid, Page, Text } from "@shopify/polaris";

import { StatusBadge } from "@ssa/ui";

const Stat = ({ label, value, tone }: { label: string; value: string; tone?: "success" | "info" }) => (
  <Card>
    <BlockStack gap="200">
      <Text as="p" variant="bodySm" tone="subdued">
        {label}
      </Text>
      <Text as="p" variant="headingLg">
        {value}
      </Text>
      <StatusBadge label="live in Phase 3+" tone={tone ?? "info"} />
    </BlockStack>
  </Card>
);

export const Dashboard = () => (
  <Page title="Dashboard" subtitle="Phase 2 scaffold — values are placeholders">
    <BlockStack gap="400">
      <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
        <Stat label="Suppliers connected" value="0 of 5" />
        <Stat label="Products imported (7d)" value="—" />
        <Stat label="Posts published (7d)" value="—" />
        <Stat label="Ads created (7d)" value="—" />
      </InlineGrid>
      <Card>
        <BlockStack gap="200">
          <Text as="h2" variant="headingMd">
            Welcome to the alpha shell
          </Text>
          <Text as="p" variant="bodyMd">
            The navigation matches the planned merchant journey: search suppliers, import to
            Shopify, publish to Facebook/Instagram, then create paused-by-default Meta ads.
            Functionality lands phase by phase.
          </Text>
        </BlockStack>
      </Card>
    </BlockStack>
  </Page>
);
