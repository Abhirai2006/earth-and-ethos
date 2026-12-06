# Earth & Ethos — website

Portfolio site for **Earth & Ethos** (Architecture | Planning | Interiors), Ar. Santhosh K S, Bengaluru.
Next.js 16 (App Router), fully static export, deployed on Cloudflare Pages.

## The idea

The page is a house you walk into.

1. **Opening.** The logo draws itself as a line drawing.
2. **Walk-in (hero).** The studio's own SketchUp house, rendered live with three.js (`components/hero/ModelHouse.ts`).
   The model is optimised to `public/models/house-web.glb` (desktop, about 9 MB) and `house-lite.glb` (phones, about 7 MB).
   To update it: export a new `.glb` from SketchUp and run `scripts/optimize-model.mjs` (see "Updating the 3D house" below).
   It starts as a line drawing, then a construction time-lapse follows real rules:
   - a physical sky, with the sun moving from morning to late afternoon so the shadows sweep across the facade,
   - walls laid in 85 mm brick courses,
   - jaali bricks and timber fins dropping into place under gravity, with dust where they land,
   - roof concrete that dries from dark to pale.
   Then the doors swing open on a spring and you walk into the hall. Inside there are sunlight shafts through the
   pergola, dust that glows only in the sun, and a swing moving with a pendulum's natural period, while the
   exposure adjusts the way your eyes do indoors. Grass and trees move in the wind. All textures are generated in
   code (`components/hero/textures.ts`). On slow GPUs the scene drops to lighter settings by itself.
3. After that, every section is a room on a floor plan (the **Floor plan** menu shows where you are):
   - **Foyer:** about the studio
   - **Study:** the founder
   - **Gallery:** completed works, each a doorway that opens to full-bleed as you scroll
   - **Drawing board:** ongoing works as drawing sheets with title blocks
   - **Material library:** craft details, in a lightbox
   - **Guest book:** testimonials
   - **Front desk:** contact
4. Every project has its own page at `/work/<slug>/` for SEO.

Reduced-motion users, and browsers without WebGL, get a still poster of the building instead of the 3D, with
no scroll choreography.

## Commands

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site → ./out  (must pass before deploying)
npm run lint
npm run images   # re-process photos: reads ../_raw/<folder>/*  → public/images + content/image-manifest.json
```

## Editing content

| What | Where |
| --- | --- |
| Phone, email, address, WhatsApp, Instagram, LinkedIn, hours | `lib/site.ts` (empty values are hidden automatically and left out of the SEO data) |
| About and founder text | `content/about.ts` |
| Projects (text, image choice, alt text) | `content/projects.ts` |
| Testimonials | `content/testimonials.ts` |
| Material-library images | `components/sections/Details.tsx` |
| Privacy / Terms text | `app/privacy/page.tsx`, `app/terms/page.tsx` |

### Adding photos to a project
1. Put the originals in `../_raw/<folder>/` (folder names are mapped in `scripts/process-images.mjs`).
2. `npm run images`. This writes responsive WebP files (640/1280/1920) with blur placeholders.
3. Reference them in `content/projects.ts` as `"<project>/<file-name-slug>"` with real alt text.

## Updating the 3D house
The model was exported from SketchUp as glTF Binary (`.glb`) and optimised with gltf-transform: specular/glossiness
converted to metal/roughness, the converter's IOR 1000 removed (it made every surface a mirror), duplicate materials merged,
meshes joined by material, the turned pillar mouldings, statue and lamps simplified, textures converted to WebP (1024 px
desktop, 512 px phones) and geometry meshopt-compressed. The scene measures the house in metres; if the architect moves the
door, the shrine wall or the courtyard, the camera path in `ModelHouse.ts` needs the new positions.

To optimise a new export: see the usage lines at the top of `scripts/optimize-model.mjs` (two commands, one per size).

## Deploy: GitHub → Cloudflare Pages → GoDaddy domain

1. Push this folder to a GitHub repo (GitHub Desktop is fine).
2. Cloudflare dashboard → **Workers & Pages → Create → Import a repository**, pick the repo.
   The site deploys as a Worker with static assets (see `wrangler.jsonc`), so use these settings:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Build output directory: leave empty (it is set in `wrangler.jsonc`, `"directory": "./out"`)
   - Variables and secrets: `NODE_VERSION = 22`, `NEXT_PUBLIC_WEB3FORMS_KEY = <your key>`,
     `NEXT_PUBLIC_SITE_URL = https://earthandethosarchitects.com`
   - Do **not** let Cloudflare run its Next.js auto-setup; with `wrangler.jsonc` in the repo it is skipped.
3. **Contact form:** go to web3forms.com, enter the studio email, and copy the access key into the variable above,
   then redeploy. (For local testing, put it in `.env.local`; see `.env.example`.)
4. **Domain and SEO:** connecting `earthandethosarchitects.com` (GoDaddy → Cloudflare), Google Search Console,
   Google Business Profile and everything after launch are explained step by step in **`SEO-GUIDE.md`**.

`public/_headers` sets caching and security headers (supported by Workers static assets).

## What's built in for SEO
- Static HTML for every page (crawlers see all text, no JS required)
- Per-page titles, descriptions and canonical URLs; Open Graph / Twitter image (`public/og.jpg`)
- `sitemap.xml` (with image entries), `robots.txt`, web manifest, icons
- JSON-LD: `ProfessionalService` (studio, founder, map link) and `WebSite` (site name) on every page, `ItemList` on
  /work/, plus `CreativeWork` and `BreadcrumbList` per project
- `hreflang` links between English and Kannada (with `x-default`), and 301 redirects for renamed projects (`public/_redirects`)
- Link-preview images with the logo, made from `/og-card/` by `npm run og`
- Descriptive alt text on every image; one `<h1>` per page; semantic landmarks

## Still needed from the studio

| What | Where it goes | Until then |
| --- | --- | --- |
| Web3Forms key | Cloudflare variable `NEXT_PUBLIC_WEB3FORMS_KEY` | Form shows a "not connected yet" message |
| Cloudflare Web Analytics token | Cloudflare variable `NEXT_PUBLIC_CF_BEACON_TOKEN` | No analytics load |
| Studio opening hours | `lib/site.ts` → `contact.hours` | Left out of the site and of Google's structured data |
| LinkedIn page (if any) | `lib/site.ts` → `social.linkedin` | Hidden |
| Before/after photos | `../_raw/stories/` + `content/stories.ts`, then uncomment `<Stories />` in `app/page.tsx` | Section hidden |

## Google Business Profile and Search Console (one-time)
1. Search Console → Add property → URL prefix `https://earthandethosarchitects.com/` → HTML tag → paste the code into the Cloudflare variable above → redeploy → Verify.
2. Sitemaps → submit `sitemap.xml`.
3. business.google.com → add "Earth & Ethos", category "Architect", the same address and phone as `lib/site.ts`, website link, and upload project photos.

## Link previews (WhatsApp, LinkedIn, X)
Every page has a 1200 x 630 JPEG preview: `public/og.jpg` for the home page and `public/og/<project>.jpg` for each project
(regenerate with `npm run og`). Previews only work when `NEXT_PUBLIC_SITE_URL` matches the address the site is live on.
WhatsApp caches previews: after a change, share the link with `?v=2` on the end to see the new one.
