# Jobify API — latency & performance report

> Senior deliverable: k6 + OpenTelemetry + this document. Local smoke results are documented below for reference.

## Overview

| Field | Value |
|--------|--------|
| **Environment (local)** | `http://localhost:5000` |
| **Production** | `https://jobify-backend-u9vz.onrender.com` (Render); see `performance/PRODUCTION_K6.md` |
| **Last updated** | 2026-12-09 |
| **k6** | `winget install GrafanaLabs.k6` — tests in `performance/tests/` |
| **OpenTelemetry** | Local console or prod **OTLP → Grafana Cloud** (`jobify-api`) when `OTEL_ENABLED=true` |
| **Companies API** | Public read-through cache (`companiesPublicCache.js`), invalidated with job cache |

---

## Local report (`smoke-latency.mjs`)

**Purpose:** Quick per-endpoint latency on a dev machine. **Not** load testing (one request at a time, not many users). **Not** a replacement for k6.

| Setting | Value |
|--------|--------|
| **Tool** | `node performance/scripts/smoke-latency.mjs` |
| **Base URL** | `http://localhost:5000` |
| **Iterations per route** | 3 |
| **Job ID** (detail route) | `d25452bf-65b9-4d43-8dc1-e4cbaeaa6712` |

**How to reproduce (PowerShell):**

```powershell
cd D:\projects\jobify\backend
npm run dev
```

```powershell
cd D:\projects\jobify
$env:ITERATIONS="3"
$env:JOB_ID="d25452bf-65b9-4d43-8dc1-e4cbaeaa6712"
node performance/scripts/smoke-latency.mjs
```

### Local summary (all sampled requests)

**Latest run — after companies cache (2026-12-08):**

| Metric | Value |
|--------|--------|
| **Overall p50** | 1.9 ms |
| **Overall p95** | 1208.9 ms |
| **Errors** | 0 (all routes 0/3) |
| **Total samples** | 21 (7 routes × 3 iterations) |

**Earlier run — before companies cache:** overall p50 2.8 ms, p95 957.2 ms; `/api/companies` p50 **399.6 ms** (slowest).

### Local per-endpoint latency (after cache)

| Endpoint | Method | p50 (ms) | p95 (ms) | Errors | Notes |
|----------|--------|----------|----------|--------|--------|
| `/api/health` | GET | 3.5 | 70.4 | 0/3 | |
| `/api/jobs` | GET | 1.9 | 1823.2 | 0/3 | One slow iteration (cache MISS / DB) |
| `/api/jobs/filters` | GET | 1.3 | 1.4 | 0/3 | |
| `/api/jobs/stats` | GET | 4.2 | 824.0 | 0/3 | |
| `/api/companies` | GET | **1.1** | 1208.9 | 0/3 | p50 ↓ from ~400 ms; p95 can spike on first **MISS** |
| `/api/auth/telegram/widget-config` | GET | 0.8 | 0.8 | 0/3 | |
| `/api/jobs/:id` | GET | 3.1 | 338.1 | 0/3 | |

**Raw terminal output (after cache):**

```
| Endpoint | p50 (ms) | p95 (ms) | Errors |
|----------|----------|----------|--------|
| GET /api/health | 3.5 | 70.4 | 0/3 |
| GET /api/jobs | 1.9 | 1823.2 | 0/3 |
| GET /api/jobs/filters | 1.3 | 1.4 | 0/3 |
| GET /api/jobs/stats | 4.2 | 824.0 | 0/3 |
| GET /api/companies | 1.1 | 1208.9 | 0/3 |
| GET /api/auth/telegram/widget-config | 0.8 | 0.8 | 0/3 |
| GET /api/jobs/:id | 3.1 | 338.1 | 0/3 |

Overall (all samples): p50 1.9 ms, p95 1208.9 ms
```

---

## k6 report (local + production)

Formal load tests — multiple virtual users, per-route tags, overall `http_req_duration`.

**Local rate limit:** General `/api` traffic is capped at **300 requests / 15 min / IP** (`generalApiLimiter`). `/api/health` is exempt. For meaningful local k6 runs, start the API with `RATE_LIMIT_DISABLED=true` (ignored on Render/production) or raise `RATE_LIMIT_API_MAX`. A run without that will show ~**73% failures (429)** while health stays green.

