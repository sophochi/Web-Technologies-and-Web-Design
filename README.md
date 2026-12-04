# JOBLY — Startup Job Board

Web Technologies and Web Design · Laboratory works 1–4

JOBLY is a four-page responsive startup vacancy catalogue. This branch, **`lab4`**,
extends the semantic EJS pages from Lab 2 and the Figma-based SCSS layout from
Lab 3 with a local JSON API, data-driven DOM rendering, navigation and forms.
All vacancies and candidate records in this repository are **fictional test data**.

## Run locally / in GitHub Codespaces

Prerequisites: Node.js 22 and npm, with dependencies installed from `package-lock.json`.

```bash
npm ci
npm run check
npm run dev
```

- Frontend (Vite): **port 5173**. In Codespaces, open the forwarded port.
- JSON API (`json-server`): **port 5174**, started alongside Vite by `npm run dev`.
- Sass changes are watched and compiled while the development server runs.
- The backend entry point is `api/server.cjs`, with explicit JOBLY routes in
`api/topic9-routes.cjs`. The site starts at `/index.html`; other pages are `/jobs.html`,
  `/job-details.html?id=2`, and `/apply.html?jobId=2`.
- Vite proxies frontend `/api/topic9/...` requests to the local backend
  `/topic9/...`. `npm run build:vite` builds files under `dist/`.

## Lab 4 requirements and implementation

| Step | Feature | Implementation |
| --- | --- | --- |
| 1 | Independent Lab 4 branch | `lab4` is based on completed `lab3`, which remains separate |
| 2 | API data | `api/db.json` contains 24 fictitious jobs, 10 companies and example applications; `api/routes.json` maps `/topic9/*` |
| 3 | HTTP/services/components | `src/js/api/http.js`, `ItemService.js`, `src/js/components/ListView.js`, `Paginator.js` |
| 4 | API pages | `src/js/pages/home.js`, `jobs.js`, `job-details.js` render fetched vacancy data |
| 5 | Search/filter/sort/paginate | `src/js/core/jobFilters.js` and `src/js/pages/jobs.js` |
| 6 | Apply validation + POST | `src/js/core/applicationValidation.js`, `src/js/pages/apply.js` |
| 7 | Cache, loading/error and routing | `RequestCache.js`, `AsyncState.js`, `HashRouter.js` |
| 8 (bonus) | Optimistic likes with rollback | `OptimisticLikes.js` and Like/Unlike controls in Home and Jobs |
| 9 | Style, documentation and CI | `src/scss`, this README, GitHub Actions and build/API smoke tests |

### Search and navigation

The Jobs page fetches the demonstration catalogue from the API, then searches
over role, company, description and tags. It supports location, work format,
Design / Engineering / Product categories, junior-friendly vacancies and
company selection. Categories can be combined. Sorting offers recommended,
newest, oldest, salary high/low, title A–Z and most-liked; results are shown
**6 per page**. Filters, sort order and page number are reflected in query
parameters and preserved with browser Back/Forward navigation.

The Jobs hash router also supports:

```text
jobs.html#/jobs
jobs.html#/jobs/2
jobs.html#/jobs/999
```

The first route shows the list, the second loads the preview of job 2, and
the last shows a not-found state. This router is scoped to Jobs only; the
four separate HTML pages still exist and work individually.

### Apply and optimistic likes

The Apply page loads the job ID from `?jobId=...` (defaults to the demo job 1
when omitted). It validates first and last name (2–80 characters), email,
optional HTTP(S) portfolio URL and a message (20–2000 characters). The
application is submitted as JSON with POST to `/api/topic9/applications`.
Invalid fields, connection failures and a successful response have separate
messages. Only use **fictional candidate data**.

Home and Jobs cards display Like/Unlike with the server-provided count.
Clicking immediately changes the counter while PATCH `/api/topic9/jobs/:id`
is pending. On a failed request the old `likes` and `liked` values return
and a message explains the rollback. The button is disabled during the
request to block duplicate clicks. In the demo database `liked` is a
**shared global flag, not a per-account preference**.

### Cache and states

Successful GET results for jobs and companies are cached **in memory for
60 seconds**. Simultaneous identical requests are shared; failures are
not cached and successful writes invalidate the resource cache. Application
records are not cached. All four pages provide loading and error feedback
and a retry control for their relevant API fetches. This is a temporary
per-page cache, not offline persistence.

## SCSS design and accessibility

The 7–1 SCSS architecture lives under `src/scss/`: `abstracts`, `base`,
`components`, `layout`, `pages`, `themes`, `vendors` and `main.scss`.
Custom Sass mixins implement the responsive **4 / 8 / 12-column** grid.

| Viewport | Columns | Gutter | Horizontal padding |
| --- | ---: | ---: | ---: |
| Mobile (360–390 px) | 4 | 12 px | 24 px |
| Tablet (from 768 px) | 8 | 16 px | 48 px |
| Desktop (from 1280 px) | 12 | 24 px | 72 px |

