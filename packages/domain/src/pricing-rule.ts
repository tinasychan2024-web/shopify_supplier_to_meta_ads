import { z } from "zod";

import { CurrencyCode, type Money } from "./money.js";

export const PricingRuleRoundingMode = z.enum(["none", "psychological_99"]);
export type PricingRuleRoundingMode = z.infer<typeof PricingRuleRoundingMode>;

export const PricingRule = z.object({
  id: z.string(),
  shopId: z.string(),
  name: z.string().min(1),
  // Multiplier applied to supplier base cost to derive sale price.
  // e.g. 2.5 means cost * 2.5.
  markupMultiplier: z.number().positive().max(20),
  // Floor applied AFTER multiplier, in minor units of `currency`.
  floorMinor: z.bigint().nonnegative().nullable(),
  // Currency the floor is denominated in. Sale price uses the cost's currency
  // for MVP; a floor in a different currency is rejected by the evaluator.
  currency: CurrencyCode,
  rounding: PricingRuleRoundingMode,
  isDefault: z.boolean(),
  version: z.number().int().nonnegative(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type PricingRule = z.infer<typeof PricingRule>;

export interface ApplyPricingResult {
  readonly price: Money;
  readonly appliedFloor: boolean;
  readonly roundingApplied: PricingRuleRoundingMode;
}

export const applyPricingRule = (cost: Money, rule: PricingRule): ApplyPricingResult => {
  if (rule.floorMinor !== null && rule.currency !== cost.currency) {
    throw new Error(
      `pricing rule ${rule.id} currency ${rule.currency} does not match cost currency ${cost.currency}`,
    );
  }

  // Use bigint multiplication via integer scaling to avoid float drift.
  const scale = 10_000n;
  const scaledMultiplier = BigInt(Math.round(rule.markupMultiplier * Number(scale)));
  let amount = (cost.amount * scaledMultiplier) / scale;

  let appliedFloor = false;
  if (rule.floorMinor !== null && amount < rule.floorMinor) {
    amount = rule.floorMinor;
    appliedFloor = true;
  }

  if (rule.rounding === "psychological_99") {
    // Round up to the next .99 in minor units (e.g. 1300 -> 1399, 1500 -> 1599).
    const remainder = amount % 100n;
    amount = amount - remainder + 99n;
    if (remainder > 99n) {
      amount += 100n;
    }
  }

  return {
    price: { amount, currency: cost.currency },
    appliedFloor,
    roundingApplied: rule.rounding,
  };
};