**Commands (Windows — use wrapper if `k6` not on PATH):**

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 `
  -e JOB_ID=d25452bf-65b9-4d43-8dc1-e4cbaeaa6712 `
  performance/tests/all-endpoints.test.js
```

Production (warm `/api/health` first; **no** `RATE_LIMIT_DISABLED`; default **5 VUs**):

```powershell
curl.exe -s https://jobify-backend-u9vz.onrender.com/api/health
.\performance\scripts\k6.cmd run -e BASE_URL=https://jobify-backend-u9vz.onrender.com `
  -e JOB_ID=e26e1f4d-99c9-4b65-a6b7-fb9cccde31f1 `
  performance/tests/all-endpoints.test.js
```

Local run used `RATE_LIMIT_DISABLED=true` in `backend/.env`. Documented run: **5 max VUs** (default when `VUS` omitted), ramp **~1m15s**.

For **~100 concurrent users**, set env on the k6 command (ramps ~1m → **2m** steady at 100 VUs → 30s ramp-down unless you override `RAMP_UP` / `DURATION` / `RAMP_DOWN`):

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 `
  -e JOB_ID=d25452bf-65b9-4d43-8dc1-e4cbaeaa6712 `
  -e VUS=100 -e DURATION=2m `
  performance/tests/all-endpoints.test.js
```

k6 still sends from **one machine / one IP**; production **300/15m** limit applies per IP unless you test from multiple hosts or adjust limits.

### k6 summary (server as a whole)

| Metric | Local 5 VUs | Local 100 VUs (pre-fix) | Local 100 VUs (post-fix) | Production |
|--------|-------------|-------------------------|--------------------------|------------|
| **http_req_duration med (≈ p50)** | **1.3 ms** | 1.3 ms | **2.1 ms** | **362 ms** |
| **http_req_duration p90** | **415.7 ms** | ~**10 s** | **6.7 ms** | **427 ms** |
| **http_req_duration p95** | **651.8 ms** | ~**10 s** | **9.3 ms** | **569 ms** |
| **http_req_duration avg** | 87.9 ms | 1.76 s | **26.4 ms** | **388 ms** |
| **http_req_failed** | **0.00%** | **9.25%** | **0.00%** (1/109280) | **0.00%** (0/600) |
| **checks succeeded** | **100%** | 90.74% | **99.99%** | **100%** (600/600) |
| **HTTP requests** | 1,424 | 9,056 | **109,280** | **600** |
| **VUs / duration** | 5, ~1m15s | 100, ~3m30s | 100, ~3m31s | **5**, ~1m18s |

**Production k6 (2026-12-08, post-deploy):** After successful Render deploy (companies cache + OTel deps). `BASE_URL=https://jobify-backend-u9vz.onrender.com`, **5 VUs** `all-endpoints`, `JOB_ID=18035a63-a957-49d4-9bc5-1cb452b1389d` — **100%** checks, med **362 ms**, p(90)=**427 ms**, p(95)=**569 ms**, max **2.16 s**. Prod cache: **redis**. All eight route checks green including **`GET /api/companies`**. Latency is dominated by network + Render, not local-ms DB paths.

_Earlier same-day prod runs (pre/post cache on server): first warmup run med **302 ms**, p(95) **1.07 s**; one flaky run **3.54%** HTTP failures, p(95) **~951 ms**._

**Local 5 VUs (2026-12-08):** all route checks green; med 1.28 ms, p(95)=651.75 ms, max 2.79 s. `RATE_LIMIT_DISABLED=true` in `backend/.env`.

**Local 100 VUs — before companies cache:** `http_req_failed` **9.25%**; **`GET /api/companies` ~73%** failed checks; p(95) ~**10 s**. Root cause: `listCompanies` ran `findMany` on all active jobs on every request.

**Local 100 VUs — after companies cache (2026-12-08, user re-run):** threshold **passed**; med **2.12 ms**, p(90)=**6.69 ms**, p(95)=**9.31 ms**, max **13.61 s**; **13,660** iterations. **`GET /api/companies` 100%** checks; one transient **`GET /api/jobs`** check failure (13,659/13,660). Implementation: `backend/src/cache/companiesPublicCache.js` (read-through + in-flight coalesce), lean job `select`, `X-Cache` header; cleared via `invalidateJobsPublicCache()`.

