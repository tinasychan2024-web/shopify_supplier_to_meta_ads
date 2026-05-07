import { MetaGraphClient } from "@ssa/meta-graph";
import { describe, expect, it, vi } from "vitest";

import { GraphInstagramPublisher } from "../src/service.js";

const fakeClient = (
  responses: Array<{ match: RegExp; response: unknown; throws?: Error }>,
): MetaGraphClient => {
  const client = new MetaGraphClient({ apiVersion: "v21.0", accessToken: "t" });
  vi.spyOn(client, "request").mockImplementation(async (path: string) => {
    const handler = responses.find((r) => r.match.test(path));
    if (!handler) {
      throw new Error(`unexpected request: ${path}`);
    }
    if (handler.throws) {
      throw handler.throws;
    }
    return handler.response as Awaited<ReturnType<typeof client.request>>;
  });
  return client;
};

describe("GraphInstagramPublisher", () => {
  it("publishes when container goes IN_PROGRESS → FINISHED", async () => {
    let probeCount = 0;
    const client = fakeClient([
      { match: /\/me-ig\/media$|\/igUser\/media$/, response: { id: "creation-123" } },
      {
        match: /^\/creation-123/,
        response: undefined,
      },
      { match: /\/igUser\/media_publish$/, response: { id: "post-789" } },
    ]);
    // Override the probe handler to return progressive states
    vi.spyOn(client, "request").mockImplementation(async (path: string) => {
      if (/\/igUser\/media$/.test(path)) {
        return { id: "creation-123" } as never;
      }
      if (path.startsWith("/creation-123")) {
        probeCount += 1;
        return { status_code: probeCount < 2 ? "IN_PROGRESS" : "FINISHED" } as never;
      }
      if (/\/igUser\/media_publish$/.test(path)) {
        return { id: "post-789" } as never;
      }
      throw new Error(`unexpected: ${path}`);
    });

    const publisher = new GraphInstagramPublisher(client);
    const now = vi.fn(() => 0);
    const result = await publisher.publish(
      {
        igUserId: "igUser",
        accessToken: "t",
        imageUrl: "https://x/i.jpg",
        caption: "hi",
      },
      { intervalMs: 0, maxWaitMs: 60_000, now, sleep: async () => undefined },
    );

    expect(result.status).toBe("published");
    if (result.status === "published") {
      expect(result.externalCreationId).toBe("creation-123");
      expect(result.externalPostId).toBe("post-789");
    }
  });

  it("returns failed when container is ERROR", async () => {
    const client = new MetaGraphClient({ apiVersion: "v21.0", accessToken: "t" });
    vi.spyOn(client, "request").mockImplementation(async (path: string) => {
      if (/\/igUser\/media$/.test(path)) {
        return { id: "c-err" } as never;
      }
      if (path.startsWith("/c-err")) {
        return { status_code: "ERROR" } as never;
      }
      throw new Error(`unexpected: ${path}`);
    });

    const publisher = new GraphInstagramPublisher(client);
    const result = await publisher.publish(
      { igUserId: "igUser", accessToken: "t", imageUrl: "https://x/i.jpg", caption: "x" },
      { intervalMs: 0, maxWaitMs: 60_000, sleep: async () => undefined },
    );
    expect(result.status).toBe("failed");
    if (result.status === "failed") {
      expect(result.errorCode).toBe("error");
      expect(result.containerStatus).toBe("ERROR");
      expect(result.externalCreationId).toBe("c-err");
    }
  });

  it("returns timeout when poll budget elapses without FINISHED", async () => {
    const client = new MetaGraphClient({ apiVersion: "v21.0", accessToken: "t" });
    vi.spyOn(client, "request").mockImplementation(async (path: string) => {
      if (/\/igUser\/media$/.test(path)) {
        return { id: "c-timeout" } as never;
      }
      if (path.startsWith("/c-timeout")) {
        return { status_code: "IN_PROGRESS" } as never;
      }
      throw new Error(`unexpected: ${path}`);
    });

    let t = 0;
    const now = () => {
      t += 100;
      return t;
    };
    const publisher = new GraphInstagramPublisher(client);
    const result = await publisher.publish(
      { igUserId: "igUser", accessToken: "t", imageUrl: "https://x/i.jpg", caption: "x" },
      { intervalMs: 0, maxWaitMs: 100, now, sleep: async () => undefined },
    );
    expect(result.status).toBe("timeout");
    if (result.status === "timeout") {
      expect(result.containerStatus).toBe("IN_PROGRESS");
      expect(result.externalCreationId).toBe("c-timeout");
    }
  });
});
