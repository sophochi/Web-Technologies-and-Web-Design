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

## Lab 4 — API integration and interactive job listing (steps 4–8)

Home, Jobs and Job Details fetch demonstration vacancy data using `axios`,
`ItemService` and the local `json-server`. The dataset (`api/db.json`) contains
24 fictional jobs and 10 companies; these are **not live job listings**.

### Run in GitHub Codespaces

```bash
npm ci
npm run check
npm run dev
```

Use the forwarded **5173** port for the Vite site. The local `json-server` runs on
**5174**; Vite proxies `/api/topic9/*` to `http://127.0.0.1:5174/topic9/*`.

### Pages and interactions

- **Home**: three API-driven featured jobs, category counts and a search form.
- **Jobs**: searches vacancies by title, company, description or tag and filters
  by location, Remote format, Design/Engineering/Product categories (including
  simultaneous selections), junior-friendly status and company. Companies are
  loaded dynamically from `/topic9/companies`.
- **Sort**: Recommended, newest/oldest, salary ascending/descending, title A–Z
  and most-liked. The existing *Newest* checkbox is a sort shortcut.
- **Pagination**: six results per page with Previous/Next, numbered page
  buttons, result counts and no-results messaging. Page and filters are
  preserved in the query string and restored via browser Back/Forward.
- **Job Details**: reads numeric `id` from the URL, loads that job from the API,
  fills salary/description/requirements and links to `apply.html?jobId=…`.

Search and filters on Jobs are performed client-side on the API-loaded
catalogue to support OR across multiple categories. `ItemService` retrieves
the complete catalogue in API pages of 100, then `Paginator` renders pages of 6.
This is appropriate for the small demonstration dataset; larger datasets
would benefit from server-side pagination and search.

Example local URLs:

```text
/jobs.html?role=design
/jobs.html?query=frontend&workMode=Remote
/jobs.html?category=Design&category=Engineering&sort=salary-high
/jobs.html?location=Kyiv&juniorFriendly=true&page=2
/job-details.html?id=2
```

Run `npm run test:lab4` to execute the unit and integration-oriented
tests for services, DOM rendering, URL parameters, combined filters, sorting,
pagination and dynamic details. `npm run check` also validates HTML and JS,
compiles Sass and verifies the Vite production build.

**GitHub Pages limitation:** GitHub Pages is static and cannot run `json-server`.
For a public API-backed deployment, host the backend separately and provide
`VITE_API_BASE_URL` pointing to its full `/topic9` API base at build time.
Without an accessible backend, the API pages display an error.

### Apply form (step 6)

- Open `apply.html?jobId=2` from Job Details to apply for vacancy 2.
- Apply loads the selected vacancy via `ItemService('jobs').getById(jobId)`.
- For a direct visit to `apply.html` without a parameter, the demo defaults to job ID 1.
- Invalid or missing vacancies disable the submit button and show an error.
- Client-side validation: first and last names 2–80 characters each; a valid
  email address (up to 254 characters); optional HTTP(S) portfolio URL
  (up to 2048 characters); required message of 20–2000 characters.
- Errors are shown beside inputs with `aria-describedby`, `aria-invalid` and
  live error messages; all fields are re-checked before submitting.
- On submit, the form sends a POST through `ItemService('applications').create()`
  to `/api/topic9/applications`, which Vite proxies to the local JSON API.
- The JSON payload includes `jobId`, candidate fields, `name`, `cvUrl`,
  `status: 'submitted'`, `date` and `submittedAt`.
- Duplicate submissions are blocked while the request is pending and after
  success. A failed request retains the fields, shows an error and allows retry.
- Success hides the form and displays a confirmation with the returned ID.
- Demonstration only: `json-server` does not securely store real applications
  or validate inputs server-side. **Submit fictitious test information only.**
  A real application would require authentication, server-side validation,
  rate limits, appropriate security measures and protected storage.

### Cache, loading/error states and hash router (step 7)

- `src/js/core/RequestCache.js` holds public GET responses **in memory** for
  60 seconds; simultaneous identical GETs share one request. Cache entries
  expire, failed requests are not cached, and successful POST/PATCH on the
  same resource invalidate its cached items and lists.
- `ItemService` caches GETs for `jobs` and `companies` by query parameters
  and ID. Application data is **never cached**. Caching is per open page/tab
  and does not survive a full page reload.
- `src/js/components/AsyncState.js` manages accessible loading, success,
  empty and error statuses, plus Retry controls, on Home, Jobs, Details
  and Apply's role-loading step. The Apply submit form separately shows
  sending, success and POST errors.
- `src/js/core/HashRouter.js` routes the **Jobs page** without a page reload.
  It supports `jobs.html#/jobs` (list) and `jobs.html#/jobs/2` (vacancy 2
  preview). The browser Back/Forward buttons work through `hashchange`,
  and unknown routes show an error. Legacy anchors such as `#company-filter`
  still display the list.
- Clicking **View role** on Jobs opens a hash-routed preview containing
  job details and links to Apply and to the full separate details page.
  Home and the standalone `job-details.html?id=2` continue working as before.
- Switching routes while an API request is pending cannot display stale
  details over a newer route.

**Note:** The hash router is scoped to Jobs because this project still has
four separate EJS-generated HTML pages (Lab 2/3 requirement). It does not
turn all four pages into a single-page application.

Test with `npm run check` or `npm run test:lab4`, and in the browser try
`jobs.html#/jobs`, `jobs.html#/jobs/2`, `jobs.html#/jobs/999`,
and `jobs.html#/invalid`.

### Optimistic Like with rollback (bonus, step 8)

- Vacancy cards on **Home** (Featured jobs) and **Jobs** have a Like/Unlike
  button with an accessible name and pressed state (aria-pressed).
- Clicking immediately updates the visible like count and pressed state
  **before** the HTTP response arrives. The button is disabled while its
  request is in flight to prevent duplicate clicks for the same vacancy.
- OptimisticLikes sends PATCH via ItemService('jobs').update(id,
  { likes, liked }) to /api/topic9/jobs/:id. Success retains the update.
- On an HTTP error or an inconsistent response, the original likes and liked
  values are restored, the button is re-enabled, and an accessible message
  explains the rollback. This works for Like and Unlike.
- Successful PATCH invalidates the cached vacancy GET results. Sorting by
  most-liked is recalculated when a request settles; filters and pagination
  remain available. Hash routing and standalone role details are unchanged.
- tests/lab4-likes.test.mjs covers optimistic updates, success, failure,
  rollback, unlike, duplicate clicks, invalid responses and button rendering.

**Demo limitation:** api/db.json has a single global liked flag per vacancy,
not a per-user reaction. Other visitors to the local API share the state,
and the JSON API has no authentication or concurrency-safe counter. A
network error only rolls back the client display; in rare cases a server
may have processed the request even if its response was lost.

### Test the bonus locally

1. Run npm run dev in Codespaces and open the forwarded port 5173.
2. In Jobs, click Like. The number increases immediately and is persisted
   by the local JSON server on port 5174. Click Unlike to reverse it.
3. To demonstrate rollback, load Jobs first, open DevTools > Network,
   select Offline, then click Like. The visible count changes immediately
   and restores the original value when the PATCH fails.
4. Restore Online in DevTools after the demonstration.
5. Run npm run check to execute all Lab 4 tests and build checks.

Use only fictitious data in this demonstration.
