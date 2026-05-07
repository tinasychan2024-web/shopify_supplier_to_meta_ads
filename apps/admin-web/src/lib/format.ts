export const formatMoneyMinor = (
  amount: bigint | number | string | null | undefined,
  currency: string,
): string => {
  if (amount === null || amount === undefined) {
    return "—";
  }
  const major = Number(amount) / 100;
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(major);
};

export const formatDate = (input: string | Date | null | undefined): string => {
  if (!input) {
    return "—";
  }
  const d = typeof input === "string" ? new Date(input) : input;
  return d.toLocaleString();
};
