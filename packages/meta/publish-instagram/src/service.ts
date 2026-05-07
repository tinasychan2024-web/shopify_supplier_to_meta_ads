import { type MetaGraphClient } from "@ssa/meta-graph";
import { z } from "zod";

export const InstagramPublishRequest = z.object({
  igUserId: z.string().min(1),
  accessToken: z.string().min(1),
  imageUrl: z.string().url(),
  caption: z.string().min(1).max(2200),
});
export type InstagramPublishRequest = z.infer<typeof InstagramPublishRequest>;

export interface InstagramPollOptions {
  intervalMs: number;
  maxWaitMs: number;
  // For tests: deterministic clock and sleep.
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export type ContainerStatus = "FINISHED" | "IN_PROGRESS" | "ERROR" | "EXPIRED" | "PUBLISHED";

export type InstagramPublishResult =
  | {
      status: "published";
      externalCreationId: string;
      externalPostId: string;
      containerStatus: "PUBLISHED";
      rawResponse: unknown;
    }
  | {
      status: "timeout";
      externalCreationId: string;
      containerStatus: ContainerStatus;
      rawResponse: unknown;
    }
  | {
      status: "failed";
      errorCode: string;
      errorMessage: string;
      externalCreationId: string | null;
      containerStatus: ContainerStatus | null;
      rawResponse: unknown;
    };

export interface InstagramPublisher {
  readonly mode: "live" | "dev";
  publish(
    request: InstagramPublishRequest,
    poll: InstagramPollOptions,
  ): Promise<InstagramPublishResult>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((res) => setTimeout(res, ms));

export class DevModeInstagramPublisher implements InstagramPublisher {
  readonly mode = "dev" as const;

  async publish(
    request: InstagramPublishRequest,
  ): Promise<InstagramPublishResult> {
    const externalCreationId = `IG-DEV-${Date.now()}`;
    return {
      status: "published",
      externalCreationId,
      externalPostId: `${request.igUserId}_DEV-${Date.now()}`,
      containerStatus: "PUBLISHED",
      rawResponse: { devMode: true, igUserId: request.igUserId },
    };
  }
}

// Live publisher: implements the official two-step container/publish flow.
//   1. POST /{ig-user-id}/media         { image_url, caption }   -> creation_id
//   2. poll GET /{creation-id}?fields=status_code  until FINISHED|ERROR|EXPIRED
//   3. POST /{ig-user-id}/media_publish { creation_id }          -> media id
export class GraphInstagramPublisher implements InstagramPublisher {
  readonly mode = "live" as const;

  constructor(private readonly client: MetaGraphClient) {}

  async publish(
    request: InstagramPublishRequest,
    poll: InstagramPollOptions,
  ): Promise<InstagramPublishResult> {
    const sleep = poll.sleep ?? defaultSleep;
    const now = poll.now ?? Date.now;

    // 1. create container
    const createParams = new URLSearchParams({
      image_url: request.imageUrl,
      caption: request.caption,
      access_token: request.accessToken,
    });
    let creationId: string;
    try {
      const created = await this.client.request<{ id: string }>(
        `/${encodeURIComponent(request.igUserId)}/media`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: createParams.toString(),
        },
      );
      creationId = created.id;
    } catch (err) {
      return shapeError(err, null, null);
    }

    // 2. poll
    const start = now();
    let lastStatus: ContainerStatus = "IN_PROGRESS";
    while (now() - start < poll.maxWaitMs) {
      try {
        const probe = await this.client.request<{ status_code?: ContainerStatus }>(
          `/${encodeURIComponent(creationId)}?fields=status_code&access_token=${encodeURIComponent(
            request.accessToken,
          )}`,
        );
        lastStatus = probe.status_code ?? "IN_PROGRESS";
        if (lastStatus === "FINISHED" || lastStatus === "PUBLISHED") {
          break;
        }
        if (lastStatus === "ERROR" || lastStatus === "EXPIRED") {
          return {
            status: "failed",
            errorCode: lastStatus.toLowerCase(),
            errorMessage: `instagram container ${lastStatus.toLowerCase()}`,
            externalCreationId: creationId,
            containerStatus: lastStatus,
            rawResponse: probe,
          };
        }
      } catch (err) {
        return shapeError(err, creationId, lastStatus);
      }
      await sleep(poll.intervalMs);
    }
    if (lastStatus !== "FINISHED" && lastStatus !== "PUBLISHED") {
      return {
        status: "timeout",
        externalCreationId: creationId,
        containerStatus: lastStatus,
        rawResponse: { lastStatus },
      };
    }

    // 3. publish
    try {
      const publishParams = new URLSearchParams({
        creation_id: creationId,
        access_token: request.accessToken,
      });
      const published = await this.client.request<{ id: string }>(
        `/${encodeURIComponent(request.igUserId)}/media_publish`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: publishParams.toString(),
        },
      );
      return {
        status: "published",
        externalCreationId: creationId,
        externalPostId: published.id,
        containerStatus: "PUBLISHED",
        rawResponse: published,
      };
    } catch (err) {
      return shapeError(err, creationId, lastStatus);
    }
  }
}

const shapeError = (
  err: unknown,
  creationId: string | null,
  containerStatus: ContainerStatus | null,
): InstagramPublishResult => {
  const graphError = (err as { graphError?: { code?: string; message?: string } }).graphError ?? {};
  return {
    status: "failed",
    errorCode: graphError.code ?? "graph_error",
    errorMessage:
      graphError.message ?? (err instanceof Error ? err.message : String(err)),
    externalCreationId: creationId,
    containerStatus,
    rawResponse: graphError,
  };
};

export const buildInstagramPublisher = (
  client: MetaGraphClient | null,
): InstagramPublisher =>
  client ? new GraphInstagramPublisher(client) : new DevModeInstagramPublisher();
