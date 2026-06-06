"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

const loadingMessages = [
  "Verifying credentials...",
  "Securing session...",
  "Loading dashboard...",
];

export function AuthLoadingOverlay({ show }: { show: boolean }) {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (!show) {
      setMessageIndex(0);
      return;
    }

    const id = window.setInterval(() => {
      setMessageIndex((index) => (index + 1) % loadingMessages.length);
    }, 850);

    return () => window.clearInterval(id);
  }, [show]);

  return (
    <div
      className={`fixed inset-0 z-[10000] flex items-center justify-center bg-background/88 px-6 backdrop-blur-md transition-opacity duration-200 ${
        show ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
      aria-live="polite"
      aria-busy={show}
    >
      <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-white/90 p-8 text-center shadow-[0_28px_90px_rgba(15,25,30,0.18)]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <div className="relative flex h-10 w-10 items-center justify-center">
            <span className="absolute inset-0 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
            <ShieldCheck className="h-5 w-5" />
          </div>
        </div>
        <p className="font-serif text-2xl font-semibold text-foreground">
          Signing you in
        </p>
        <p className="mt-2 min-h-6 text-sm font-medium text-muted-foreground transition-opacity">
          {loadingMessages[messageIndex]}
        </p>
      </div>
    </div>
  );
}
