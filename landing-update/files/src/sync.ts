// المزامنة مع الخادم: جلب الجلسة عند الإقلاع، حفظ بيانات الشركة والمكتب في PostgreSQL، والعمل دون اتصال.
// إذا انقطع الاتصال تبقى التعديلات محفوظة على الجهاز وتُرسل تلقائياً عند عودة الإنترنت.
import { ApiError, api, beginSync, endSync, errorMessage, setSyncStatus } from './api'
import { companyDbKey, readCompanySession, REGISTRY_KEY, writeCompanySession, writeLoginNotice } from './admin/companies'
import { OWNER_SESSION_KEY } from './auth/auth'
import type { CompanyAccount } from './company/model'
import type { OfficeState } from './orders/logic'

let serverOnline = false
// نعتبر التطبيق دون اتصال إذا كان المتصفح دون اتصال أو فشل الوصول للخادم.
let disconnected = typeof navigator !== 'undefined' && navigator.onLine === false
let retryDelay = 0
let retryTimer: ReturnType<typeof setTimeout> | null = null
let flushing = false
let lastAttempt = 0
let officeTimer: ReturnType<typeof setTimeout> | null = null
let pendingCompany: { companyId: string; company: CompanyAccount } | null = null
let pendingOffice: { companyId: string; state: OfficeState } | null = null
let pendingLogout = false

// وتيرة إعادة المحاولة: تبدأ 5 ثوانٍ وتتضاعف حتى دقيقة واحدة كحد أقصى حتى لا نثقل الخادم.
const RETRY_MIN = 5000
const RETRY_MAX = 60000
const MIN_ATTEMPT_GAP = 2000
const OFFICE_DEBOUNCE = 500

export function isServerOnline() {
  return serverOnline
}

function cacheSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // مساحة التخزين ممتلئة: تبقى النسخة على الخادم هي المرجع.
  }
}

function cacheRemove(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // التخزين غير متاح.
  }
}

// صندوق صادر محلي: يحفظ آخر تعديل غير مُرسل لكل شركة حتى لا يضيع عند إغلاق الصفحة أو انقطاع طويل.
const OUTBOX = 'deliverit.outbox.v1.'

function outboxSet(kind: 'company' | 'office', companyId: string, value: unknown) {
  cacheSet(OUTBOX + kind + '.' + companyId, JSON.stringify(value))
}

