"use client";

import { useEffect } from "react";

const PULL = 0.14, MOST = 6;

/** Buttons lean a few pixels towards the pointer. Mouse only, and off when motion is reduced. */
export default function Magnet() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let held: HTMLElement | null = null;
    const release = () => {
      if (held) held.style.translate = "";
      held = null;
    };
    const move = (e: PointerEvent) => {
      const btn = (e.target as Element | null)?.closest?.<HTMLElement>(".btn:not(.header .btn), .fab") ?? null;
      if (btn !== held) release();
      if (!btn) return;
      held = btn;
      const r = btn.getBoundingClientRect();
      const lean = (d: number) => Math.max(-MOST, Math.min(MOST, d * PULL)).toFixed(1);
      btn.style.translate = `${lean(e.clientX - r.left - r.width / 2)}px ${lean(e.clientY - r.top - r.height / 2)}px`;
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    return () => {
      release();
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", release);
    };
  }, []);
  return null;
}
