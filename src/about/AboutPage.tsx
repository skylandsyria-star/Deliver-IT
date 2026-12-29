import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import { MotionBg } from '../ui/MotionBg'

type Feature = { id: string; title: string; desc: string; icon: Parameters<typeof Icon>[0]['name']; color: string }

const FEATURES: Feature[] = [
  { id: 'orders', title: 'إدارة الطلبات', desc: 'تتبع كل طلب من الاستلام إلى التسليم، مع حالة وعميل وسعر.', icon: 'orders', color: '#3b82f6' },
  { id: 'captains', title: 'الكباتن والدفاتر', desc: 'دفتر مستقل لكل كابتن (حتى 150 ورقة)، متابعة الصرف والحد.', icon: 'captains', color: '#22c55e' },
  { id: 'collection', title: 'التحصيل', desc: 'حصة المكتب، دفعات الكباتن، ترحيل الباقي تلقائياً.', icon: 'collection', color: '#f5b942' },
  { id: 'customers', title: 'العملاء', desc: 'ملف زبائن، تصنيفات، شعارات، طلبات وديون.', icon: 'customers', color: '#a855f7' },
  { id: 'debts', title: 'الديون', desc: 'تسجيل وتتبع وتسديد، مع ربط بالطلبات.', icon: 'debts', color: '#ef4444' },
  { id: 'expenses', title: 'المصروفات', desc: 'تسجيل مصروفات المكتب بسهولة.', icon: 'expenses', color: '#f97316' },
  { id: 'inventory', title: 'جرد اليوم', desc: 'إغلاق اليوم، حمل الباقي للدورة التالية، تقارير.', icon: 'inventory', color: '#6366f1' },
  { id: 'reports', title: 'التقارير', desc: 'تحليلات وجرد، بحث وتصفية.', icon: 'reports', color: '#3b82f6' },
  { id: 'shifts', title: 'النوبات', desc: 'صباحي، مسائي، فترات محددة (مخصص).', icon: 'activity', color: '#f5b942' },
  { id: 'roles', title: 'الأدوار', desc: 'مدير، مشرف، كابتن — صلاحيات واضحة.', icon: 'customers', color: '#22c55e' },
  { id: 'settings', title: 'الإعدادات', desc: 'عملة، عمولة، سعر صرف، حد دفتر، يوم تشغيلي، موقع طقس، لون واجهة.', icon: 'settings', color: '#a855f7' },
  { id: 'theme', title: 'لون الواجهة', desc: '7 ألوان، يُطبّق على كل الأزرار، يُحفظ في DB.', icon: 'settings', color: '#ef4444' },
]

const BENEFITS = [
  { title: 'توفير الوقت', desc: 'أتمتة التحصيل والجرد.' },
  { title: 'تقليل الأخطاء', desc: 'حسابات تلقائية للحصص.' },
  { title: 'شفافية', desc: 'كل مستخدم يرى بياناته.' },
  { title: 'بحث وتصفية', desc: 'في التقارير والكباتن والعملاء.' },
  { title: 'تخصيص', desc: '7 ألوان + إعدادات شركة.' },
  { title: 'أمان', desc: 'كلمات مرور مجزّأة + جلسات HttpOnly.' },
  { title: 'مزامنة', desc: 'خادم مرجع + cache محلي.' },
  { title: 'طقس', desc: 'ترحيب ببيانات الطقس.' },
]

function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.reveal'))
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('is-visible')
            io.unobserve(en.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])
}

