# Maintenance guide

How to change the content, add projects, update the 3D house and publish the site.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site at `http://localhost:3000` |
| `npm run build` | Writes the finished site to `out/` |
| `npm run lint` | Checks the code for mistakes |
| `npm run images` | Resizes project photos |
| `npm run og` | Remakes the link preview pictures (run a build first) |
| `npm run profile` | Remakes the studio profile PDF (run a build first) |

`npm run og` and `npm run profile` need Playwright. The scripts print the install command if it is missing.

## Where to edit

| To change | Open |
|---|---|
| Phone, email, address, WhatsApp, Instagram, LinkedIn, hours | `lib/site.ts` |
| Studio and founder text | `content/about.ts` |
| The seven process steps | `content/process.ts` |
| Projects: text, photos and their descriptions | `content/projects.ts` |
| Client notes | `content/testimonials.ts` |
| Kannada page | `content/kn.ts` |
| Material photos | `components/sections/Details.tsx` |
| Privacy and terms | `app/privacy/page.tsx`, `app/terms/page.tsx` |

Empty contact details in `lib/site.ts` are hidden on the site and left out of the data sent to search engines.

## Add photos to a project

1. Put the originals in `../_raw/<folder>/`, next to the repository. Folder names are listed in `scripts/process-images.mjs`.
2. Run `npm run images`. It makes 640, 1280 and 1920 px WebP copies and a blurred placeholder for each photo.
3. Add each photo to `content/projects.ts` as `"<project>/<file-name>"` with a short description of what it shows.

Two things to know:

- The script rebuilds the whole photo list from `../_raw`, so keep the originals for every project there, not only the new ones.
- It skips sizes that already exist. To replace a photo, delete its old copies in `public/images/` first.

If the default crop cuts off something important, add `pos` to the photo, for example `pos: "100% 50%"` to keep the right side.

## Update the 3D house

Export the model from SketchUp as glTF Binary (`.glb`), then make the two web versions:

```bash
npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
```

```bash
node scripts/optimize-model.mjs "<export>.glb" public/models/house-web.glb 1024 0.5
```

```bash
node scripts/optimize-model.mjs "<export>.glb" public/models/house-lite.glb 512 0.3
```

The first is for desktops (about 7 MB now) and the second is for phones (about 5 MB now). If the door, shrine wall or courtyard moves, the camera path in `components/hero/ModelHouse.ts` needs the new positions.

## Publish

The site runs on Cloudflare as a Worker that serves static files. The settings are in `wrangler.jsonc`.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Build output directory: leave it empty

Set these as build variables in Cloudflare, then redeploy:

| Variable | Needed | What it is for |
|---|---|---|
| `NODE_VERSION` | Yes | `22` |
| `NEXT_PUBLIC_SITE_URL` | Yes | `https://earthandethosarchitects.com` |
| `NEXT_PUBLIC_WEB3FORMS_KEY` | Yes | Sends contact form messages to the studio. Get a key at [web3forms.com](https://web3forms.com). |
| `NEXT_PUBLIC_CF_BEACON_TOKEN` | No | Cloudflare Web Analytics |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | No | Google Search Console, HTML tag method |

For local work, copy `.env.example` to `.env.local` and fill in what you need.

Caching and security headers are in `public/_headers`. Redirects for renamed projects are in `public/_redirects`.

## Link previews

WhatsApp, LinkedIn and X show a 1200 x 630 picture for each link: `public/og.jpg` for most pages and `public/og/<project>.jpg` for projects. WhatsApp keeps old previews for a while. To see a new one straight away, share the link with `?v=2` at the end.
