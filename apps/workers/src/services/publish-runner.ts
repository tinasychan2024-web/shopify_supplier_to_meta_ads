import { Prisma } from "@prisma/client";
import {
  getProductMappingById,
  getPublishJob,
  getPublishTarget,
  recordJobEvent,
  recordPublishAttempt,
  recordPublishResult,
  updatePublishJobStatus,
  type DbClient,
} from "@ssa/db";
import {
  Jobs,
  type PublishChannel,
  prepareContent,
  type SupplierProduct,
} from "@ssa/domain";
import {
  type FacebookPublishResult,
  type FacebookPublisher,
} from "@ssa/meta-publish-facebook";
import {
  type InstagramPublishResult,
  type InstagramPublisher,
} from "@ssa/meta-publish-instagram";
import { type AuditLogWriter, type Logger, withCorrelation } from "@ssa/observability";
import { type ConnectorRegistry } from "@ssa/connectors-core";
import { type JobContext } from "@ssa/queue";

export interface PublishJobPayload {
  publishJobId: string;
  shopId: string;
  channel: PublishChannel;
  productMappingId: string;
  publishTargetId: string;
  captionOverride: string | null;
  imageUrlOverride: string | null;
}

export interface PublishRunnerDeps {
  db: DbClient;
  logger: Logger;
  audit: AuditLogWriter;
  registry: ConnectorRegistry;
  facebookPublisher: FacebookPublisher;
  instagramPublisher: InstagramPublisher;
  pollIntervalMs: number;
  maxWaitMs: number;
  pageId?: string | undefined;
  pageAccessToken?: string | undefined;
  igUserId?: string | undefined;
  userAccessToken?: string | undefined;
}

const jobName = (channel: PublishChannel) =>
  channel === "facebook" ? Jobs.MetaPublishFacebook : Jobs.MetaPublishInstagram;

