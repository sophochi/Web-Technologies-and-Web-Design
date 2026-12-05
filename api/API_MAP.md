# JOBLY — Topic 9 API (json-server)

Run from the repository root (Node.js 22):
```bash
npm ci
npm run dev
```

The local API uses `api/server.cjs` with explicit topic 9 path mappings in `api/topic9-routes.cjs` before the shared `api/routes.json` rules.

## Query parameters

- `_page`, `_limit` – pagination
- `_sort`, `_order` – sorting (e.g., `_sort=price,rating&_order=asc,desc`)
- `q` – full-text search
- field filters – `/resource?field=value`
- array includes – `/resource?tags_like=ai`

## Topic 9 – JOBLY Startup Job Board (Lab 4)

This topic has **24 example jobs**, **10 companies**, and **2 synthetic example applications**.
The data is fictional/demo data, including job listings attributed to names used in the UI; these are **not verified real vacancies**.

- `GET /topic9/jobs` — full vacancy list
- `GET /topic9/jobs/:id` — one vacancy by **numeric** ID (1–24); `slug` is an additional display field
- `PATCH /topic9/jobs/:id` — update `likes` and `liked` for the optimistic-like bonus
- `GET /topic9/companies` • `GET /topic9/companies/:id`
- `GET/POST /topic9/applications` • `GET /topic9/applications/:id`
- `GET /topic9/jobs/:id/applications`

All jobs contain `companyId` (foreign key to companies), `company`, `category`,
`workMode` (Remote / Hybrid / On-site), `juniorFriendly`, `tags`, `featured`,
`salaryMin`, `salaryMax`, `salaryLabel`, `posted`, `description`,
`responsibilities`, `requirements`, `likes` and `liked`.
Salary fields are **example annual USD amounts**, not actual compensation information.

Vite runs on port 5173 and json-server on port 5174. The frontend uses `/api/topic9`; Vite forwards these requests to `/topic9` on the local API server.

## Test URLs

Run these requests locally. In Codespaces, the forwarded Vite URL with `/api/topic9/...` also provides access to the API through the proxy.
- `http://localhost:5174/topic9/jobs?_page=1&_limit=6` — first six results
- `http://localhost:5174/topic9/jobs?_page=4&_limit=6` — fourth results page
- `http://localhost:5174/topic9/jobs?workMode=Remote` — remote jobs
- `http://localhost:5174/topic9/jobs?category=Design&juniorFriendly=true` — filtered roles
- `http://localhost:5174/topic9/jobs?q=frontend` — text search
- `http://localhost:5174/topic9/jobs?_sort=salaryMin&_order=desc` — salary sorting
- `http://localhost:5174/topic9/jobs?companyId=2` — filter by company
- `http://localhost:5174/topic9/jobs/1` — Senior Product Designer details

## Test POST

Use only invented/sample data. This request creates a record in the local JSON database.
```bash
curl -X POST http://localhost:5174/topic9/applications \
  -H "Content-Type: application/json" \
  -d '{"jobId":1,"firstName":"Test","lastName":"User","name":"Test User","email":"test.user@example.com","portfolio":"https://example.com","message":"This is a fictional test application.","status":"submitted"}'
```

## Bonus PATCH

This request modifies a vacancy's stored like state. The frontend uses optimistic updates and rolls back on request failure.
```bash
curl -X PATCH http://localhost:5174/topic9/jobs/1 \
  -H "Content-Type: application/json" \
  -d '{"likes":13,"liked":true}'
```

**Note:** GitHub Pages only hosts static assets. These API calls require a running json-server
on a reachable port/server; deploying `lab4/` as static files does not host the API.