function TiltCard({ color, children }: { color: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 })
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    setTilt({ rx: (0.5 - y) * 10, ry: (x - 0.5) * 10, gx: x * 100, gy: y * 100 })
  }
  const onLeave = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })
  return (
    <div
      ref={ref}
      className="about-tilt"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={
        {
          transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          '--gx': `${tilt.gx}%`,
          '--gy': `${tilt.gy}%`,
          '--color': color,
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  )
}

export default function AboutPage() {
  const heroRef = useRef<HTMLElement>(null)
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 })
  const [copied, setCopied] = useState<string | null>(null)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [showInfo, setShowInfo] = useState(false)
  useReveal()

  const startCountdown = () => {
    if (countdown !== null || showInfo) return
    setCountdown(10)
    let n = 10
    const id = setInterval(() => {
      n -= 1
      if (n <= 0) {
        clearInterval(id)
        setCountdown(null)
        setShowInfo(true)
      } else {
        setCountdown(n)
      }
    }, 180)
  }

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(value)
      setTimeout(() => setCopied((c) => (c === value ? null : c)), 1500)
    } catch {
      // fallback
      const ta = document.createElement('textarea')
      ta.value = value
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(value)
      setTimeout(() => setCopied((c) => (c === value ? null : c)), 1500)
    }
  }

  useEffect(() => {
    const el = heroRef.current
    if (!el) return
    let raf = 0
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        setMouse({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
      })
    }
    el.addEventListener('mousemove', onMove)
    return () => {
      el.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  const my = (mouse.y - 0.5) * 24

  return (
    <div className="about-page">
      <MotionBg opacity={0.5} particles={30} />
      <section ref={heroRef} className="about-hero" aria-label="Deliver-IT" style={{ '--my': `${my}px` } as React.CSSProperties}>
        <div className="about-hero-image" aria-hidden="true" />
        <div className="about-hero-glow" aria-hidden="true" style={{ left: `${mouse.x * 100}%`, top: `${mouse.y * 100}%` }} />
        <div className="about-hero-content">
          <img src="/brand/logo.png" alt="Deliver-IT" className="about-logo" />
          <button type="button" className="about-badge about-badge-btn reveal is-visible" onClick={startCountdown}>Deliver-IT</button>
          <h1 className="reveal is-visible">إدارة مكتب التوصيل بذكاء</h1>
          <div className="about-hero-actions reveal is-visible">
            <a className="btn primary" href="/">الصفحة الرئيسية</a>
          </div>
        </div>
      </section>

      <section className="about-overview reveal" aria-label="نظرة عامة">
        <header className="about-section-head reveal">
          <h2>نظرة عامة على النظام</h2>
          <p>Deliver-IT — نظام توصيل ذكي: لوجستيات موحدة، توصيل، وإدارة أسطول.</p>
        </header>
        <div className="about-overview-media reveal">
          <img src="/about/system-banner.jpeg" alt="Deliver-IT نظام التوصيل — خريطة zones" loading="lazy" />
        </div>
      </section>

      <section className="about-features reveal" aria-label="المزايا">
        <header className="about-section-head reveal">
          <h2>مزايا التطبيق</h2>
          <p>كل ما يحتاجه مكتب التوصيل في مكان واحد.</p>
        </header>
        <div className="about-feature-grid">
          {FEATURES.map((f, i) => (
            <TiltCard key={f.id} color={f.color}>
              <article className="about-feature-card reveal" data-testid={`about-banner-${f.id}`} style={{ '--delay': `${i * 60}ms` } as React.CSSProperties}>
                <span className="about-feature-icon" style={{ color: f.color, background: `${f.color}22` }}>
                  <Icon name={f.icon} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
                <span className="about-feature-dot" style={{ background: f.color }} aria-hidden="true" />
                <span className="about-feature-shine" aria-hidden="true" />
              </article>
            </TiltCard>
          ))}
        </div>
      </section>

      <section className="about-support reveal" aria-label="الدعم">
        <div className="about-support-media reveal">
          <img src="/about/support-wallpaper.png" alt="Deliver-IT دعم العملاء" loading="lazy" />
        </div>
        <div className="about-support-copy reveal">
          <h2>دعم وخدمة العملاء</h2>
          <p>فريق الدعم متاح لمساعدتك — رضا العملاء 85% وأكثر.</p>
          <ul>
            <li>متابعة كل طلب حتى الحل.</li>
            <li>استجابة سريعة لمشاكل التوصيل.</li>
            <li>تحسين مستمر بناءً على الملاحظات.</li>
          </ul>
        </div>
      </section>

      <section className="about-benefits reveal" aria-label="الفوائد">
        <header className="about-section-head reveal">
          <h2>الفوائد</h2>
          <p>لماذا Deliver-IT؟</p>
        </header>
        <div className="about-benefit-strip">
          {BENEFITS.map((b, i) => (
            <div key={b.title} className="about-benefit-item reveal" style={{ '--delay': `${i * 70}ms` } as React.CSSProperties}>
              <strong>{b.title}</strong>
              <span>{b.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="about-contact reveal" aria-label="تواصل معنا">
        <header className="about-section-head reveal">
          <h2>تواصل معنا</h2>
          <p>برمجة وتصميم فريق البرمجة في شركة سكاي لاند</p>
        </header>
        <div className="about-contact-grid">
          <div className="about-contact-card">
            <a className="about-contact-link" href="mailto:skylandsy@gmail.com">
              <span className="about-contact-label">البريد الإلكتروني</span>
              <span className="about-contact-value" dir="ltr">skylandsy@gmail.com</span>
            </a>
            <button type="button" className="about-copy-btn" onClick={() => copyText('skylandsy@gmail.com')} aria-label="نسخ البريد الإلكتروني">
              {copied === 'skylandsy@gmail.com' ? 'تم النسخ' : 'نسخ'}
            </button>
          </div>
          <div className="about-contact-card">
            <a className="about-contact-link" href="tel:+963951754889">
              <span className="about-contact-label">الهاتف</span>
              <span className="about-contact-value" dir="ltr">0951754889</span>
            </a>
            <button type="button" className="about-copy-btn" onClick={() => copyText('0951754889')} aria-label="نسخ الرقم">
              {copied === '0951754889' ? 'تم النسخ' : 'نسخ'}
            </button>
          </div>
          <div className="about-contact-card">
            <a className="about-contact-link" href="tel:+963932400182">
              <span className="about-contact-label">الهاتف</span>
              <span className="about-contact-value" dir="ltr">0932400182</span>
            </a>
            <button type="button" className="about-copy-btn" onClick={() => copyText('0932400182')} aria-label="نسخ الرقم">
              {copied === '0932400182' ? 'تم النسخ' : 'نسخ'}
            </button>
          </div>
        </div>
        <p className="about-contact-credit">Developed & designed by the Sky Land Engineering Team</p>
      </section>

      <footer className="about-footer reveal">
        <img src="/brand/logo.png" alt="Deliver-IT" className="about-footer-logo" />
        <p>Deliver-IT — نظام التوصيل الذكي</p>
      </footer>

      {countdown !== null && (
        <div className="holo-countdown" aria-live="assertive" role="status">
          <div className="holo-countdown-num">{countdown}</div>
          <div className="holo-countdown-scan" aria-hidden="true" />
          <div className="holo-countdown-glow" aria-hidden="true" />
        </div>
      )}

      {showInfo && (
        <div className="info-modal-overlay" onClick={() => setShowInfo(false)}>
          <div className="info-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="معلومات النظام">
            <button type="button" className="info-modal-close" onClick={() => setShowInfo(false)} aria-label="إغلاق">×</button>
            <h2 className="info-modal-title">Deliver-IT — نظام إدارة مكتب التوصيل</h2>
            <div className="info-modal-grid">
              <article className="info-card">
                <h3>ما هذا النظام؟</h3>
                <p>Deliver-IT نظام إدارة وتشغيل لمكاتب التوصيل: طلبات، كباتن، تحصيل، جرد، تقارير، وإغلاق يوم المكتب — في مكان واحد.</p>
              </article>
              <article className="info-card">
                <h3>ماذا يفعل؟</h3>
                <p>يوحّد كل عمليات المكتب: تسجيل طلب، تخصيص كابتن، تحصيل حصة المكتب، ترحيل الباقي، وإغلاق اليوم مع تقارير.</p>
              </article>
              <article className="info-card">
                <h3>ماذا يفيدك؟</h3>
                <p>توفير الوقت، تقليل الأخطاء، شفافية، بحث وتصفية، تخصيص (7 ألوان)، أمان (جلسات HttpOnly)، مزامنة (خادم + cache).</p>
              </article>
              <article className="info-card">
                <h3>لماذا يجب أن تستخدمه (أنت أيها المدير)؟</h3>
                <p>تحكم كامل، رؤية لحظية لكل طلب وكابتن، صلاحيات أدوار (مدير/مشرف/كابتن)، إعدادات شركة (عملة، عمولة، سعر صرف، يوم تشغيلي، لون واجهة).</p>
              </article>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}