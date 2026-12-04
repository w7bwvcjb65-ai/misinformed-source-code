import { Buffer } from "node:buffer";
import nodemailer from "nodemailer";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const maxPdfBytes = 2 * 1024 * 1024;
const maxBase64Length = Math.ceil(maxPdfBytes / 3) * 4;
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;
const smtpTimeoutMs = 15_000;
const smtpSocketTimeoutMs = 30_000;

export class DiplomaEmailError extends Error {
  constructor(publicMessage, { status = 502, cause } = {}) {
    super(publicMessage, { cause });
    this.publicMessage = publicMessage;
    this.status = status;
  }
}

export function readEmailConfig(env = process.env) {
  const host = env.SMTP_HOST?.trim();
  const portValue = env.SMTP_PORT?.trim();
  const port = Number(portValue);
  const user = env.SMTP_USER?.trim();
  const password = env.SMTP_PASSWORD;
  if (!host || !portValue || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password) return null;
  const from = env.SMTP_FROM?.trim() || user;
  return { host, port, user, password, from };
}

export function createDiplomaMailer(config) {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.password },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: smtpTimeoutMs,
    greetingTimeout: smtpTimeoutMs,
    socketTimeout: smtpSocketTimeoutMs,
  });
  return { transporter, from: config.from };
}

export async function verifyDiplomaMailer(mailer) {
  try {
    await mailer.transporter.verify();
    console.log(`[email] SMTP connection verified for ${mailer.from.replace(/<.*>/, "").trim() || "configured sender"}`);
  } catch (error) {
    console.error(`[email] SMTP connection check failed: ${error.code ?? error.responseCode ?? "unknown_error"}`);
  }
}

function decodeDiplomaPdf(base64) {
  if (base64.length === 0 || base64.length > maxBase64Length || base64.length % 4 !== 0 || !base64Pattern.test(base64)) return null;
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.length > maxPdfBytes) return null;
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
  return base64;
}

function isRequestBody(value) {
  return Boolean(value) && typeof value === "object"
    && typeof value.email === "string"
    && typeof value.name === "string"
    && typeof value.score === "number"
    && typeof value.date === "string"
    && typeof value.diplomaPdfBase64 === "string";
}

export function validateDiplomaRequest(body) {
  const invalid = { ok: false, error: "Invalid request." };
  if (!isRequestBody(body)) return invalid;

  const email = body.email.trim().toLowerCase();
  const name = body.name.trim().replace(/\s+/g, " ");
  const date = body.date.trim();
  if (
    !emailPattern.test(email) || email.length > 254
    || name.length < 2 || name.length > 60
    || !date || date.length > 80
    || !Number.isInteger(body.score) || body.score < 0 || body.score > 100
  ) {
    return invalid;
  }

  const pdfBase64 = decodeDiplomaPdf(body.diplomaPdfBase64);
  if (!pdfBase64) return { ok: false, error: "Invalid diploma file." };

  return { ok: true, value: { email, name, score: body.score, date, pdfBase64 } };
}

function diplomaFileName(name) {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "Participant";
  return `MISINFORMED-Diploma-${slug}.pdf`;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" })[character]);
}

function buildEmailHtml({ name, score, date }) {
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
<div class="name">${escapeHtml(name)}</div>
<div class="copy">Starting awareness score: <strong>${score}%</strong><br />Completed on ${escapeHtml(date)}</div>
<div class="attachment">Attachment: MISINFORMED diploma (PDF)</div>
<div class="footer">Think before you share. Verify before you believe.<br />Made by Iago and Ryann</div>
</div>
</body>
</html>`;
}

export async function sendDiplomaEmail(mailer, diploma) {
  let info;
  try {
    info = await mailer.transporter.sendMail({
      from: mailer.from,
      to: diploma.email,
      subject: "Your MISINFORMED Certificate of Completion",
      text: "Thank you for completing the MISINFORMED experience. Your diploma is attached as a PDF. Think before you share. Verify before you believe.",
      html: buildEmailHtml(diploma),
      attachments: [{
        filename: diplomaFileName(diploma.name),
        content: Buffer.from(diploma.pdfBase64, "base64"),
        contentType: "application/pdf",
      }],
    });
  } catch (cause) {
    console.error(`[email] SMTP send failed: ${cause.code ?? cause.responseCode ?? "unknown_error"}`);
    throw new DiplomaEmailError("The diploma could not be sent. Please try again.", { status: 502, cause });
  }

  if (!Array.isArray(info.accepted) || !info.accepted.includes(diploma.email)) {
    console.error("[email] SMTP server did not accept the recipient");
    throw new DiplomaEmailError("The diploma could not be sent. Please try again.", { status: 502 });
  }
}
