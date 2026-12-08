# AGENTS.md — Personal Portfolio & Resume Site

This file defines the architectural constraints, hard performance/accessibility invariants, and Definition-of-Done checks for this repository. All changes must preserve these rules.

## 1. Tech Stack & Build Target

- **Framework:** Astro (`output: 'static'`) targeting GitHub Pages / Cloudflare Pages.
- **Language:** TypeScript with `"strict": true`.
- **Styling:** Tailwind CSS (plus a dedicated `@media print` stylesheet for `/resume`).
- **Client-Side JavaScript Budget:** **0 KB JS by default.**
  - Do not add a client-side router, SPA framework, or unnecessary hydration directives.
  - The **only** React + TypeScript island allowed is the fullscreen project gallery lightbox on `/work/[slug]`, hydrated with `client:idle`.
  - Global mobile navigation must use pure HTML/CSS + native `<dialog>` (0 KB JS).
  - Category filtering on `/` must use progressive enhancement (URL query parameter / lightweight vanilla script—no full SPA router).

## 2. Scalable Data Architecture

- **Collection Location:** `src/content/projects/*.md` (or `.yaml`).
- **Schema Validation:** Strict Zod schema in `src/content.config.ts` (Astro Content Layer API).
- **Zero-Touch Templating:** Adding a future project (scaling from 20 to 100+ projects) must require **only** dropping a new file into `src/content/projects/`. Never require manual edits to page templates, route arrays, or category lists.
- **Required Project Schema Fields:**
  - `title` (`string`)
  - `slug` (`string`, kebab-case, unique)
  - `date` (`string`, strictly `YYYY-MM`)
  - `category` (`string`, e.g., `set-design`, `software`, `research` — dynamically aggregated for filter pills)
  - `featured` (`boolean`)
  - `summary` (`string`, 1–2 sentences)
  - `tools` (`string[]`)
  - `role` (`string`, optional/editorial header metadata)
  - `timeline` (`string`, optional/editorial header metadata)
  - `coverImage`: `{ src: string, width: number (int > 0), height: number (int > 0), alt: string }`
  - `gallery`: Array of `{ src: string, width: number (int > 0), height: number (int > 0), caption?: string, alt: string }`

## 3. Information Architecture & Layout Rules

- **Global Nav:** Minimal sticky `<header>` containing `Name`, `Work`, `Resume`, and `Contact`, with a pure HTML/CSS + native `<dialog>` mobile menu (0 KB JS).
- **Home / Work Grid (`/`):**
  - Category filter pills (`All` + dynamic categories derived at build time from `src/content/projects/`).
  - Responsive 2-column editorial grid on desktop (`lg:grid-cols-2`), 1-column on mobile, generous whitespace (`gap-8`), subtle border hairlines, crisp typography.
  - No masonry layouts; preserve natural image aspect ratios inside clean cards with `title`, `date`, and `category` underneath.
- **Project Detail View (`/work/[slug]`):**
  - Editorial header (`title`, `role`, `timeline`, `tools`, problem/solution narrative) followed by a vertical high-resolution gallery.
  - Clicking any gallery image opens the React Fullscreen Lightbox island (`client:idle`).
  - Lightbox must support keyboard navigation (`Escape`, `ArrowLeft`, `ArrowRight`), touch swipe, and maintain a strict **3-slide DOM window** (`[index - 1, index, index + 1]`) so mobile memory stays capped regardless of gallery length.
- **Resume Page (`/resume`):**
  - Semantic HTML/CSS layout matching site typography (never an embedded PDF `<iframe>`).
  - Includes a "Download PDF" link and a `@media print` stylesheet tuned so the resume prints cleanly onto a **single page**.

## 4. Hard Performance & Quality Invariants

- **Zero Layout Shift (`CLS = 0.00`):** Every `<img>` in the site MUST include explicit integer `width` and `height` HTML attributes matching its natural aspect ratio.
- **Responsive Image Delivery:**
  - **Never** load full-resolution (`>1600px`) assets in the main index grid (`/`).
  - Cap index grid card images at `<= 900px` wide (via Astro image optimization / `widths` / `sizes` or pre-sized assets).
  - Index grid images must use `loading="lazy"` and `decoding="async"`, **except** the first 4 above-the-fold cards, which MUST use `loading="eager"` and `fetchpriority="high"`.
- **Accessibility:**
  - Full keyboard navigation across header, filters, project cards, mobile `<dialog>`, and lightbox controls.
  - Visible focus rings (`focus-visible`) on all interactive elements.
  - Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`).
  - Descriptive `alt` text on every image (enforced by Zod schema + templates).

## 5. Definition-of-Done (DoD) Checks

Before considering any slice or feature complete, verify all of the following:

1. **Type & Schema Check:** `npx astro check` exits `0` with zero TypeScript or Content Collection schema errors.
2. **Production Static Build:** `npm run build` completes cleanly with `output: 'static'` into `dist/` and emits no unexpected client JS bundles outside the single lightbox island.
3. **Visual & Functional `/browser` Verification:**
   - Desktop (`1280px+`) and mobile (`375px`) layout checks on `/`, `/work/[slug]`, and `/resume`.
   - Confirm `CLS = 0.00` (all `<img>` tags have integer `width` and `height`), first 4 grid images have `loading="eager"` + `fetchpriority="high"`, remaining grid images have `loading="lazy"` + `decoding="async"`, and no grid asset exceeds `900px` wide.
   - Verify category filtering updates visible projects cleanly and preserves URL state.
   - Verify mobile `<dialog>` menu opens/closes via keyboard and pointer with 0 KB JS.
   - Verify `/work/[slug]` lightbox opens on click, navigates via `ArrowLeft`/`ArrowRight`/`Escape` and swipe, and renders at most 3 slides in the DOM (`[index - 1, index, index + 1]`).
   - Verify `/resume` fits cleanly on a single page in print preview / `@media print`.
