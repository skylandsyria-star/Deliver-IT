import { useEffect, useState } from 'react'
import { useCompany } from '../company/store'

function formatRemaining(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function TrialBar() {
  const { isTrial, trialExpiresAt, leave } = useCompany()
  const [remaining, setRemaining] = useState(() => (trialExpiresAt ? trialExpiresAt - Date.now() : 0))

  useEffect(() => {
    if (!isTrial || !trialExpiresAt) return
    const tick = () => setRemaining(trialExpiresAt - Date.now())
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [isTrial, trialExpiresAt])

  if (!isTrial || !trialExpiresAt) return null

  const pct = Math.max(0, Math.min(100, (remaining / (30 * 60 * 1000)) * 100))

  return (
    <div className="trial-bar" role="status" aria-live="polite" data-testid="trial-bar">
      <span className="trial-bar-text">أنت بحساب تجريبي — ينتهي بعد {formatRemaining(remaining)}</span>
      <div className="trial-bar-track" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <button type="button" className="trial-bar-exit" onClick={leave}>خروج</button>
    </div>
  )
}