SCSS covers the Figma-derived typography and colours, responsive vacancy
cards, filters, sorting, pagination, Apply validation, job previews, and
Like/Unlike and loading/error/success states. Controls have visible
keyboard focus, at least 44 px interactive height where applicable,
ARIA states, reduced-motion support, print styles and responsive imagery.
Visual correspondence to Figma must be checked separately at equal
viewport sizes; automated CSS checks do not prove pixel-perfect fidelity.

## Verification

| Command | Checks |
| --- | --- |
| `npm run test:lab4` | Automated Node tests for the service, filters, pagination, form, cache, hash router and optimistic likes |
| `npm run test:api` | Real GET, PATCH and POST requests to an isolated `json-server` using a **temporary copy** of `api/db.json` |
| `npm run build:vite` | Compile SCSS, render four EJS pages, validate HTML, run ESLint, build with Vite and verify built resources, page controls, CSS and responsive features |
| `npm run check` | All three checks above, in order |
| `npm run dev` | Vite + Sass watcher + JSON API for manual browser testing |

The isolated API test never modifies the repository's original `api/db.json`.
A test failure exits non-zero and fails CI. The workflow
`.github/workflows/lab4-check.yml` runs `npm ci` and `npm run check`
on pushes and pull requests targeting `lab4`, and on manual dispatch.
Successful Lab 4 validation runs upload the generated `dist/`
directory as a GitHub Actions artifact. The deployment workflow on the
default `main` branch listens for a **successful Lab 4 validation run**,
re-checks the latest `lab4` code with `npm run check`, and publishes the
HTML builds of `lab2`, `lab3` and `lab4` to separate GitHub Pages paths.
Publishing from `main` avoids GitHub Pages environment restrictions on
the `lab4` branch.

To run all functions with a real JSON API, use `npm run dev` in Codespaces.
The API server is `api/server.cjs` and binds to port **5174**; Vite proxies
the same-origin `/api/topic9/*` requests from port **5173**.
GitHub Pages does **not** execute the JSON API backend; its static deployment
cannot save likes or submissions without a separately hosted backend.

### Manual browser checklist

1. Open Home and Jobs: vacancies, category counts and company filters load.
2. In Jobs, combine search + Remote + a category, change sorting and pages,
   then use Back/Forward to verify state restoration.
3. Open `jobs.html#/jobs/2`; use the preview's Apply and full-details links.
4. Open `apply.html?jobId=2`; test empty/invalid inputs, then submit **test
   data** and check confirmation and the JSON API response.
5. Click Like and Unlike; verify the count and disabled state. To simulate
   rollback, load the page, switch DevTools Network to Offline, click Like,
   and verify the count restores. Turn Network back Online afterwards.
6. Inspect all four pages at 360, 390, 768, 1280 and 1440 px, with keyboard
   navigation, responsive images, and print preview.

## Deployment limitations and privacy

**GitHub Pages is a static host; it does not start `json-server`.**
The published `lab4/` path uses a **read-only snapshot** of the 24 fictional
jobs and 10 fictional companies from `src/js/api/demo-data.json`. Search,
filters, sorting, pagination, job details and the Jobs hash router work with
this sample data; a notice at the top identifies the public demo.
**POST applications and PATCH likes are deliberately rejected** rather than
pretending to persist data. The optimistic Like interface rolls back after
the rejected PATCH, and Apply displays an error. For live API-backed
publishing, host a separate backend and set `VITE_API_BASE_URL` to its
complete `/topic9` base URL at build time. `vite preview` serves only
a static build and does not provide the development API proxy.

In Codespaces, `npm run dev` uses the real `api/server.cjs` and saves
POST/PATCH changes to the local JSON database. The static fixture never
replaces the live API during development.

`json-server` is intended for coursework demonstrations only. It has no
production authentication, authorization, server-side input validation,
per-user likes, concurrency-safe counters or protected applicant storage.
Do not submit real names, contact information, portfolios or applications.

## Lab 4 publication / acceptance checks

The `lab4` branch is published via GitHub Actions without merging it into
`lab3` or replacing prior laboratory versions. When the Pages deployment
succeeds, the expected published URL is:

`https://sophochi.github.io/Web-Technologies-and-Web-Design/lab4/`

The public Pages preview supports **read-only GET-style browsing**
from bundled sample data; live GET/PATCH/POST HTTP testing requires Codespaces
or an independently hosted backend. A GitHub Pages URL alone is not evidence
that application POST or optimistic-like PATCH was saved to a server.

For a manual acceptance pass in Codespaces, run `npm ci`,
`npm run check`, and `npm run dev`; open forwarded port **5173**.
Check Home's featured cards, combined Jobs filters and pagination, the
`#/jobs/2` hash route, individual Job Details, Apply validation and a
**fictional** POST, and Like/Unlike with a forced network failure to verify
rollback. Inspect Network requests for HTTP 200/201 and PATCH persistence.

## Branches

- `lab2`: semantic HTML / EJS baseline.
- `lab3`: responsive Figma-based SCSS implementation.
- `lab4`: API integration, search, form, cache, routing, bonus likes and CI.

Changes on `lab4` do not alter the older branches.
