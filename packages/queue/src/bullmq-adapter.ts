import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";

import { Jobs, type JobName } from "@ssa/domain";

import {
  type EnqueueOptions,
  type IdempotencyStore,
  type JobContext,
  type JobHandler,
  type JobQueue,
} from "./types.js";

export interface BullMQAdapterOptions {
  redisUrl: string;
  queuePrefix: string;
  defaultAttempts: number;
  defaultBackoffMs: number;
}

interface PayloadEnvelope {
  data: unknown;
  correlationId: string;
  idempotencyKey: string;
}

const isJobName = (s: string): s is JobName =>
  Object.values(Jobs).includes(s as JobName);

export const createBullMQAdapter = (opts: BullMQAdapterOptions): JobQueue & IdempotencyStore => {
  const connection = new Redis(opts.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });

  const queues = new Map<JobName, Queue>();
  const workers: Worker[] = [];

  const getQueue = (name: JobName): Queue => {
    let q = queues.get(name);
    if (!q) {
      q = new Queue(name, { connection, prefix: opts.queuePrefix });
      queues.set(name, q);
    }
    return q;
  };

  return {
    async enqueue<P>(name: JobName, payload: P, options?: EnqueueOptions): Promise<string> {
      if (!isJobName(name)) {
        throw new Error(`unknown job name: ${name}`);
      }
      const envelope: PayloadEnvelope = {
        data: payload,
        correlationId:
          (payload as { correlationId?: string } | null)?.correlationId ?? crypto.randomUUID(),
        idempotencyKey:
          (payload as { idempotencyKey?: string } | null)?.idempotencyKey ?? crypto.randomUUID(),
      };
      const job = await getQueue(name).add(name, envelope, {
        attempts: options?.attempts ?? opts.defaultAttempts,
        backoff: { type: "exponential", delay: options?.backoffMs ?? opts.defaultBackoffMs },
        ...(options?.delayMs !== undefined ? { delay: options.delayMs } : {}),
        ...(options?.jobId !== undefined ? { jobId: options.jobId } : {}),
        removeOnComplete: { age: 24 * 3600, count: 1000 },
        removeOnFail: { age: 7 * 24 * 3600 },
      });
      return job.id ?? "";
    },

    async consume<P>(name: JobName, handler: JobHandler<P>): Promise<void> {
      if (!isJobName(name)) {
        throw new Error(`unknown job name: ${name}`);
      }
      const worker = new Worker(
        name,
        async (job: Job<PayloadEnvelope>) => {
          const ctx: JobContext = {
            attempt: job.attemptsMade,
            correlationId: job.data.correlationId,
            idempotencyKey: job.data.idempotencyKey,
          };
          await handler(job.data.data as P, ctx);
        },
        { connection, prefix: opts.queuePrefix, concurrency: 4 },
      );
      workers.push(worker);
    },

    // Idempotency via Redis SET NX EX.
    async claim(key: string, ttlSeconds: number): Promise<boolean> {
      const result = await connection.set(
        `${opts.queuePrefix}:idem:${key}`,
        "1",
        "EX",
        ttlSeconds,
        "NX",
      );
      return result === "OK";
    },

    async close(): Promise<void> {
      await Promise.all(workers.map((w) => w.close()));
      await Promise.all([...queues.values()].map((q) => q.close()));
      await connection.quit();
    },
  };
};
