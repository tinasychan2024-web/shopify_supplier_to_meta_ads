import { z } from "zod";

// ISO 4217 — restricted to currencies we plan to support. USD only for MVP,
// but the shape supports more so we don't migrate later.
export const CurrencyCode = z.enum(["USD", "EUR", "GBP", "CAD", "AUD"]);
export type CurrencyCode = z.infer<typeof CurrencyCode>;

export const DEFAULT_CURRENCY: CurrencyCode = "USD";

// Money is stored in minor units (e.g. cents) as bigint to avoid float drift.
export const Money = z.object({
  amount: z.bigint(),
  currency: CurrencyCode,
});
export type Money = z.infer<typeof Money>;

export const money = (amount: bigint, currency: CurrencyCode = DEFAULT_CURRENCY): Money => ({
  amount,
  currency,
});

export const fromMajor = (major: number, currency: CurrencyCode = DEFAULT_CURRENCY): Money => {
  if (!Number.isFinite(major)) {
    throw new TypeError("Money.fromMajor: amount must be finite");
  }
  return { amount: BigInt(Math.round(major * 100)), currency };
};

export const toMajor = (m: Money): number => Number(m.amount) / 100;

export const assertSameCurrency = (a: Money, b: Money): void => {
  if (a.currency !== b.currency) {
    throw new Error(`currency mismatch: ${a.currency} vs ${b.currency}`);
  }
};

export const addMoney = (a: Money, b: Money): Money => {
  assertSameCurrency(a, b);
  return { amount: a.amount + b.amount, currency: a.currency };
};

export const subtractMoney = (a: Money, b: Money): Money => {
  assertSameCurrency(a, b);
  return { amount: a.amount - b.amount, currency: a.currency };
};
