// ─────────────────────────────────────────────────────────────
//  SITE CONFIG — the one place to edit business details.
//  Anything marked TODO is a placeholder: fill it in before launch.
//  Empty strings are hidden automatically on the site and left
//  out of the structured data, so nothing fake is ever published.
// ─────────────────────────────────────────────────────────────
export const site = {
  name: "Earth & Ethos",
  legalName: "Earth & Ethos", // TODO: confirm registered name (S&E registration certificate)
  tagline: "Architecture | Planning | Interiors",
  motto: "Rooted in purpose. Guided by design. Built to inspire.",
  // The live address. Canonical URLs, the sitemap, link previews and structured
  // data all use it. NEXT_PUBLIC_SITE_URL can override it, but should match.
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://earthandethosarchitects.com").replace(/\/$/, ""),
  locale: "en_IN",
  city: "Bengaluru",
  region: "Karnataka",
  country: "IN",

  founder: {
    name: "Santhosh K S",
    title: "Ar. Santhosh K S",
    role: "Founder",
  },

  contact: {
    email: "earthandethosarchitects@gmail.com",
    phone: "+91 78922 56399", // shown as written, dialled without spaces
    whatsapp: "917892256399", // digits only, with country code
    streetAddress: "#25 Gurukrupa, Ground Floor, 1st Cross, 2nd Phase, 7th Block, Hosakerehalli, Banashankari 3rd Stage",
    postalCode: "560085",
    mapsUrl: "https://maps.app.goo.gl/voDMnPYjLzh7jDWT8",
    hours: "", // TODO e.g. "Mon to Sat, 10:00 to 18:30"
  },

  social: {
    instagram: "https://www.instagram.com/earth_and_ethos_architects/",
    linkedin: "", // TODO full URL
  },

  // who built the site: the small line at the very bottom of the footer
  credit: {
    studio: { name: "DefineS", url: "https://sigmadef.com/" },
    developer: { name: "Abhishek Rai A", url: "https://portfoli0.abhirai2006.workers.dev/" },
  },

  // Council of Architecture registration number, e.g. "CA/2023/123456". Shown on the terms page once filled in.
  coaRegistration: "",

  areaServed: ["Bengaluru", "Karnataka"],
  services: ["Architecture", "Interior Design", "Planning", "Site Supervision"],
} as const;

export const web3formsKey = process.env.NEXT_PUBLIC_WEB3FORMS_KEY ?? "";
/** Cloudflare Web Analytics token (cookie-free). Leave empty to load nothing. */
export const cfBeaconToken = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? "";
/** Google Search Console "HTML tag" verification code (the content="..." value). */
export const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? "";

export const absoluteUrl = (path = "/") =>
  new URL(path.endsWith("/") || path.includes(".") ? path : `${path}/`, site.url).toString();
