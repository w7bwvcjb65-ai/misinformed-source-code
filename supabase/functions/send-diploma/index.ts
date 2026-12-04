import nodemailer from "npm:nodemailer@6.10.1";
import { Buffer } from "node:buffer";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const maxPdfBytes = 2 * 1024 * 1024;
const maxBase64Length = Math.ceil(maxPdfBytes / 3) * 4;
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;

type RequestBody = {
  email: string;
  name: string;
  score: number;
  date: string;
  diplomaPdfBase64: string;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" })[character] ?? character);
}

function isRequestBody(value: unknown): value is RequestBody {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return typeof body.email === "string"
    && typeof body.name === "string"
    && typeof body.score === "number"
    && typeof body.date === "string"
    && typeof body.diplomaPdfBase64 === "string";
}

function decodeDiplomaPdf(base64: string): Buffer | null {
  if (base64.length === 0 || base64.length > maxBase64Length || base64.length % 4 !== 0 || !base64Pattern.test(base64)) return null;
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.length > maxPdfBytes) return null;
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
  return bytes;
}

function diplomaFileName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "Participant";
  return `MISINFORMED-Diploma-${slug}.pdf`;
}

function buildEmailHtml({ name, score, date }: { name: string; score: number; date: string }): string {
  const safeName = escapeHtml(name);
  const safeDate = escapeHtml(date);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
body { background: #eef1fb; color: #07102c; font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 32px 16px; }
.card { background: #ffffff; border: 1px solid #d4dcf5; border-radius: 12px; margin: 0 auto; max-width: 600px; padding: 36px; text-align: center; }
.brand { color: #000083; font-size: 18px; font-weight: 700; letter-spacing: .08em; }
.kicker { color: #5271ff; font-size: 11px; font-weight: 700; letter-spacing: .16em; margin-top: 24px; }
.title { color: #000083; font-size: 26px; font-weight: 700; margin: 10px 0 18px; }
.name { color: #07102c; font-size: 24px; font-weight: 700; margin: 12px 0 18px; }
.copy { color: #4e5870; font-size: 15px; line-height: 1.6; }
.attachment { background: #f3f6ff; border-radius: 8px; color: #000083; font-size: 14px; font-weight: 700; margin: 24px 0 0; padding: 14px; }
.footer { border-top: 1px solid #d4dcf5; color: #6f778b; font-size: 12px; margin-top: 28px; padding-top: 18px; }
</style>
</head>
<body>
<div class="card">
<div class="brand">MISINFORMED</div>
<div class="kicker">DIGITAL AWARENESS EXPERIMENT</div>
<div class="title">Certificate of Completion</div>
<div class="copy">Thank you for completing the MISINFORMED experience. Your diploma is attached to this email as a PDF.</div>
<div class="name">${safeName}</div>
<div class="copy">Starting awareness score: <strong>${score}%</strong><br />Completed on ${safeDate}</div>
<div class="attachment">Attachment: MISINFORMED diploma (PDF)</div>
<div class="footer">Think before you share. Verify before you believe.<br />Made by Iago and Ryann</div>
</div>
</body>
</html>`;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400);
  }
  if (!isRequestBody(rawBody)) return jsonResponse({ error: "Invalid request." }, 400);

  const email = rawBody.email.trim().toLowerCase();
  const name = rawBody.name.trim().replace(/\s+/g, " ");
  const date = rawBody.date.trim();
  if (
    !emailPattern.test(email) || email.length > 254
    || name.length < 2 || name.length > 60
    || !date || date.length > 80
    || !Number.isInteger(rawBody.score) || rawBody.score < 0 || rawBody.score > 100
  ) {
    return jsonResponse({ error: "Invalid request." }, 400);
  }

  const pdf = decodeDiplomaPdf(rawBody.diplomaPdfBase64);
  if (!pdf) return jsonResponse({ error: "Invalid diploma file." }, 400);

  const host = Deno.env.get("SMTP_HOST");
  const portValue = Deno.env.get("SMTP_PORT");
  const user = Deno.env.get("SMTP_USER");
  const password = Deno.env.get("SMTP_PASSWORD");
  const from = Deno.env.get("SMTP_FROM") ?? "MISINFORMED <info@funnyday.es.eu.org>";
  const port = Number(portValue);
  if (!host || !portValue || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password) {
    return jsonResponse({ error: "Email service is unavailable." }, 503);
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
      tls: { minVersion: "TLSv1.2" },
    });
    const info = await transporter.sendMail({
      from,
      to: email,
      subject: "Your MISINFORMED Certificate of Completion",
      text: "Thank you for completing the MISINFORMED experience. Your diploma is attached as a PDF. Think before you share. Verify before you believe.",
      html: buildEmailHtml({ name, score: rawBody.score, date }),
      attachments: [{ filename: diplomaFileName(name), content: pdf, contentType: "application/pdf" }],
    });
    if (!info.messageId || !Array.isArray(info.accepted) || info.accepted.length === 0) {
      return jsonResponse({ error: "The email provider did not accept the diploma." }, 502);
    }
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: "The diploma could not be sent. Please try again." }, 502);
  }
});
