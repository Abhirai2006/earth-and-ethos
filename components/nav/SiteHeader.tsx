"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import LogoMark from "@/components/Logo";
import FloorPlan from "./FloorPlan";
import { stops } from "@/lib/rooms";

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const onHome = pathname === "/";
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("top");
  const [tone, setTone] = useState<"dark" | "light">(onHome ? "dark" : "light");
  const [scrolled, setScrolled] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLElement>(null);

  // which room is under the middle of the screen, and what tone is under the header
  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 24);
      // the sun crosses the glass once over the length of the page
      const span = document.documentElement.scrollHeight - window.innerHeight;
      bar.current?.style.setProperty("--sun", (span > 0 ? Math.min(1, window.scrollY / span) : 0).toFixed(4));
      // the section just below the header, from the layout: a hit test would find the
      // browser's own cover while one page is changing into the next
      let toneEl: HTMLElement | null = null;
      for (const el of document.querySelectorAll<HTMLElement>("main [data-tone]:not(.intro)")) {
        const r = el.getBoundingClientRect();
        if (r.height && r.top <= 80 && r.bottom > 80) toneEl = el; // the last match is the innermost
      }
      setTone((toneEl?.dataset.tone as "dark" | "light") ?? "light");
      if (!onHome) return;
      const mid = window.innerHeight * 0.45;
      let current = "top";
      for (const r of stops) {
        const el = document.getElementById(r.id);
        if (el && el.getBoundingClientRect().top <= mid) current = r.id;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [onHome, open, pathname]);

  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("is-locked");
    const first = dialog.current?.querySelector<HTMLElement>("a, button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && dialog.current) {
        const f = dialog.current.querySelectorAll<HTMLElement>("a, button");
        const a = f[0], b = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
        else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("is-locked");
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const href = (id: string) => (onHome ? `#${id}` : `/#${id}`);
  const go = (id: string) => {
    setOpen(false);
    if (id === "archive") { router.push("/work/"); return; } // the Archives room is the projects page
    if (onHome) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    else router.push(`/#${id}`);
  };
  const activeRoom = stops.find((r) => r.id === active);

  return (
    <>
      <header ref={bar} className={`header header--${tone}${scrolled ? " is-scrolled" : ""}${open ? " is-open" : ""}`}>
        <Link href="/" className="header__brand" aria-label="Earth & Ethos home page">
          <LogoMark className="header__mark" title={null} />
          <span className="header__name">Earth &amp; Ethos</span>
        </Link>
        <div className="header__right">
          {onHome && (
            <div className="header__where" aria-hidden="true">
              <FloorPlan active={active} className="header__plan" />
              <span>
                <small>You are in</small>
                {activeRoom?.room}
              </span>
            </div>
          )}
          <Link href={pathname.startsWith("/kn") ? "/" : "/kn/"} className="header__lang" hrefLang={pathname.startsWith("/kn") ? "en-IN" : "kn-IN"} lang={pathname.startsWith("/kn") ? "en" : "kn"}>
            {pathname.startsWith("/kn") ? "English" : "ಕನ್ನಡ"}
          </Link>
          <Link href={href("desk")} className="btn btn--solid header__cta">
            Start a project
          </Link>
          <button
            ref={button}
            className="header__menu"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <span className="header__burger" aria-hidden="true"><i /><i /></span>
            <span>{open ? "Close" : "Floor plan"}</span>
          </button>
        </div>
      </header>

      <div
        id="site-menu"
        ref={dialog}
        className={`menu${open ? " is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        hidden={!open}
      >
        <div className="menu__inner">
          <div className="menu__plan">
            <FloorPlan active={active} interactive onPick={go} />
            <p className="menu__note">Ground floor plan. Pick a room.</p>
          </div>
          <nav aria-label="Rooms">
            <ol className="menu__list">
              {stops.map((r, i) => (
                <li key={r.id}>
                  <a href={href(r.id)} onClick={(e) => { e.preventDefault(); go(r.id); }} aria-current={active === r.id ? "true" : undefined}>
                    <span className="menu__no">{String(i).padStart(2, "0")}</span>
                    <span className="menu__room">{r.room}</span>
                    <span className="menu__label">{r.label}</span>
                  </a>
                </li>
              ))}
              <li>
                <Link href="/work/" onClick={() => setOpen(false)}>
                  <span className="menu__no" aria-hidden="true">+</span>
                  <span className="menu__room">Archives</span>
                  <span className="menu__label">All projects</span>
                </Link>
              </li>
            </ol>
            <Link href={href("desk")} className="btn btn--solid menu__cta" onClick={(e) => { e.preventDefault(); go("desk"); }}>
              Start a project
            </Link>
          </nav>
          <button className="menu__close" onClick={close}>Close</button>
        </div>
      </div>
    </>
  );
}
