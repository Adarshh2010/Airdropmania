'use client'

import { useEffect, useRef, useState } from 'react'
import type React from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import {
  Banknote,
  CheckCircle2,
  Code2,
  Globe2,
  LockKeyhole,
  Network,
  RadioTower,
  ShieldCheck,
  WalletCards,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type ScrollRevealProps = {
  children: React.ReactNode
  className?: string
  delay?: number
}

export function ScrollReveal({ children, className, delay = 0 }: ScrollRevealProps) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: false, amount: 0.18, margin: '0px 0px -14% 0px' }}
      transition={{ duration: 0.2, ease: 'easeOut', delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

type CountUpMetricProps = {
  value: number
  suffix?: string
  prefix?: string
  label: string
  detail: string
}

export function CountUpMetric({ value, suffix = '', prefix = '', label, detail }: CountUpMetricProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const reduceMotion = useReducedMotion()
  const [display, setDisplay] = useState(reduceMotion ? value : 0)

  useEffect(() => {
    if (!inView || reduceMotion) {
      if (reduceMotion) setDisplay(value)
      return
    }

    const startedAt = performance.now()
    const duration = 1400
    let frame = 0
    const tick = () => {
      const progress = Math.min((performance.now() - startedAt) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(value * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [inView, reduceMotion, value])

  return (
    <div ref={ref} className="rounded-xl border border-white/10 bg-white/[0.055] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
      <p className="text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">
        {prefix}{display}{suffix}
      </p>
      <p className="mt-3 text-sm font-bold text-white/88">{label}</p>
      <p className="mt-1 text-sm leading-6 text-white/54">{detail}</p>
    </div>
  )
}

const networkNodes = [
  { label: 'Wallet', x: 17, y: 28, Icon: WalletCards },
  { label: 'Exchange', x: 28, y: 72, Icon: Network },
  { label: 'Broker', x: 76, y: 24, Icon: RadioTower },
  { label: 'Fintech', x: 84, y: 68, Icon: Globe2 },
]

const chainRoutes = ['TRC20', 'BEP20', 'ERC20', 'BASE']

export function AnimatedNetworkMap() {
  const reduceMotion = useReducedMotion()
  const packetPaths = [
    { label: 'USDT', y: '26%', delay: 0, x: ['0vw', '28vw', '54vw'], yMove: [0, 38, 58] },
    { label: 'USDC', y: '42%', delay: 0.36, x: ['0vw', '26vw', '52vw'], yMove: [0, 10, 18] },
    { label: 'QUOTE', y: '58%', delay: 0.72, x: ['0vw', '24vw', '50vw'], yMove: [0, -18, -30] },
    { label: '₹', y: '50%', delay: 1.08, x: ['30vw', '44vw', '58vw'], yMove: [0, 8, -4] },
  ]

  return (
    <div className="relative min-h-[334px] overflow-hidden rounded-[1.25rem] border border-white/10 bg-[#071019] p-3 text-white shadow-[0_45px_140px_-80px_rgba(0,0,0,0.95)] sm:min-h-[520px] sm:rounded-[1.75rem] sm:p-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_34%,rgba(90,176,218,0.28),transparent_32%),radial-gradient(circle_at_20%_0%,rgba(118,184,148,0.18),transparent_28%),linear-gradient(145deg,rgba(255,255,255,0.08),transparent_46%)]" />
      <div className="absolute inset-x-0 top-12 h-px bg-gradient-to-r from-transparent via-white/18 to-transparent" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200/80 sm:text-xs sm:tracking-[0.18em]">Live route simulation</p>
          <p className="mt-1 text-base font-extrabold tracking-[-0.03em] sm:text-lg">Wallet to INR payout</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-400/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-300/18 sm:px-3 sm:text-xs">
          <span className="relative flex h-2 w-2">
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
          </span>
          Sandbox
        </span>
      </div>

      <div className="relative mt-4 h-[198px] overflow-hidden rounded-2xl border border-white/8 bg-black/18 sm:mt-6 sm:h-[330px]">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="routeGlow" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.08" />
              <stop offset="48%" stopColor="#6ee7b7" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <path d="M17 28 C31 20 39 42 50 48" fill="none" stroke="url(#routeGlow)" strokeWidth="0.45" />
          <path d="M28 72 C35 60 42 56 50 48" fill="none" stroke="url(#routeGlow)" strokeWidth="0.45" />
          <path d="M76 24 C67 34 59 42 50 48" fill="none" stroke="url(#routeGlow)" strokeWidth="0.45" />
          <path d="M84 68 C72 62 60 58 50 48" fill="none" stroke="url(#routeGlow)" strokeWidth="0.45" />
          <path d="M50 48 C58 43 64 45 70 52 C76 60 82 59 88 54" fill="none" stroke="#f8fafc" strokeOpacity="0.35" strokeWidth="0.38" />
          <circle cx="50" cy="48" r="1.15" fill="#7dd3fc" />
          <circle cx="70" cy="52" r="0.9" fill="#86efac" />
          <circle cx="88" cy="54" r="0.85" fill="#fef3c7" />
        </svg>

        {packetPaths.map(({ label, y, delay, x, yMove }) => (
          <motion.div
            key={label}
            aria-hidden
            className="absolute left-[10%] z-10 rounded-full border border-white/10 bg-white/12 px-2.5 py-1 text-[10px] font-black tracking-[0.08em] text-white shadow-[0_16px_34px_-24px_rgba(0,0,0,0.85)] backdrop-blur will-change-transform"
            style={{ top: y }}
            initial={reduceMotion ? false : { x: 0, y: 0, opacity: 0, scale: 0.96 }}
            animate={reduceMotion ? undefined : { x, y: yMove, opacity: [0, 1, 0], scale: [0.96, 1, 0.98] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: 'linear', delay }}
          >
            {label}
          </motion.div>
        ))}

        <div className="absolute left-1/2 top-1/2 z-20 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-cyan-200/18 bg-cyan-300/10 shadow-[0_0_80px_rgba(125,211,252,0.22)] sm:h-24 sm:w-24">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#071019] shadow-[0_20px_70px_-22px_rgba(255,255,255,0.7)] sm:h-16 sm:w-16">
            <Code2 className="h-6 w-6 sm:h-7 sm:w-7" />
          </div>
        </div>

        {networkNodes.map(({ label, x, y, Icon }) => (
          <div
            key={label}
            className="absolute z-20 hidden -translate-x-1/2 -translate-y-1/2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 shadow-lg backdrop-blur-md sm:flex sm:items-center sm:gap-2"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <Icon className="h-4 w-4 text-cyan-200" />
            <span className="text-xs font-bold text-white/88">{label}</span>
          </div>
        ))}

        <div className="absolute left-3 right-3 top-3 z-20 grid grid-cols-2 gap-1.5 sm:hidden">
          {networkNodes.slice(0, 4).map(({ label, Icon }) => (
            <div key={`${label}-mobile`} className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.075] px-2 py-1.5 text-[10px] font-bold text-white/76">
              <Icon className="h-3.5 w-3.5 text-cyan-200" />
              {label}
            </div>
          ))}
        </div>

        <div className="absolute bottom-3 left-3 right-3 z-20 grid grid-cols-2 gap-1.5 sm:bottom-4 sm:left-4 sm:right-4 sm:grid-cols-4 sm:gap-2">
          {chainRoutes.map((route) => (
            <div
              key={route}
              className="rounded-lg border border-white/8 bg-white/[0.075] px-2 py-1.5 text-center text-[10px] font-extrabold tracking-[0.08em] text-white/70 sm:px-2.5 sm:py-2 sm:text-[11px] sm:tracking-[0.12em]"
            >
              {route}
            </div>
          ))}
        </div>
      </div>

      <div className="relative mt-3 grid gap-2 sm:mt-4 sm:grid-cols-[1fr_0.8fr] sm:gap-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.07] p-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/45">Quote response</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:gap-3 sm:text-sm">
            <div><span className="text-white/40">Asset</span><p className="font-extrabold">USDT / TRC20</p></div>
            <div><span className="text-white/40">Receive</span><p className="font-extrabold">INR 98,700</p></div>
            <div><span className="text-white/40">Binding</span><p className="font-extrabold">false</p></div>
            <div><span className="text-white/40">Expires</span><p className="font-extrabold">5 minutes</p></div>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-300/12 bg-emerald-300/8 p-4">
          <Banknote className="h-5 w-5 text-emerald-200" />
          <p className="mt-3 text-sm font-extrabold">₹ payout path after production approval.</p>
          <p className="mt-1 text-xs leading-5 text-white/52">Sandbox never creates live orders or moves funds.</p>
        </div>
      </div>
    </div>
  )
}

type ApiCodePanelProps = {
  title?: string
  code: string
}

export function ApiCodePanel({ title = 'quote.ts', code }: ApiCodePanelProps) {
  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-[1rem] border border-white/10 bg-[#071019] text-white shadow-[0_34px_110px_-74px_rgba(0,0,0,0.9)] sm:rounded-[1.35rem]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400 sm:h-3 sm:w-3" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400 sm:h-3 sm:w-3" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 sm:h-3 sm:w-3" />
        </div>
        <span className="text-[10px] font-semibold text-white/45 sm:text-xs">{title}</span>
      </div>
      <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words p-3 text-[10px] leading-5 text-slate-200 sm:whitespace-pre sm:p-4 sm:text-sm sm:leading-7">
        <code>{code}</code>
      </pre>
    </div>
  )
}

export function IntegrationRail({ items }: { items: string[] }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-background/80 py-3 shadow-sm">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-background to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-background to-transparent" />
      <div className="flex gap-3 overflow-x-auto px-3 pb-1">
        {items.map((item) => (
          <span
            key={item}
            className="inline-flex h-11 shrink-0 items-center rounded-full border border-border/80 bg-secondary/38 px-4 text-sm font-extrabold text-foreground shadow-sm"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

export function TrustPill({ label, active = false }: { label: string; active?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-extrabold ring-1',
        active
          ? 'bg-emerald-400/12 text-emerald-100 ring-emerald-300/18'
          : 'bg-white/[0.06] text-white/70 ring-white/10',
      )}
    >
      {active ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
      {label}
    </span>
  )
}

export const developerProofItems = [
  { label: 'Hashed API keys', Icon: LockKeyhole },
  { label: 'Stable error codes', Icon: ShieldCheck },
  { label: 'Request IDs', Icon: RadioTower },
  { label: 'Server-side INR quotes', Icon: Banknote },
]
