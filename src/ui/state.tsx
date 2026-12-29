import { useEffect, useState, type RefObject } from 'react'
import { useCompany } from '../company/store'
import { PERSIST_PREFIX, URL_STATE_PARAMS, removeUrlParams } from './persist'

type Values = Record<string, string>

type PageStateOptions<T extends Values> = {
  url?: Partial<Record<keyof T & string, string>>
  allowed?: Partial<Record<keyof T & string, readonly string[]>>
  pattern?: Partial<Record<keyof T & string, RegExp>>
}

function normalize<T extends Values>(raw: Partial<Record<string, unknown>>, defaults: T, options?: PageStateOptions<T>): T {
  const next = { ...defaults }
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    const value = raw[key]
    if (typeof value !== 'string') continue
    const clean = value.slice(0, 200)
    const allowed = options?.allowed?.[key]
    if (allowed && !allowed.includes(clean)) continue
    const pattern = options?.pattern?.[key]
    if (pattern && !pattern.test(clean)) continue
    next[key] = clean as T[keyof T & string]
  }
  return next
}

function writeUrl<T extends Values>(page: string, urlMap: PageStateOptions<T>['url'], values: T, defaults: T) {
  try {
    const url = new URL(window.location.href)
    for (const param of URL_STATE_PARAMS) url.searchParams.delete(param)
    if (urlMap) {
      let active = false
      for (const [key, param] of Object.entries(urlMap)) {
        if (!param) continue
        const value = values[key]
        if (value !== undefined && value !== defaults[key] && value !== '') {
          if (!active) {
            url.searchParams.set('page', page)
            active = true
          }
          url.searchParams.set(param, value.slice(0, 80))
        }
      }
    }
    const next = `${url.pathname}${url.search}${url.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (next !== current) window.history.replaceState(null, '', next)
  } catch {
    // تعديل الرابط اختياري. نكمل بالحفظ الداخلي.
  }
}

function readInitial<T extends Values>(key: string, page: string, defaults: T, options?: PageStateOptions<T>): T {
  let stored: Partial<Record<string, unknown>> = {}
  try {
    const raw = sessionStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (parsed && typeof parsed === 'object') stored = parsed as Partial<Record<string, unknown>>
    }
  } catch {
    stored = {}
  }
  const base = normalize({ ...defaults, ...stored }, defaults, options)
  if (!options?.url) return base
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('page') !== page) return base
    const fromUrl: Record<string, string> = {}
    for (const [stateKey, param] of Object.entries(options.url)) {
      if (!param) continue
      const value = params.get(param)
      if (value != null) fromUrl[stateKey] = value
    }
    return normalize({ ...base, ...fromUrl }, defaults, options)
  } catch {
    return base
  }
}

export function usePageState<T extends Values>(page: string, defaults: T, options?: PageStateOptions<T>) {
  const { role } = useCompany()
  const storageKey = `${PERSIST_PREFIX}${role ?? 'guest'}:${page}`
  const [values, setValues] = useState<T>(() => readInitial(storageKey, page, defaults, options))

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(values))
    } catch {
      // التخزين المؤقت ممتلئ أو غير متاح. نكمل بالحالة في الذاكرة.
    }
    if (options?.url) writeUrl(page, options.url, values, defaults)
    else removeUrlParams(URL_STATE_PARAMS)
  })

  const urlParams = Object.values(options?.url ?? {}).filter((param): param is string => Boolean(param)).join('|')
  useEffect(() => {
    return () => {
      if (!urlParams) return
      try {
        const url = new URL(window.location.href)
        if (url.searchParams.get('page') !== page) return
        for (const param of URL_STATE_PARAMS) url.searchParams.delete(param)
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
      } catch {
        // تعديل الرابط اختياري.
      }
    }
  }, [storageKey, urlParams, page])

  function set(patch: Partial<T>) {
    setValues((current) => normalize({ ...current, ...patch }, defaults, options))
  }

  function reset() {
    setValues(normalize({}, defaults, options))
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // لا مشكلة.
    }
  }

  return { values, set, reset }
}

export function useWindowScrollMemory(page: string, ready = true) {
  const { role } = useCompany()
  const key = `${PERSIST_PREFIX}${role ?? 'guest'}:${page}:scroll`

  useEffect(() => {
    if (!ready) return
    let saved = 0
    try {
      saved = Number(sessionStorage.getItem(key)) || 0
    } catch {
      saved = 0
    }
    let outer = 0
    let inner = 0
    outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        window.scrollTo({ top: saved > 0 ? saved : 0, left: 0, behavior: 'auto' })
      })
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [key, ready])

  useEffect(() => {
    if (!ready) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        try {
          sessionStorage.setItem(key, String(Math.round(window.scrollY)))
        } catch {
          // لا مشكلة.
        }
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [key, ready])
}

export function useElementScrollMemory<T extends HTMLElement>(page: string, ref: RefObject<T | null>, ready = true) {
  const { role } = useCompany()
  const key = `${PERSIST_PREFIX}${role ?? 'guest'}:${page}:scroll`

  useEffect(() => {
    if (!ready) return
    const element = ref.current
    if (!element) return
    let saved = 0
    try {
      saved = Number(sessionStorage.getItem(key)) || 0
    } catch {
      saved = 0
    }
    let outer = 0
    let inner = 0
    outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        if (ref.current) ref.current.scrollTop = saved > 0 ? saved : 0
      })
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [key, ready, ref])

  useEffect(() => {
    if (!ready) return
    const element = ref.current
    if (!element) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        try {
          sessionStorage.setItem(key, String(Math.round(element.scrollTop)))
        } catch {
          // لا مشكلة.
        }
      })
    }
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      element.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [key, ready, ref])
}

export function ResetFilters({
  show,
  onReset,
  testId = 'reset-filters',
}: {
  show: boolean
  onReset: () => void
  testId?: string
}) {
  if (!show) return null
  return (
    <button type="button" className="chip reset-filters" data-testid={testId} onClick={onReset}>
      إعادة تعيين الفلاتر
    </button>
  )
}
