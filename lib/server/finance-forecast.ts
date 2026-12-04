export type RevenueBucket = {
  bucket: string;
  paid_amount: string;
  paid_transactions: number;
};

function amountInCents(amount: string) {
  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0").slice(0, 2));
}

function amountFromCents(amount: bigint) {
  return `${amount / 100n}.${(amount % 100n).toString().padStart(2, "0")}`;
}

export function forecastRevenue(
  series: RevenueBucket[],
  granularity: "day" | "week",
) {
  const historyPeriods = series.filter(
    (period) => period.paid_transactions > 0,
  ).length;
  const sample = series.slice(-4);
  const nextBucket = series.at(-1)?.bucket;
  if (!nextBucket)
    return {
      available: false,
      amount: null,
      bucket: null,
      historyPeriods,
      samplePeriods: sample.length,
    };

  const date = new Date(`${nextBucket}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + (granularity === "day" ? 1 : 7));
  const bucket = date.toISOString().slice(0, 10);
  if (historyPeriods < 3)
    return {
      available: false,
      amount: null,
      bucket,
      historyPeriods,
      samplePeriods: sample.length,
    };

  const total = sample.reduce(
    (sum, period) => sum + amountInCents(period.paid_amount),
    0n,
  );
  const divisor = BigInt(sample.length);
  const average = (total + divisor / 2n) / divisor;
  return {
    available: true,
    amount: amountFromCents(average),
    bucket,
    historyPeriods,
    samplePeriods: sample.length,
  };
}
