import { type JobName } from "@ssa/domain";

export interface EnqueueOptions {
  attempts?: number;
  backoffMs?: number;
  delayMs?: number;
  // Used to dedupe enqueues. Combined with the queue name to form a unique key.
  jobId?: string;
}

export interface JobContext {
  readonly attempt: number;
  readonly correlationId: string;
  readonly idempotencyKey: string;
}

export type JobHandler<P> = (payload: P, ctx: JobContext) => Promise<void>;

export interface JobQueue {
  enqueue<P>(name: JobName, payload: P, opts?: EnqueueOptions): Promise<string>;
  consume<P>(name: JobName, handler: JobHandler<P>): Promise<void>;
  close(): Promise<void>;
}

export interface IdempotencyStore {
  // Returns true if the key was newly stored (do work). Returns false if it
  // already existed (skip).
  claim(key: string, ttlSeconds: number): Promise<boolean>;
}
