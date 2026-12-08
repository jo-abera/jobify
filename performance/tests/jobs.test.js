import http from "k6/http";
import { check, sleep } from "k6";
import { apiBase, defaultOptions } from "./config.js";

export const options = defaultOptions;

export default function jobsScenario() {
  const base = apiBase();

  const list = http.get(`${base}/api/jobs?limit=15`, {
    tags: { name: "GET /api/jobs" },
  });
  check(list, { "jobs list 200": (r) => r.status === 200 });

  const filters = http.get(`${base}/api/jobs/filters`, {
    tags: { name: "GET /api/jobs/filters" },
  });
  check(filters, { "filters 200": (r) => r.status === 200 });

  const stats = http.get(`${base}/api/jobs/stats`, {
    tags: { name: "GET /api/jobs/stats" },
  });
  check(stats, { "stats 200": (r) => r.status === 200 });

  const jobId = __ENV.JOB_ID;
  if (jobId) {
    const detail = http.get(`${base}/api/jobs/${jobId}`, {
      tags: { name: "GET /api/jobs/:id" },
    });
    check(detail, { "job detail 200": (r) => r.status === 200 });
  }

  sleep(1);
}