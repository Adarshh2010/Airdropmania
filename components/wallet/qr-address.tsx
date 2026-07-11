"use client";

import { useMemo, memo } from "react";
import QRCode from "qrcode";

type QrAddressProps = {
  address: string;
  size?: number;
  /** Chain logo to overlay in center */
  logo?: string;
  className?: string;
};

/**
 * Renders a QR code from a wallet address using SVG for instant, crisp rendering.
 * Memoized — only re-renders when address or size changes.
 */
export const QrAddress = memo(function QrAddress({
  address,
  size = 200,
  logo,
  className,
}: QrAddressProps) {
  const qr = useMemo(() => {
    if (!address) return null;
    try {
      return QRCode.create(address, {
        errorCorrectionLevel: logo ? "H" : "M",
      });
    } catch (e) {
      console.error("Failed to generate QR code", e);
      return null;
    }
  }, [address, logo]);

  const qrSize = qr.modules.size;
  const margin = 2; // minimum margin for quiet zone
  const viewBoxSize = qrSize + margin * 2;
  
  const pathData = useMemo(() => {
    if (!qr) return "";
    const paths: string[] = [];
    for (let r = 0; r < qrSize; r++) {
      for (let c = 0; c < qrSize; c++) {
        if (qr.modules.get(r, c)) {
          paths.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }
    return paths.join(" ");
  }, [qr, qrSize, margin]);

  if (!address || !qr) {
    return (
      <div
        className={className}
        style={{ width: size, height: size }}
      >
        <div className="flex h-full w-full items-center justify-center rounded-2xl bg-sidebar-accent text-center text-xs font-semibold text-sidebar-foreground/55">
          No address
        </div>
      </div>
    );
  }

  const qrSize = qr.modules.size;

  return (
    <div className={className} style={{ width: size, height: size, position: "relative" }}>
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className="w-full h-full"
        style={{
          borderRadius: 12,
          display: "block",
          background: "#ffffff",
        }}
        shapeRendering="crispEdges"
      >
        <path d={pathData} fill="#1a1a2e" />
      </svg>
      {logo && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-1 shadow-sm ring-1 ring-black/5"
          style={{ width: size * 0.2, height: size * 0.2 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo}
            alt=""
            className="h-full w-full object-contain"
            decoding="sync"
          />
        </div>
      )}
    </div>
  );
});
