import { useEffect, useState } from 'react'

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  if (typeof window === 'undefined') return false
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || window.matchMedia('(display-mode: standalone)').matches
}

function isIOS() {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as Window & { MSStream?: unknown }).MSStream
}

// زر تنزيل التطبيق. يظهر فقط عندما يسمح المتصفح بالتثبيت.
export function InstallAppButton({ showFallback = false }: { showFallback?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [showSteps, setShowSteps] = useState(false)

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!prompt) return
    await prompt.prompt()
    const choice = await prompt.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setPrompt(null)
  }

  if (installed) {
    if (!showFallback) return null
    return <span className="chip install-app-chip" data-testid="install-app-done">تم التثبيت على الجهاز</span>
  }

  if (prompt) {
    return (
      <button type="button" className="chip install-app-chip" data-testid="install-app" onClick={install}>
        <img src="/brand/mark.png" alt="" className="install-app-logo" aria-hidden="true" />
        تنزيل التطبيق
      </button>
    )
  }

  if (!showFallback) return null

  return (
    <div className="install-fallback" data-testid="install-fallback">
      <button type="button" className="chip install-app-chip" onClick={() => setShowSteps((v) => !v)}>
        <img src="/brand/mark.png" alt="" className="install-app-logo" aria-hidden="true" />
        ثبّت التطبيق
      </button>
      {showSteps ? (
        <p className="install-fallback-steps">
          {isIOS()
            ? 'في Safari: اضغط زر المشاركة (□↑) ثم «إضافة إلى الشاشة الرئيسية».'
            : 'في المتصفح: افتح القائمة (⋮) ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'}
        </p>
      ) : null}
    </div>
  )
}