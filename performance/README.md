# Jobify performance tests (k6)

Load tests for the Jobify API. Metrics collection (OpenTelemetry) lives in `backend/` when enabled.

## Prerequisites

- [k6](https://k6.io/docs/get-started/installation/) installed locally or in CI (`winget install GrafanaLabs.k6`)
- API running (`backend` on port 5000) or Render URL

## Quick local smoke (no k6)

With `npm run dev` in `backend/`:

```bash
node performance/scripts/smoke-latency.mjs
set JOB_ID=<uuid-from-/api/jobs>
node performance/scripts/smoke-latency.mjs
```

Copy the table into `PERFORMANCE_REPORT.md` (label as local smoke; re-run with k6 for the formal report).

## Run (k6)

Locally, the API defaults to **300 req / 15 min / IP** on `/api` (health is exempt). For `all-endpoints.test.js`, start the backend with `RATE_LIMIT_DISABLED=true` (non-production only) or a high `RATE_LIMIT_API_MAX`. See `LOCAL_TESTING.md`.

From the repo root (Windows: use `.\performance\scripts\k6.cmd` if `k6` is not on PATH):

```bash
# Health
k6 run -e BASE_URL=http://localhost:5000 performance/tests/health.test.js

# Jobs (optional real id for detail route)
k6 run -e BASE_URL=https://your-api.onrender.com -e JOB_ID=<uuid> performance/tests/jobs.test.js

# Public auth (widget-config only)
k6 run -e BASE_URL=http://localhost:5000 performance/tests/auth.test.js

# All public read endpoints (use for overall latency)
k6 run -e BASE_URL=http://localhost:5000 performance/tests/all-endpoints.test.js

# Heavier concurrency (default script peak is 5 VUs if VUS omitted)
k6 run -e BASE_URL=http://localhost:5000 -e VUS=100 -e DURATION=2m performance/tests/all-endpoints.test.js
```

Optional env for `all-endpoints.test.js`: `VUS`, `DURATION` (steady stage), `RAMP_UP`, `RAMP_DOWN`.

Save JSON for the report:

```bash
k6 run -e BASE_URL=... performance/tests/all-endpoints.test.js --out json=performance/results/run.json
```

## Report

Fill **`PERFORMANCE_REPORT.md`** at the repo root with k6 p50/p95 per tagged endpoint and OTel notes after you instrument the backend.

## OpenTelemetry (separate step)

Add `backend/src/otel.js` and require it first in `server.js`. See senior task doc or `PERFORMANCE_REPORT.md` methodology section.