**Raw terminal (100 VUs post-fix):**

```
checks_succeeded...: 99.99% 109279 out of 109280
http_req_duration..: med=2.12ms p(90)=6.69ms p(95)=9.31ms max=13.61s
http_req_failed....: 0.00%  1 out of 109280
GET /api/companies status 2xx — 100%
GET /api/jobs status 2xx — 99% (1 failure)
```

### k6 per-endpoint latency

k6 default summary does not print per-`name` percentiles here. All routes **0% error** under this load. For per-route ms under concurrency, use the **Local report (smoke)** table or re-run with tagged trend output.

| Endpoint | Method | p50 (ms) | p95 (ms) | Error rate | Notes |
|----------|--------|----------|----------|------------|--------|
| `/api/health` | GET | — | — | **0%** | k6 check pass |
| `/api/jobs` | GET | — | — | **~0%** @ 100 VU | 1 failed check / 13,660 iters (post-fix) |
| `/api/jobs/filters` | GET | — | — | **0%** | |
| `/api/jobs/stats` | GET | — | — | **0%** | |
| `/api/jobs/category-counts` | GET | — | — | **0%** | |
| `/api/companies` | GET | — | — | **0%** (5 & 100 VU after cache) | cached list; invalidated with job public cache |
| `/api/jobs/:id` | GET | — | — | **0%** | |
| `/api/auth/telegram/widget-config` | GET | — | — | **0%** | |

---

## OpenTelemetry metrics

| Item | Status |
|------|--------|
| **Instrumentation** | `backend/src/otel.js` — loaded first from `server.js` when `OTEL_ENABLED=true` |
| **Packages** | `@opentelemetry/sdk-node`, `auto-instrumentations-node`, `exporter-trace-otlp-http`, `@prisma/instrumentation@6.19.3` (same as client), `sdk-trace-base` (console) |
| **Service name** | `jobify-api` (`OTEL_SERVICE_NAME`) |
| **Local exporter** | **Console** (spans printed in the API terminal) if `OTEL_EXPORTER_OTLP_ENDPOINT` is unset |
| **Production / Grafana** | **OTLP** on Render → Grafana Cloud Traces (`grafanacloud-…-traces`); verified **2026-12-09** |

**Enable locally** — in `backend/.env`:

```env
OTEL_ENABLED=true
OTEL_SERVICE_NAME=jobify-api
```

Restart `npm run dev`. On boot you should see: `[otel] Tracing on (service=jobify-api, export=console)`.

Hit any route or run smoke/k6; span JSON appears in **the backend terminal** (verbose). Use OTLP env vars when you connect Grafana Cloud.

**Notes:** Complements k6 (client timing) with server-side HTTP + Prisma spans. Compare cache MISS vs HIT on `/api/companies` via span duration after invalidation.

### Production verification (Grafana Cloud)

**When:** 2026-12-09, Explore time range **Last 1 hour**  
**Query:** Search → service `jobify-api` → `{ resource.service.name = "jobify-api" }`  
**Backend:** `https://jobify-backend-u9vz.onrender.com` (Render + `OTEL_ENABLED=true`, OTLP export)

**Trace list (screenshots):** Grafana Explore shows live traces for `jobify-api`:

![Grafana traces table — jobify-api (1)](performance/screenshots/grafana-traces-jobify-api-table-1.png)

![Grafana traces table — jobify-api (2)](performance/screenshots/grafana-traces-jobify-api-table-2.png)

**How to read the table:**

| Observation | Interpretation |
|-------------|----------------|
| `GET /api/health` (~**1 ms**), `GET /api/jobs/...`, `GET /api/jobs/category-counts` (~**0.5–1.9 s**) | Real public API routes from users, frontend, or `curl`/k6 — aligns with production k6 latency order-of-magnitude. |
| Many **`POST`** spans ~**10.2 s** | Internet crawlers/bots hitting the public Render URL; not the k6 `all-endpoints` script (mostly GET). Useful as noise / abuse context, not core SLO signal. |
| `prisma:client:load_engine`, `dns.lookup` | SDK/infrastructure child spans — shows auto-instrumentation + Prisma plugin working. |

