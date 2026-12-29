"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { site } from "@/lib/site";
import { CHAPTERS } from "./chapters";
import type { Ambience } from "@/lib/ambience";

const isNightHour = () => {
  const h = new Date().getHours();
  return h >= 19 || h < 6;
};

function hasWebGL2() {
  try {
    return !!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }) // null without a real graphics chip;
  } catch {
    return false;
  }
}

export default function Hero() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"3d" | "static">("3d");
  const [ready, setReady] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [started, setStarted] = useState(false);
  const [sound, setSound] = useState(false);
  const [night, setNight] = useState(false);
  const houseRef = useRef<import("./ModelHouse").ModelHouse | null>(null);
  const amb = useRef<Ambience | null>(null);
  const place = useRef({ inside: 0, present: 1 });
  const nightAudio = useRef(0); // 0 = day/evening, 1 = night, from the scene's own dusk

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !hasWebGL2()) {
      // one-time capability check on mount (needs window); not derived state
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode("static");
      return;
    }
    const el = section.current!;
    const cv = canvas.current!;
    const mobile = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
    let house: import("./ModelHouse").ModelHouse | null = null;
    let disposed = false;

    const progress = () => {
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    };
    const paint = () => {
      const p = progress();
      house?.setProgress(p);
      const inside = Math.min(1, Math.max(0, (p - 0.62) / 0.14));
      const present = p > 0.97 ? Math.max(0, 1 - (p - 0.97) / 0.03) : 1;
      place.current = { inside, present };
      amb.current?.setPlace(inside, present);
      el.style.setProperty("--p", p.toFixed(4));
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      setStarted(p > 0.03);
    };
    const onResize = () => {
      house?.resize(cv.clientWidth, cv.clientHeight);
      paint();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) house?.start();
        else house?.stop();
        amb.current?.setPlace(place.current.inside, e.isIntersecting ? place.current.present : 0);
      },
      { rootMargin: "100px" },
    );

    import("./ModelHouse").then(({ ModelHouse }) => {
      if (disposed) return;
      try {
        house = new ModelHouse(cv, { mobile });
      } catch {
        setMode("static");
        return;
      }
      houseRef.current = house;
      const n = isNightHour();
      house.setNight(n, true);
      setNight(n);
      house.onReady = () => setReady(true);
      house.onAtmosphere = (k) => {
        nightAudio.current = k;
        amb.current?.setNight(k);
      };
      house.onFail = () => {
        io.disconnect();
        house?.dispose();
        house = null;
        houseRef.current = null;
        // The still picture is far shorter than the walk. In the middle of it, hold the full length so
        // the page never jumps, and let it shrink once the visitor has gone past.
        const settle = () => {
          const before = el.offsetHeight, y = window.scrollY;
          const past = y > before - window.innerHeight * 0.2;
          if (!past && y > window.innerHeight * 0.1) return false;
          window.removeEventListener("scroll", settle);
          delete el.dataset.held;
          if (past) window.scrollTo({ top: Math.max(0, y - (before - el.offsetHeight)), behavior: "instant" });
          return true;
        };
        el.dataset.held = "1";
        flushSync(() => setMode("static"));
        if (!settle()) window.addEventListener("scroll", settle, { passive: true });
      };
      house.onChapter = (i) => setChapter(i);
      house.resize(cv.clientWidth, cv.clientHeight);
      paint();
      io.observe(el);
      house.start();
      // the canvas fades in over the placeholder drawing once the model has loaded (onReady)
    });

    window.addEventListener("scroll", paint, { passive: true });
    window.addEventListener("resize", onResize);
    paint();
    return () => {
      disposed = true;
      io.disconnect();
      window.removeEventListener("scroll", paint);
      window.removeEventListener("resize", onResize);
      house?.dispose();
      amb.current?.close();
    };
  }, []);

  const toggleSound = async () => {
    if (!amb.current) {
      const { Ambience } = await import("@/lib/ambience");
      amb.current = new Ambience();
    }
    if (sound) amb.current.disable();
    else {
      await amb.current.enable();
      amb.current.setNight(nightAudio.current);
      amb.current.setPlace(place.current.inside, place.current.present);
    }
    setSound(!sound);
  };
  const toggleNight = () => {
    houseRef.current?.setNight(!night);
    setNight(!night);
  };

  return (
    <section
      id="top"
      ref={section}
      className={`hero${started ? " is-walking" : ""}`}
      data-tone="dark"
      data-mode={mode}
      data-ready={ready ? "1" : "0"}
      aria-label="Introduction"
    >
      <div className="hero__sticky">
        <canvas ref={canvas} className="hero__canvas" aria-hidden="true" />
        <div className="hero__scrim" aria-hidden="true" />

        <div className="hero__title">
          <h1>
            <span className="hero__brand">Earth &amp; Ethos</span>{" "}
            <span className="hero__services">Architecture, Planning &amp; Interiors</span>
          </h1>
          <p className="hero__intro">
            Homes and buildings that suit their site, their climate and the people in them. Designed by Ar.{" "}
            {site.founder.name}.
          </p>
        </div>

        <p className="hero__credit" aria-live="polite">
          <span className="hero__room">{CHAPTERS[chapter].label}</span>
        </p>

        <div className="hero__cue" aria-hidden="true">
          <span>Scroll to build, then walk in</span>
          <i />
        </div>
        <div className="hero__veil" aria-hidden="true" />
        <div className="hero__hud">
          {mode === "3d" && (
            <>
              <button className="hero__tog" onClick={toggleNight} aria-pressed={night} aria-label={night ? "Night: switch the house to evening" : "Evening: switch the house to night"}>
                <i className="swapicon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" data-on={night}>
                    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor" />
                  </svg>
                  <svg viewBox="0 0 24 24" data-on={!night} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <circle cx="12" cy="12" r="4.2" />
                    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
                  </svg>
                </i>
                <span>{night ? "Night" : "Evening"}</span>
              </button>
              <button className="hero__tog" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? "Sound on: turn it off" : "Sound off: turn it on"}>
                <i className="swapicon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" data-on={sound} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke="none" />
                    <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11" />
                  </svg>
                  <svg viewBox="0 0 24 24" data-on={!sound} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke="none" />
                    <path d="M16 9.5l5 5M21 9.5l-5 5" />
                  </svg>
                </i>
                <span>{sound ? "Sound on" : "Sound off"}</span>
              </button>
            </>
          )}
          <a className="hero__skip" href="#foyer">Skip</a>
          <div className="hero__bar" aria-hidden="true"><div ref={bar} /></div>
        </div>
      </div>
    </section>
  );
}
