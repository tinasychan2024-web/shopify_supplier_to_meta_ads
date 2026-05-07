import { BlockStack, Card, EmptyState, Page, Text } from "@shopify/polaris";

export interface PlaceholderProps {
  title: string;
  subtitle?: string;
  message: string;
  phase: 2 | 3 | 4 | 5;
}

export const Placeholder = ({ title, subtitle, message, phase }: PlaceholderProps) => (
  <Page title={title} subtitle={subtitle ?? `Phase ${phase} scaffold`}>
    <BlockStack gap="400">
      <Card>
        <EmptyState
          heading={`Coming in Phase ${phase}`}
          image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
        >
          <Text as="p" variant="bodyMd">
            {message}
          </Text>
        </EmptyState>
      </Card>
    </BlockStack>
  </Page>
);
