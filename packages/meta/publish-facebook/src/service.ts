import { type MetaGraphClient } from "@ssa/meta-graph";
import { z } from "zod";

export const FacebookPublishRequest = z.object({
  pageId: z.string().min(1),
  pageAccessToken: z.string().min(1),
  imageUrl: z.string().url(),
  caption: z.string().min(1).max(2200),
});
export type FacebookPublishRequest = z.infer<typeof FacebookPublishRequest>;

export type FacebookPublishResult =
  | { status: "published"; externalPostId: string; rawResponse: unknown }
  | { status: "failed"; errorCode: string; errorMessage: string; rawResponse: unknown };

export interface FacebookPublisher {
  readonly mode: "live" | "dev";
  publish(request: FacebookPublishRequest): Promise<FacebookPublishResult>;
}

// Dev-mode publisher: synthesises a deterministic external post id so the
// Phase 4 UI flow works without app-review-gated tokens.
export class DevModeFacebookPublisher implements FacebookPublisher {
  readonly mode = "dev" as const;

  async publish(request: FacebookPublishRequest): Promise<FacebookPublishResult> {
    return {
      status: "published",
      externalPostId: `${request.pageId}_DEV-${Date.now()}`,
      rawResponse: { devMode: true, request: { pageId: request.pageId, imageUrl: request.imageUrl } },
    };
  }
}

// Live Graph publisher. Posts to /{pageId}/photos with `url` + `caption`.
// The page access token must already be exchanged from a user token; this
// service does not refresh it.
export class GraphFacebookPublisher implements FacebookPublisher {
  readonly mode = "live" as const;

  constructor(private readonly client: MetaGraphClient) {}

  async publish(request: FacebookPublishRequest): Promise<FacebookPublishResult> {
    const path = `/${encodeURIComponent(request.pageId)}/photos`;
    const params = new URLSearchParams({
      url: request.imageUrl,
      caption: request.caption,
      access_token: request.pageAccessToken,
    });
    try {
      const response = await this.client.request<{ id: string; post_id?: string }>(path, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      const externalPostId = response.post_id ?? response.id;
      return { status: "published", externalPostId, rawResponse: response };
    } catch (err) {
      const graphError = (err as { graphError?: { code?: string; message?: string } })
        .graphError ?? {};
      return {
        status: "failed",
        errorCode: graphError.code ?? "graph_error",
        errorMessage:
          graphError.message ?? (err instanceof Error ? err.message : String(err)),
        rawResponse: graphError,
      };
    }
  }
}

export const buildFacebookPublisher = (
  client: MetaGraphClient | null,
): FacebookPublisher =>
  client ? new GraphFacebookPublisher(client) : new DevModeFacebookPublisher();
