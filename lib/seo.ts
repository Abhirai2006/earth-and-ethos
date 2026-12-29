import type { Metadata } from "next";
import { site, absoluteUrl } from "./site";
import type { Project } from "@/content/projects";
import { imageSet } from "./images";

export const defaultDescription =
  "Earth & Ethos is an architecture, planning and interior design studio in Bengaluru, led by Ar. Santhosh K S. We design sustainable homes and buildings that draw on Karnataka's traditional ways of building.";

/** Raise this whenever the preview pictures are remade, so apps fetch the new ones. */
const PREVIEW = "?v=2";

export function pageMeta({
  title,
  description = defaultDescription,
  path = "/",
  image = "/og.jpg",
}: {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
}): Metadata {
  const url = absoluteUrl(path);
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: site.name,
      locale: site.locale,
      title: title ? `${title} | ${site.name}` : `${site.name} | Architects in ${site.city}`,
      description,
      images: [{ url: image + PREVIEW, width: 1200, height: 630, alt: `${site.name}, architecture studio in ${site.city}` }],
    },
    twitter: { card: "summary_large_image", images: [image + PREVIEW] },
  };
}

const clean = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined && !(Array.isArray(v) && !v.length)));

export function organizationLd() {
  const c = site.contact;
  return clean({
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": absoluteUrl("/#studio"),
    name: site.name,
    alternateName: "Earth & Ethos Architects",
    description: defaultDescription,
    url: site.url,
    logo: absoluteUrl("/logo.png"),
    image: absoluteUrl("/og.jpg"),
    hasMap: c.mapsUrl,
    email: c.email,
    telephone: c.phone,
    address: clean({
      "@type": "PostalAddress",
      streetAddress: c.streetAddress,
      postalCode: c.postalCode,
      addressLocality: site.city,
      addressRegion: site.region,
      addressCountry: site.country,
    }),
    areaServed: site.areaServed.map((n) => ({ "@type": "Place", name: n })),
    knowsAbout: ["Architecture", "Interior design", "Planning", "Sustainable architecture", "Vernacular architecture"],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Services",
      itemListElement: site.services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s } })),
    },
    founder: {
      "@type": "Person",
      "@id": absoluteUrl("/#founder"),
      name: site.founder.title,
      jobTitle: "Architect, Founder",
      image: absoluteUrl("/images/founder/santhosh-880.webp"),
      url: absoluteUrl("/#founder"),
      alumniOf: [
        { "@type": "CollegeOrUniversity", name: "BMS College of Architecture" },
        { "@type": "CollegeOrUniversity", name: "Indian Institute of Science" },
      ],
    },
    sameAs: [site.social.instagram, site.social.linkedin].filter(Boolean),
  });
}

/** The site itself: gives search engines the site name to show ("Earth & Ethos"). */
export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: site.name,
    alternateName: ["Earth and Ethos", "Earth & Ethos Architects"],
    url: absoluteUrl("/"),
    inLanguage: ["en-IN", "kn-IN"],
    publisher: { "@id": absoluteUrl("/#studio") },
  };
}

/** The projects page: an ordered list of every project page. */
export function workListLd(list: Project[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Projects by Earth & Ethos",
    itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.title, url: absoluteUrl(`/work/${p.slug}/`) })),
  };
}

export function projectLd(p: Project) {
  const img = imageSet(p.cover.k);
  return [
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: p.title,
      about: p.typology,
      description: p.summary,
      url: absoluteUrl(`/work/${p.slug}/`),
      image: absoluteUrl(img.src),
      creator: { "@id": absoluteUrl("/#studio") },
      ...(p.location ? { locationCreated: { "@type": "Place", name: p.location } } : {}),
      creativeWorkStatus: p.status === "completed" ? "Completed" : "In progress",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Projects", item: absoluteUrl("/work/") },
        { "@type": "ListItem", position: 3, name: p.title, item: absoluteUrl(`/work/${p.slug}/`) },
      ],
    },
  ];
}

