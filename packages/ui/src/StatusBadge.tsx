import { Badge } from "@shopify/polaris";

export type StatusTone = "info" | "success" | "warning" | "critical" | "attention" | "new";

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
}

export const StatusBadge = ({ label, tone = "info" }: StatusBadgeProps) => (
  <Badge tone={tone}>{label}</Badge>
);