**Waterfall (span timeline):** Open any **Trace ID** in Explore for the Gantt view (HTTP → Express middleware → route handler → Prisma). Example: `GET /api/jobs/by-ids`, **1.88 s**, **29 spans**, HTTP **200** (2026-12-09, Last 1 hour):

![Grafana trace waterfall — GET /api/jobs/by-ids](performance/screenshots/grafana-trace-waterfall-get-jobs-by-ids.png)

**Deliverable role:** k6 proves **client-side** latency and error rate under load; Grafana traces prove **server-side** route-level breakdown on production after OTLP export.

---

## Findings & recommendations

### Findings

1. **Root cause (companies):** Uncached `listCompanies` ran a heavy `findMany` on every request. Under **100 VUs** locally this drove **~73%** failures (timeouts/errors) on `GET /api/companies` before the fix.
2. **Fix (companies cache):** Read-through cache + in-flight coalesce (`companiesPublicCache.js`), lean Prisma `select`, `X-Cache` header, invalidation with job public cache. After deploy: **100%** companies checks at 100 VU (warm cache) and **0%** prod k6 failures at 5 VU.
3. **Local smoke:** Companies **p50** dropped from ~**400 ms** (pre-cache) to ~**1.1 ms** (post-cache). Overall p95 still spikes on occasional cache **MISS** across jobs/stats/companies in a 3-iteration smoke.
4. **Local k6 (5 VUs):** **0%** HTTP failures with `RATE_LIMIT_DISABLED=true`; mixed fast cache hits and slower MISS paths (**p95 ~652 ms** in documented run).
5. **Local k6 (100 VUs):** Pre-cache: **9.25%** `http_req_failed`, companies **~73%** check failures, p95 ~**10 s**. Post-cache (warm): **~109k** requests, **0%** failures, companies **100%** checks, p95 **~9 ms**. Re-run with **OTel console export on** still passed thresholds but **med ~1.7 s** (100% checks) — tracing + dev server add overhead; disable `OTEL_ENABLED` for pure latency benchmarks.
6. **Rate limiting:** **300 req / 15 min / IP** on `/api` explains local k6 **~73% 429** without bypass. Production load tests must use **low VUs** (e.g. 5) from one client; **100 VUs** on prod from one IP is a rate-limit test, not capacity.
7. **Production k6 (post-deploy):** **5 VUs**, **0%** errors, **100%** checks (**600/600**), med **~362 ms**, p95 **~569 ms** — dominated by network + Render, not DB ms on cached paths.
8. **Deploy:** OpenTelemetry npm peers required `backend/.npmrc` (`legacy-peer-deps=true`) for Render `npm install` (ERESOLVE without it).
9. **OpenTelemetry (prod):** OTLP to Grafana Cloud works (`jobify-api`). Waterfall shows Express middleware + **Prisma** on routes (e.g. `GET /api/jobs/by-ids` ~1.88 s). Trace list mixes real **GET** API traffic with many **`POST` ~10.2 s** spans from **crawlers/bots** on the public URL — filter `GET` in Explore for SLO-style review.
10. **k6 vs OTel:** k6 = **client** latency and success rate under load; OTel = **server** per-route span breakdown. Use both in the report; they answer different questions.

### Recommendations

| Priority | Recommendation |
|----------|----------------|
| **Done** | Ship companies public cache; keep Redis on Render (`/api/health` → `cache: redis`). |
| **Ops** | Run prod k6 at **≤5–10 VUs**; document rate-limit policy in `performance/PRODUCTION_K6.md` (already noted). |
| **Observability** | Keep prod OTel + Grafana; use TraceQL `GET` filter for demos; optional **span metrics** / RED dashboard later. |
| **Benchmark hygiene** | Turn **off** OTel console export when measuring raw local k6 latency; re-enable for Prisma/cache investigations. |
| **Security / noise** | Consider stricter rate limits or WAF rules for anonymous **POST** spam to the API host (bots visible in traces). |
| **Future perf** | Optional SQL/aggregation for **cold** companies cache rebuild; monitor Prisma duration on cache MISS in Grafana. |