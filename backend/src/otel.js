/**
 * OpenTelemetry — load via server.js before Express/Prisma routes when OTEL_ENABLED=true.
 * Local default: console span exporter. Set OTEL_EXPORTER_OTLP_ENDPOINT for Grafana/etc.
 */

const { NodeSDK } = require("@opentelemetry/sdk-node");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { ConsoleSpanExporter } = require("@opentelemetry/sdk-trace-base");
// Must match @prisma/client major.minor (e.g. 6.19.x). v7 breaks v6 clients ("events is not iterable").
const { PrismaInstrumentation } = require("@prisma/instrumentation");

function parseOtlpHeaders(raw) {
  const headers = {};
  const text = String(raw || "").trim();
  if (!text) return headers;
  for (const part of text.split(",")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    headers[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return headers;
}

function traceExporter() {
  const base = process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  if (base) {
    const url = base.includes("/v1/traces")
      ? base
      : `${base.replace(/\/$/, "")}/v1/traces`;
    return new OTLPTraceExporter({
      url,
      headers: parseOtlpHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS),
    });
  }
  return new ConsoleSpanExporter();
}

const exporter = traceExporter();
const usingOtlp = Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim());

const sdk = new NodeSDK({
  serviceName: process.env.OTEL_SERVICE_NAME || "jobify-api",
  traceExporter: exporter,
  instrumentations: [
    getNodeAutoInstrumentations({
      "@opentelemetry/instrumentation-fs": { enabled: false },
    }),
    new PrismaInstrumentation(),
  ],
});

sdk.start();

console.log(
  `[otel] Tracing on (service=${process.env.OTEL_SERVICE_NAME || "jobify-api"}, export=${usingOtlp ? "OTLP" : "console"})`,
);

process.once("SIGTERM", () => {
  sdk.shutdown().catch(() => {});
});

module.exports = { sdk };