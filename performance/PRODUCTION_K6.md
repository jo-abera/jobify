# k6 on production (Render)

**API:** `https://jobify-backend-u9vz.onrender.com`  
**Frontend:** `https://jobify-jo.vercel.app` (Vercel — not load-tested by these scripts)

## Before you run

1. **Warm up** (free tier cold start ~30–60s):

   ```powershell
   curl.exe -s https://jobify-backend-u9vz.onrender.com/api/health
   ```

   Wait for `{"ok":true,"cache":"redis"}` (or `memory`).

2. **Job ID** for detail route (from prod):

   ```powershell
   curl.exe -s "https://jobify-backend-u9vz.onrender.com/api/jobs?limit=1"
   ```

   Copy `jobs[0].id` into `JOB_ID`.

3. **Rate limit:** Production keeps **300 requests / 15 min / IP** on `/api`. Do not use `RATE_LIMIT_DISABLED`. Avoid `VUS=100` from one machine (you will get **429**). Start with **5 VUs** (script default).

## Commands (from repo root)

```powershell
cd D:\projects\jobify

# Use a real UUID from /api/jobs?limit=1 — do NOT type <uuid>; in PowerShell
# "<" is input redirection and causes "The system cannot find the file specified."
.\performance\scripts\k6.cmd run `
  -e BASE_URL=https://jobify-backend-u9vz.onrender.com `
  -e JOB_ID=00000000-0000-0000-0000-000000000000 `
  performance/tests/all-endpoints.test.js
```

Optional heavier load (watch for 429):

```powershell
.\performance\scripts\k6.cmd run `
  -e BASE_URL=https://jobify-backend-u9vz.onrender.com `
  -e JOB_ID=<uuid> `
  -e VUS=20 -e DURATION=1m `
  performance/tests/all-endpoints.test.js
```

Paste results into **`PERFORMANCE_REPORT.md`** → k6 production column.