import { useEffect, useState } from 'react'
import { damascusGreeting, damascusNow } from '../data'
import { Icon } from '../icons'
import { OrdersPage, type OrdersFocus } from '../orders/OrdersPage'
import { CloseDayDialog } from '../desk/Inventory'
import { cycleClosedToday } from '../orders/logic'
import { useOrders } from '../orders/store'
import { ManagerDashboard } from './Dashboard'
import { officeLabel } from './model'
import { MANAGER_NAV, type ManagerSectionId } from './nav'
import { ManagerSection } from './Sections'
import { useCompany } from './store'
import { WelcomePopup } from './Welcome'
import { ThemeSwitcher } from '../theme'
import { SyncStatusButton } from '../SyncAlert'
import { useWindowScrollMemory } from '../ui/state'
import { InstallAppButton } from '../ui/InstallApp'
import { BrandLogo } from '../ui/BrandLogo'

const TOP_NAV_IDS: ManagerSectionId[] = ['home', 'orders', 'supervisors', 'captains', 'customers']
const DRAWER_GROUPS: { title: string; ids: ManagerSectionId[] }[] = [
  { title: 'المالية', ids: ['collection', 'inventory', 'debts', 'expenses'] },
  { title: 'عام', ids: ['activity', 'reports', 'subscription', 'settings'] },
]

export function ManagerApp() {
  const { company, leave } = useCompany()
  const [section, setSection] = useState<ManagerSectionId>('home')
  const [menuOpen, setMenuOpen] = useState(false)
  const [welcome, setWelcome] = useState(true)
  const [ordersFocus, setOrdersFocus] = useState<OrdersFocus>(null)
  const [closeOpen, setCloseOpen] = useState(false)
  const [closeNotice, setCloseNotice] = useState('')
  const { state } = useOrders()
  const closedToday = cycleClosedToday(state, Date.now())
  const [now, setNow] = useState(() => new Date())
  const clock = damascusNow(now)
  const current = MANAGER_NAV.find((item) => item.id === section) ?? MANAGER_NAV[0]
  useWindowScrollMemory('dashboard', section === 'home' && !welcome)

  function openSection(id: ManagerSectionId) {
    setSection(id)
    if (id !== 'orders') setOrdersFocus(null)
  }

  function openOrders(focus: OrdersFocus) {
    setOrdersFocus(focus)
    setSection('orders')
  }

  function selectSection(id: ManagerSectionId) {
    if (id === 'orders') openOrders(null)
    else openSection(id)
    setMenuOpen(false)
  }

  const topNav = MANAGER_NAV.filter((item) => TOP_NAV_IDS.includes(item.id))
  const navById = (id: ManagerSectionId) => MANAGER_NAV.find((item) => item.id === id)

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

  return (
    <div className="stage">
      <div className="bike" aria-hidden="true">
        <img src="/motorbike.png" alt="" />
        <div className="bike-glow" />
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="wash" />
      </div>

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
              <small>إدارة الشركة</small>
            </span>
          </div>

          <p className="nav-label">حساب المدير</p>
          <nav className="sidebar-nav" aria-label="أقسام مدير الشركة">
            {MANAGER_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === section ? 'nav-item active' : 'nav-item'}
                aria-current={item.id === section ? 'page' : undefined}
                data-testid={`manager-nav-${item.id}`}
                onClick={() => selectSection(item.id)}
              >
                <span>{item.label}</span>
                <Icon name={item.icon} />
              </button>
            ))}
            <button
              type="button"
              className="nav-item"
              data-testid="manager-nav-about"
              onClick={() => window.location.assign('/about')}
            >
              <span>حول التطبيق</span>
              <Icon name="reports" />
            </button>
            <button
              type="button"
              className="nav-item close-day-nav"
              data-testid="manager-nav-close-day"
              disabled={closedToday}
              title={closedToday ? 'أُغلق هذا اليوم التشغيلي مرة واحدة. يمكن الإغلاق مجدداً في اليوم التشغيلي التالي.' : undefined}
              onClick={() => setCloseOpen(true)}
            >
              <span>إغلاق اليوم</span>
            </button>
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
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="profile glass-soft">
            <span className="live"><i /> متصل</span>
            <strong>مدير الشركة</strong>
            <small>{officeLabel(company)}</small>
            <button type="button" className="btn ghost profile-exit" data-testid="manager-leave" onClick={leave}>
              خروج
            </button>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div>
              <p className="eyebrow">{damascusGreeting(now)}</p>
              <h1>{section === 'home' ? 'لوحة الشركة' : current.label}</h1>
              <p className="sub">{officeLabel(company)} · {clock.dateLabel}</p>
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
              <button type="button" className="chip" data-testid="manager-leave-top" onClick={leave}>
                خروج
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
            <ManagerDashboard
              now={now.getTime()}
              onOpen={openSection}
              onOpenOrders={openOrders}
            />
          ) : section === 'orders' ? (
            <OrdersPage now={now.getTime()} focus={ordersFocus} readOnly />
          ) : (
            <ManagerSection section={section} now={now.getTime()} onOpenOrders={openOrders} onOpen={openSection} />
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
                  <small>{officeLabel(company)}</small>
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
              <hr className="drawer-divider" />
              <button
                type="button"
                className="drawer-item"
                data-testid="drawer-nav-about"
                onClick={() => window.location.assign('/about')}
              >
                <Icon name="reports" />
                <span>حول التطبيق</span>
              </button>
            </div>
            <footer className="drawer-foot">
              <span className="live"><i /> متصل</span>
              <strong>مدير الشركة</strong>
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
