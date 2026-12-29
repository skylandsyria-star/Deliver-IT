// عميل الاتصال بخادم الـ API. كل الطلبات تمر عبر /api (بروكسي Vite في التطوير، ونفس الخادم في الإنتاج).

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type SyncSnapshot = { pending: number; error: string; offline: boolean; syncing: boolean }

let snapshot: SyncSnapshot = { pending: 0, error: '', offline: false, syncing: false }
const listeners = new Set<() => void>()

function publish(next: SyncSnapshot) {
  snapshot = next
  listeners.forEach((listener) => listener())
}

export function subscribeSync(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSyncSnapshot() {
  return snapshot
}

export function setSyncStatus(next: Partial<Pick<SyncSnapshot, 'offline' | 'syncing'>>) {
  const merged = { ...snapshot, ...next }
  if (merged.offline === snapshot.offline && merged.syncing === snapshot.syncing) return
  publish(merged)
}

export function beginSync() {
  publish({ ...snapshot, pending: snapshot.pending + 1 })
}

export function endSync(error?: string) {
  const pending = Math.max(0, snapshot.pending - 1)
  publish({ ...snapshot, pending, error: error ? error : pending === 0 ? '' : snapshot.error })
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.'
}

export type ApiOptions = { method?: string; body?: unknown; keepalive?: boolean; timeoutMs?: number }

// مهلة الطلب: على الإنترنت الضعيف لا نترك الطلب معلقاً للأبد.
const DEFAULT_TIMEOUT = 20000

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT)
  let response: Response
  let payload: unknown = null
  try {
    try {
      response = await fetch(path, {
        method: options.method ?? 'GET',
        credentials: 'same-origin',
        headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        keepalive: options.keepalive,
        signal: controller.signal,
      })
    } catch {
      // انقطاع الشبكة أو انتهاء المهلة: نعتبرها مشكلة اتصال قابلة لإعادة المحاولة.
      throw new ApiError(
        controller.signal.aborted
          ? 'الاتصال بطيء أو الخادم لا يستجيب. سنعيد المحاولة تلقائياً.'
          : 'تعذر الاتصال بالخادم. تأكد من تشغيل الخادم وقاعدة البيانات.',
        0,
      )
    }
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
  } finally {
    clearTimeout(timer)
  }
  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload ? String((payload as { error: unknown }).error) : ''
    throw new ApiError(message || 'تعذر تنفيذ الطلب. حاول مرة أخرى.', response.status)
  }
  return payload as T
}
