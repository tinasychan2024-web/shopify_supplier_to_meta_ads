import { AD_DEFAULT_STATUS, type AdEffectiveStatus, type AdObjective } from "@ssa/domain";
import { type MetaGraphClient } from "@ssa/meta-graph";
import { z } from "zod";

export const PausedStatus = z.literal("PAUSED");

export const CreateAdJobInput = z.object({
  adAccountId: z.string().min(1),
  pageId: z.string().min(1),
  templateId: z.string().min(1),
  productMappingId: z.string().min(1),
  campaign: z.object({
    name: z.string().min(1),
    objective: z.string(),
  }),
  adSet: z.object({
    name: z.string().min(1),
    dailyBudgetMinor: z.bigint().positive(),
    targeting: z.unknown(),
  }),
  creative: z.object({
    title: z.string(),
    body: z.string(),
    imageUrl: z.string().url(),
    destinationUrl: z.string().url(),
    callToAction: z.string(),
  }),
});
export type CreateAdJobInput = z.infer<typeof CreateAdJobInput>;

export interface CreatedAdHierarchy {
  campaignId: string | null;
  adSetId: string | null;
  adCreativeId: string | null;
  adId: string | null;
}

export type CreateAdJobOutcome =
  | {
      status: "paused";
      hierarchy: CreatedAdHierarchy;
      effectiveStatus: AdEffectiveStatus;
      mode: "live" | "dev";
      rawResponse: unknown;
    }
  | {
      status: "partial";
      hierarchy: CreatedAdHierarchy;
      mode: "live" | "dev";
      errorCode: string;
      errorMessage: string;
      rawResponse: unknown;
    }
  | {
      status: "failed";
      hierarchy: CreatedAdHierarchy;
      mode: "live" | "dev";
      errorCode: string;
      errorMessage: string;
      rawResponse: unknown;
    };

export interface MetaAdsAdapter {
  readonly mode: "live" | "dev";
  createPausedAd(input: CreateAdJobInput): Promise<CreateAdJobOutcome>;
}

const emptyHierarchy = (): CreatedAdHierarchy => ({
  campaignId: null,
  adSetId: null,
  adCreativeId: null,
  adId: null,
});

// Dev-mode adapter — synthesises hierarchy IDs deterministically. Used when
// no Marketing API token is configured. PAUSED is asserted by construction.
export class DevModeMetaAdsAdapter implements MetaAdsAdapter {
  readonly mode = "dev" as const;

  async createPausedAd(input: CreateAdJobInput): Promise<CreateAdJobOutcome> {
    CreateAdJobInput.parse(input);
    const seed = `${input.adAccountId}-${input.templateId}-${input.productMappingId}-${Date.now()}`;
    return {
      status: "paused",
      hierarchy: {
        campaignId: `DEV-CAMPAIGN-${seed}`,
        adSetId: `DEV-ADSET-${seed}`,
        adCreativeId: `DEV-CREATIVE-${seed}`,
        adId: `DEV-AD-${seed}`,
      },
      effectiveStatus: AD_DEFAULT_STATUS,
      mode: "dev",
      rawResponse: { devMode: true, templateId: input.templateId },
    };
  }
}

// Live adapter — Marketing API hierarchy creation. Each step persists its id
// before the next step is attempted, so a mid-pipeline failure surfaces as
// `partial` with the IDs we *did* obtain. status=PAUSED is forced at every
// level it can be set on.
export class GraphMetaAdsAdapter implements MetaAdsAdapter {
  readonly mode = "live" as const;

  constructor(
    private readonly client: MetaGraphClient,
    private readonly accessToken: string,
  ) {}

