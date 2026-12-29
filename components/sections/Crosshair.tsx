"use client";

import { useEffect, useRef } from "react";

/** Drafting crosshair: over the drawing board the pointer is tracked in millimetres, under the sheets. */
export default function Crosshair() {
  const root = useRef<HTMLDivElement>(null);
  const read = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = root.current, area = el?.parentElement;
    if (!el || !area || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const mm = (px: number) => Math.max(0, Math.round((px * 25.4) / 96));
    const move = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty("--cx", `${x}px`);
      el.style.setProperty("--cy", `${y}px`);
      el.dataset.on = "1";
      el.dataset.sheet = (e.target as Element).closest(".sheet") ? "1" : "0";
      el.dataset.flip = x > r.width - 170 ? "1" : "0";
      if (read.current) read.current.textContent = `${mm(x)}, ${mm(y)} mm`;
    };
    const leave = () => (el.dataset.on = "0");
    area.addEventListener("pointermove", move, { passive: true });
    area.addEventListener("pointerleave", leave);
    return () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
    };
  }, []);
  return (
    <div ref={root} className="cross" aria-hidden="true">
      <i />
      <i />
      <span ref={read} />
    </div>
  );
}
