import { useEffect, useState, type FormEvent } from 'react'
import { clearOwnerSession, ownerSession, setOwnerSession } from '../auth/auth'
import { api, errorMessage } from '../api'
import { logoutRemote } from '../sync'
import { AdminApp } from './AdminApp'
import { AdminShell } from './AdminShell'

export function AdminRoot() {
  const [session, setSession] = useState<string | null>(ownerSession)
  const [checking, setChecking] = useState(() => Boolean(ownerSession()))
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  // حالة الدخول المحلية مجرد تلميح؛ نتأكد من جلسة المالك على الخادم قبل عرض اللوحة.
  useEffect(() => {
    if (!ownerSession()) return
    let alive = true
    api<{ session: { kind: string } | null }>('/api/auth/session')
      .then((data) => {
        if (!alive) return
        if (data.session?.kind !== 'owner') {
          clearOwnerSession()
          setSession(null)
        }
      })
      .catch(() => {
        // تعذر الاتصال: نعرض اللوحة؛ الخادم يمنع أي طلب غير مصرح به.
      })
      .finally(() => {
        if (alive) setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [])

  if (session && checking) {
    return (
      <AdminShell>
        <p className="adm-lead">جارٍ التحقق من الجلسة…</p>
      </AdminShell>
    )
  }

  if (session) {
    return (
      <AdminApp
        username={session}
        onLeave={() => {
          void logoutRemote()
          clearOwnerSession()
          setSession(null)
          setPassword('')
        }}
      />
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    try {
      const result = await api<{ ok: true; username: string }>('/api/auth/owner/login', {
        method: 'POST',
        body: { username, password },
      })
      setError('')
      setOwnerSession(result.username)
      setChecking(false)
      setSession(result.username)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <AdminShell>
      <div className="adm-panel-head">
        <p className="adm-badge">دخول خاص</p>
        <h1>تسجيل دخول المالك</h1>
        <p className="adm-lead">هذه الصفحة لصاحب التطبيق فقط. حسابات الشركات تدخل من صفحة الدخول الرئيسية.</p>
      </div>

      <form className="adm-form" data-testid="owner-login-form" onSubmit={submit} noValidate>
        <label className="adm-field">
          اسم المستخدم
          <input
            data-testid="owner-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            dir="ltr"
            maxLength={60}
          />
        </label>
        <label className="adm-field">
          كلمة المرور
          <input
            data-testid="owner-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            dir="ltr"
            maxLength={200}
          />
        </label>
        {error ? (
          <p className="adm-error" role="alert" data-testid="owner-login-error">{error}</p>
        ) : null}
        <button type="submit" className="adm-submit" data-testid="owner-login-submit" disabled={pending}>
          {pending ? 'جاري الدخول...' : 'دخول لوحة المالك'}
        </button>
      </form>

      <p className="adm-alt">
        أنت شركة؟ <a href="/login">دخول الشركات</a>
      </p>
    </AdminShell>
  )
}
