import { type TrackingSyncPayload } from "@ssa/domain";
import { type Logger, withCorrelation } from "@ssa/observability";
import { type JobContext, type JobHandler } from "@ssa/queue";

export const createTrackingSyncProcessor =
  (logger: Logger): JobHandler<TrackingSyncPayload> =>
  async (payload, ctx: JobContext) => {
    const log = withCorrelation(logger, ctx.correlationId, {
      job: "tracking.sync",
      supplierOrderId: payload.supplierOrderId,
    });
    log.info("tracking sync requested");
    log.warn("Phase 2 stub: tracking sync not implemented");
  };
