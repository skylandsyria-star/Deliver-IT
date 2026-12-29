import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

const baseHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
}
// سياسة المحتوى في وضع التطوير تسمح باتصال HMR.
const devHeaders = {
  ...baseHeaders,
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss:",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
}

export default defineConfig(() => {
  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          main: page('./index.html'),
          administrator: page('./administrator/index.html'),
        },
      },
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      headers: devHeaders,
      // كل طلبات /api تذهب إلى خادم الـ API (Express + PostgreSQL).
      proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } },
    },
    preview: { host: '127.0.0.1', port: 4173, headers: baseHeaders },
  }
})
