/**
 * Shared k6 config — set BASE_URL when running:
 *   k6 run -e BASE_URL=http://localhost:5000 performance/tests/health.test.js
 */

export function apiBase() {
  const raw = __ENV.BASE_URL || "http://localhost:5000";
  return raw.replace(/\/$/, "");
}

export const defaultOptions = {
  scenarios: {
    default: {
      executor: "constant-vus",
      vus: Number(__ENV.VUS) > 0 ? Number(__ENV.VUS) : 5,
      duration: __ENV.DURATION || "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<3000"],
  },
};