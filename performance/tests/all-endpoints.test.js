import http from "k6/http";
import { check, sleep } from "k6";
import { apiBase } from "./config.js";

function maxVus() {
  const n = Number(__ENV.VUS);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 5;
}

/** Ramp-up/down scale slightly with load (100 VUs needs a longer ramp than 5). */
function rampDuration(target) {
  if (__ENV.RAMP_UP) return __ENV.RAMP_UP;
  if (target >= 50) return "1m";
  if (target >= 20) return "30s";
  return "15s";
}

const peakVus = maxVus();
const steadyDuration = __ENV.DURATION || (peakVus >= 50 ? "2m" : "45s");
const rampDownDuration = __ENV.RAMP_DOWN || (peakVus >= 50 ? "30s" : "15s");

export const options = {
  scenarios: {
    load: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: rampDuration(peakVus), target: peakVus },
        { duration: steadyDuration, target: peakVus },
        { duration: rampDownDuration, target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
  },
};

/** One iteration hits all public read endpoints (server as a whole). */
export default function allEndpointsScenario() {
  const base = apiBase();
  const routes = [
    { method: "GET", path: "/api/health", name: "GET /api/health" },
    { method: "GET", path: "/api/jobs?limit=10", name: "GET /api/jobs" },
    { method: "GET", path: "/api/jobs/filters", name: "GET /api/jobs/filters" },
    { method: "GET", path: "/api/jobs/stats", name: "GET /api/jobs/stats" },
    { method: "GET", path: "/api/jobs/category-counts", name: "GET /api/jobs/category-counts" },
    { method: "GET", path: "/api/companies", name: "GET /api/companies" },
    {
      method: "GET",
      path: "/api/auth/telegram/widget-config",
      name: "GET /api/auth/telegram/widget-config",
    },
  ];

  for (const route of routes) {
    const url = `${base}${route.path}`;
    const res = http.get(url, { tags: { name: route.name } });
    check(res, {
      [`${route.name} status 2xx`]: (r) => r.status >= 200 && r.status < 300,
    });
  }

  const jobId = __ENV.JOB_ID;
  if (jobId) {
    const detail = http.get(`${base}/api/jobs/${jobId}`, {
      tags: { name: "GET /api/jobs/:id" },
    });
    check(detail, { "GET /api/jobs/:id 2xx": (r) => r.status >= 200 && r.status < 300 });
  }

  sleep(1);
}