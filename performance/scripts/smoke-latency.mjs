/**
 * Local latency smoke (no k6 required). Use k6 for the senior deliverable;
 * this script is handy while installing k6 or for a quick check.
 *
 *   node performance/scripts/smoke-latency.mjs
 *   set BASE_URL=http://localhost:5000 && node performance/scripts/smoke-latency.mjs
 */

const BASE = (process.env.BASE_URL || "http://localhost:5000").replace(/\/$/, "");
const ITERATIONS = Number(process.env.ITERATIONS) > 0 ? Number(process.env.ITERATIONS) : 5;
const JOB_ID = process.env.JOB_ID;

const routes = [
  { name: "GET /api/health", path: "/api/health" },
  { name: "GET /api/jobs", path: "/api/jobs?limit=15" },
  { name: "GET /api/jobs/filters", path: "/api/jobs/filters" },
  { name: "GET /api/jobs/stats", path: "/api/jobs/stats" },
  { name: "GET /api/companies", path: "/api/companies" },
  {
    name: "GET /api/auth/telegram/widget-config",
    path: "/api/auth/telegram/widget-config",
  },
];

if (JOB_ID) {
  routes.push({ name: "GET /api/jobs/:id", path: `/api/jobs/${JOB_ID}` });
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

async function timeRequest(path) {
  const start = performance.now();
  let status = 0;
  try {
    const res = await fetch(`${BASE}${path}`);
    status = res.status;
    await res.arrayBuffer();
  } catch {
    status = 0;
  }
  return { ms: performance.now() - start, status };
}

async function main() {
  console.log(`Base URL: ${BASE}`);
  console.log(`Iterations per route: ${ITERATIONS}\n`);

  const allMs = [];
  const rows = [];

  for (const route of routes) {
    const times = [];
    let errors = 0;
    for (let i = 0; i < ITERATIONS; i += 1) {
      const { ms, status } = await timeRequest(route.path);
      times.push(ms);
      allMs.push(ms);
      if (status < 200 || status >= 300) errors += 1;
    }
    times.sort((a, b) => a - b);
    rows.push({
      name: route.name,
      p50: percentile(times, 50).toFixed(1),
      p95: percentile(times, 95).toFixed(1),
      errors: `${errors}/${ITERATIONS}`,
    });
  }

  allMs.sort((a, b) => a - b);
  console.log("| Endpoint | p50 (ms) | p95 (ms) | Errors |");
  console.log("|----------|----------|----------|--------|");
  for (const r of rows) {
    console.log(`| ${r.name} | ${r.p50} | ${r.p95} | ${r.errors} |`);
  }
  console.log("");
  console.log(
    `Overall (all samples): p50 ${percentile(allMs, 50).toFixed(1)} ms, p95 ${percentile(allMs, 95).toFixed(1)} ms`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});