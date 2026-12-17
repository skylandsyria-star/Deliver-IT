import { useEffect, useState } from 'react'
import {
  ALERTS,
  FEATURES,
  NAV,
  QUEUE_SEED,
  SHORTCUTS,
  STATS,
  damascusNow,
  money,
  waitLabel,
  waitTone,
  type SectionId,
} from './data'
import { Icon } from './icons'

export default function App() {
  const [section, setSection] = useState<SectionId>('home')
  const [welcome, setWelcome] = useState(true)
  const [now, setNow] = useState(() => new Date())
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date())
      setTick((value) => value + 1)
    }, 1000)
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
            <Home progress={clock.progress} tick={tick} />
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

      {welcome ? (
        <Welcome
          onEnter={() => setWelcome(false)}
          onClose={() => setWelcome(false)}
        />
      ) : null}
    </div>
  )
}

function Home({ progress, tick }: { progress: number; tick: number }) {
  const [hint, setHint] = useState('')
  const queue = [...QUEUE_SEED]
    .map((order) => ({ ...order, elapsed: order.elapsed + tick }))
    .sort((a, b) => b.elapsed - a.elapsed)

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
        {STATS.map((stat) => (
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
            onClick={() => setHint(`«${label}» يصل مع أقسام التشغيل في المرحلة التالية.`)}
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
            <span>الأقدم أولاً</span>
          </header>
          <ul>
            {queue.map((order) => {
              const tone = waitTone(order.elapsed)
              return (
                <li key={order.id}>
                  <div>
                    <b className="num">#{order.id}</b>
                    <span>
                      من {order.from} إلى {order.to}
                    </span>
                    <small className="num">{money(order.fee)}</small>
                  </div>
                  <div className={`badge ${tone.key}`}>
                    <strong>
                      {tone.label}
                      {tone.key === 'late' ? ' ؟' : ''}
                    </strong>
                    <time className="num">{waitLabel(order.elapsed)}</time>
                    <em>{tone.hint}</em>
                  </div>
                </li>
              )
            })}
          </ul>
        </article>

        <article className="panel glass alerts">
          <header>
            <h2>تنبيهات</h2>
          </header>
          <ul>
            {ALERTS.map((alert) => (
              <li key={alert.title}>
                <strong>{alert.title}</strong>
                <p>{alert.body}</p>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </>
  )
}

function Welcome({ onEnter, onClose }: { onEnter: () => void; onClose: () => void }) {
  return (
    <div className="scrim">
      <section
        className="modal glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
      >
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
          <button type="button" className="btn ghost" onClick={onClose}>
            لاحقاً
          </button>
          <button type="button" className="btn primary" onClick={onEnter}>
            ادخل إلى الرئيسية
          </button>
        </div>
      </section>
    </div>
  )
}
