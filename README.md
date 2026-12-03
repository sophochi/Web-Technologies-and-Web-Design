# JOBLY — Startup Job Board (IT)

Web Technologies and Web Design · Lab 3 

JOBLY continues the four-page Figma design (Lab 1) and semantic EJS/HTML structure (Lab 2). Lab 3 implements the visual design in SCSS, mobile-first layouts, reusable components and a custom responsive grid. Search, filters, authentication and application submission are UI prototypes; real API interactions are reserved for Lab 4. Do not enter real personal data in the demo.

## Pages

| Page | Structure |
| --- | --- |
| Home | Search hero, featured job cards, role browser and About section |
| Jobs | Search hero, filters, company selector and vertical vacancy list |
| Job Details | JobPosting structured data, description, requirements, CTA sidebar |
| Apply | Photo hero, job summary, application form and information card |

## SCSS 7–1 architecture

```text
src/scss/
  abstracts/   _variables.scss, _functions.scss, _mixins.scss, _index.scss
  base/        _reset.scss, _base.scss, _typography.scss, _utilities.scss,
               _animations.scss, _print.scss
  components/  _button.scss, _forms.scss, _job-card.scss, _tags.scss
  layout/      _container.scss, _grid.scss, _header.scss, _footer.scss
  pages/       _home.scss, _jobs.scss, _job-details.scss, _apply.scss
  themes/      _default.scss
  vendors/     _index.scss (external Google Fonts stylesheet)
  main.scss    single Sass entry point
src/pages/     four EJS page templates
src/partials/  shared head, header, footer and job card
src/data/      demo vacancy data
src/js/        API and state helpers from the starter (Lab 4)
public/assets/ icons, responsive WebP/JPEG images, generated CSS
scripts/       render.mjs, verify-build.mjs
api/           db.json, routes.json, API_MAP.md
```

BEM examples: `job-card`, `job-card__title`, `job-card--featured`; utilities and layout helpers use `u-` and `l-` prefixes. Sass modules use `@use` and `@forward`. Design tokens include Wine `#452829`, Graphite `#57595b`, Blush `#e8d1c5`, Cream `#f3e8df`, Pink `#f49ab1`, Orange `#f2a65a`, spacing, radius, gutters, transitions and font families Fraunces / Instrument Sans. Fonts require an internet connection; serif and sans-serif fallbacks are available.

## Responsive layout and bonus grid

| Viewport | Grid columns | Column gutter | Page padding |
| --- | ---: | ---: | ---: |
| Mobile 360–390 px (base also supports 320 px) | 4 | 12 px | 24 px |
| Tablet from 768 px | 8 | 16 px | 48 px |
| Desktop from 1280 px | 12 | 24 px | 72 px |

`grid-container()`, `grid-row($columns, $gutter, $row-gap)` and `grid-col($span, $start)` implement the bonus grid using CSS Grid. `responsive-grid()` and `responsive-col()` reuse those mixins. Home and Jobs heroes, Job Details hero/content and Apply content use the responsive grid directly. Home featured vacancies use `.l-row` and `.l-col--card` (one/two/three cards per row). On tablet Apply uses one full-width column, on desktop a 4/8 split. WebP and JPEG sources have `srcset`, `sizes`, alt text and intrinsic dimensions.

`npm run check` generates and validates all four pages, checks JS, builds production assets and verifies local links, anchor IDs, WebP, CSS, breakpoints, grid column counts and animations. For visual verification use DevTools at 360, 390, 768, 1280 and 1440 px on all four pages, test keyboard navigation and print preview (Ctrl+P). Compare the desktop and mobile layouts with the original Figma frames. GitHub Actions deploys `dist/` to Pages on push to main. Set Settings → Pages → Source to GitHub Actions.

## Lab 4 — API-driven pages (step 4)

The Home, Jobs and Job Details pages now load vacancies from the local **json-server** database.
There are 24 demonstration vacancies in `api/db.json`. They are mock listings, not verified job postings.

From the repository root in Codespaces:

```bash
npm ci
npm run check
npm run dev
```

- Vite site: port **5173** (open the forwarded Codespaces link).
- JSON API: port **5174**.
- In the Vite browser, requests to `/api/topic9/jobs` are proxied to port 5174.
- Home (`index.html`): featured vacancies and category counts from the API.
- Jobs (`jobs.html`): loads all current demo vacancies and shows the actual result count.
- Job Details (`job-details.html?id=1`, `?id=2`, etc.): fetches the selected vacancy by numeric ID and links to `apply.html?jobId=...`.
- Missing/invalid vacancies and connection errors display messages rather than the wrong static vacancy.

The Apply form remains a demo. Submissions, interactive search/filters/sorting, and pagination are separate Lab 4 steps.

**Deployment limitation:** GitHub Pages serves static files but cannot run `json-server`.
To make these pages work publicly without Codespaces, host the API separately and set
`VITE_API_BASE_URL` to the external API's full `/topic9` base URL at build time.
Without a reachable API, the pages intentionally display an error state.

Run `npm run test:lab4` to check the JavaScript modules without the production build.
