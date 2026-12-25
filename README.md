<div align="center">

# Earth & Ethos

**A website for an architecture studio in Bengaluru, laid out like a house you can walk through.**

[Visit the live site](https://earthandethosarchitects.com) · [See the projects](https://earthandethosarchitects.com/work/) · [ಕನ್ನಡದಲ್ಲಿ ಓದಿ](https://earthandethosarchitects.com/kn/)

<a href="https://earthandethosarchitects.com"><img src="docs/images/cover.webp" alt="The studio's courtyard house at golden hour, with a tiled roof, stone pillars and an open porch" width="100%"></a>

</div>

## About the project

Earth & Ethos is the practice of Ar. Santhosh K S. The studio works in exposed brick, earth blocks, filler slabs and jaali screens, and the website had to feel like it came from the same hands.

So the site is a house. You arrive at the entrance, the building goes up in front of you, and you walk in through the front door. After that, each part of the page is a room: the founder is in the study, finished work hangs in the gallery, ongoing work is on the drawing board, and you get in touch at the front desk.

## The walk in

The house on the home page is the studio's own SketchUp model, running live in the browser. Scrolling moves you through it.

| | |
|---|---|
| <img src="docs/images/walk-1-drawing.webp" alt="Line drawing of the house on a dark drafting sheet"> | <img src="docs/images/walk-2-walls.webp" alt="Brick walls rising inside the outline of the house"> |
| **1. The drawing.** It begins as lines on a dark drafting sheet. | **2. The walls.** They rise one 85 mm brick course at a time while the sun moves. |
| <img src="docs/images/walk-3-entrance.webp" alt="Brick wall with the studio's name behind a brass Ganesha"> | <img src="docs/images/walk-4-courtyard.webp" alt="Two red chairs in the verandah beside the courtyard"> |
| **3. The entrance.** Through the porch to the studio wall. | **4. The courtyard.** Around the pillared verandah, then on to the rest of the page. |

Visitors can switch the house to night and turn on sound. The birds, crickets, breeze and brass bell are generated in the browser, so there are no audio files to download.

## Details worth a look

**The menu is a floor plan.** It is traced from the architect's model. Click a room to go there. The small plan in the header shows which room you are in.

<img src="docs/images/floor-plan.webp" alt="Site menu drawn as a floor plan, with a list of rooms beside it" width="100%">

**The header is a skylight.** It is a pane of glass with thin glazing bars, and a strip of sun crosses it as you scroll.

**The buttons are drawn.** Hover over one and a dimension line shows its width in millimetres.

**The footer is a real wall.** It is the brick jaali at Gurukrupa, one of the studio's finished homes, lit by your cursor.

<img src="docs/images/footer.webp" alt="Site footer with a brick wall at night, lit by a pool of warm light" width="100%">

**Every project has its own page,** with photographs or renders, the materials used and drawings where the studio has shared them.

<img src="docs/images/project.webp" alt="Project page for Athreya, a home photographed at dusk" width="100%">

## Phones, Kannada and accessibility

<img src="docs/images/phones.webp" alt="Three phone screens: a project page, the Kannada page and the footer" width="100%">

- Layouts checked at 14 screen sizes, from 320 px phones to 1920 px desktops.
- Phones load a lighter version of the house. Slower graphics cards get simpler lighting.
- If a device cannot run 3D, or the visitor prefers less motion, a still picture of the house takes its place.
- The menu, photo viewer and client notes all work from the keyboard.
- A Kannada page covers the studio, its process and its projects.

## How it is put together

The site is a set of plain static files, so there is no server or database to look after. Text, projects and contact details sit in their own files, apart from the design.

```mermaid
flowchart LR
    S[SketchUp model] --> O[Optimise for web<br/>desktop and phone]
    P[Project photos] --> R[Resize to WebP<br/>640, 1280, 1920 px]
    T[Text and projects] --> B
    O --> B[Build<br/>static files]
    R --> B
    B --> C[Cloudflare]
    C --> V([Visitor])
```

| Folder | What is inside |
|---|---|
| `app/` | Pages, styles, sitemap and page metadata |
| `components/hero/` | The 3D house and the walk through it |
| `components/sections/` | The rooms of the home page |
| `components/nav/` | The header and the floor plan menu |
| `content/` | Projects, studio text, client notes and the Kannada page |
| `lib/site.ts` | Contact details, in one place |
| `scripts/` | Tools for photos, the 3D model, link previews and the PDF |

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.9 or newer.

```bash
git clone https://github.com/Abhirai2006/earth-and-ethos.git
cd earth-and-ethos
npm install
npm run dev
```

Then open `http://localhost:3000`. To make the final files, run `npm run build`. They are written to `out/`.

Content updates, new photos, the 3D model and deployment are covered in the [maintenance guide](docs/MAINTENANCE.md).

## Credits

- **Architecture, 3D house model, project photographs and renders:** [Earth & Ethos](https://www.instagram.com/earth_and_ethos_architects/), Ar. Santhosh K S
- **Website:** [Abhirai2006](https://github.com/Abhirai2006)
- **Brass statue files in `public/models/`:** [Lord Ganesha Hindu Deity 04 Brass Statue](https://sketchfab.com/3d-models/lord-ganesha-hindu-deity-04-brass-statue-ee971f85860142cf93cf18765d4be3f0) by [Vijay Saini](https://sketchfab.com/Vijay_Kumar_Saini), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Reduced in size for the web.

## Rights

This repository is public so the work can be seen. It does not come with an open source licence. The studio's name, logo, photographs, drawings and 3D house model belong to Earth & Ethos, so please ask before reusing any of it.
