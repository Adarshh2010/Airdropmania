"use client";

import { useRate } from "@/components/rate-provider";

export function LiveRateText({
  prefix = "₹",
  className,
}: {
  prefix?: string;
  className?: string;
}) {
  const { rate, loading } = useRate();
  if (loading) {
    return (
      <span
        className={`inline-block h-[1em] w-16 animate-pulse rounded-md bg-muted align-middle ${className ?? ""}`}
      />
    );
  }
  return <span className={className}>{prefix}{rate.toFixed(2)}</span>;
}

export function LiveRatePreview({
  usdt = 1000,
  className,
}: {
  usdt?: number;
  className?: string;
}) {
  const { rate, loading } = useRate();
  if (loading) {
    return (
      <span
        className={`inline-block h-[1em] w-24 animate-pulse rounded-md bg-muted align-middle ${className ?? ""}`}
      />
    );
  }
  return (
    <span className={className}>
      ₹{(usdt * rate).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
    </span>
  );
}
