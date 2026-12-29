"use client";

import { type CSSProperties, FormEvent, useEffect, useRef, useState } from "react";

type State = "idle" | "sending" | "sent" | "error";

export default function EnquiryForm({ accessKey, fallbackEmail }: { accessKey: string; fallbackEmail: string }) {
  const [state, setState] = useState<State>("idle");
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState({ name: "", email: "", height: 0, from: "" });
  const send = useRef<HTMLButtonElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state === "sent") thanks.current?.focus({ preventScroll: true });
  }, [state]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    if (data.botcheck) return; // honeypot
    if (!accessKey) {
      setState("error");
      setMsg(
        fallbackEmail
          ? `The form isn't connected yet. Please email ${fallbackEmail} instead.`
          : "The form isn't connected yet (missing Web3Forms key).",
      );
      return;
    }
    setState("sending");
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ...data,
          access_key: accessKey,
          subject: `New enquiry from ${data.name || "the website"}`,
          from_name: "Earth & Ethos website",
        }),
      });
      const json = await res.json();
      if (json.success) {
        // the thank-you opens out of the button that was pressed, in the space the form had
        const f = form.getBoundingClientRect(), b = send.current?.getBoundingClientRect() ?? f;
        setSent({
          name: String(data.name).trim().split(/\s+/)[0],
          email: String(data.email),
          height: f.height,
          from: `inset(${b.top - f.top}px ${f.right - b.right}px ${f.bottom - b.bottom}px ${b.left - f.left}px)`,
        });
        setState("sent");
      } else {
        setState("error");
        setMsg(json.message || "Something went wrong. Please try again.");
      }
    } catch {
      setState("error");
      setMsg("Couldn't reach the server. Check your connection and try again.");
    }
  }

  if (state === "sent") {
    return (
      <div className="sent" role="status" style={{ minHeight: sent.height, "--from": sent.from } as CSSProperties}>
        <svg className="sent__tick" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="21" pathLength={1} />
          <path d="M15 24.5l6.5 6.5L33.5 18" pathLength={1} />
        </svg>
        <p className="display" ref={thanks} tabIndex={-1}>Thank you, {sent.name}.</p>
        <p>Your message is with the studio. The reply will come to {sent.email}.</p>
        <button className="link" onClick={() => setState("idle")}>Send another message</button>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={submit} noValidate={false}>
      <input type="checkbox" name="botcheck" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="field">
        <label htmlFor="f-name">Your name</label>
        <input id="f-name" name="name" required autoComplete="name" />
      </div>
      <div className="form__row">
        <div className="field">
          <label htmlFor="f-email">Email</label>
          <input id="f-email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="f-phone">Phone <span>(optional)</span></label>
          <input id="f-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" />
        </div>
      </div>
      <div className="form__row">
        <div className="field">
          <label htmlFor="f-type">What are you planning?</label>
          <select id="f-type" name="project_type" defaultValue="">
            <option value="" disabled>Choose one</option>
            <option>A new home</option>
            <option>Interiors</option>
            <option>Renovation or rebuild</option>
            <option>Institutional or commercial building</option>
            <option>Something else</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-site">Where is the site? <span>(optional)</span></label>
          <input id="f-site" name="site_location" placeholder="Area, city" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="f-msg">Tell us about the project</label>
        <textarea id="f-msg" name="message" rows={4} required placeholder="Plot size, timeline, what matters most to you…" />
      </div>
      <label className="form__consent">
        <input type="checkbox" name="consent" value="Agreed" required />
        <span>
          I agree that Earth &amp; Ethos may use these details to reply to my enquiry. I can withdraw this at any time. See the{" "}
          <a href="/privacy/">privacy notice</a>.
        </span>
      </label>
      <div className="form__foot">
        <button ref={send} className="btn btn--solid" type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Send message"}
        </button>
      </div>
      {state === "error" && (
        <p className="form__error" role="alert">
          <strong>Your message has not been sent.</strong> {msg}
        </p>
      )}
    </form>
  );
}
