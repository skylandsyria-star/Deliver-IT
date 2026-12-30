import { Component, useEffect, useState, type ReactNode } from 'react'
import { NAV, SHORTCUTS, damascusGreeting, damascusNow, money, waitLabel, waitTone, type DeskFocus, type SectionId } from './data'
import { operatingOpenLabel } from './company/policy'
import { Icon } from './icons'
import { SectionView } from './desk/Sections'
import { CloseDayDialog } from './desk/Inventory'
import { OrdersPage, type OrdersFocus } from './orders/OrdersPage'
import { captainBalance, currentCycleOrders, cycleClosedToday, elapsedSeconds, isFull, officeProfit, officeShare, ordersByStatus } from './orders/logic'
import { OrdersProvider, useOrders } from './orders/store'
import { CompanyLogin } from './auth/Login'
import { replacePath, usePath } from './auth/router'
import { ManagerApp } from './company/ManagerApp'
import AboutPage from './about/AboutPage'
import LandingPage from './landing/LandingPage'
import { PrivacyPage } from './legal/PrivacyPage'
import { TermsPage } from './legal/TermsPage'
import { officeLabel } from './company/model'
import { CompanyProvider, useCompany } from './company/store'
import { WelcomePopup } from './company/Welcome'
import { ThemeProvider, ThemeSwitcher } from './theme'
import { MotionBg } from './ui/MotionBg'
import { BrandLogo } from './ui/BrandLogo'
import { useWindowScrollMemory } from './ui/state'
import { SyncAlert, SyncStatusButton } from './SyncAlert'
import { InstallAppButton } from './ui/InstallApp'
import { TrialBar } from './ui/TrialBar'

