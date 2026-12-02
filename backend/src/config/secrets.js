/**
 * Auth/session secrets — no dev fallback in production (Render or NODE_ENV=production).
 */

function isProductionDeployment() {
  return (
    process.env.NODE_ENV === "production" || Boolean(process.env.RENDER)
  );
}

function getSessionSecret() {
  const session = String(process.env.SESSION_SECRET || "").trim();
  if (session) return session;

  const jwt = String(process.env.JWT_SECRET || "").trim();
  if (jwt) return jwt;

  if (isProductionDeployment()) {
    throw new Error("JWT_SECRET or SESSION_SECRET is required in production");
  }

  return "dev-session-secret";
}

function assertProductionSecrets() {
  if (!isProductionDeployment()) return;

  if (!String(process.env.JWT_SECRET || "").trim()) {
    console.error(
      "[config] Refusing to start: JWT_SECRET is required in production (Render env).",
    );
    process.exit(1);
  }
}

module.exports = {
  isProductionDeployment,
  assertProductionSecrets,
  getSessionSecret,
};