import { useEffect, useState } from 'react'
import { damascusGreeting, damascusNow } from '../data'
import { Icon } from '../icons'
import { OrdersPage, type OrdersFocus } from '../orders/OrdersPage'
import { ManagerDashboard } from './Dashboard'
import { officeLabel } from './model'
import { MANAGER_NAV, type ManagerSectionId } from './nav'
import { ManagerSection } from './Sections'
import { useCompany } from './store'
import { WelcomePopup } from './Welcome'
import { ThemeSwitcher } from '../theme'
import { useWindowScrollMemory } from '../ui/state'

export function ManagerApp() {
  const { company, leave } = useCompany()
  const [section, setSection] = useState<ManagerSectionId>('home')
  const [welcome, setWelcome] = useState(true)
  const [ordersFocus, setOrdersFocus] = useState<OrdersFocus>(null)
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

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setWelcome(false)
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
            <span className="mark" aria-hidden="true">
              <Icon name="captains" />
            </span>
            <span>
              <strong>DeliverIT</strong>
              <small>إدارة الشركة</small>
            </span>
          </div>

          <p className="nav-label">حساب المدير</p>
          <nav aria-label="أقسام مدير الشركة">
            {MANAGER_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === section ? 'nav-item active' : 'nav-item'}
                aria-current={item.id === section ? 'page' : undefined}
                data-testid={`manager-nav-${item.id}`}
                onClick={() => (item.id === 'orders' ? openOrders(null) : openSection(item.id))}
              >
                <span>{item.label}</span>
                <Icon name={item.icon} />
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
              <ThemeSwitcher />
              <button type="button" className="chip" data-testid="manager-leave-top" onClick={leave}>
                خروج
              </button>
              <time className="num clock" dateTime={now.toISOString()}>
                {clock.clock}
              </time>
            </div>
          </header>

          {section === 'home' ? (
            <ManagerDashboard now={now.getTime()} onOpen={openSection} onOpenOrders={openOrders} />
          ) : section === 'orders' ? (
            <OrdersPage now={now.getTime()} focus={ordersFocus} readOnly />
          ) : (
            <ManagerSection section={section} now={now.getTime()} onOpenOrders={openOrders} onOpen={openSection} />
          )}
        </main>
      </div>

      {welcome ? <WelcomePopup clock={clock.clock} onEnter={() => setWelcome(false)} /> : null}
    </div>
  )
}
