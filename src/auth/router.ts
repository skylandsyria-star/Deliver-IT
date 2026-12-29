import { useEffect, useState } from 'react'

export function currentPath() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path || '/'
}

function notify() {
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function navigate(path: string) {
  if (currentPath() === path) return
  window.history.pushState(null, '', path)
  notify()
}

export function replacePath(path: string) {
  if (currentPath() === path) return
  window.history.replaceState(null, '', path)
  notify()
}

export function usePath() {
  const [path, setPath] = useState(currentPath)
  useEffect(() => {
    const onChange = () => setPath(currentPath())
    window.addEventListener('popstate', onChange)
    return () => window.removeEventListener('popstate', onChange)
  }, [])
  return path
}

export function useNavigate() {
  return navigate
}
