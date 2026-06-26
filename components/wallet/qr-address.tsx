"use client";

import { useEffect, useRef, memo } from "react";
import QRCode from "qrcode";

type QrAddressProps = {
  address: string;
  size?: number;
  /** Chain logo to overlay in center */
  logo?: string;
  className?: string;
};

/**
 * Renders a QR code from a wallet address using canvas.
 * Memoized — only re-renders when address or size changes.
 */
export const QrAddress = memo(function QrAddress({
  address,
  size = 200,
  logo,
  className,
}: QrAddressProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !address) return;

    QRCode.toCanvas(canvas, address, {
      width: size,
      margin: 2,
      color: {
        dark: "#1a1a2e",
        light: "#ffffff",
      },
      errorCorrectionLevel: logo ? "H" : "M",
    }).catch(() => {
      // Silently fail — canvas stays blank
    });
  }, [address, size, logo]);

  if (!address) {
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

  return (
    <div className={className} style={{ width: size, height: size, position: "relative" }}>
      <canvas
        ref={canvasRef}
        style={{
          width: size,
          height: size,
          borderRadius: 12,
          display: "block",
        }}
      />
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
          />
        </div>
      )}
    </div>
  );
});
