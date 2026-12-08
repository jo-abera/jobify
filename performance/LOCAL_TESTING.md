# How to see local test output (beginner)

All output appears **in the terminal** (Cursor’s Terminal panel at the bottom). Nothing opens in the browser.

## Step 1 — Start the API (terminal A)

```powershell
cd D:\projects\jobify\backend
npm run dev
```

Leave this running. You should see: `Server is running on port 5000`.

## Step 2 — Run a test (terminal B)

Open a **second** terminal tab (`+` in the terminal panel).

```powershell
cd D:\projects\jobify
```

**k6 not in PATH?** New terminals sometimes miss winget’s PATH. Use the repo wrapper (always works after winget install):

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 performance/tests/health.test.js
```

Or refresh PATH once per terminal:  
`$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")`

### Option A — Simple table (recommended first)

```powershell
$env:ITERATIONS="3"
$env:JOB_ID="d25452bf-65b9-4d43-8dc1-e4cbaeaa6712"
node performance/scripts/smoke-latency.mjs
```

**Where is the output?**  
Printed in **this same terminal** when the script finishes (about 1–2 minutes).

You will see a markdown-style **table**:

| Column | Meaning |
|--------|--------|
| **Endpoint** | Which URL was tested |
| **p50 (ms)** | Typical response time (median) |
| **p95 (ms)** | Slower requests (95% were faster than this) |
| **Errors** | How many failed (want `0/3`) |

Last line: **Overall p50 / p95** for all requests combined.

### Option B — k6 (what your senior asked for)

**Rate limit:** Most `/api` routes share **300 requests / 15 minutes / IP**. A full `all-endpoints` k6 run sends thousands of requests, so you will see **429** and a high `http_req_failed` unless you relax the limit for local testing only.

In **terminal A**:

1. **Stop every** `npm run dev` (check all terminal tabs — only **one** API can use port 5000; an old tab without the flag will still rate-limit k6).
2. Enable bypass (**pick one** — `.env` survives nodemon restarts best):

```powershell
cd D:\projects\jobify\backend
# Add to your local .env (not committed):
# RATE_LIMIT_DISABLED=true
```

Or for this session only:

```powershell
$env:RATE_LIMIT_DISABLED="true"
npm run dev
```

On startup you **must** see: `[rate-limit] General /api limiter OFF ...`  
If you do **not** see that line, k6 will hit **429** again (~73% failed checks).

Quick check before k6 (optional):

```powershell
(Invoke-WebRequest -Uri http://localhost:5000/api/jobs/filters -UseBasicParsing).Headers["RateLimit-Remaining"]
```

If you get a number like `299`, the limiter is still **on**. If the header is **missing**, bypass is active.

Or raise the cap instead: `$env:RATE_LIMIT_API_MAX="10000"` (still restart the API). Do **not** set `RATE_LIMIT_DISABLED` on Render/production.

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 -e VUS=2 -e DURATION=15s performance/tests/health.test.js
```

**Where is the output?**  
Scroll to the bottom of the terminal. Look for **█ TOTAL RESULTS**:

- `http_req_duration` → **avg**, **p(90)**, **p(95)** (latency in ms or µs)
- `checks_succeeded` → should be 100%
- `http_req_failed` → should be 0%

Full API test:

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 -e JOB_ID=d25452bf-65b9-4d43-8dc1-e4cbaeaa6712 performance/tests/all-endpoints.test.js
```

Heavier load (e.g. **100 concurrent VUs** — all traffic still from **one IP**, so keep `RATE_LIMIT_DISABLED=true` locally):

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 `
  -e JOB_ID=d25452bf-65b9-4d43-8dc1-e4cbaeaa6712 `
  -e VUS=100 -e DURATION=2m `
  performance/tests/all-endpoints.test.js
```

Save results to a file (open in editor):

```powershell
.\performance\scripts\k6.cmd run -e BASE_URL=http://localhost:5000 performance/tests/all-endpoints.test.js --out json=performance/results/local-run.json
```

File: `performance/results/local-run.json` (folder is gitignored).

## Step 2b — OpenTelemetry (local console)

In `backend/.env`:

```env
OTEL_ENABLED=true
OTEL_SERVICE_NAME=jobify-api
```

Restart `npm run dev`. Look for `[otel] Tracing on ... export=console)`.

Run smoke or k6; **spans print in the backend terminal** (not the k6 terminal). To send to Grafana later, add `OTEL_EXPORTER_OTLP_ENDPOINT` and headers (see `backend/.env.example`).

## Step 3 — Written report for your senior

Open in the project root:

**`PERFORMANCE_REPORT.md`**

Copy your terminal table (or k6 numbers) into the **Per-endpoint latency** section.

## Quick checklist

1. Terminal A: backend running on port 5000  
2. Terminal B: run `node performance/scripts/smoke-latency.mjs` or `k6 run ...`  
3. Read results in Terminal B  
4. Paste into `PERFORMANCE_REPORT.md`  

## Your last successful run (example)

If your table looks like the one below, **local testing completed successfully**:

```
| GET /api/health | 4.1 | 101.1 | 0/3 |
| GET /api/jobs | 4.1 | 2671.1 | 0/3 |
...
Overall (all samples): p50 2.4 ms, p95 1117.7 ms
```

That is your deliverable data for the local environment.