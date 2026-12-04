import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  DiplomaEmailError,
  getDeliveryStatus,
  readEmailConfig,
  sendDiplomaEmail,
  validateDiplomaRequest,
} from "./diploma-email.mjs";

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(serverDir, "..", "dist");
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
const defaultAllowedOrigins = "https://app.funnyday.es.eu.org,https://funnyday.es.eu.org";
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || defaultAllowedOrigins).split(",").map((origin) => origin.trim()).filter(Boolean),
);
const emailIdPattern = /^[0-9a-f-]{36}$/i;
const emailConfig = readEmailConfig();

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

app.post("/api/send-diploma", express.json({ limit: "3mb" }), async (request, response) => {
  if (!emailConfig) {
    response.status(503).json({ error: "Email is not configured yet. You can still download your diploma." });
    return;
  }

  const validation = validateDiplomaRequest(request.body);
  if (!validation.ok) {
    response.status(400).json({ error: validation.error });
    return;
  }

  try {
    const id = await sendDiplomaEmail(emailConfig, validation.value);
    response.status(202).json({ ok: true, id });
  } catch (error) {
    const publicMessage = error instanceof DiplomaEmailError ? error.publicMessage : "The diploma could not be sent. Please try again.";
    response.status(error instanceof DiplomaEmailError ? error.status : 502).json({ error: publicMessage });
  }
});

app.get("/api/diploma-status/:id", async (request, response) => {
  if (!emailConfig) {
    response.status(503).json({ error: "Email is not configured yet." });
    return;
  }
  if (!emailIdPattern.test(request.params.id)) {
    response.status(400).json({ error: "Invalid request." });
    return;
  }

  try {
    const lastEvent = await getDeliveryStatus(emailConfig, request.params.id);
    response.json({ lastEvent });
  } catch (error) {
    const publicMessage = error instanceof DiplomaEmailError ? error.publicMessage : "Delivery status is unavailable right now.";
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
  console.log(`MISINFORMED listening on ${host}:${port} (email ${emailConfig ? "configured" : "not configured"})`);
});
