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

  const qrSize = qr?.modules?.size ?? 0;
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

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Save the deposit QR as a PNG: QR with the chain logo in the middle, the
 * network name and the full address underneath, ready to share or print.
 */
export async function downloadQrPng({
  address,
  logo,
  title,
  fileName,
}: {
  address: string;
  logo?: string;
  title: string;
  fileName: string;
}) {
  const qr = QRCode.create(address, { errorCorrectionLevel: logo ? "H" : "M" });
  const modules = qr.modules.size;
  const scale = 24;
  const quiet = 4;
  const qrPx = (modules + quiet * 2) * scale;
  const pad = 64;
  const header = 150;
  const width = qrPx + pad * 2;
  const height = header + qrPx + pad + 250;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Brand header: app icon + AMOTCX, centred.
  ctx.font = "700 56px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const brand = "AMOTCX";
  const iconSize = 76;
  const gap = 20;
  const brandWidth = iconSize + gap + ctx.measureText(brand).width;
  const bx = Math.round((width - brandWidth) / 2);
  const by = 56;
  try {
    const icon = await loadImage("/apple-icon.png");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx, by, iconSize, iconSize, 18);
    ctx.clip();
    ctx.drawImage(icon, bx, by, iconSize, iconSize);
    ctx.restore();
  } catch {
    ctx.fillStyle = "#0E4F3B";
    ctx.beginPath();
    ctx.roundRect(bx, by, iconSize, iconSize, 18);
    ctx.fill();
  }
  ctx.fillStyle = "#0b0f0d";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(brand, bx + iconSize + gap, by + iconSize / 2 + 2);
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#0b0f0d";
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (qr.modules.get(r, c)) {
        ctx.fillRect(pad + (c + quiet) * scale, header + (r + quiet) * scale, scale, scale);
      }
    }
  }

  if (logo) {
    try {
      const img = await loadImage(logo);
      const box = Math.round(qrPx * 0.2);
      const x = Math.round((width - box) / 2);
      const y = Math.round(header + (qrPx - box) / 2);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + box / 2, y + box / 2, box / 2 + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, x, y, box, box);
    } catch {
      /* logo is decorative; the QR scans without it */
    }
  }

  const textY = header + qrPx + 20;
  ctx.textAlign = "center";
  ctx.fillStyle = "#0b0f0d";
  ctx.font = "600 44px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(title, width / 2, textY + 20);
  ctx.fillStyle = "#4a554f";
  ctx.font = "500 30px ui-monospace, SFMono-Regular, Menlo, monospace";
  const half = Math.ceil(address.length / 2);
  const lines = address.length > 34 ? [address.slice(0, half), address.slice(half)] : [address];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, textY + 76 + i * 40));

  // Footer: site name.
  ctx.fillStyle = "#0E4F3B";
  ctx.font = "600 34px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText("amotcx.com", width / 2, height - 56);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create image");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
