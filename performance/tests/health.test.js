import http from "k6/http";
import { check, sleep } from "k6";
import { apiBase, defaultOptions } from "./config.js";

export const options = defaultOptions;

export default function healthScenario() {
  const res = http.get(`${apiBase()}/api/health`, {
    tags: { name: "GET /api/health" },
  });
  check(res, {
    "status is 200": (r) => r.status === 200,
    "body has ok": (r) => r.json("ok") === true,
  });
  sleep(1);
}