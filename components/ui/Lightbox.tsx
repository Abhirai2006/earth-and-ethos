"use client";

import { ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export type LbItem = { src: string; srcSet: string; alt: string; caption?: string; w: number; h: number };

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the big picture has to start so that it sits exactly over its (cropped) thumbnail. */
function overThumb(big: DOMRect, thumb: DOMRect) {
  const k = Math.max(thumb.width / big.width, thumb.height / big.height);
  const x = thumb.left + thumb.width / 2 - (big.left + big.width / 2);
  const y = thumb.top + thumb.height / 2 - (big.top + big.height / 2);
  const cx = Math.max(0, (1 - thumb.width / (big.width * k)) * 50), cy = Math.max(0, (1 - thumb.height / (big.height * k)) * 50);
  return { transform: `translate(${x}px, ${y}px) scale(${k})`, clipPath: `inset(${cy}% ${cx}%)` };
}

/**
 * Wrap any server-rendered grid. Elements with data-lb="<index>" open the lightbox at that index:
 * the picture grows out of its thumbnail and shrinks back into it. Keyboard: arrows to move, Esc to
 * close. Touch: the picture follows the finger, and pulls back at the first and last one.
 */
export default function LightboxGroup({ items, children, className }: { items: LbItem[]; children: ReactNode; className?: string }) {
  const [i, setI] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const how = useRef<"grow" | "next" | "prev">("grow");
  const closing = useRef(false);
  const touch = useRef({ x: 0, on: false });

  const thumbOf = (n: number) => root.current?.querySelector<HTMLElement>(`[data-lb="${n}"]`) ?? null;

  const step = useCallback((d: number) => {
    how.current = d > 0 ? "next" : "prev";
    setI((v) => (v === null ? v : (v + d + items.length) % items.length));
  }, [items.length]);

  const close = useCallback(() => {
    if (closing.current) return;
    const done = () => {
      closing.current = false;
      setI(null);
      opener.current?.focus({ preventScroll: true });
    };
    const big = img.current, t = i === null ? null : thumbOf(i);
    const r = t?.getBoundingClientRect();
    if (still() || !big || !r || r.bottom < 0 || r.top > window.innerHeight) return done();
    closing.current = true;
    opener.current = t;
    box.current?.animate([{ backgroundColor: "rgba(12, 15, 16, 0)" }], { duration: 300, easing: EASE, fill: "forwards" });
    big.animate([{ transform: "none", clipPath: "inset(0)" }, overThumb(big.getBoundingClientRect(), r)], { duration: 300, easing: EASE, fill: "forwards" }).onfinish = done;
  }, [i]);

  // bring the picture in: from its thumbnail when opening, from the side when moving along
  useLayoutEffect(() => {
    const big = img.current;
    if (i === null || !big || still()) return;
    if (how.current === "grow") {
      const r = opener.current?.getBoundingClientRect();
      if (r) big.animate([overThumb(big.getBoundingClientRect(), r), { transform: "none", clipPath: "inset(0)" }], { duration: 380, easing: EASE });
    } else {
      const from = how.current === "next" ? 56 : -56;
      big.animate([{ transform: `translateX(${from}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 260, easing: EASE });
    }
  }, [i]);

  useEffect(() => {
    if (i === null) return;
    document.documentElement.classList.add("is-locked");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Tab") {
        // keep the focus inside: previous, next, close
        const f = Array.from(box.current?.querySelectorAll<HTMLElement>("button") ?? []);
        const at = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("is-locked");
      window.removeEventListener("keydown", onKey);
    };
  }, [i, close, step]);
  const open = i !== null;
  useEffect(() => {
    if (open) closeBtn.current?.focus({ preventScroll: true });
  }, [open]);

  const item = i === null ? null : items[i];
  return (
    <div
      ref={root}
      className={className}
      onClick={(e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>("[data-lb]");
        if (!t) return;
        e.preventDefault();
        opener.current = t;
        how.current = "grow";
        setI(Number(t.dataset.lb));
      }}
    >
      {children}
      {item && (
        <div
          ref={box}
          className="lb"
          role="dialog"
          aria-modal="true"
          aria-label={`Image ${i! + 1} of ${items.length}`}
          onClick={(e) => e.target === e.currentTarget && close()}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, on: e.touches.length === 1 })}
          onTouchMove={(e) => {
            if (!touch.current.on || e.touches.length > 1 || !img.current) return void (touch.current.on = false);
            const dx = e.touches[0].clientX - touch.current.x;
            const edge = (i === 0 && dx > 0) || (i === items.length - 1 && dx < 0);
            // past the first or last picture it still moves, but less and less
            img.current.style.transform = `translateX(${edge ? Math.sign(dx) * 90 * (1 - Math.exp(-Math.abs(dx) / 180)) : dx}px)`;
          }}
          onTouchEnd={(e) => {
            const big = img.current;
            if (!touch.current.on || !big) return;
            touch.current.on = false;
            const dx = e.changedTouches[0].clientX - touch.current.x;
            const edge = (i === 0 && dx > 0) || (i === items.length - 1 && dx < 0);
            const at = big.style.transform;
            big.style.transform = "";
            if (!edge && Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
            else if (at && !still()) big.animate([{ transform: at }, { transform: "none" }], { duration: 420, easing: EASE });
          }}
        >
          <figure className="lb__fig">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={img} key={item.src} src={item.src} srcSet={item.srcSet} sizes="94vw" alt={item.alt} width={item.w} height={item.h} />
            <figcaption>
              <span>{item.caption ?? item.alt}</span>
              <span className="lb__count">
                {i! + 1} / {items.length}
              </span>
            </figcaption>
          </figure>
          <button className="lb__btn lb__prev" onClick={() => step(-1)} aria-label="Previous image">←</button>
          <button className="lb__btn lb__next" onClick={() => step(1)} aria-label="Next image">→</button>
          <button ref={closeBtn} className="lb__close" onClick={close}>Close</button>
        </div>
      )}
    </div>
  );
}
