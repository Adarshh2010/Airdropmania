"use client";

import { useRate } from "@/components/rate-provider";

export function LiveRateText({
  prefix = "₹",
  className,
}: {
  prefix?: string;
  className?: string;
}) {
  const { rate } = useRate();
  return <span className={className}>{prefix}{rate.toFixed(2)}</span>;
}

export function LiveRatePreview({
  usdt = 1000,
  className,
}: {
  usdt?: number;
  className?: string;
}) {
  const { rate } = useRate();
  return (
    <span className={className}>
      ₹{(usdt * rate).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
    </span>
  );
}