function outboxGet<T>(kind: 'company' | 'office', companyId: string): T | null {
  try {
    const raw = localStorage.getItem(OUTBOX + kind + '.' + companyId)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function outboxRemove(kind: 'company' | 'office', companyId: string) {
  cacheRemove(OUTBOX + kind + '.' + companyId)
}

// آخر رقم إصدار معروف من الخادم لكل وثيقة؛ يُرسل مع الحفظ لكشف تعارض جهازين.
const BASE = 'deliverit.base.v1.'
const LOGOUT_FLAG = 'deliverit.logout.pending.v1'

function baseGet(kind: 'company' | 'office', companyId: string): number | undefined {
  try {
    const raw = localStorage.getItem(BASE + kind + '.' + companyId)
    if (!raw) return undefined
    const value = Number(raw)
    return Number.isFinite(value) ? value : undefined
  } catch {
    return undefined
  }
}

function baseSet(kind: 'company' | 'office', companyId: string, value: number) {
  cacheSet(BASE + kind + '.' + companyId, String(value))
}

function logoutFlagSet() {
  cacheSet(LOGOUT_FLAG, '1')
}

function logoutFlagGet(): boolean {
  try {
    return localStorage.getItem(LOGOUT_FLAG) === '1'
  } catch {
    return false
  }
}

function logoutFlagClear() {
  cacheRemove(LOGOUT_FLAG)
}

type SessionPayload = {
  session:
    | { kind: 'owner'; username: string }
    | { kind: 'company'; companyId: string; role: 'manager' | 'supervisor'; username: string }
    | null
  company?: CompanyAccount
  officeState?: OfficeState
  companyUpdatedAt?: number | null
  officeUpdatedAt?: number | null
  registry?: unknown
  blocked?: string
}

// يقرأ الجلسة من الخادم ويملأ النسخة المحلية منها قبل إقلاع الواجهة.
// يعيد false إذا تعذر الاتصال (تعمل الواجهة عندها بالنسخة المحلية ثم تُزامن لاحقاً).
export async function bootstrapSession(): Promise<boolean> {
  try {
    // إذا خرج المستخدم سابقاً دون اتصال، نُرسل الخروج أولاً ولا نعيد فتح جلسته القديمة.
    if (logoutFlagGet()) {
      pendingLogout = true
      try {
        await api('/api/auth/logout', { method: 'POST' })
        pendingLogout = false
        logoutFlagClear()
      } catch (error) {
        if (isConnectionError(error)) {
          serverOnline = false
          setOffline(true)
          scheduleRetry()
        }
        writeCompanySession(null)
        cacheRemove(OWNER_SESSION_KEY)
        return false
      }
    }
    const data = await api<SessionPayload>('/api/auth/session')
    serverOnline = true
    setOffline(false)
    if (data.session?.kind === 'company' && data.company && data.officeState) {
      const id = data.session.companyId.toUpperCase()
      // إذا بقي تعديل محلي لم يُرسل بعد (انقطاع أو إغلاق الصفحة) فهو الأحدث، فنعيد إرساله بدل ضياعه.
      const localOffice = outboxGet<OfficeState>('office', id)
      const localCompany = data.session.role === 'manager' ? outboxGet<CompanyAccount>('company', id) : null
      cacheSet(companyDbKey(id, 'company'), JSON.stringify(localCompany ? { ...localCompany, companyId: id } : { ...data.company, companyId: id }))
      cacheSet(companyDbKey(id, 'orders'), JSON.stringify(localOffice ?? data.officeState))
      if (!localCompany && typeof data.companyUpdatedAt === 'number') baseSet('company', id, data.companyUpdatedAt)
      if (!localOffice && typeof data.officeUpdatedAt === 'number') baseSet('office', id, data.officeUpdatedAt)
      writeCompanySession({ companyId: id, role: data.session.role })
      cacheRemove(OWNER_SESSION_KEY)
      if (localOffice) pendingOffice = { companyId: id, state: localOffice }
      if (localCompany) pendingCompany = { companyId: id, company: localCompany }
      if (localOffice || localCompany) requestSync(1200)
    } else if (data.session?.kind === 'owner') {
      cacheSet(OWNER_SESSION_KEY, data.session.username)
      if (data.registry) cacheSet(REGISTRY_KEY, JSON.stringify(data.registry))
      writeCompanySession(null)
    } else {
      writeCompanySession(null)
      cacheRemove(OWNER_SESSION_KEY)
      if (data.blocked) writeLoginNotice(data.blocked)
    }
    return true
  } catch (error) {
    serverOnline = false
    if (isConnectionError(error)) {
      setOffline(true)
      scheduleRetry()
    }
    return false
  }
}

function isConnectionError(error: unknown) {
  if (!(error instanceof ApiError)) return false
  return error.status === 0 || error.status === 429 || error.status >= 500
}

// الجلسة لم تعد صالحة على الخادم (انتهت، أو أُبطلت، أو أوقف الحساب): نعود لشاشة الدخول.
function isSessionEnded(error: unknown) {
  if (!(error instanceof ApiError)) return false
  if (error.status === 401) return true
  return error.status === 403 && (error.message.includes('موقوف') || error.message.includes('الجلسة'))
}

function handleSessionEnded(message: string) {
  if (typeof window === 'undefined' || window.location.pathname === '/login') return
  pendingCompany = null
  pendingOffice = null
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  writeCompanySession(null)
  cacheRemove(OWNER_SESSION_KEY)
  writeLoginNotice(message || 'انتهت الجلسة. سجّل الدخول مرة أخرى.')
  window.location.assign('/login')
}

function setOffline(offline: boolean) {
  disconnected = offline
  if (!offline) retryDelay = 0
  setSyncStatus({ offline })
}

function hasPending() {
  return pendingCompany !== null || pendingOffice !== null || pendingLogout
}

function scheduleRetry() {
  if (typeof window === 'undefined') return
  if (retryTimer) clearTimeout(retryTimer)
  retryDelay = retryDelay === 0 ? RETRY_MIN : Math.min(RETRY_MAX, retryDelay * 2)
  retryTimer = window.setTimeout(() => {
    retryTimer = null
    void flushAll(false)
  }, retryDelay)
}

// مزامنة فورية عند طلب المستخدم من زر الحالة (مع احترام الفاصل الأدنى).
export function syncNow() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setOffline(true)
    return
  }
  retryDelay = 0
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  if (hasPending()) setSyncStatus({ syncing: true })
  requestSync(0)
}

