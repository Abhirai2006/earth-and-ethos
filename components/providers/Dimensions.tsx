"use client";

import { useEffect } from "react";

/**
 * Writes each button's real width, in millimetres, on the button when it is hovered or focused.
 * The CSS draws it as a dimension line under the button, as on a drawing (see ".btn::after").
 */
export default function Dimensions() {
  useEffect(() => {
    const measure = (e: Event) => {
      const btn = (e.target as Element | null)?.closest?.<HTMLElement>(".btn");
      if (btn) btn.dataset.mm = `${Math.round((btn.offsetWidth * 25.4) / 96)} mm`; // 96 CSS px to the inch
    };
    document.addEventListener("pointerover", measure, { passive: true });
    document.addEventListener("focusin", measure);
    return () => {
      document.removeEventListener("pointerover", measure);
      document.removeEventListener("focusin", measure);
    };
  }, []);
  return null;
}
