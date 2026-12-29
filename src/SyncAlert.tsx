import { useSyncExternalStore } from 'react'
import { getSyncSnapshot, subscribeSync } from './api'
import { syncNow } from './sync'

// شريط حالة المزامنة أعلى التطبيق:
// - عند انقطاع الاتصال: إشارة واضحة أن التطبيق يعمل دون اتصال وأن التعديلات ستُرسل تلقائياً.
// - عند عودة الاتصال: «جارٍ مزامنة التعديلات…» ثم يختفي.
// - عند فشل الحفظ على الخادم: تنبيه بالخطأ حتى لا يظن المستخدم أن الحفظ تم.
export function SyncAlert() {
  const { error, offline, syncing } = useSyncExternalStore(subscribeSync, getSyncSnapshot)
  if (offline) {
    return (
      <p className="sync-status offline" role="status" aria-live="polite" data-testid="offline-banner">
        <i aria-hidden="true" />
        <span>أنت أوفلاين — تعمل دون اتصال، وتعديلاتك تُرسل تلقائياً عند عودة الإنترنت.</span>
      </p>
    )
  }
  if (syncing) {
    return (
      <p className="sync-status syncing" role="status" aria-live="polite" data-testid="syncing-banner">
        <i aria-hidden="true" />
        <span>جارٍ مزامنة التعديلات…</span>
      </p>
    )
  }
  if (!error) return null
  return (
    <p className="banner bad sync-alert" role="alert" data-testid="sync-alert">
      {error}
    </p>
  )
}

// زر حالة الاتصال في الشريط العلوي: أوفلاين / جارٍ المزامنة / متصل.
// الضغط عليه يعيد المحاولة فوراً.
export function SyncStatusButton() {
  const { error, offline, syncing } = useSyncExternalStore(subscribeSync, getSyncSnapshot)
  const state = offline ? 'offline' : syncing ? 'syncing' : error ? 'error' : 'online'
  const label =
    state === 'offline' ? 'أوفلاين' : state === 'syncing' ? 'جارٍ المزامنة…' : state === 'error' ? 'تعذر الحفظ' : 'متصل'
  return (
    <button
      type="button"
      className={`chip sync-chip ${state}`}
      data-testid="sync-status-button"
      data-state={state}
      title={error || (offline ? 'لا يوجد اتصال. اضغط لإعادة المحاولة.' : 'اضغط للمزامنة الآن.')}
      aria-live="polite"
      onClick={() => syncNow()}
    >
      <i aria-hidden="true" />
      <span>{label}</span>
    </button>
  )
}