// طلب مزامنة سريع (مثل عودة الإنترنت) مع فاصل أدنى بين المحاولات حتى لا نثقل الخادم.
function requestSync(delayMs: number) {
  if (typeof window === 'undefined') return
  if (retryTimer) clearTimeout(retryTimer)
  const gap = Math.max(0, MIN_ATTEMPT_GAP - (Date.now() - lastAttempt))
  const wait = Math.max(delayMs, gap)
  retryTimer = window.setTimeout(() => {
    retryTimer = null
    void flushAll(false)
  }, wait)
}

export async function logoutRemote() {
  // نرسل الخروج للخادم إن أمكن. إذا كان الاتصال مقطوعاً نسجّله ونرسله عند عودة الإنترنت.
  cancelPendingRoom()
  pendingLogout = true
  logoutFlagSet()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  try {
    await api('/api/auth/logout', { method: 'POST' })
    pendingLogout = false
    logoutFlagClear()
  } catch (error) {
    if (isConnectionError(error)) setOffline(true)
    else {
      pendingLogout = false
      logoutFlagClear()
    }
  }
}

function cancelPendingRoom() {
  pendingCompany = null
  pendingOffice = null
  if (officeTimer) {
    clearTimeout(officeTimer)
    officeTimer = null
  }
}

// إلغاء الحفظ المعلّق (عند الخروج أو انتهاء الجلسة).
export function cancelPendingSaves() {
  cancelPendingRoom()
}

// ---------- حفظ وثيقة الشركة ----------

export function saveCompanyRemote(companyId: string, company: CompanyAccount) {
  if (!companyId) return
  if (readCompanySession()?.trial) return
  pendingCompany = { companyId, company }
  outboxSet('company', companyId, company)
  if (disconnected) {
    setSyncStatus({ offline: true })
    if (!retryTimer) scheduleRetry()
    return
  }
  requestSync(120)
}

// ---------- حفظ حالة المكتب (مع تأخير قصير لدمج التعديلات المتتابعة) ----------

export function queueOfficeStateSave(companyId: string, state: OfficeState) {
  if (!companyId) return
  if (readCompanySession()?.trial) return
  pendingOffice = { companyId, state }
  outboxSet('office', companyId, state)
  if (officeTimer) clearTimeout(officeTimer)
  if (disconnected) {
    setSyncStatus({ offline: true })
    if (!retryTimer) scheduleRetry()
    return
  }
  officeTimer = setTimeout(() => {
    officeTimer = null
    void flushAll(false)
  }, OFFICE_DEBOUNCE)
}

async function sendCompany(item: { companyId: string; company: CompanyAccount }): Promise<void> {
  beginSync()
  try {
    const result = await api<{ savedAt: number }>('/api/company', {
      method: 'PUT',
      body: { company: item.company, baseUpdatedAt: baseGet('company', item.companyId) },
    })
    baseSet('company', item.companyId, result.savedAt)
    endSync()
    if (pendingCompany === item) {
      pendingCompany = null
      outboxRemove('company', item.companyId)
    }
  } catch (error) {
    endSync(errorMessage(error))
    if (isSessionEnded(error)) {
      handleSessionEnded(errorMessage(error))
      throw error
    }
    if (isConnectionError(error)) throw error
    if (error instanceof ApiError && error.status === 409) {
      // جهاز آخر حفظ نسخة أحدث: نحمّل نسخة الخادم ونترك التنبيه للمستخدم.
      if (pendingCompany === item) {
        pendingCompany = null
        outboxRemove('company', item.companyId)
      }
      await bootstrapSession()
      return
    }
    // خطأ دائم (مثلاً صلاحية): لا فائدة من إعادة المحاولة.
    if (pendingCompany === item) {
      pendingCompany = null
      outboxRemove('company', item.companyId)
    }
  }
}

