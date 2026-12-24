import { useEffect, useState } from 'react'
import { FEATURES, NAV, SHORTCUTS, damascusGreeting, damascusNow, money, waitLabel, waitTone, type DeskFocus, type SectionId } from './data'
import { operatingDayLabel, operatingOpenLabel } from './company/policy'
import { Icon } from './icons'
import { SectionView } from './desk/Sections'
import { OrdersPage, type OrdersFocus } from './orders/OrdersPage'
import { captainBalance, currentCycleOrders, elapsedSeconds, isFull, officeProfit, officeShare, ordersByStatus } from './orders/logic'
import { OrdersProvider, useOrders } from './orders/store'
import { Gate } from './company/Gate'
import { ManagerApp } from './company/ManagerApp'
import { officeLabel } from './company/model'
import { CompanyProvider, useCompany } from './company/store'

export default function App() {
  return (
    <OrdersProvider>
      <CompanyProvider>
        <Root />
      </CompanyProvider>
    </OrdersProvider>
  )
}

function Root() {
  const { role } = useCompany()
  if (!role) return <Gate />
  if (role === 'manager') return <ManagerApp />
  return <Shell />
}

function Shell() {
  const [section, setSection] = useState<SectionId>('home')
  const [welcome, setWelcome] = useState(true)
  const [now, setNow] = useState(() => new Date())
  const [focus, setFocus] = useState<OrdersFocus>(null)
  const [deskFocus, setDeskFocus] = useState<DeskFocus>(null)
  const { company, leave } = useCompany()
  const office = officeLabel(company)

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

  const clock = damascusNow(now)
  const current = NAV.find((item) => item.id === section) ?? NAV[0]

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

      <div className="app">
        <aside className="sidebar glass">
          <div className="brand">
            <span className="mark" aria-hidden="true">
              <Icon name="captains" />
            </span>
            <span>
              <strong>DeliverIT</strong>
              <small>نظام التوصيل الذكي</small>
            </span>
          </div>

          <p className="nav-label">القائمة</p>
          <nav aria-label="أقسام النظام">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === section ? 'nav-item active' : 'nav-item'}
                aria-current={item.id === section ? 'page' : undefined}
                data-testid={`nav-${item.id}`}
                onClick={() => (item.id === 'orders' ? openOrders({ tab: 'waiting' }) : openSection(item.id))}
              >
                <span>{item.label}</span>
                <Icon name={item.icon} />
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
              <h1>{section === 'home' ? 'تشغيل اليوم' : current.label}</h1>
              <p className="sub">{office} · {clock.dateLabel}</p>
            </div>
            <div className="top-actions">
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
              deskFocus={deskFocus}
              onDeskFocus={setDeskFocus}
            />
          )}
        </main>
      </div>

      {welcome ? <Welcome onEnter={() => setWelcome(false)} onClose={() => setWelcome(false)} /> : null}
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
  const fees = completed.reduce((sum, order) => sum + order.fee, 0)
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const remaining = state.captains.reduce((sum, captain) => sum + captainBalance(state, captain.id), 0)
  const collected = officeProfit(state)
  const full = state.captains.filter((captain) => captain.active && isFull(state, captain))
  const late = waiting.filter((order) => elapsedSeconds(order, now) > 15 * 60)
  const preview = waiting.slice(0, 4)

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
      id: 'fees',
      label: 'أجور التوصيل',
      value: money(fees).replace(' ل.س', ''),
      detail: remaining === 0 ? 'ل.س للطلبات المنتهية. حصة المكتب محصّلة.' : `ل.س للطلبات المنتهية. الباقي على الكباتن ${money(remaining)}.`,
      go: () => onOpenOrders({ tab: 'completed' }),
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

      <section className="stats" aria-label="مؤشرات اليوم">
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
            className="chip action"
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

function Welcome({ onEnter, onClose }: { onEnter: () => void; onClose: () => void }) {
  return (
    <div className="scrim">
      <section className="modal glass" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <header className="modal-head">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <Icon name="close" />
          </button>
          <p className="pill">
            <i />
            DeliverIT · سحابي
          </p>
        </header>

        <h2 id="welcome-title">مرحباً</h2>
        <p className="lead">أهلاً بك في نظام تشغيل مكاتب التوصيل.</p>
        <p>
          من هنا يُدار المكتب كله: تسجيل الطلب، انتظاره، إسناده إلى كابتن، ثم إغلاق حساب
          ذلك الكابتن حين ينهي ورديته. المكتب يتابع حصته والديون والمصروفات من شاشة عربية واحدة.
        </p>

        <ul className="features">
          {FEATURES.map((feature) => (
            <li key={feature} className="glass-soft">
              <span>{feature}</span>
              <i />
            </li>
          ))}
        </ul>

        <p className="fine">
          ثمن مشتريات الزبون يبقى خارج الحسابات. الكابتن يحصّله بنفسه، والنظام يحسب أجرة التوصيل فقط.
          اليوم التشغيلي {operatingDayLabel()}.
        </p>

        <div className="modal-actions">
          <button type="button" className="btn ghost" data-testid="welcome-later" onClick={onClose}>
            لاحقاً
          </button>
          <button type="button" className="btn primary" data-testid="welcome-enter" onClick={onEnter}>
            ادخل إلى الرئيسية
          </button>
        </div>
      </section>
    </div>
  )
}
