import { useCallback, useEffect, useState } from 'react'
import { FEATURES, NAV, SHORTCUTS, damascusNow, money, waitLabel, waitTone, type SectionId } from './data'
import { Icon } from './icons'
import { OrdersPage, type OrdersFocus } from './orders/OrdersPage'
import { consumedCount, elapsedSeconds, isFull, officeShare, ordersByStatus } from './orders/logic'
import { OrdersProvider, useOrders } from './orders/store'

export default function App() {
  return (
    <OrdersProvider>
      <Shell />
    </OrdersProvider>
  )
}

function Shell() {
  const [section, setSection] = useState<SectionId>('home')
  const [welcome, setWelcome] = useState(true)
  const [now, setNow] = useState(() => new Date())
  const [focus, setFocus] = useState<OrdersFocus>(null)
  const clearFocus = useCallback(() => setFocus(null), [])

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

  function openSection(id: SectionId) {
    setSection(id)
    setWelcome(false)
  }

  function openOrder(orderNumber: number) {
    setFocus({ orderNumber })
    openSection('orders')
  }

  function composeOrder() {
    setFocus({ compose: true })
    openSection('orders')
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
                onClick={() => openSection(item.id)}
              >
                <span>{item.label}</span>
                <Icon name={item.icon} />
              </button>
            ))}
          </nav>

          <div className="profile glass-soft">
            <span className="live"><i /> متصل</span>
            <strong>المشرف</strong>
            <small>شركة النموذج · فرع المزة</small>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div>
              <p className="eyebrow">مساء الخير</p>
              <h1>{section === 'home' ? 'تشغيل اليوم' : current.label}</h1>
              <p className="sub">شركة النموذج · فرع المزة · {clock.dateLabel}</p>
            </div>
            <div className="top-actions">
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
              onCompose={composeOrder}
            />
          ) : section === 'orders' ? (
            <OrdersPage now={now.getTime()} focus={focus} onFocusHandled={clearFocus} />
          ) : (
            <section className="placeholder glass">
              <p className="eyebrow">القسم التالي في خارطة المنتج</p>
              <h2>{current.label}</h2>
              <p>{current.purpose}</p>
              {current.note ? <p className="note">{current.note}</p> : null}
              <button type="button" className="btn primary" onClick={() => openSection('home')}>
                العودة إلى الرئيسية
              </button>
            </section>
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
  onCompose,
}: {
  progress: number
  now: number
  onOpenOrder: (orderNumber: number) => void
  onCompose: () => void
}) {
  const { state } = useOrders()
  const [hint, setHint] = useState('')
  const waiting = ordersByStatus(state, 'waiting')
  const assigned = ordersByStatus(state, 'assigned')
  const completed = ordersByStatus(state, 'completed')
  const cancelled = ordersByStatus(state, 'cancelled')
  const fees = completed.reduce((sum, order) => sum + order.fee, 0)
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const full = state.captains.filter((captain) => captain.active && isFull(state, captain))
  const late = waiting.filter((order) => elapsedSeconds(order, now) > 15 * 60)
  const preview = waiting.slice(0, 4)

  const alerts = [
    ...full.map((captain) => ({
      title: 'دفتر ممتلئ',
      body: `${captain.name} وصل إلى ${consumedCount(state, captain)} ورقة. الإسناد إليه يتوقف إلا بتجاوز مسجّل.`,
    })),
    ...late.map((order) => ({
      title: 'طلب متأخر',
      body: `الطلب #${order.number} تجاوز 15 دقيقة وما زال بالانتظار. يحتاج قرار المشرف.`,
    })),
  ]

  const stats = [
    {
      label: 'طلبات اليوم',
      value: String(state.orders.length),
      detail: `${waiting.length} انتظار · ${assigned.length} انطلاق · ${completed.length} منتهية · ${cancelled.length} ملغاة`,
    },
    {
      label: 'أجور التوصيل',
      value: money(fees).replace(' ل.س', ''),
      detail: 'ل.س للطلبات المنتهية. الحصة لم تُحصَّل بعد.',
    },
    {
      label: 'حصة المكتب',
      value: money(share).replace(' ل.س', ''),
      detail: 'مستحقة عند إغلاق اليوم، وليست تحصيلاً.',
    },
    {
      label: 'دفاتر ممتلئة',
      value: String(full.length),
      detail: full.length ? full.map((captain) => captain.name).join(' · ') : 'لا كابتن نشط على الحد',
    },
  ]

  return (
    <>
      <section className="dayline" aria-label="اليوم التشغيلي">
        <div className="dayline-copy">
          <span>اليوم التشغيلي مفتوح حتى منتصف الليل</span>
          <b className="num">{progress}%</b>
        </div>
        <div className="track" role="meter" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="مضى من اليوم التشغيلي">
          <span style={{ width: `${progress}%` }} />
        </div>
      </section>

      <section className="stats" aria-label="مؤشرات اليوم">
        {stats.map((stat) => (
          <article key={stat.label} className="stat glass">
            <p>{stat.label}</p>
            <strong className="num">{stat.value}</strong>
            <small>{stat.detail}</small>
          </article>
        ))}
      </section>

      <section className="shortcuts" aria-label="اختصارات">
        {SHORTCUTS.map((label) => (
          <button
            key={label}
            type="button"
            className="chip action"
            onClick={() => {
              if (label === 'إضافة طلب') onCompose()
              else setHint(`«${label}» يصل مع أقسام التشغيل في المرحلة التالية.`)
            }}
          >
            {label}
          </button>
        ))}
        {hint ? <p className="hint">{hint}</p> : null}
      </section>

      <section className="split">
        <article className="panel glass">
          <header>
            <h2>قائمة الانتظار</h2>
            <button type="button" className="text-link" onClick={() => onOpenOrder(waiting[0]?.number ?? 0)}>
              {waiting.length > preview.length ? `الكل ${waiting.length}` : 'الطلبات'}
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
                  <strong>{alert.title}</strong>
                  <p>{alert.body}</p>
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
          من هنا يُدار الفرع كله: تسجيل الطلب، انتظاره، إسناده إلى كابتن، ثم إغلاق حساب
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
          اليوم يبدأ عند منتصف الليل وينتهي عند منتصف الليل، بتوقيت دمشق.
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
