"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Page changes as one movement: the new page wipes up over the old one, and a project's photograph
 * grows from the card that was clicked into the top of its page. Uses the browser's View
 * Transitions; where that is missing, or motion is reduced, links work exactly as before.
 */
export default function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const arrived = useRef<(() => void) | null>(null);

  useEffect(() => {
    arrived.current?.();
    arrived.current = null;
  }, [pathname]);

  useEffect(() => {
    if (!("startViewTransition" in document)) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onClick = (e: MouseEvent) => {
      if (still.matches || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname || /\.\w+$/.test(url.pathname)) return;
      e.preventDefault(); // Next's own link handler stands down when the default is prevented

      const photo = /^\/work\/[^/]+\/$/.test(url.pathname)
        ? (a.querySelector("img") ?? a.closest(".door, .sheet")?.querySelector("img") ?? null)
        : null;
      if (photo) photo.style.viewTransitionName = "project-photo";
      const go = () =>
        new Promise<void>((done) => {
          // never hold the screen for a slow connection: carry on without the effect
          const late = window.setTimeout(done, 900);
          arrived.current = () => {
            clearTimeout(late);
            done();
          };
          router.push(url.pathname + url.search + url.hash);
        });
      const t = document.startViewTransition(go);
      t.finished.catch(() => {}).finally(() => {
        if (photo) photo.style.viewTransitionName = "";
      });
      t.ready.catch(() => {});
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);
  return null;
}
