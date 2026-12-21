/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

/**
 * Strict Content-Security-Policy for production builds: only our own origin may serve code, styles
 * and connections, so no data can be sent anywhere else. (Dev server needs inline scripts, so the
 * policy is added at build time only.) GitHub Pages cannot set headers, hence the meta tag.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const cspPlugin = (): Plugin => ({
  name: 'mathew-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

export default defineConfig({
  // GitHub Pages serves the app under /<repo>/; set BASE_PATH in the deploy workflow.
  base: process.env.BASE_PATH ?? '/',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    cspPlugin(),
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      // Precache the self-hosted fonts too, so the app looks the same offline (ADR-0005).
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
      manifest: {
        name: 'Mathew — אימון מתמטי',
        short_name: 'Mathew',
        lang: 'he',
        dir: 'rtl',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        background_color: '#f4f2ee',
        theme_color: '#f4f2ee',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: [
        'src/math/**',
        'src/analytics/**',
        'src/storage/**',
        'src/curriculum/**',
        'src/pedagogy/**',
        'src/adaptive/**',
        'src/app/**',
      ],
      exclude: ['**/*.test.ts', '**/*.snap', 'src/test-fixtures.ts'],
      thresholds: { lines: 90 },
    },
  },
});
