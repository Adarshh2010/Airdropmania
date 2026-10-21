"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Reveals .hp-reveal / .hp-reveal-scale elements as they scroll into view.
 * Sections are visible without JavaScript; the hidden state only applies
 * once this script adds html.hp-js. Siblings in the same list are staggered.
 */
export function ScrollReveal() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;

    const items = Array.from(document.querySelectorAll<HTMLElement>(".hp .hp-reveal, .hp .hp-reveal-scale"));
    // Elements already on screen at load stay visible (no flash).
    const vh = window.innerHeight;
    for (const el of items) {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.92) el.classList.add("is-in");
      const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
      const index = siblings.indexOf(el);
      if (index > 0 && siblings.length > 1) el.style.setProperty("--hp-delay", `${Math.min(index, 5) * 70}ms`);
    }
    root.classList.add("hp-js");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    for (const el of items) if (!el.classList.contains("is-in")) observer.observe(el);

    return () => {
      observer.disconnect();
      root.classList.remove("hp-js");
    };
  }, []);

  return null;
}

/**
 * Closing call-to-action shell: as it scrolls in, the box grows from an inset
 * rounded card to full width and its content rises into place.
 */
export function ExpandOnScroll({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--p", "1");
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the box top reaches the bottom of the screen, 1 when it is 35% from the top.
      const progress = (vh - rect.top) / (vh * 0.65);
      el.style.setProperty("--p", String(Math.max(0, Math.min(1, progress))));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="hp-cta-shell">
      {children}
    </div>
  );
}