async function sendOffice(item: { companyId: string; state: OfficeState }, keepalive: boolean): Promise<void> {
  beginSync()
  try {
    const result = await api<{ savedAt: number }>('/api/office-state', {
      method: 'PUT',
      body: { state: item.state, baseUpdatedAt: baseGet('office', item.companyId) },
      keepalive,
    })
    baseSet('office', item.companyId, result.savedAt)
    endSync()
    if (pendingOffice === item) {
      pendingOffice = null
      outboxRemove('office', item.companyId)
    }
  } catch (error) {
    endSync(errorMessage(error))
    if (isSessionEnded(error)) {
      handleSessionEnded(errorMessage(error))
      throw error
    }
    if (isConnectionError(error)) throw error
    if (error instanceof ApiError && error.status === 409) {
      // جهاز آخر حفظ نسخة أحدث: نحمّل نسخة الخادم ونترك التنبيه للمستخدم.
      if (pendingOffice === item) {
        pendingOffice = null
        outboxRemove('office', item.companyId)
      }
      await bootstrapSession()
      return
    }
    if (pendingOffice === item) {
      pendingOffice = null
      outboxRemove('office', item.companyId)
    }
  }
}

function isTrialExpired() {
  const session = readCompanySession()
  return !!(session?.trial && session.trialExpiresAt && session.trialExpiresAt <= Date.now())
}

async function flushAll(keepalive: boolean) {
  if (isTrialExpired()) {
    cancelPendingRoom()
    handleSessionEnded('انتهى الحساب التجريبي. سجّل الدخول مرة أخرى.')
    return
  }
  if (flushing) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (!disconnected) setOffline(true)
    if (hasPending() && !retryTimer) scheduleRetry()
    return
  }
  if (!hasPending()) {
    if (disconnected || !serverOnline) {
      serverOnline = true
      setOffline(false)
    }
    setSyncStatus({ syncing: false })
    return
  }
  flushing = true
  lastAttempt = Date.now()
  if (disconnected) setSyncStatus({ syncing: true })
  try {
    // نأخذ أحدث نسخة من كل عنصر؛ إذا تغيّر أثناء الإرسال نعيد إرسال الأحدث.
    const companyItem = pendingCompany
    if (companyItem) await sendCompany(companyItem)
    const officeItem = pendingOffice
    if (officeItem) await sendOffice(officeItem, keepalive)
    // الخروج المؤجل (كان الاتصال مقطوعاً): بعد إرسال أي تعديلات معلّقة.
    if (pendingLogout) {
      await api('/api/auth/logout', { method: 'POST' })
      pendingLogout = false
      logoutFlagClear()
    }
    serverOnline = true
    if (disconnected) setOffline(false)
    setSyncStatus({ syncing: false })
    if (hasPending()) {
      // وصلت تعديلات جديدة أثناء الإرسال: نرسلها بعد لحظة قصيرة.
      retryDelay = 0
      requestSync(OFFICE_DEBOUNCE)
    }
  } catch (error) {
    if (!(error instanceof ApiError && isSessionEnded(error))) {
      serverOnline = false
      setOffline(true)
      setSyncStatus({ syncing: false })
      scheduleRetry()
    }
  } finally {
    flushing = false
  }
}

// إرسال فوري لكل ما هو معلّق (يُستدعى عند إخفاء الصفحة أو إغلاقها).
export async function flushOfficeState(keepalive: boolean) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  if (!hasPending()) return
  if (keepalive) {
    // عند إغلاق الصفحة نرسل مباشرة دون انتظار دورة المزامنة الكاملة.
    const officeItem = pendingOffice
    if (officeItem) {
      try {
        const result = await api<{ savedAt: number }>('/api/office-state', {
          method: 'PUT',
          body: { state: officeItem.state, baseUpdatedAt: baseGet('office', officeItem.companyId) },
          keepalive: true,
        })
        baseSet('office', officeItem.companyId, result.savedAt)
        if (pendingOffice === officeItem) {
          pendingOffice = null
          outboxRemove('office', officeItem.companyId)
        }
      } catch {
        // يبقى معلّقاً ويُرسل لاحقاً.
      }
    }
    return
  }
  await flushAll(false)
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    // عودة الشبكة: نظهر «جارٍ المزامنة» فوراً ثم نحاول بعد لحظة قصيرة.
    if (hasPending()) setSyncStatus({ syncing: true })
    requestSync(1200)
  })
  window.addEventListener('offline', () => {
    setOffline(true)
    setSyncStatus({ syncing: false })
  })
  window.addEventListener('pagehide', () => {
    if (!pendingLogout) void flushOfficeState(true)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!pendingLogout) void flushOfficeState(true)
    } else if (disconnected && hasPending() && !retryTimer) {
      scheduleRetry()
    }
  })
  if (disconnected) setSyncStatus({ offline: true })
}
