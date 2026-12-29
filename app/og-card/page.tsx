import { projects } from "@/content/projects";
import { site } from "@/lib/site";
import { imageSet } from "@/lib/images";
import LogoMark from "@/components/Logo";
import "./og-card.css";

// The link-preview cards (WhatsApp, LinkedIn, X), laid out with the site's own
// fonts and logo. `npm run og` photographs each card to /og.jpg and
// /og/<slug>.jpg. Not linked from anywhere and not indexed.
export const metadata = { title: "Preview cards", robots: { index: false, follow: false } };

// WhatsApp often shows only a small square cut from the middle, so everything that has to be read
// stays inside the middle 630 px of the 1200 x 630 card, and is large enough for a thumbnail.
export default function OgCards() {
  return (
    <div className="ogc-sheet">
      <section className="ogc ogc--home" data-og="og.jpg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageSet("athreya-mane/6a86ee29").src} alt="" style={{ objectPosition: "26% 50%" }} />
        <div className="ogc__plate">
          <LogoMark className="ogc__mark" title={null} outline="#f6f2ea" />
          <p className="ogc__name">Earth &amp; Ethos</p>
          <p className="ogc__line">Architects in {site.city}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageSet("gurukrupa/20240617-074438").src} alt="" />
      </section>
      {projects.map((p) => (
        <section key={p.slug} className="ogc" data-og={`og/${p.slug}.jpg`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ogc__photo" src={imageSet(p.cover.k).src} alt="" />
          <div className="ogc__shade" />
          <div className="ogc__badge">
            <LogoMark className="ogc__mark" title={null} outline="#f6f2ea" />
            <p className="ogc__name">Earth &amp; Ethos</p>
          </div>
          <div className="ogc__foot">
            <h1 className={p.title.length > 14 ? "is-long" : undefined}>{p.title.split(" ").map((w, i) => <span key={i}>{i ? " " : ""}<b>{w}</b></span>)}</h1>
            <p>{p.status === "ongoing" ? `${p.typology} (design render)` : p.typology}</p>
          </div>
        </section>
      ))}
    </div>
  );
}
