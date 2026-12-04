import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath, URL } from 'node:url';
import {
  DiplomaEmailError,
  createDiplomaMailer,
  readEmailConfig,
  sendDiplomaEmail,
  validateDiplomaRequest,
} from './server/diploma-email.mjs';

const maxBodyBytes = 3 * 1024 * 1024;

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(body));
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBodyBytes) throw new DiplomaEmailError('Request body is too large.', 413);
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

// The Vite dev server has no Express routes, so the send endpoint is served here
// with the same validation and mailer code that server/index.mjs uses in production.
function diplomaEmailDevApi(): Plugin {
  let mailer: ReturnType<typeof createDiplomaMailer> | null | undefined;

  return {
    name: 'diploma-email-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/send-diploma', async (request, response) => {
        if (request.method !== 'POST') {
          sendJson(response, 405, { error: 'Method not allowed.' });
          return;
        }

        if (mailer === undefined) {
          const emailConfig = readEmailConfig();
          mailer = emailConfig ? createDiplomaMailer(emailConfig) : null;
        }
        if (!mailer) {
          sendJson(response, 503, { error: 'Email is not configured yet. You can still download your diploma.' });
          return;
        }

        try {
          const body = await readJsonBody(request).catch(() => {
            throw new DiplomaEmailError('Invalid request.', 400);
          });
          const validation = validateDiplomaRequest(body);
          if (!validation.ok) {
            sendJson(response, 400, { error: validation.error });
            return;
          }
          await sendDiplomaEmail(mailer, validation.value);
          sendJson(response, 200, { ok: true });
        } catch (error) {
          if (error instanceof DiplomaEmailError) {
            sendJson(response, error.status, { error: error.publicMessage });
            return;
          }
          sendJson(response, 502, { error: 'The diploma could not be sent. Please try again.' });
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    process.env[key] ??= value;
  }

  return {
    plugins: [react(), diplomaEmailDevApi()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
    server: {
      allowedHosts: [
        'sb-4nj4r7dbkvvt.vercel.run',
        'sb-36gaohidzzfz.vercel.run',
        'app.funnyday.es.eu.org',
        'funnyday.es.eu.org',
      ],
    },
  };
});
