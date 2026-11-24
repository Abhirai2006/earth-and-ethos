import { projects } from "@/content/projects";
import { site } from "@/lib/site";
import { imageSet } from "@/lib/images";
import LogoMark from "@/components/Logo";
import "./og-card.css";

// The link-preview cards (WhatsApp, LinkedIn, X), laid out with the site's own
// fonts and logo. `npm run og` photographs each card to /og.jpg and
// /og/<slug>.jpg. Not linked from anywhere and not indexed.
export const metadata = { title: "Preview cards", robots: { index: false, follow: false } };

function Badge({ big }: { big?: boolean }) {
  return (
    <div className={`ogc__badge${big ? " ogc__badge--big" : ""}`}>
      <LogoMark className="ogc__mark" title={null} outline="#f6f2ea" />
      <div>
        <p className="ogc__name">Earth &amp; Ethos</p>
        <p className="ogc__tag">Architecture | Planning | Interiors</p>
      </div>
    </div>
  );
}

export default function OgCards() {
  const home = projects.find((p) => p.slug === "athreya") ?? projects[0];
  return (
    <div className="ogc-sheet">
      <section className="ogc" data-og="og.jpg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageSet(home.cover.k).src} alt="" />
        <div className="ogc__shade ogc__shade--home" />
        <div className="ogc__home">
          <Badge big />
          <p className="ogc__line">Architects in {site.city}</p>
        </div>
      </section>
      {projects.map((p) => (
        <section key={p.slug} className="ogc" data-og={`og/${p.slug}.jpg`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageSet(p.cover.k).src} alt="" />
          <div className="ogc__shade" />
          <Badge />
          <div className="ogc__foot">
            <h1 className={p.title.length > 20 ? "is-long" : undefined}>{p.title}</h1>
            <p>
              {[p.typology, p.location].filter(Boolean).join(", ")}
              {p.status === "ongoing" ? "  /  Design visualisation" : ""}
            </p>
          </div>
        </section>
      ))}
    </div>
  );
}
