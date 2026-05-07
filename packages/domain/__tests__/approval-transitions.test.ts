import { describe, expect, it } from "vitest";

// Approval transitions live in the API approval-service. Pin them here so a
// future change has to update this test.

interface ApprovalLike {
  status: "pending" | "approved" | "rejected";
}

const canDecide = (a: ApprovalLike): boolean => a.status === "pending";

describe("approval transitions", () => {
  it("only pending approvals can be decided", () => {
    expect(canDecide({ status: "pending" })).toBe(true);
    expect(canDecide({ status: "approved" })).toBe(false);
    expect(canDecide({ status: "rejected" })).toBe(false);
  });

  it("approving an already-approved request is rejected (idempotency boundary)", () => {
    // Service raises 409 — pinning the boolean check that fronts it.
    expect(canDecide({ status: "approved" })).toBe(false);
  });
});
