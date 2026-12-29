// خدمة العمل دون اتصال للتطبيق المصغّر (PWA).
// نخزّن واجهة التطبيق وملفاتها فقط. طلبات الـ API لا تُخزّن أبداً.
const CACHE = 'deliverit-shell-v5'
const CORE = [
  '/',
  '/theme-init.js',
  '/manifest.webmanifest',
  '/icons/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/brand/mark.png',
  '/brand/logo.png',
  '/brand/logo-dark.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

function putInCache(request, response) {
  if (!response || !response.ok) return
  const copy = response.clone()
  caches
    .open(CACHE)
    .then((cache) => cache.put(request, copy))
    .catch(() => {})
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          putInCache(request, response)
          return response
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('/'))),
    )
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((hit) => {
        if (hit) return hit
        return fetch(request).then((response) => {
          putInCache(request, response)
          return response
        })
      }),
    )
    return
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        putInCache(request, response)
        return response
      })
      .catch(() => caches.match(request)),
  )
})
