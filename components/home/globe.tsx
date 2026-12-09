"use client";

import { useEffect, useRef } from "react";

/* Rough continent shapes as lat/lon ellipses: enough for a recognisable dotted earth. */
const LAND: Array<[number, number, number, number]> = [
  [48, -102, 20, 32], [62, -110, 10, 40], [20, -100, 10, 12], [-12, -58, 20, 14], [-38, -66, 12, 8],
  [52, 12, 11, 20], [62, 25, 8, 18], [8, 20, 26, 20], [-22, 26, 12, 12], [26, 44, 10, 14],
  [50, 85, 16, 45], [62, 105, 10, 45], [35, 105, 12, 20], [21, 79, 10, 8], [12, 102, 8, 8],
  [0, 112, 6, 14], [-25, 134, 10, 17], [36, 138, 6, 5], [72, -40, 7, 14],
];

function isLand(lat: number, lon: number) {
  return LAND.some(([la, lo, rLa, rLo]) => {
    const dLat = (lat - la) / rLa;
    let dLon = lon - lo;
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    dLon /= rLo;
    return dLat * dLat + dLon * dLon <= 1;
  });
}

const INDIA: [number, number] = [19.1, 72.9];
const SOURCES: Array<[number, number]> = [
  [40.7, -74], [51.5, -0.1], [25.2, 55.3], [1.35, 103.8], [35.7, 139.7], [-23.5, -46.6], [37.8, -122.4],
];

type Vec = [number, number, number];

function toVec(lat: number, lon: number): Vec {
  const p = (lat * Math.PI) / 180;
  const l = (lon * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
}

function slerp(a: Vec, b: Vec, t: number): Vec {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  if (omega < 1e-6) return a;
  const s = Math.sin(omega);
  const k1 = Math.sin((1 - t) * omega) / s;
  const k2 = Math.sin(t * omega) / s;
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
}

export function Globe({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Fibonacci sphere: evenly spaced dots, land kept brighter than sea.
    const N = 9000;
    const dots: Array<{ v: Vec; land: boolean }> = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const lat = (Math.asin(y) * 180) / Math.PI;
      const lon = ((i * 137.508) % 360) - 180;
      const land = isLand(lat, lon);
      if (land || i % 5 === 0) dots.push({ v: toVec(lat, lon), land });
    }
    const target = toVec(...INDIA);
    const arcs = SOURCES.map((src, i) => ({ from: toVec(...src), offset: i / SOURCES.length }));

    let width = 0;
    let height = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const css = getComputedStyle(canvas);
    const brand = css.getPropertyValue("--hp-brand").trim() || "#0f5c3f";
    const ink = css.getPropertyValue("--hp-ink").trim() || "#0d1612";

    const tilt = (18 * Math.PI) / 180;
    const project = (v: Vec, lon0: number) => {
      // Rotate around the polar axis, then tilt toward the viewer.
      const c = Math.cos(lon0);
      const s = Math.sin(lon0);
      const x1 = v[0] * c + v[1] * s;
      const y1 = -v[0] * s + v[1] * c;
      const z1 = v[2];
      const depth = x1 * Math.cos(tilt) + z1 * Math.sin(tilt);
      const up = -x1 * Math.sin(tilt) + z1 * Math.cos(tilt);
      return { sx: y1, sy: -up, depth };
    };

    let raf = 0;
    let running = true;
    const start = performance.now();

    const draw = (now: number) => {
      const t = reduce ? 0 : (now - start) / 1000;
      const r = Math.min(width, height) * 0.46;
      const cx = width / 2;
      const cy = height / 2;
      // Sway around India so the arrivals stay in view.
      const lon0 = ((INDIA[1] - 10 + Math.sin(t * 0.12) * 38) * Math.PI) / 180;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Soft sphere shading.
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      g.addColorStop(0, "rgba(42,157,110,0.10)");
      g.addColorStop(1, "rgba(42,157,110,0.02)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      for (const d of dots) {
        const p = project(d.v, lon0);
        if (p.depth <= 0) continue;
        const alpha = d.land ? 0.35 + p.depth * 0.6 : 0.06 + p.depth * 0.1;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = d.land ? ink : brand;
        const size = d.land ? 1.6 + p.depth * 0.7 : 1;
        ctx.fillRect(cx + p.sx * r - size / 2, cy + p.sy * r - size / 2, size, size);
      }
      ctx.globalAlpha = 1;

      // Arcs into India with a travelling pulse.
      for (const arc of arcs) {
        const phase = (t * 0.22 + arc.offset) % 1;
        const head = Math.min(1, phase * 1.6);
        const steps = 48;
        ctx.beginPath();
        let started = false;
        let hx = 0;
        let hy = 0;
        let headVisible = false;
        for (let i = 0; i <= steps; i++) {
          const u = (i / steps) * head;
          const v = slerp(arc.from, target, u);
          const lift = 1 + Math.sin(Math.PI * u) * 0.16;
          const p = project([v[0] * lift, v[1] * lift, v[2] * lift], lon0);
          const x = cx + p.sx * r;
          const y = cy + p.sy * r;
          if (p.depth > -0.15) {
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else ctx.lineTo(x, y);
            if (i === steps) {
              hx = x;
              hy = y;
              headVisible = true;
            }
          } else started = false;
        }
        const fade = phase > 0.75 ? 1 - (phase - 0.75) / 0.25 : 1;
        ctx.strokeStyle = brand;
        ctx.globalAlpha = 0.55 * fade;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (headVisible && head < 1) {
          ctx.globalAlpha = fade;
          ctx.fillStyle = brand;
          ctx.beginPath();
          ctx.arc(hx, hy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // India: steady beacon.
      const ip = project(target, lon0);
      if (ip.depth > 0) {
        const x = cx + ip.sx * r;
        const y = cy + ip.sy * r;
        const pulse = reduce ? 0 : (t % 1.8) / 1.8;
        ctx.strokeStyle = brand;
        ctx.globalAlpha = 1 - pulse;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 5 + pulse * 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = brand;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (running && !reduce) raf = requestAnimationFrame(draw);
    };

    // Only animate while on screen.
    const io = new IntersectionObserver(([entry]) => {
      const visible = entry.isIntersecting;
      if (visible && !running) {
        running = true;
        raf = requestAnimationFrame(draw);
      } else if (!visible) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(canvas);
    raf = requestAnimationFrame(draw);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={`block aspect-square w-full ${className}`} aria-hidden />;
}
