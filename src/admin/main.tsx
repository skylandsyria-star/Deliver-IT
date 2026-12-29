import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cairo/400.css'
import '@fontsource/cairo/600.css'
import '@fontsource/cairo/700.css'
import '@fontsource/cairo/800.css'
import { AdminRoot } from './AdminLogin'
import { bootstrapSession } from '../sync'
import { SyncAlert } from '../SyncAlert'
import './admin.css'

// نقرأ جلسة المالك وسجل الشركات من الخادم قبل إقلاع لوحة المالك.
async function start() {
  await bootstrapSession()
  createRoot(document.getElementById('admin-root')!).render(
    <StrictMode>
      <SyncAlert />
      <AdminRoot />
    </StrictMode>,
  )
}

void start()

// تسجيل خدمة العمل دون اتصال في نسخة الإنتاج فقط.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