  async createPausedAd(input: CreateAdJobInput): Promise<CreateAdJobOutcome> {
    const hierarchy = emptyHierarchy();
    const adAccountPath = input.adAccountId.startsWith("act_")
      ? input.adAccountId
      : `act_${input.adAccountId}`;

    try {
      const params = new URLSearchParams({
        name: input.campaign.name,
        objective: input.campaign.objective,
        special_ad_categories: "[]",
        status: "PAUSED",
        access_token: this.accessToken,
      });
      const campaign = await this.client.request<{ id: string }>(`/${adAccountPath}/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      hierarchy.campaignId = campaign.id;
    } catch (err) {
      return shapeError(err, hierarchy, "live", "campaign");
    }

    try {
      const params = new URLSearchParams({
        name: input.adSet.name,
        campaign_id: hierarchy.campaignId!,
        daily_budget: String(input.adSet.dailyBudgetMinor),
        billing_event: "IMPRESSIONS",
        optimization_goal: "REACH",
        targeting: JSON.stringify(input.adSet.targeting ?? {}),
        status: "PAUSED",
        access_token: this.accessToken,
      });
      const adSet = await this.client.request<{ id: string }>(`/${adAccountPath}/adsets`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      hierarchy.adSetId = adSet.id;
    } catch (err) {
      return shapeError(err, hierarchy, "live", "adset");
    }

    try {
      const params = new URLSearchParams({
        name: `${input.campaign.name} creative`,
        object_story_spec: JSON.stringify({
          page_id: input.pageId,
          link_data: {
            message: input.creative.body,
            link: input.creative.destinationUrl,
            name: input.creative.title,
            description: input.creative.body,
            picture: input.creative.imageUrl,
            call_to_action: { type: input.creative.callToAction },
          },
        }),
        access_token: this.accessToken,
      });
      const creative = await this.client.request<{ id: string }>(
        `/${adAccountPath}/adcreatives`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
        },
      );
      hierarchy.adCreativeId = creative.id;
    } catch (err) {
      return shapeError(err, hierarchy, "live", "creative");
    }

    try {
      const params = new URLSearchParams({
        name: `${input.campaign.name} ad`,
        adset_id: hierarchy.adSetId!,
        creative: JSON.stringify({ creative_id: hierarchy.adCreativeId }),
        status: "PAUSED",
        access_token: this.accessToken,
      });
      const ad = await this.client.request<{ id: string }>(`/${adAccountPath}/ads`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      hierarchy.adId = ad.id;
    } catch (err) {
      return shapeError(err, hierarchy, "live", "ad");
    }

    return {
      status: "paused",
      hierarchy,
      effectiveStatus: AD_DEFAULT_STATUS,
      mode: "live",
      rawResponse: { hierarchy },
    };
  }
}

const shapeError = (
  err: unknown,
  hierarchy: CreatedAdHierarchy,
  mode: "live" | "dev",
  step: "campaign" | "adset" | "creative" | "ad",
): CreateAdJobOutcome => {
  const graphError = (err as { graphError?: { code?: string; message?: string } }).graphError ?? {};
  const errorMessage =
    graphError.message ?? (err instanceof Error ? err.message : String(err));
  const hasAny =
    hierarchy.campaignId !== null ||
    hierarchy.adSetId !== null ||
    hierarchy.adCreativeId !== null;
  return {
    status: hasAny ? "partial" : "failed",
    hierarchy,
    mode,
    errorCode: `${step}_${graphError.code ?? "graph_error"}`,
    errorMessage: `step=${step}: ${errorMessage}`,
    rawResponse: graphError,
  };
};

export const buildMetaAdsAdapter = (
  client: MetaGraphClient | null,
  accessToken: string | null,
): MetaAdsAdapter =>
  client && accessToken
    ? new GraphMetaAdsAdapter(client, accessToken)
    : new DevModeMetaAdsAdapter();

// Back-compat shim retained for callers using the older name from Phase 2.
export const createPausedAd = async (
  client: MetaGraphClient,
  input: CreateAdJobInput,
): Promise<CreateAdJobOutcome> => new GraphMetaAdsAdapter(client, "").createPausedAd(input);

export { AD_DEFAULT_STATUS };
export type { AdObjective };
