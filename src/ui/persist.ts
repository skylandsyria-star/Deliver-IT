export const PERSIST_PREFIX = 'deliverit_state:'

export const URL_STATE_PARAMS = ['page', 'q', 'tab', 'all', 'cat', 'shift', 'custom', 'period', 'anchor'] as const

export function removeUrlParams(params: readonly string[]) {
  try {
    const url = new URL(window.location.href)
    let changed = false
    for (const param of params) {
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param)
        changed = true
      }
    }
    if (changed) window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  } catch {
    // المتصفح لا يسمح بتعديل الرابط. نتجاهل بهدوء.
  }
}

export function clearPersistedPages() {
  try {
    const keys: string[] = []
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index)
      if (key && key.startsWith(PERSIST_PREFIX)) keys.push(key)
    }
    keys.forEach((key) => sessionStorage.removeItem(key))
  } catch {
    // التخزين المؤقت غير متاح. لا نعطّل تسجيل الخروج.
  }
  removeUrlParams(URL_STATE_PARAMS)
}