class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (this.state.broken) {
      return (
        <div className="stage">
          <div className="app">
            <section className="desk">
              <p className="banner bad" role="alert">
                حدث خطأ غير متوقع في التطبيق. بياناتك المحفوظة لم تُحذف. اضغط الزر لإعادة التحميل.
              </p>
              <button type="button" className="btn primary" onClick={() => window.location.reload()}>
                إعادة التحميل
              </button>
            </section>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <CompanyProvider>
          <TrialBar />
          <OrderStoreGate>
            <SyncAlert />
            <Root />
          </OrderStoreGate>
        </CompanyProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

// كل شركة لها قاعدة بيانات مستقلة. معرّف الشركة في الجلسة يختار القاعدة.
function OrderStoreGate({ children }: { children: ReactNode }) {
  const { activeCompanyId, company } = useCompany()
  return (
    <OrdersProvider
      key={activeCompanyId ?? 'guest'}
      companyId={activeCompanyId}
      branch={`${company.name} · ${company.office}`}
    >
      {children}
    </OrdersProvider>
  )
}

function Root() {
  const { role } = useCompany()
  const path = usePath()

  useEffect(() => {
    if (path === '/login/administrator') {
      // واجهة المالك صفحة مستقلة في مجلد administrator بجذر الموقع.
      window.location.replace('/administrator/')
      return
    }
    if (path === '/about' || path === '/privacy' || path === '/terms') return
    // الزائر يرى الصفحة التعريفية أولاً، وصفحة الدخول فقط على /login.
    if (!role && path !== '/login' && path !== '/') replacePath('/')
    else if (role && path === '/login') replacePath('/')
  }, [path, role])

  if (path === '/login/administrator') return null
  if (path === '/about') return <AboutPage />
  if (path === '/privacy') return <PrivacyPage />
  if (path === '/terms') return <TermsPage />
  if (!role) return path === '/login' ? <CompanyLogin /> : <LandingPage />
  if (role === 'manager') return <ManagerApp />
  return <Shell />
}

const TOP_NAV_IDS: SectionId[] = ['home', 'orders', 'captains', 'customers']
const DRAWER_GROUPS: { title: string; ids: SectionId[] }[] = [
  { title: 'المالية', ids: ['collection', 'inventory', 'debts', 'expenses'] },
  { title: 'عام', ids: ['activity', 'reports', 'settings'] },
]

function Shell() {
  const [section, setSection] = useState<SectionId>('home')
  const [menuOpen, setMenuOpen] = useState(false)
  const [welcome, setWelcome] = useState(true)
  const [now, setNow] = useState(() => new Date())
  const [focus, setFocus] = useState<OrdersFocus>(null)
  const [deskFocus, setDeskFocus] = useState<DeskFocus>(null)
  const [closeOpen, setCloseOpen] = useState(false)
  const [closeNotice, setCloseNotice] = useState('')
  const { state } = useOrders()
  const { company, leave } = useCompany()
  const office = officeLabel(company)
  const closedToday = cycleClosedToday(state, Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setWelcome(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const clock = damascusNow(now)
  const current = NAV.find((item) => item.id === section) ?? NAV[0]
  useWindowScrollMemory('home', section === 'home' && !welcome)

  function openSection(id: SectionId, nextDesk: DeskFocus = null) {
    setSection(id)
    setWelcome(false)
    setDeskFocus(nextDesk)
    if (id !== 'orders') setFocus(null)
  }

  function openOrders(next: NonNullable<OrdersFocus>) {
    setFocus(next)
    setDeskFocus(null)
    setSection('orders')
    setWelcome(false)
  }

  function selectSection(id: SectionId) {
    if (id === 'orders') {
      setFocus(null)
      setDeskFocus(null)
      setSection('orders')
      setWelcome(false)
    } else {
      openSection(id)
    }
    setMenuOpen(false)
  }

  const topNav = NAV.filter((item) => TOP_NAV_IDS.includes(item.id))
  const navById = (id: SectionId) => NAV.find((item) => item.id === id)

  function openOrder(orderNumber: number) {
    openOrders({ orderNumber })
  }

  function composeOrder() {
    openOrders({ compose: true })
  }

  function openShortcut(label: string) {
    if (label === 'إضافة طلب') composeOrder()
    else if (label === 'تسجيل دين') openSection('debts', { compose: 'debt' })
    else if (label === 'إغلاق حساب كابتن') openSection('collection', { compose: 'closeCaptain' })
    else if (label === 'إضافة مصروف') openSection('expenses', { compose: 'expense' })
    else if (label === 'إغلاق اليوم') setCloseOpen(true)
  }

  return (
    <div className="stage">
      <div className="bike" aria-hidden="true">
        <img src="/motorbike.png" alt="" />
        <div className="bike-glow" />
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="wash" />
      </div>

      <MotionBg opacity={0.22} particles={18} />

      <div className="app">
        <aside className="sidebar glass">
          <div className="brand">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="فتح القائمة الجانبية"
              aria-expanded={menuOpen}
              data-testid="mobile-menu-open"
              onClick={() => setMenuOpen(true)}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <span className="brand-text">
              <BrandLogo />
              <small>نظام التوصيل الذكي</small>
            </span>
          </div>

          <p className="nav-label">القائمة</p>
          <nav className="sidebar-nav" aria-label="أقسام النظام">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === section ? 'nav-item active' : 'nav-item'}
                aria-current={item.id === section ? 'page' : undefined}
                data-testid={`nav-${item.id}`}
                onClick={() => selectSection(item.id)}
              >
                <span>{item.label}</span>
                <Icon name={item.icon} />
              </button>
            ))}
          </nav>
          <nav className="mobile-tabs" aria-label="الأقسام الرئيسية">
            {topNav.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === section ? 'nav-item active' : 'nav-item'}
                aria-current={item.id === section ? 'page' : undefined}
                data-testid={`mobile-tab-${item.id}`}
                onClick={() => selectSection(item.id)}
              >
                <span>{item.id === 'home' ? 'الرئيسية' : item.label}</span>
              </button>
            ))}
          </nav>

          <div className="profile glass-soft">
            <span className="live"><i /> متصل</span>
            <strong>المشرف</strong>
            <small>{office}</small>
            <button type="button" className="btn ghost profile-exit" data-testid="supervisor-leave" onClick={leave}>
              خروج
            </button>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div>
              <p className="eyebrow">{damascusGreeting(now)}</p>
              <h1>{section === 'home' ? 'تشغيل اليوم' : current.label === 'التقارير والجرد' ? 'التقارير' : current.label}</h1>
              <p className="sub">{office} · {clock.dateLabel}</p>
            </div>
            <div className="top-actions">
              <InstallAppButton />
              <SyncStatusButton />
              <button
                type="button"
                className="chip close-day-chip"
                data-testid="topbar-close-day"
                disabled={closedToday}
                title={closedToday ? 'أُغلق هذا اليوم التشغيلي مرة واحدة. يمكن الإغلاق مجدداً في اليوم التشغيلي التالي.' : undefined}
                onClick={() => setCloseOpen(true)}
              >
                إغلاق اليوم
              </button>
              <ThemeSwitcher />
              <button type="button" className="chip" data-testid="supervisor-leave-top" onClick={leave}>
                خروج
              </button>
              <button type="button" className="chip" onClick={() => setWelcome(true)}>
                مرحباً
              </button>
              <time className="num clock" dateTime={now.toISOString()}>
                {clock.clock}
              </time>
            </div>
          </header>

          {closeNotice ? (
            <p className="banner ok" role="status" data-testid="close-day-notice">{closeNotice}</p>
          ) : null}

          {section === 'home' ? (
            <Home
              progress={clock.progress}
              now={now.getTime()}
              onOpenOrder={openOrder}
              onOpenOrders={openOrders}
              onOpenSection={openSection}
              onCompose={composeOrder}
              onShortcut={openShortcut}
            />
          ) : section === 'orders' ? (
            <OrdersPage now={now.getTime()} focus={focus} />
          ) : (
            <SectionView
              section={section}
              onOpenOrders={openOrders}
              onOpenReports={() => openSection('reports')}
              deskFocus={deskFocus}
              onDeskFocus={setDeskFocus}
            />
          )}
        </main>
      </div>

      {menuOpen ? (
        <div className="drawer-root">
          <button type="button" className="drawer-scrim" aria-label="إغلاق القائمة" onClick={() => setMenuOpen(false)} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="القائمة الجانبية">
            <header className="drawer-head">
              <div className="brand">
                <span className="brand-text">
                  <BrandLogo />
                  <small>{office}</small>
                </span>
              </div>
              <button type="button" className="icon-btn drawer-close" aria-label="إغلاق القائمة" data-testid="mobile-menu-close" onClick={() => setMenuOpen(false)}>
                <Icon name="close" />
              </button>
            </header>
            <div className="drawer-body">
              {DRAWER_GROUPS.map((group, index) => (
                <div key={group.title} className="drawer-group">
                  {index > 0 ? <hr className="drawer-divider" /> : null}
                  <p className="drawer-group-title">{group.title}</p>
                  {group.ids.map((id) => {
                    const item = navById(id)
                    if (!item) return null
                    return (
                      <button
                        key={id}
                        type="button"
                        className={id === section ? 'drawer-item active' : 'drawer-item'}
                        aria-current={id === section ? 'page' : undefined}
                        data-testid={`drawer-nav-${id}`}
                        onClick={() => selectSection(id)}
                      >
                        <Icon name={item.icon} />
                        <span>{item.label}</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
            <footer className="drawer-foot">
              <span className="live"><i /> متصل</span>
              <strong>المشرف</strong>
              <button type="button" className="btn ghost profile-exit" onClick={leave}>
                خروج
              </button>
            </footer>
          </aside>
        </div>
      ) : null}

      {closeOpen ? (
        <CloseDayDialog
          onClose={() => setCloseOpen(false)}
          onClosed={(message) => setCloseNotice(message)}
        />
      ) : null}

      {welcome ? <WelcomePopup clock={clock.clock} onEnter={() => setWelcome(false)} /> : null}
    </div>
  )
}

function Home({
  progress,
  now,
  onOpenOrder,
  onOpenOrders,
  onOpenSection,
  onCompose,
  onShortcut,
}: {
  progress: number
  now: number
  onOpenOrder: (orderNumber: number) => void
  onOpenOrders: (focus: NonNullable<OrdersFocus>) => void
  onOpenSection: (id: SectionId) => void
  onCompose: () => void
  onShortcut: (label: string) => void
}) {
  const { state } = useOrders()
  const todays = currentCycleOrders(state)
  const waiting = ordersByStatus(state, 'waiting')
  const assigned = todays.filter((order) => order.status === 'assigned')
  const completed = todays.filter((order) => order.status === 'completed' && order.closedAt != null)
  const cancelled = todays.filter((order) => order.status === 'cancelled')
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const remaining = state.captains.reduce((sum, captain) => sum + captainBalance(state, captain.id), 0)
  const collected = officeProfit(state)
  const full = state.captains.filter((captain) => captain.active && isFull(state, captain))
  const late = waiting.filter((order) => elapsedSeconds(order, now) > 15 * 60)
  const preview = waiting.slice(0, 4)
  const closedToday = cycleClosedToday(state, Date.now())

  const alerts = [
    ...full.map((captain) => ({
      title: 'دفتر ممتلئ',
      body: `${captain.name} دفتره ممتلئ. الإسناد إليه يتوقف إلا بتجاوز مسجّل.`,
      go: () => onOpenSection('captains'),
    })),
    ...late.map((order) => ({
      title: 'طلب متأخر',
      body: `الطلب #${order.number} تجاوز 15 دقيقة وما زال بالانتظار. يحتاج قرار المشرف.`,
      go: () => onOpenOrder(order.number),
    })),
  ]

  const stats = [
    {
      id: 'orders',
      label: 'طلبات اليوم',
      value: String(todays.length),
      detail: `${todays.filter((order) => order.status === 'waiting').length} انتظار · ${assigned.length} انطلاق · ${todays.filter((order) => order.status === 'completed').length} منتهية · ${cancelled.length} ملغاة`,
      go: () => onOpenOrders({ tab: 'waiting' }),
    },
    {
      id: 'share',
      label: 'باقي على الكباتن',
      value: money(remaining).replace(' ل.س', ''),
      detail: collected > 0 ? `محصّل ${money(collected)}. حصة اليوم ${money(share)}.` : `حصة اليوم ${money(share)}، ولم تُحصَّل بعد.`,
      go: () => onOpenSection('collection'),
    },
    {
      id: 'books',
      label: 'دفاتر ممتلئة',
      value: String(full.length),
      detail: full.length ? full.map((captain) => captain.name).join(' · ') : 'لا كابتن نشط على الحد',
      go: () => onOpenSection('captains'),
    },
  ]

  return (
    <>
      <section className="dayline" aria-label="اليوم التشغيلي">
        <div className="dayline-copy">
          <span>{operatingOpenLabel()}</span>
          <b className="num">{progress}%</b>
        </div>
        <div className="track" role="meter" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="مضى من اليوم التشغيلي">
          <span style={{ width: `${progress}%` }} />
        </div>
      </section>

      <section className="stats home-stats" aria-label="مؤشرات اليوم">
        {stats.map((stat) => (
          <button key={stat.id} type="button" className="stat glass" data-testid={`stat-${stat.id}`} onClick={stat.go}>
            <p>{stat.label}</p>
            <strong className="num">{stat.value}</strong>
            <small>{stat.detail}</small>
          </button>
        ))}
      </section>

      <section className="shortcuts" aria-label="اختصارات">
        {SHORTCUTS.map((label) => (
          <button
            key={label}
            type="button"
            className={label === 'إغلاق اليوم' ? 'chip action close-day-action' : 'chip action'}
            data-testid={label === 'إغلاق اليوم' ? 'home-close-day' : undefined}
            disabled={label === 'إغلاق اليوم' && closedToday}
            title={label === 'إغلاق اليوم' && closedToday ? 'أُغلق هذا اليوم التشغيلي مرة واحدة. يمكن الإغلاق مجدداً في اليوم التشغيلي التالي.' : undefined}
            onClick={() => (label === 'إضافة طلب' ? onCompose() : onShortcut(label))}
          >
            {label}
          </button>
        ))}
      </section>

      <section className="split">
        <article className="panel glass">
          <header>
            <h2>قائمة الانتظار</h2>
            <button type="button" className="btn ghost" data-testid="open-queue" onClick={() => onOpenOrders({ tab: 'waiting' })}>
              {waiting.length > preview.length ? `الكل ${waiting.length}` : 'قائمة الانتظار'}
            </button>
          </header>
          {preview.length === 0 ? (
            <p className="empty">لا طلبات بالانتظار.</p>
          ) : (
            <ul>
              {preview.map((order) => {
                const tone = waitTone(elapsedSeconds(order, now))
                return (
                  <li key={order.number}>
                    <button
                      type="button"
                      className="queue-link"
                      data-testid={`queue-${order.number}`}
                      onClick={() => onOpenOrder(order.number)}
                    >
                      <div>
                        <b className="num">#{order.number}</b>
                        <span>
                          من {order.pickup} إلى {order.dropoff}
                        </span>
                        <small className="num">{money(order.fee)}</small>
                      </div>
                      <div className={`badge ${tone.key}`}>
                        <strong>
                          {tone.label}
                          {tone.key === 'late' ? ' ؟' : ''}
                        </strong>
                        <time className="num">{waitLabel(elapsedSeconds(order, now))}</time>
                        <em>{tone.hint}</em>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </article>

        <article className="panel glass alerts">
          <header>
            <h2>تنبيهات</h2>
          </header>
          {alerts.length === 0 ? (
            <p className="empty">لا تنبيهات عاجلة الآن.</p>
          ) : (
            <ul>
              {alerts.map((alert) => (
                <li key={alert.body}>
                  <button type="button" className="row-link" onClick={alert.go}>
                    <span>
                      <strong>{alert.title}</strong>
                      <p>{alert.body}</p>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </>
  )
}

