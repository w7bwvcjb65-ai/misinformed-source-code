import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    define: {
      __RECAPTCHA_SITE_KEY__: JSON.stringify(env.Publickkeyrecaptchat ?? ''),
    },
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
