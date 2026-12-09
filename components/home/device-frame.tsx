import type { ReactNode } from "react";

/**
 * Realistic phone shell: brushed titanium edge, side buttons, black bezel,
 * Dynamic Island, status bar and a soft glass reflection over the screen.
 */
export function DeviceFrame({
  children,
  className = "",
  screenClassName = "",
}: {
  children: ReactNode;
  className?: string;
  screenClassName?: string;
}) {
  return (
    <div className={`relative mx-auto w-full ${className}`} aria-hidden>
      {/* Side buttons */}
      <span className="absolute -left-[3px] top-[18%] h-8 w-[3px] rounded-l-sm bg-[linear-gradient(90deg,#55595e,#2a2d30)]" />
      <span className="absolute -left-[3px] top-[27%] h-14 w-[3px] rounded-l-sm bg-[linear-gradient(90deg,#55595e,#2a2d30)]" />
      <span className="absolute -left-[3px] top-[39%] h-14 w-[3px] rounded-l-sm bg-[linear-gradient(90deg,#55595e,#2a2d30)]" />
      <span className="absolute -right-[3px] top-[30%] h-20 w-[3px] rounded-r-sm bg-[linear-gradient(270deg,#55595e,#2a2d30)]" />

      {/* Titanium band */}
      <div className="rounded-[52px] bg-[linear-gradient(145deg,#6b7075_0%,#2c2f33_18%,#1b1d20_50%,#3a3e43_82%,#7a7f85_100%)] p-[2.5px] shadow-[0_60px_120px_-50px_rgba(8,24,16,0.55),0_30px_60px_-40px_rgba(0,0,0,0.45)]">
        {/* Bezel */}
        <div className="rounded-[50px] bg-[#050606] p-[9px]">
          {/* Screen */}
          <div className={`relative overflow-hidden rounded-[41px] bg-[var(--hp-paper)] ${screenClassName}`}>
            <div className="relative z-10 flex items-center justify-between px-7 pb-1 pt-[14px] text-[12px] font-semibold text-[var(--hp-ink)]">
              <span className="hp-num">9:41</span>
              <span className="flex items-center gap-1.5">
                <svg viewBox="0 0 18 12" className="h-[10px] w-[15px] fill-current" aria-hidden>
                  <rect x="0" y="8" width="3" height="4" rx="1" />
                  <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
                  <rect x="10" y="3" width="3" height="9" rx="1" />
                  <rect x="15" y="0" width="3" height="12" rx="1" />
                </svg>
                <span className="relative h-[11px] w-[22px] rounded-[3.5px] border border-current/60 p-[1.5px] opacity-90">
                  <span className="block h-full w-[78%] rounded-[1.5px] bg-current" />
                </span>
              </span>
            </div>
            {/* Dynamic Island */}
            <span className="absolute left-1/2 top-[10px] z-20 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-[#050606]" />
            <div className="relative">{children}</div>
            {/* Glass reflection */}
            <span className="pointer-events-none absolute inset-0 z-30 bg-[linear-gradient(115deg,rgba(255,255,255,0.10)_0%,rgba(255,255,255,0.03)_28%,transparent_40%)]" />
            {/* Home indicator */}
            <span className="absolute bottom-2 left-1/2 z-20 h-[4px] w-[34%] -translate-x-1/2 rounded-full bg-[var(--hp-ink)] opacity-80" />
          </div>
        </div>
      </div>
    </div>
  );
}
