import { MetaGraphClient } from "@ssa/meta-graph";
import { describe, expect, it, vi } from "vitest";

import {
  type CreateAdJobInput,
  DevModeMetaAdsAdapter,
  GraphMetaAdsAdapter,
} from "../src/service.js";

const validInput: CreateAdJobInput = {
  adAccountId: "12345",
  pageId: "page-1",
  templateId: "tpl-1",
  productMappingId: "map-1",
  campaign: { name: "Test campaign", objective: "OUTCOME_SALES" },
  adSet: {
    name: "Test ad set",
    dailyBudgetMinor: 1000n,
    targeting: { geo_locations: { countries: ["US"] } },
  },
  creative: {
    title: "Aurora LED Desk Lamp",
    body: "Adjustable RGB LED desk lamp.",
    imageUrl: "https://example.com/i.jpg",
    destinationUrl: "https://shop.example.com/p/lamp",
    callToAction: "SHOP_NOW",
  },
};

describe("DevModeMetaAdsAdapter", () => {
  it("returns paused with full hierarchy", async () => {
    const adapter = new DevModeMetaAdsAdapter();
    const outcome = await adapter.createPausedAd(validInput);
    expect(outcome.status).toBe("paused");
    if (outcome.status === "paused") {
      expect(outcome.effectiveStatus).toBe("PAUSED");
      expect(outcome.hierarchy.campaignId).toMatch(/^DEV-CAMPAIGN-/);
      expect(outcome.hierarchy.adSetId).toMatch(/^DEV-ADSET-/);
      expect(outcome.hierarchy.adCreativeId).toMatch(/^DEV-CREATIVE-/);
      expect(outcome.hierarchy.adId).toMatch(/^DEV-AD-/);
    }
  });

  it("rejects invalid input", async () => {
    const adapter = new DevModeMetaAdsAdapter();
    await expect(
      adapter.createPausedAd({ ...validInput, campaign: { name: "", objective: "x" } } as CreateAdJobInput),
    ).rejects.toThrow();
  });
});

describe("GraphMetaAdsAdapter — paused-by-default invariant", () => {
  it("forces status=PAUSED on every step", async () => {
    const client = new MetaGraphClient({ apiVersion: "v21.0", accessToken: "t" });
    const seen: Array<{ path: string; bodyParams: URLSearchParams }> = [];
    vi.spyOn(client, "request").mockImplementation(async (path: string, init?: RequestInit) => {
      const body = init?.body;
      const params = new URLSearchParams(typeof body === "string" ? body : "");
      seen.push({ path, bodyParams: params });
      if (path.endsWith("/campaigns")) return { id: "campaign-1" } as never;
      if (path.endsWith("/adsets")) return { id: "adset-1" } as never;
      if (path.endsWith("/adcreatives")) return { id: "creative-1" } as never;
      if (path.endsWith("/ads")) return { id: "ad-1" } as never;
      throw new Error(`unexpected: ${path}`);
    });
    const adapter = new GraphMetaAdsAdapter(client, "tok");

    const outcome = await adapter.createPausedAd(validInput);
    expect(outcome.status).toBe("paused");
    if (outcome.status === "paused") {
      expect(outcome.hierarchy).toEqual({
        campaignId: "campaign-1",
        adSetId: "adset-1",
        adCreativeId: "creative-1",
        adId: "ad-1",
      });
    }

    const campaignCall = seen.find((s) => s.path.endsWith("/campaigns"));
    const adSetCall = seen.find((s) => s.path.endsWith("/adsets"));
    const adCall = seen.find((s) => s.path.endsWith("/ads"));
    expect(campaignCall?.bodyParams.get("status")).toBe("PAUSED");
    expect(adSetCall?.bodyParams.get("status")).toBe("PAUSED");
    expect(adCall?.bodyParams.get("status")).toBe("PAUSED");
  });

  it("returns partial when ad-set creation fails after campaign success", async () => {
    const client = new MetaGraphClient({ apiVersion: "v21.0", accessToken: "t" });
    vi.spyOn(client, "request").mockImplementation(async (path: string) => {
      if (path.endsWith("/campaigns")) return { id: "c-1" } as never;
      if (path.endsWith("/adsets")) {
        throw Object.assign(new Error("budget too low"), {
          graphError: { code: "100", message: "budget too low" },
        });
      }
      throw new Error(`unexpected: ${path}`);
    });
    const adapter = new GraphMetaAdsAdapter(client, "tok");
    const outcome = await adapter.createPausedAd(validInput);
    expect(outcome.status).toBe("partial");
    if (outcome.status === "partial") {
      expect(outcome.hierarchy.campaignId).toBe("c-1");
      expect(outcome.hierarchy.adSetId).toBeNull();
      expect(outcome.errorCode).toBe("adset_100");
    }
  });

  it("returns failed (not partial) when campaign creation fails first", async () => {
    const client = new MetaGraphClient({ apiVersion: "v21.0", accessToken: "t" });
    vi.spyOn(client, "request").mockImplementation(async () => {
      throw Object.assign(new Error("auth"), {
        graphError: { code: "190", message: "invalid token" },
      });
    });
    const adapter = new GraphMetaAdsAdapter(client, "tok");
    const outcome = await adapter.createPausedAd(validInput);
    expect(outcome.status).toBe("failed");
    if (outcome.status === "failed") {
      expect(outcome.hierarchy.campaignId).toBeNull();
      expect(outcome.errorCode).toBe("campaign_190");
    }
  });
});
