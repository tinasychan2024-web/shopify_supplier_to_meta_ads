import { describe, expect, it } from "vitest";

import { applyPricingRule, type PricingRule } from "../src/pricing-rule.js";
import { type Money } from "../src/money.js";

const baseRule: PricingRule = {
  id: "r1",
  shopId: "s1",
  name: "test",
  markupMultiplier: 2.5,
  floorMinor: null,
  currency: "USD",
  rounding: "none",
  isDefault: true,
  version: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const usd = (minor: bigint): Money => ({ amount: minor, currency: "USD" });

describe("applyPricingRule", () => {
  it("multiplies cost by markup", () => {
    const result = applyPricingRule(usd(1000n), baseRule);
    expect(result.price.amount).toBe(2500n);
    expect(result.appliedFloor).toBe(false);
  });

  it("applies floor when product is below floor", () => {
    const rule: PricingRule = { ...baseRule, floorMinor: 5000n };
    const result = applyPricingRule(usd(1000n), rule);
    expect(result.price.amount).toBe(5000n);
    expect(result.appliedFloor).toBe(true);
  });

  it("does not apply floor when product exceeds floor", () => {
    const rule: PricingRule = { ...baseRule, floorMinor: 500n };
    const result = applyPricingRule(usd(1000n), rule);
    expect(result.price.amount).toBe(2500n);
    expect(result.appliedFloor).toBe(false);
  });

  it("rounds psychologically up to .99", () => {
    const rule: PricingRule = { ...baseRule, rounding: "psychological_99" };
    // 1300 * 2.5 = 3250 → 3299
    const result = applyPricingRule(usd(1300n), rule);
    expect(result.price.amount).toBe(3299n);
    expect(result.roundingApplied).toBe("psychological_99");
  });

  it("rejects mismatched floor currency", () => {
    const rule: PricingRule = { ...baseRule, floorMinor: 100n, currency: "EUR" };
    expect(() => applyPricingRule(usd(1000n), rule)).toThrow(/currency/);
  });

  it("preserves precision for fractional multipliers", () => {
    const rule: PricingRule = { ...baseRule, markupMultiplier: 1.85 };
    // 1000 * 1.85 = 1850 (exact via 10000-scale bigint)
    const result = applyPricingRule(usd(1000n), rule);
    expect(result.price.amount).toBe(1850n);
  });
});
