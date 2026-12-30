import { useState, type FormEvent, type ReactNode } from 'react'
import { useCompany } from '../company/store'
import { ThemeSwitcher } from '../theme'
import { MotionBg } from '../ui/MotionBg'
import { BrandLogo } from '../ui/BrandLogo'
import { navigate } from './router'
import { clearLoginNotice, readLoginNotice } from '../admin/companies'

function AuthStage({ children }: { children: ReactNode }) {
  return (
    <div className="stage">
      <div className="bike" aria-hidden="true">
        <img src="/motorbike.png" alt="" />
        <div className="bike-glow" />
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="wash" />
      </div>

      <MotionBg opacity={0.3} particles={20} />

      <div className="gate">
        <section className="gate-card auth-card glass">
          <div className="gate-theme">
            <ThemeSwitcher />
          </div>
          <div className="auth-brand">
            <BrandLogo />
            <small>نظام إدارة مكاتب التوصيل</small>
          </div>
          {children}
        </section>
      </div>
    </div>
  )
}

export function CompanyLogin() {
  const { login } = useCompany()
  const params = new URLSearchParams(window.location.search)
  const isDemo = params.get('demo') === '1'
  const [companyId, setCompanyId] = useState(isDemo ? 'DEM7496' : '')
  const [username, setUsername] = useState(isDemo ? 'demo' : '')
  const [password, setPassword] = useState(isDemo ? 'demo123' : '')
  const [error, setError] = useState(() => readLoginNotice())
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    clearLoginNotice()
    setPending(true)
    const result = await login({ companyId, username, password, trial: isDemo })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError('')
    navigate('/')
  }

  return (
    <AuthStage>
      <p className="pill">
        <i />
        تسجيل دخول الشركات
      </p>
      <h1>تسجيل الدخول</h1>
      <p className="lead">أدخل معرف الشركة وبيانات حسابك للدخول إلى مكتبك.</p>
      {isDemo ? (
        <p className="banner ok" role="status" data-testid="demo-notice">
          حساب تجريبي (بيانات وهمية) — معرف الشركة: DEM7496، المستخدم: demo، كلمة المرور: demo123. اضغط «دخول» للتجربة.
        </p>
      ) : null}

      <form className="auth-form" data-testid="company-login-form" onSubmit={submit} noValidate>
        <label>
          معرف الشركة
          <input
            data-testid="login-company-id"
            value={companyId}
            onChange={(event) => setCompanyId(event.target.value)}
            autoComplete="organization"
            autoCapitalize="characters"
            placeholder="مثال: TAK7756"
          />
        </label>
        <label>
          اسم المستخدم
          <input
            data-testid="login-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            dir="ltr"
          />
        </label>
        <label>
          كلمة المرور
          <input
            data-testid="login-password"
            type="password"
            maxLength={200}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            dir="ltr"
          />
        </label>
        {error ? (
          <p className="banner bad" role="alert" data-testid="login-error">{error}</p>
        ) : null}
        <button type="submit" className="btn primary auth-submit" data-testid="login-submit" disabled={pending}>
          {pending ? 'جاري الدخول...' : 'دخول'}
        </button>
      </form>
    </AuthStage>
  )
}

