# JOBLY — API (Topic 9)

The application uses json-server with data stored in `api/db.json`: jobs, companies and applications. All records are demonstration data.

## Run

```bash
npm ci
npm run dev
```

Frontend: port 5173. API: port 5174. The frontend sends requests through `/api/topic9`.

## Endpoints

| Method | Route | Description |
| --- | --- | --- |
| GET | `/topic9/jobs` | List jobs |
| GET | `/topic9/jobs/:id` | Job details |
| GET | `/topic9/companies` | List companies |
| GET | `/topic9/companies/:id` | Company details |
| GET | `/topic9/applications` | List applications |
| GET | `/topic9/applications/:id` | Application details |
| GET | `/topic9/jobs/:id/applications` | Applications for a job |
| POST | `/topic9/applications` | Submit an application |
| PATCH | `/topic9/jobs/:id` | Update likes |

GitHub Pages is a static preview. Saving applications and likes requires a running API.
