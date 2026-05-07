import { type DeadLetterReplayPayload } from "@ssa/domain";
import { type Logger, withCorrelation } from "@ssa/observability";
import { type JobContext, type JobHandler } from "@ssa/queue";

export const createDeadLetterReplayProcessor =
  (logger: Logger): JobHandler<DeadLetterReplayPayload> =>
  async (payload, ctx: JobContext) => {
    const log = withCorrelation(logger, ctx.correlationId, {
      job: "dead-letter.replay",
      originalJob: payload.originalJob,
    });
    log.info("dead-letter replay requested");
    log.warn("Phase 2 stub: dead-letter replay not implemented");
  };
