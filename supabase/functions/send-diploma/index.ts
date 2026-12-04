import nodemailer from "npm:nodemailer@6.10.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RequestBody = {
  email: string;
  name: string;
  score: number;
  date: string;
  diplomaHtml: string;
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
  return typeof body.email === "string" && typeof body.name === "string" && typeof body.score === "number" && typeof body.date === "string" && typeof body.diplomaHtml === "string";
}

function buildEmailHtml(body: RequestBody): string {
  const name = escapeHtml(body.name);
  const date = escapeHtml(body.date);
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"><style>body{background:#050609;color:#fff;font-family:Arial,sans-serif;margin:0;padding:32px}.card{background:#0b0f1a;border:1px solid #252d43;border-radius:16px;margin:0 auto;max-width:620px;padding:40px;text-align:center}.logo{color:#5271ff;font-size:20px;font-weight:700;letter-spacing:.12em}.kicker{color:#5271ff;font-size:11px;letter-spacing:.16em;margin-top:32px}.title{color:#fff;font-size:34px;margin:14px 0}.name{color:#5271ff;font-size:27px;font-weight:700;margin:25px 0}.copy{color:#aeb4c5;font-size:15px;line-height:1.6}.score{color:#fff;font-size:28px;font-weight:700;margin:24px 0}.score span{color:#5271ff}.footer{border-top:1px solid #252d43;color:#6f778b;font-size:11px;margin-top:30px;padding-top:20px}</style></head><body><div class=\"card\"><div class=\"logo\">MISINFORMED</div><div class=\"kicker\">DIGITAL AWARENESS EXPERIMENT</div><div class=\"title\">Certificate of Completion</div><div class=\"name\">" + name + "</div><div class=\"copy\">You completed the MISINFORMED interactive experience and explored how verification, sharing and corrections shape the spread of information online.</div><div class=\"score\">Starting awareness score: <span>" + body.score + "%</span></div><div class=\"footer\">Completed on " + date + "<br>Made by Iago and Ryann</div></div></body></html>";
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  try {
    const rawBody: unknown = await request.json();
    if (!isRequestBody(rawBody)) return jsonResponse({ error: "Invalid request." }, 400);
    const body = rawBody;
    const email = body.email.trim().toLowerCase();
    const name = body.name.trim();
    const date = body.date.trim();
    if (!emailPattern.test(email) || email.length > 254 || !name || name.length > 120 || !date || date.length > 80 || !Number.isInteger(body.score) || body.score < 0 || body.score > 100 || body.diplomaHtml.length > 800000) return jsonResponse({ error: "Invalid request." }, 400);

    const host = Deno.env.get("SMTP_HOST");
    const portValue = Deno.env.get("SMTP_PORT");
    const user = Deno.env.get("SMTP_USER");
    const password = Deno.env.get("SMTP_PASSWORD");
    const from = Deno.env.get("SMTP_FROM");
    const port = Number(portValue);
    if (!host || !portValue || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !from) return jsonResponse({ error: "Email service is unavailable." }, 503);

    const transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass: password }, tls: { minVersion: "TLSv1.2" } });
    const info = await transporter.sendMail({
      from,
      to: email,
      subject: "Your MISINFORMED Certificate of Completion",
      text: "Your MISINFORMED diploma is attached. Think before you share. Verify before you believe.",
      html: buildEmailHtml({ ...body, email, name, date }),
      attachments: [{ filename: "misinformed-diploma.html", content: body.diplomaHtml, contentType: "text/html" }],
    });
    if (!info.messageId || !Array.isArray(info.accepted) || info.accepted.length === 0) return jsonResponse({ error: "The email provider did not accept the diploma." }, 502);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: "The diploma could not be sent. Please try again." }, 502);
  }
});
