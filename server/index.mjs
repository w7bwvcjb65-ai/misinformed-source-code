import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  DiplomaEmailError,
  createDiplomaMailer,
  readEmailConfig,
  sendDiplomaEmail,
  validateDiplomaRequest,
  verifyDiplomaMailer,
} from "./diploma-email.mjs";

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(serverDir, "..", "dist");
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
const defaultAllowedOrigins = "https://app.funnyday.es.eu.org,https://funnyday.es.eu.org";
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || defaultAllowedOrigins).split(",").map((origin) => origin.trim()).filter(Boolean),
);
const emailConfig = readEmailConfig();
const diplomaMailer = emailConfig ? createDiplomaMailer(emailConfig) : null;

if (!existsSync(path.join(distDir, "index.html"))) {
  console.error("dist/index.html is missing. Run `npm run build` before `npm start`.");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use((_request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

app.get("/healthz", (_request, response) => {
  response.json({ ok: true });
});

app.use("/api", (request, response, next) => {
  const origin = request.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    response.status(403).json({ error: "Origin not allowed." });
    return;
  }
  next();
});

const sendWindowMs = 15 * 60 * 1000;
const maxSendsPerWindow = 20;
const recentSendsByClient = new Map();

function allowSendAttempt(clientKey, now = Date.now()) {
  const recent = (recentSendsByClient.get(clientKey) ?? []).filter((time) => now - time < sendWindowMs);
  if (recent.length >= maxSendsPerWindow) {
    recentSendsByClient.set(clientKey, recent);
    return false;
  }
  recent.push(now);
  recentSendsByClient.set(clientKey, recent);
  if (recentSendsByClient.size > 5000) recentSendsByClient.clear();
  return true;
}

const recaptchaSecret = process.env.Privatekeyrecaptchat?.trim() || "";
const maxSendsPerEmail = 5;
const sendCountsByEmail = new Map();

async function verifyRecaptchaToken(token, remoteIp) {
  if (typeof token !== "string" || token.length === 0 || token.length > 4096) return false;
  try {
    const verification = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: recaptchaSecret, response: token, remoteip: remoteIp }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = await verification.json();
    return result.success === true;
  } catch {
    return false;
  }
}

app.post("/api/send-diploma", express.json({ limit: "3mb" }), async (request, response) => {
  if (!diplomaMailer) {
    response.status(503).json({ error: "Email is not configured yet. You can still download your diploma." });
    return;
  }

  if (!allowSendAttempt(request.ip || "unknown")) {
    response.status(429).json({ error: "Too many emails were requested. Please try again in a few minutes." });
    return;
  }

  if (!recaptchaSecret) {
    response.status(503).json({ error: "Verification is not configured yet. You can still download your diploma." });
    return;
  }

  const validation = validateDiplomaRequest(request.body);
  if (!validation.ok) {
    response.status(400).json({ error: validation.error });
    return;
  }

  if (!(await verifyRecaptchaToken(request.body.recaptchaToken, request.ip || ""))) {
    response.status(403).json({ error: "Please confirm the reCAPTCHA checkbox and try again." });
    return;
  }

  const emailKey = createHash("sha256").update(validation.value.email).digest("hex");
  const sendsForEmail = sendCountsByEmail.get(emailKey) ?? 0;
  if (sendsForEmail >= maxSendsPerEmail) {
    response.status(429).json({ error: `This email address has already received ${maxSendsPerEmail} diplomas.` });
    return;
  }

  try {
    await sendDiplomaEmail(diplomaMailer, validation.value);
    sendCountsByEmail.set(emailKey, sendsForEmail + 1);
    response.json({ ok: true });
  } catch (error) {
    const publicMessage = error instanceof DiplomaEmailError ? error.publicMessage : "The diploma could not be sent. Please try again.";
    response.status(error instanceof DiplomaEmailError ? error.status : 502).json({ error: publicMessage });
  }
});

app.use("/api", (error, _request, response, _next) => {
  const status = typeof error.status === "number" && error.status >= 400 && error.status < 500 ? error.status : 400;
  response.status(status).json({ error: "Invalid request." });
});

app.use(express.static(distDir, {
  index: "index.html",
  setHeaders(response, filePath) {
    if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    }
  },
}));

app.use((request, response, next) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    next();
    return;
  }
  response.sendFile(path.join(distDir, "index.html"), (error) => {
    if (error) next(error);
  });
});

app.listen(port, host, () => {
  console.log(`MISINFORMED listening on ${host}:${port} (email ${diplomaMailer ? "configured" : "not configured"})`);
  if (diplomaMailer) void verifyDiplomaMailer(diplomaMailer);
});
