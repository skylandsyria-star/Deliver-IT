import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cairo/400.css'
import '@fontsource/cairo/500.css'
import '@fontsource/cairo/600.css'
import '@fontsource/cairo/700.css'
import '@fontsource/cairo/800.css'
import App from './App'
import { bootstrapSession } from './sync'
import './styles.css'

// نقرأ الجلسة والبيانات من الخادم (PostgreSQL) قبل إقلاع الواجهة.
// إن تعذر الاتصال تعمل الواجهة مؤقتاً بالنسخة المحلية.
async function start() {
  await bootstrapSession()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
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