export const runPublish = async (
  deps: PublishRunnerDeps,
  payload: PublishJobPayload,
  jobCtx: JobContext,
): Promise<void> => {
  const log = withCorrelation(deps.logger, jobCtx.correlationId, {
    job: jobName(payload.channel),
    shopId: payload.shopId,
    publishJobId: payload.publishJobId,
  });

  const job = await getPublishJob(deps.db, payload.shopId, payload.publishJobId);
  if (!job) {
    log.error("publish job not found");
    return;
  }

  await updatePublishJobStatus(deps.db, job.id, { status: "processing" });
  await recordJobEvent(deps.db, {
    jobType: jobName(payload.channel),
    jobId: job.id,
    shopId: payload.shopId,
    eventName: "publish.processing",
  });

  const attemptNumber = job.retryCount + 1;
  const startedAt = new Date();

  try {
    const mapping = await getProductMappingById(deps.db, payload.shopId, payload.productMappingId);
    if (!mapping) {
      throw new Error("product_mapping_not_found");
    }
    if (!deps.registry.has(mapping.supplierCode)) {
      throw new Error(`supplier ${mapping.supplierCode} not registered`);
    }
    const supplier: SupplierProduct = await deps.registry
      .get(mapping.supplierCode)
      .getProduct(mapping.supplierProductId);

    const target = await getPublishTarget(deps.db, payload.shopId, payload.publishTargetId);
    if (!target) {
      throw new Error("publish_target_not_found");
    }

    const prepared = prepareContent({ product: supplier });
    if (!prepared.ok) {
      throw new Error(`content_prep_failed: ${prepared.error.code}`);
    }

    const caption = payload.captionOverride ?? prepared.value.caption;
    const imageUrl = payload.imageUrlOverride ?? prepared.value.imageUrl;

    await recordPublishAttempt(deps.db, {
      publishJobId: job.id,
      attemptNumber,
      status: "started",
      request: { channel: payload.channel, caption, imageUrl } as Prisma.InputJsonValue,
    });

    if (payload.channel === "facebook") {
      const pageId = target.pageId ?? deps.pageId;
      const token = deps.pageAccessToken;
      if (!pageId || !token) {
        throw new Error("facebook_page_not_configured");
      }
      const result: FacebookPublishResult = await deps.facebookPublisher.publish({
        pageId,
        pageAccessToken: token,
        caption,
        imageUrl,
      });

      if (result.status === "published") {
        await recordPublishAttempt(deps.db, {
          publishJobId: job.id,
          attemptNumber,
          status: "succeeded",
          request: { channel: "facebook", caption, imageUrl } as Prisma.InputJsonValue,
          response: result.rawResponse as Prisma.InputJsonValue,
          finishedAt: new Date(),
        });
        await recordPublishResult(deps.db, {
          publishJobId: job.id,
          shopId: payload.shopId,
          channel: "facebook",
          status: "published",
          externalPostId: result.externalPostId,
          rawResponse: result.rawResponse as Prisma.InputJsonValue,
        });
        await updatePublishJobStatus(deps.db, job.id, { status: "published", errorMessage: null });
        await recordJobEvent(deps.db, {
          jobType: Jobs.MetaPublishFacebook,
          jobId: job.id,
          shopId: payload.shopId,
          eventName: "publish.published",
          eventPayload: { externalPostId: result.externalPostId } as Prisma.InputJsonValue,
        });
        await deps.audit.write({
          shopId: payload.shopId,
          actor: { kind: "system", id: "workers/meta-publish-facebook", label: null },
          action: "publish.published",
          entityType: "publish_job",
          entityId: job.id,
          details: { externalPostId: result.externalPostId, mode: deps.facebookPublisher.mode },
        });
        log.info({ externalPostId: result.externalPostId }, "facebook publish succeeded");
        return;
      }

      // failed
      await recordPublishAttempt(deps.db, {
        publishJobId: job.id,
        attemptNumber,
        status: "failed",
        request: { channel: "facebook", caption, imageUrl } as Prisma.InputJsonValue,
        response: result.rawResponse as Prisma.InputJsonValue,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        finishedAt: new Date(),
      });
      await recordPublishResult(deps.db, {
        publishJobId: job.id,
        shopId: payload.shopId,
        channel: "facebook",
        status: "failed",
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        rawResponse: result.rawResponse as Prisma.InputJsonValue,
      });
      throw new Error(`${result.errorCode}: ${result.errorMessage}`);
    }

    // instagram
    const igUserId = target.igUserId ?? deps.igUserId;
    const userToken = deps.userAccessToken;
    if (!igUserId || !userToken) {
      throw new Error("instagram_account_not_configured");
    }
    const result: InstagramPublishResult = await deps.instagramPublisher.publish(
      { igUserId, accessToken: userToken, caption, imageUrl },
      { intervalMs: deps.pollIntervalMs, maxWaitMs: deps.maxWaitMs },
    );

    if (result.status === "published") {
      await recordPublishAttempt(deps.db, {
        publishJobId: job.id,
        attemptNumber,
        status: "succeeded",
        request: { channel: "instagram", caption, imageUrl } as Prisma.InputJsonValue,
        response: result.rawResponse as Prisma.InputJsonValue,
        finishedAt: new Date(),
      });
      await recordPublishResult(deps.db, {
        publishJobId: job.id,
        shopId: payload.shopId,
        channel: "instagram",
        status: "published",
        externalCreationId: result.externalCreationId,
        externalPostId: result.externalPostId,
        containerStatus: result.containerStatus,
        rawResponse: result.rawResponse as Prisma.InputJsonValue,
      });
      await updatePublishJobStatus(deps.db, job.id, { status: "published", errorMessage: null });
      await recordJobEvent(deps.db, {
        jobType: Jobs.MetaPublishInstagram,
        jobId: job.id,
        shopId: payload.shopId,
        eventName: "publish.published",
        eventPayload: {
          externalPostId: result.externalPostId,
          externalCreationId: result.externalCreationId,
        } as Prisma.InputJsonValue,
      });
      await deps.audit.write({
        shopId: payload.shopId,
        actor: { kind: "system", id: "workers/meta-publish-instagram", label: null },
        action: "publish.published",
        entityType: "publish_job",
        entityId: job.id,
        details: { externalPostId: result.externalPostId, mode: deps.instagramPublisher.mode },
      });
      log.info({ externalPostId: result.externalPostId }, "instagram publish succeeded");
      return;
    }

    if (result.status === "timeout") {
      await recordPublishAttempt(deps.db, {
        publishJobId: job.id,
        attemptNumber,
        status: "timeout",
        request: { channel: "instagram", caption, imageUrl } as Prisma.InputJsonValue,
        response: result.rawResponse as Prisma.InputJsonValue,
        finishedAt: new Date(),
      });
      await recordPublishResult(deps.db, {
        publishJobId: job.id,
        shopId: payload.shopId,
        channel: "instagram",
        status: "timeout",
        externalCreationId: result.externalCreationId,
        containerStatus: result.containerStatus,
        rawResponse: result.rawResponse as Prisma.InputJsonValue,
      });
      await updatePublishJobStatus(deps.db, job.id, {
        status: "timeout",
        errorMessage: `container ${result.containerStatus} after ${deps.maxWaitMs}ms`,
        incrementRetry: true,
      });
      await recordJobEvent(deps.db, {
        jobType: Jobs.MetaPublishInstagram,
        jobId: job.id,
        shopId: payload.shopId,
        eventName: "publish.timeout",
        eventPayload: { containerStatus: result.containerStatus } as Prisma.InputJsonValue,
      });
      log.warn({ containerStatus: result.containerStatus }, "instagram publish timed out");
      return;
    }

    // failed
    await recordPublishAttempt(deps.db, {
      publishJobId: job.id,
      attemptNumber,
      status: "failed",
      request: { channel: "instagram", caption, imageUrl } as Prisma.InputJsonValue,
      response: result.rawResponse as Prisma.InputJsonValue,
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
      finishedAt: new Date(),
    });
    await recordPublishResult(deps.db, {
      publishJobId: job.id,
      shopId: payload.shopId,
      channel: "instagram",
      status: "failed",
      externalCreationId: result.externalCreationId,
      containerStatus: result.containerStatus,
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
      rawResponse: result.rawResponse as Prisma.InputJsonValue,
    });
    throw new Error(`${result.errorCode}: ${result.errorMessage}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    void startedAt;
    log.error({ err }, "publish failed");
    await updatePublishJobStatus(deps.db, job.id, {
      status: "failed",
      errorMessage: message,
      incrementRetry: true,
    });
    await recordJobEvent(deps.db, {
      jobType: jobName(payload.channel),
      jobId: job.id,
      shopId: payload.shopId,
      eventName: "publish.failed",
      eventPayload: { errorMessage: message } as Prisma.InputJsonValue,
    });
    await deps.audit.write({
      shopId: payload.shopId,
      actor: {
        kind: "system",
        id:
          payload.channel === "facebook"
            ? "workers/meta-publish-facebook"
            : "workers/meta-publish-instagram",
        label: null,
      },
      action: "publish.failed",
      entityType: "publish_job",
      entityId: job.id,
      details: { errorMessage: message },
    });
    throw err;
  }
};
