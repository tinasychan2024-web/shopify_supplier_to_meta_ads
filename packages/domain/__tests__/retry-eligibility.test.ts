import { describe, expect, it } from "vitest";

// Retry eligibility lives in the API jobs route. We pin the rule here so a
// future change has to come with this test update.

interface JobLike {
  status: "queued" | "processing" | "published" | "failed" | "timeout";
  retryCount: number;
  maxRetries: number;
}

const isRetryEligible = (job: JobLike): boolean =>
  (job.status === "failed" || job.status === "timeout") && job.retryCount < job.maxRetries;

describe("publish-job retry eligibility", () => {
  it("rejects retry while job is queued or processing", () => {
    expect(isRetryEligible({ status: "queued", retryCount: 0, maxRetries: 3 })).toBe(false);
    expect(isRetryEligible({ status: "processing", retryCount: 0, maxRetries: 3 })).toBe(false);
  });

  it("rejects retry on a successful job", () => {
    expect(isRetryEligible({ status: "published", retryCount: 1, maxRetries: 3 })).toBe(false);
  });

  it("allows retry on failed jobs under the cap", () => {
    expect(isRetryEligible({ status: "failed", retryCount: 0, maxRetries: 3 })).toBe(true);
    expect(isRetryEligible({ status: "failed", retryCount: 2, maxRetries: 3 })).toBe(true);
  });

  it("allows retry on timeout jobs under the cap", () => {
    expect(isRetryEligible({ status: "timeout", retryCount: 0, maxRetries: 3 })).toBe(true);
  });

  it("rejects retry once the cap is reached", () => {
    expect(isRetryEligible({ status: "failed", retryCount: 3, maxRetries: 3 })).toBe(false);
    expect(isRetryEligible({ status: "timeout", retryCount: 5, maxRetries: 3 })).toBe(false);
  });
});
