import http from "k6/http";
import { check, sleep } from "k6";
import { apiBase, defaultOptions } from "./config.js";

/**
 * Public auth routes only — does not POST /login (rate limits + side effects).
 * For authenticated latency, use a test JWT via __ENV.API_TOKEN on protected routes separately.
 */

export const options = {
  ...defaultOptions,
  scenarios: {
    default: {
      executor: "constant-vus",
      vus: Number(__ENV.VUS) > 0 ? Number(__ENV.VUS) : 2,
      duration: __ENV.DURATION || "20s",
    },
  },
};

export default function authPublicScenario() {
  const res = http.get(`${apiBase()}/api/auth/telegram/widget-config`, {
    tags: { name: "GET /api/auth/telegram/widget-config" },
  });
  check(res, { "widget-config 200": (r) => r.status === 200 });
  sleep(1);
}