"use client";

import { useEffect, useRef } from "react";
import Picture from "@/components/Picture";

/**
 * The exposed brick wall at Gurukrupa, at night. A pool of light follows the pointer across it;
 * on touch screens it crosses the wall as the page scrolls. Reduced motion: the light stays put.
 */
export default function BrickWall() {
  const wall = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wall.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const light = (x: number, y: number) => {
      el.style.setProperty("--x", `${x.toFixed(1)}%`);
      el.style.setProperty("--y", `${y.toFixed(1)}%`);
    };
    if (window.matchMedia("(hover: hover)").matches) {
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        light(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
      };
      el.addEventListener("pointermove", move);
      return () => el.removeEventListener("pointermove", move);
    }
    const scroll = () => {
      const r = el.getBoundingClientRect();
      if (r.top > window.innerHeight || r.bottom < 0) return;
      const p = 1 - r.bottom / (window.innerHeight + r.height); // 0 as it comes in, 1 as it leaves
      light(10 + p * 110, 45);
    };
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  return (
    <div ref={wall} className="wall" aria-hidden="true">
      <Picture k="gurukrupa/20240617-074438" alt="" sizes="100vw" />
    </div>
  );
}
