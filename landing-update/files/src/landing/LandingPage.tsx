import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Icon } from '../icons'
import { navigate } from '../auth/router'
import { InstallAppButton } from '../ui/InstallApp'
import './landing.css'

type IconName = Parameters<typeof Icon>[0]['name']

const NAV_LINKS: { id: string; label: string }[] = [
  { id: 'features', label: 'المزايا' },
  { id: 'demo', label: 'تجربة' },
  { id: 'why', label: 'لماذا نحن' },
  { id: 'pricing', label: 'الأسعار' },
  { id: 'tour', label: 'جولة' },
  { id: 'roi', label: 'عائد' },
  { id: 'contact', label: 'تواصل' },
  { id: 'faq', label: 'أسئلة' },
]

type Bento = {
  id: string
  icon: IconName
  color: string
  title: string
  desc: string
  span?: 'wide'
  extra?: ReactNode
}

const BENTO: Bento[] = [
  {
    id: 'orders',
    icon: 'orders',
    color: '#4aa8ff',
    title: 'الطلبات',
    desc: 'سجّل الطلب، أسنِده لكابتن، وتابع حالته لحظة بلحظة.',
    span: 'wide',
    extra: (
      <div className="lp-mini-list" aria-hidden="true">
        <div className="lp-mini-row">
          <b>#128</b>
          <span>من الكراج الجديد إلى مشفى الكندي</span>
          <em className="lp-tag blue">انطلاق</em>
        </div>
        <div className="lp-mini-row">
          <b>#127</b>
          <span>من حارة الأروادية إلى سقالة الأرواد</span>
          <em className="lp-tag gold">بالانتظار</em>
        </div>
        <div className="lp-mini-row">
          <b>#126</b>
          <span>من المشبكة إلى مطعم الحمرات</span>
          <em className="lp-tag mint">منتهي</em>
        </div>
      </div>
    ),
  },
  {
    id: 'captains',
    icon: 'captains',
    color: '#5eead4',
    title: 'الكباتن والدفاتر',
    desc: 'دفتر مستقل لكل كابتن حتى 150 ورقة، مع تنبيه عند الامتلاء.',
  },
  {
    id: 'collection',
    icon: 'collection',
    color: '#f5b942',
    title: 'التحصيل',
    desc: 'حصة المكتب، دفعات الكباتن، وترحيل الباقي تلقائياً.',
  },
  {
    id: 'customers',
    icon: 'customers',
    color: '#b48cff',
    title: 'العملاء',
    desc: 'ملفات العملاء وتصنيفاتهم وطلباتهم وديونهم في مكان واحد.',
  },
  {
    id: 'debts',
    icon: 'debts',
    color: '#ff7d90',
    title: 'الديون والمصروفات',
    desc: 'سجّل الدين والمصروف، وتسديداته، واعرف الرصيد فوراً.',
  },
  {
    id: 'offline',
    icon: 'activity',
    color: '#4aa8ff',
    title: 'يعمل دون اتصال',
    desc: 'كمّل شغلك لو انقطع الإنترنت، ويزامن التطبيق البيانات لحال رجوعه.',
    span: 'wide',
    extra: (
      <div className="lp-sync" aria-hidden="true">
        <span className="lp-sync-dot" />
        <div className="lp-sync-bar">
          <i />
        </div>
        <span className="lp-sync-label">تمت المزامنة</span>
      </div>
    ),
  },
  {
    id: 'reports',
    icon: 'reports',
    color: '#5eead4',
    title: 'التقارير والجرد',
    desc: 'أرقام اليوم والشهر، جرد اليوم، وبحث وتصفية سريعة.',
    span: 'wide',
  },
  {
    id: 'theme',
    icon: 'settings',
    color: '#f5b942',
    title: 'سبعة ألوان للواجهة',
    desc: 'اختر لون مكتبك المفضّل، ويُطبَّق على كل الأزرار والشاشات.',
    span: 'wide',
    extra: (
      <div className="lp-swatches" aria-hidden="true">
        {['#f5b942', '#4aa8ff', '#5eead4', '#b48cff', '#ff7d90', '#ff9f45', '#3ddc97'].map((c) => (
          <span key={c} style={{ background: c }} />
        ))}
      </div>
    ),
  },
]

type Tour = { id: string; title: string; desc: string; points: string[]; img: string; alt: string }

const TOUR: Tour[] = [
  {
    id: 'dashboard',
    title: 'يوم العمل كله أمامك بنظرة واحدة',
    desc: 'المؤشرات، قائمة الانتظار، التنبيهات، وإغلاق اليوم — على شاشة واحدة.',
    points: ['مؤشرات الطلبات والتحصيل والديون', 'تنبيه فوري للطلب المتأخر والدفتر الممتلئ', 'زر إغلاق اليوم مع منع التكرار'],
    img: '/landing/dashboard.jpg',
    alt: 'لوحة مكتب التوصيل في تطبيق DeliverIT',
  },
  {
    id: 'orders',
    title: 'الطلبات من الاستلام إلى التسليم',
    desc: 'سجّل الطلب، أسنِده لكابتن، واعرف حالته أولاً بأول.',
    points: ['أضف طلباً بثوانٍ من زر «إضافة طلب»', 'فلترة حسب الانتظار والانطلاق والمنتهية', 'بحث برقم الطلب أو اسم العميل'],
    img: '/landing/orders.jpg',
    alt: 'شاشة الطلبات في تطبيق DeliverIT',
  },
  {
    id: 'collection',
    title: 'كباتن ودفاتر وتحصيل بلا حسابات يدوية',
    desc: 'دفتر لكل كابتن، والحصة والباقي يُحسبان تلقائياً.',
    points: ['دفتر حتى 150 ورقة وتنبيه عند الامتلاء', 'حصة المكتب ودفعات الكباتن', 'ترحيل الباقي للدورة التالية'],
    img: '/landing/collection.jpg',
    alt: 'شاشة التحصيل وحساب الكباتن في تطبيق DeliverIT',
  },
  {
    id: 'reports',
    title: 'تقارير وجرد جاهزان للإدارة',
    desc: 'أرقام اليوم والشهر بضغطة، مع بحث وتصفية.',
    points: ['تقارير الطلبات والكباتن والمصاريف', 'جرد اليوم والباقي المرحّل', 'جاهزة للعرض على المدير'],
    img: '/landing/reports.jpg',
    alt: 'شاشة التقارير في تطبيق DeliverIT',
  },
]

const GALLERY: { img: string; title: string; desc: string }[] = [
  { img: '/landing/dashboard.jpg', title: 'لوحة المكتب', desc: 'مؤشرات اليوم والتنبيهات' },
  { img: '/landing/orders.jpg', title: 'الطلبات', desc: 'انتظار، انطلاق، منتهية' },
  { img: '/landing/captains.jpg', title: 'الكباتن', desc: 'الدفاتر والحدود والنوبات' },
  { img: '/landing/customers.jpg', title: 'العملاء', desc: 'ملفات وتصنيفات وديون' },
  { img: '/landing/collection.jpg', title: 'التحصيل', desc: 'حصص المكتب والدفعات' },
  { img: '/landing/inventory.jpg', title: 'جرد اليوم', desc: 'الإغلاق والترحيل' },
  { img: '/landing/reports.jpg', title: 'التقارير', desc: 'أرقام واضحة وبحث' },
  { img: '/landing/settings.jpg', title: 'الإعدادات', desc: 'العملة والعمولة ولون الواجهة' },
]

const STEPS = [
  { title: 'سجّل دخول مكتبك', desc: 'أدخل معرف الشركة واسم المستخدم وكلمة المرور.' },
  { title: 'أضف طلباتك', desc: 'سجّل الطلب وأسنِده لكابتن من القائمة.' },
  { title: 'تابع اليوم', desc: 'تحصيل وديون ومصاريف وتنبيهات لحظية.' },
  { title: 'أغلق اليوم', desc: 'جرد وتقارير، والباقي يُرحَّل للدورة التالية.' },
]

const STATS: { value: number; suffix?: string; text: string; staticValue?: boolean }[] = [
  { value: 3, text: 'أدوار واضحة: مدير، مشرف، كابتن' },
  { value: 7, text: 'ألوان للواجهة تختار منها' },
  { value: 150, text: 'ورقة في دفتر كل كابتن' },
  { value: 24, suffix: '/7', staticValue: true, text: 'مزامنة مع خادم المكتب' },
]

const FAQ = [
  {
    q: 'هل يعمل على الجوال كتطبيق؟',
    a: 'نعم. افتح الرابط من المتصفح واضغط «تنزيل التطبيق» لتثبيته على الشاشة الرئيسية والعمل به كتطبيق مستقل.',
  },
  {
    q: 'هل يعمل بدون إنترنت؟',
    a: 'نعم. يمكنك متابعة العمل دون اتصال، ويزامن التطبيق البيانات مع الخادم عند رجوع الإنترنت.',
  },
  {
    q: 'كيف أحصل على حساب للمكتب؟',
    a: 'تُنشأ حسابات الشركات من إدارة DeliverIT. تواصل معنا على skylandsy@gmail.com أو على الهاتف لننشئ حساب مكتبك.',
  },
  {
    q: 'من يستخدم التطبيق؟',
    a: 'المدير يرى كل شيء، والمشرف يدير الطلبات والكباتن والتحصيل، والكابتن يتابع طلباته ونوباته.',
  },
  {
    q: 'هل بياناتي محفوظة؟',
    a: 'البيانات تُحفظ في قاعدة بيانات المكتب على الخادم، وكلمة المرور مخزّنة مشفّرة، والجلسة محمية.',
  },
]

const TESTIMONIALS = [
  { name: 'مكتب اليرموك', city: 'دمشق', quote: 'التحصيل والدفاتر صارا تلقائيين، والوقت الموفر هائل.', stars: 5 },
  { name: 'مكتب الكورنيش', city: 'طرطوس', quote: 'الواجهة عربية وسهلة، والكباتن تعلّموا بسرعة.', stars: 5 },
  { name: 'مكتب الشعلان', city: 'حلب', quote: 'التقارير اليومية أعطتني رؤية واضحة لربحي.', stars: 4 },
  { name: 'مكتب المزة', city: 'دمشق', quote: 'العمل دون إنترنت أنقذنا في أوقات انقطاع الشبكة.', stars: 5 },
]

const WHY_ROWS = [
  { label: 'تسجيل طلب', us: 'ثوانٍ', paper: 'دقائق', other: 'متوسط' },
  { label: 'تعيين كابتن', us: 'بنقرة', paper: 'يدوياً', other: 'بنقرة' },
  { label: 'حساب الحصص', us: 'تلقائي', paper: 'يدوياً', other: 'جزئي' },
  { label: 'تنبيه طلب متأخر', us: 'تلقائي', paper: 'لا', other: 'نادر' },
  { label: 'عمل دون إنترنت', us: 'نعم', paper: 'لا', other: 'نادر' },
  { label: 'واجهة عربية RTL', us: 'نعم', paper: '—', other: 'جزئي' },
  { label: 'PWA على الجوال', us: 'نعم', paper: 'لا', other: 'تطبيق' },
]

const PLAN_FEATURES = ['طلبات وتحصيل', 'دفاتر كباتن', 'تقارير يومية', 'ديون ومصروفات', 'جرد اليوم', '7 ألوان للواجهة', 'دعم بريد']
const PRICING_BASE = [
  { id: 'month1', name: 'باقة شهر واحد', desc: 'لمكتب صغير (حتى 5 كباتن)', features: PLAN_FEATURES },
  { id: 'month3', name: 'باقة 3 أشهر', desc: 'الأكثر شعبية (حتى 25 كابتن)', features: PLAN_FEATURES, popular: true },
  { id: 'month6', name: 'باقة 6 أشهر', desc: 'لمكتب متنامٍ', features: PLAN_FEATURES },
  { id: 'month9', name: 'باقة 9 أشهر', desc: 'لمكتب متوسط', features: PLAN_FEATURES },
  { id: 'year1', name: 'باقة سنة', desc: 'لمكاتب متعددة', features: PLAN_FEATURES },
]

const PRICING_DEFAULTS: Record<string, { price: number; name?: string }> = {
  month1: { price: 2500 },
  month3: { price: 6000 },
  month6: { price: 10000 },
  month9: { price: 14000 },
  year1: { price: 20000 },
}

const INTEGRATIONS = [
  { name: 'SMS', desc: 'إشعارات طلبات' },
  { name: 'Google Maps', desc: 'مواقع وملاحة' },
  { name: 'PWA', desc: 'تثبيت على الجوال' },
  { name: 'Offline', desc: 'عمل دون إنترنت' },
  { name: 'PostgreSQL', desc: 'بيانات آمنة' },
]

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function hexToRgba(hex: string, alpha: number) {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function useReveal(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const items = Array.from(el.querySelectorAll<HTMLElement>('.lp-reveal'))
    if (prefersReduced() || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('in'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in')
            io.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    )
    items.forEach((item) => io.observe(item))
    return () => io.disconnect()
  }, [root])
}

function CountUp({ to, suffix = '', still = false }: { to: number; suffix?: string; still?: boolean }) {
  const [value, setValue] = useState(still ? to : 0)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (still) return
    const el = ref.current
    if (!el) return
    if (prefersReduced() || !('IntersectionObserver' in window)) {
      setValue(to)
      return
    }
    let raf = 0
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        io.disconnect()
        const start = performance.now()
        const run = (now: number) => {
          const p = Math.min(1, (now - start) / 1100)
          setValue(Math.round(to * (1 - Math.pow(1 - p, 3))))
          if (p < 1) raf = requestAnimationFrame(run)
        }
        raf = requestAnimationFrame(run)
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [to, still])

  return (
    <span ref={ref} className="lp-stat-num">
      {value}
      {suffix}
    </span>
  )
}

function Head({ kicker, line1, line2, desc }: { kicker: string; line1: string; line2: string; desc?: string }) {
  return (
    <header className="lp-head lp-reveal">
      <p className="lp-kicker">{kicker}</p>
      <h2>
        <span className="lp-line">
          <span>{line1}</span>
        </span>{' '}
        <span className="lp-line">
          <span className="lp-grad">{line2}</span>
        </span>
      </h2>
      {desc ? <p className="lp-head-desc">{desc}</p> : null}
    </header>
  )
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const INTRO_KEY = 'deliverit.landing.intro.v1'

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const [scrolled, setScrolled] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [plans, setPlans] = useState<{ id: string; label: string; days: number; price: number }[]>([])
  const [openPlan, setOpenPlan] = useState<string | null>(null)
  const [themeColor, setThemeColor] = useState('#f5b942')
  const THEME_COLORS = ['#f5b942', '#4aa8ff', '#5eead4', '#b48cff', '#ff7d90', '#ff9f45', '#3ddc97']
  const [roiOrders, setRoiOrders] = useState(40)
  const [roiCaptains, setRoiCaptains] = useState(5)
  const [roiFee, setRoiFee] = useState(20000)
  const leaveTimer = useRef(0)
  // شاشة الافتتاح: يظهر الشعار أولاً ثم تنكشف الصفحة. مرة واحدة في كل جلسة.
  const [intro, setIntro] = useState<'show' | 'leaving' | 'done'>(() => {
    if (prefersReduced()) return 'done'
    try {
      return sessionStorage.getItem(INTRO_KEY) ? 'done' : 'show'
    } catch {
      return 'show'
    }
  })
  useReveal(rootRef)

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.plans)) setPlans(data.plans)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (intro !== 'show') return
    try {
      sessionStorage.setItem(INTRO_KEY, '1')
    } catch {
      // التخزين غير متاح. نكمل.
    }
    const timer = window.setTimeout(() => setIntro('leaving'), 2100)
    return () => window.clearTimeout(timer)
  }, [intro])

  useEffect(() => {
    if (intro !== 'leaving') return
    const timer = window.setTimeout(() => setIntro('done'), 1000)
    return () => window.clearTimeout(timer)
  }, [intro])

  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setScrolled(window.scrollY > 24)
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])

  // ميلان خفيف لإطار التطبيق مع حركة المؤشر.
  useEffect(() => {
    const el = stageRef.current
    if (!el || prefersReduced()) return
    let raf = 0
    const onMove = (event: globalThis.MouseEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const x = Math.max(-1, Math.min(1, (event.clientX - r.left) / r.width - 0.5) * 2)
        const y = Math.max(-1, Math.min(1, (event.clientY - r.top) / r.height - 0.5) * 2)
        el.style.setProperty('--mx', x.toFixed(3))
        el.style.setProperty('--my', y.toFixed(3))
      })
    }
    const onLeave = () => {
      el.style.setProperty('--mx', '0')
      el.style.setProperty('--my', '0')
    }
    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
      cancelAnimationFrame(raf)
    }
  }, [])

  const goLogin = useCallback(() => {
    if (leaving) return
    setLeaving(true)
    leaveTimer.current = window.setTimeout(() => navigate('/login'), prefersReduced() ? 60 : 520)
  }, [leaving])

  const jump = useCallback((id: string) => {
    return (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault()
      document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })
    }
  }, [])

  const gallery = useMemo(() => [...GALLERY, ...GALLERY], [])

  const pricing = useMemo(
    () =>
      PRICING_BASE.map((base) => {
        const p = plans.find((x) => x.id === base.id)
        return {
          ...base,
          name: p?.label ?? base.name,
          price: p?.price ?? PRICING_DEFAULTS[base.id]?.price ?? 0,
        }
      }),
    [plans],
  )

  return (
    <div ref={rootRef} className={intro === 'show' ? 'lp is-intro' : leaving ? 'lp is-leaving' : 'lp'} dir="rtl">
      <span className="lp-progress" aria-hidden="true">
        <i ref={barRef} />
      </span>

      <header className={scrolled ? 'lp-nav is-scrolled' : 'lp-nav'}>
        <div className="lp-nav-inner">
          <a className="lp-logo" href="/" aria-label="DeliverIT — الصفحة الرئيسية" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }) }}>
            <img src="/brand/logo.png" alt="DeliverIT" />
          </a>
          <nav className="lp-nav-links" aria-label="روابط الصفحة">
            {NAV_LINKS.map((link) => (
              <a key={link.id} href={`#${link.id}`} onClick={jump(link.id)}>
                {link.label}
              </a>
            ))}
          </nav>
          <button type="button" className="lp-btn nav" onClick={goLogin} data-testid="landing-login-top">
            <span>تسجيل الدخول</span>
            <ArrowIcon />
          </button>
        </div>
      </header>

      <main>
        {/* ---------- الواجهة الرئيسية ---------- */}
        <section className="lp-hero" aria-label="DeliverIT">
          <div className="lp-hero-grid" aria-hidden="true" />
          <div className="lp-hero-glow a" aria-hidden="true" />
          <div className="lp-hero-glow b" aria-hidden="true" />
          <div className="lp-hero-rings" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>

          <div className="lp-hero-copy">
            <p className="lp-badge lp-in">
              <i />
              نظام إدارة مكاتب التوصيل
            </p>
            <h1>
              <span className="lp-line">
                <span>أدر مكتب التوصيل</span>
              </span>{' '}
              <span className="lp-line">
                <span className="lp-grad">بذكاء وثقة.</span>
              </span>
            </h1>
            <p className="lp-lead lp-in" style={{ '--d': '160ms' } as CSSProperties}>
              DeliverIT يجمع الطلبات والكباتن والتحصيل والتقارير في مكان واحد. واجهة عربية سهلة، تعمل على الجوال والكمبيوتر، وحتى بدون إنترنت.
            </p>
            <div className="lp-hero-actions lp-in" style={{ '--d': '240ms' } as CSSProperties}>
              <button type="button" className="lp-btn primary lg" onClick={goLogin} data-testid="landing-login-hero">
                <span>تسجيل الدخول</span>
                <ArrowIcon />
              </button>
              <a className="lp-btn ghost lg" href="#features" onClick={jump('features')}>
                تعرّف على المزايا
              </a>
            </div>
            <p className="lp-hero-note lp-in" style={{ '--d': '320ms' } as CSSProperties}>
              <span className="lp-live" aria-hidden="true" />
              للمدير والمشرف والكابتن · عربي بالكامل
            </p>
          </div>

          <div ref={stageRef} className="lp-hero-stage lp-in" style={{ '--d': '360ms' } as CSSProperties}>
            <div className="lp-window">
              <div className="lp-window-bar" aria-hidden="true">
                <span className="lp-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="lp-url">DeliverIT — لوحة المكتب</span>
              </div>
              <img src="/landing/dashboard.jpg" alt="لوحة تحكم مكتب التوصيل في تطبيق DeliverIT" width={1400} height={875} fetchPriority="high" />
            </div>

            <div className="lp-float a" aria-hidden="true">
              <span className="lp-float-icon" style={{ color: '#f5b942', background: 'rgba(245,185,66,.14)' }}>
                <Icon name="orders" />
              </span>
              <span>
                <strong>طلب جديد #128</strong>
                <small>من المزة إلى كفرسوسة</small>
              </span>
            </div>
            <div className="lp-float b" aria-hidden="true">
              <span className="lp-float-icon" style={{ color: '#5eead4', background: 'rgba(94,234,212,.14)' }}>
                <Icon name="collection" />
              </span>
              <span>
                <strong>تحصيل اليوم</strong>
                <small>حصة المكتب + دفعات الكباتن</small>
              </span>
            </div>

            <div className="lp-phone" aria-hidden="true">
              <div className="lp-phone-frame">
                <img src="/landing/login-phone.jpg" alt="" width={520} height={718} loading="lazy" />
              </div>
            </div>
          </div>
        </section>

        {/* ---------- شريط الأقسام المتحرك ---------- */}
        <section className="lp-marquee" aria-label="لمحة عن شاشات التطبيق">
          <div className="lp-marquee-track">
            {gallery.map((item, index) => (
              <figure className="lp-mq-card" key={`${item.title}-${index}`} aria-hidden={index >= GALLERY.length}>
                <img src={item.img} alt="" />
                <figcaption>
                  <b>{item.title}</b>
                  <span>{item.desc}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* ---------- حساب تجريبي ---------- */}
        <section className="lp-wrap lp-demo" id="demo" aria-label="حساب تجريبي">
          <Head
            kicker="جرّب الآن"
            line1="حساب تجريبي"
            line2="ببيانات وهمية."
            desc="ادخل وشاهد كل الشاشات (طلبات، كباتن، تحصيل، تقارير) دون المساس ببياناتك."
          />
          <div className="lp-demo-card lp-reveal">
            <div className="lp-demo-creds">
              <div><span>معرف الشركة</span><b dir="ltr">DEM7496</b></div>
              <div><span>اسم المستخدم</span><b dir="ltr">demo</b></div>
              <div><span>كلمة المرور</span><b dir="ltr">demo123</b></div>
            </div>
            <button type="button" className="lp-btn primary lg" onClick={() => navigate('/login?demo=1')} data-testid="landing-demo">
              <span>ادخل للحساب التجريبي</span>
              <ArrowIcon />
            </button>
            <p className="lp-demo-note">البيانات وهمية وللتجربة فقط. قد تُعاد تهيئتها دورياً.</p>
          </div>
        </section>

        {/* ---------- لماذا نحن ---------- */}
        <section className="lp-wrap" id="why" aria-label="لماذا نحن">
          <Head kicker="لماذا نحن" line1="DeliverIT vs" line2="البدائل." desc="مقارنة سريعة مع الطرق التقليدية وتطبيقات أخرى." />
          <div className="lp-table-wrap lp-reveal">
            <table className="lp-table">
              <thead>
                <tr>
                  <th>الميزة</th>
                  <th>DeliverIT</th>
                  <th>ورق/Excel</th>
                  <th>أخرى</th>
                </tr>
              </thead>
              <tbody>
                {WHY_ROWS.map((row) => (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td className="lp-good">{row.us}</td>
                    <td>{row.paper}</td>
                    <td>{row.other}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="lp-badges lp-reveal">
            <span>🔒 HTTPS</span>
            <span>💾 نسخ احتياطي</span>
            <span>👥 صلاحيات أدوار</span>
            <span>🔐 كلمات مرور مشفّرة</span>
            <span>📊 تدقيق (audit)</span>
          </div>
        </section>

        {/* ---------- توصيات ---------- */}
        <section className="lp-wrap" aria-label="شهادات">
          <Head kicker="شهادات" line1="ماذا يقول" line2="المستخدمون." />
          <div className="lp-testimonials">
            {TESTIMONIALS.map((t, i) => (
              <article key={t.name} className="lp-test-card lp-reveal" style={{ '--d': `${i * 80}ms` } as CSSProperties}>
                <div className="lp-stars" aria-label={`${t.stars} من 5`}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <span key={j} className={j < t.stars ? 'on' : ''}>★</span>
                  ))}
                </div>
                <p>«{t.quote}»</p>
                <footer>
                  <strong>{t.name}</strong>
                  <small>{t.city}</small>
                </footer>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- الأسعار ---------- */}
        <section className="lp-wrap" id="pricing" aria-label="الأسعار">
          <Head kicker="الأسعار" line1="اختر باقتك،" line2="وابدأ فوراً." desc="جميع الباقات تشمل التحديثات والدعم." />
          <div className="lp-pricing">
            {pricing.map((p) => (
              <article
                key={p.id}
                className={
                  (p.popular ? 'lp-price-card popular ' : 'lp-price-card ') +
                  (openPlan === p.id ? 'is-open ' : '')
                }
                role="button"
                tabIndex={0}
                onClick={() => setOpenPlan(openPlan === p.id ? null : p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setOpenPlan(openPlan === p.id ? null : p.id)
                  }
                }}
              >
                {p.popular ? <span className="lp-popular">الأكثر طلباً</span> : null}
                <h3>{p.name}</h3>
                <p className="lp-price-desc">{p.desc}</p>
                <div className="lp-price">
                  <strong className="num">{p.price.toLocaleString('ar-IQ')}</strong>
                  <span>ل.س / باقة</span>
                </div>
                <div className="lp-price-features">
                  <ul>
                    {p.features.map((f) => (
                      <li key={f}>
                        <span className="lp-check" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  className="lp-btn primary"
                  onClick={(e) => {
                    e.stopPropagation()
                    window.open('https://wa.me/963932400182', '_blank')
                  }}
                >
                  ابدأ
                </button>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- حاسبة العائد ---------- */}
        <section className="lp-wrap" id="roi" aria-label="حاسبة العائد">
          <Head kicker="حاسبة العائد" line1="كم توفر" line2="مع DeliverIT؟" />
          <div className="lp-roi lp-reveal">
            <div className="lp-roi-inputs">
              <label>طلبات يومياً
                <input type="number" min={1} value={roiOrders} onChange={(e) => setRoiOrders(Number(e.target.value) || 0)} />
              </label>
              <label>عدد الكباتن
                <input type="number" min={1} value={roiCaptains} onChange={(e) => setRoiCaptains(Number(e.target.value) || 0)} />
              </label>
              <label>متوسط أجرة التوصيل (ل.س)
                <input type="number" min={1} value={roiFee} onChange={(e) => setRoiFee(Number(e.target.value) || 0)} />
              </label>
            </div>
            <div className="lp-roi-results">
              {(() => {
                const minutesSaved = roiOrders * 3
                const hoursMonth = Math.round((minutesSaved * 30) / 60)
                const revenue = roiOrders * roiFee * 30
                return (
                  <>
                    <div><span>وقت موفر شهرياً</span><strong className="num">{hoursMonth} ساعة</strong></div>
                    <div><span>إيراد شهري متوقع</span><strong className="num">{revenue.toLocaleString('ar-IQ')} ل.س</strong></div>
                    <div><span>كابتن لكل طلب</span><strong className="num">{(roiOrders / Math.max(1, roiCaptains)).toFixed(1)}</strong></div>
                  </>
                )
              })()}
            </div>
          </div>
        </section>

        {/* ---------- التكاملات و PWA ---------- */}
        <section className="lp-wrap" aria-label="التكاملات">
          <Head kicker="التكاملات" line1="يعمل مع" line2="أدواتك." />
          <div className="lp-integrations lp-reveal">
            {INTEGRATIONS.map((it) => (
              <div key={it.name} className="lp-integration">
                <strong>{it.name}</strong>
                <small>{it.desc}</small>
              </div>
            ))}
          </div>
          <div className="lp-pwa lp-reveal">
            <div>
              <h3>ثبّت التطبيق على جوالك</h3>
              <p>افتح الرابط من المتصفح واضغط «تنزيل التطبيق». يعمل دون متجر.</p>
              <div style={{ marginTop: 10 }}>
                <InstallAppButton showFallback />
              </div>
            </div>
            <img src="/icons/icon-192.png" alt="أيقونة تطبيق DeliverIT" width={140} height={140} loading="lazy" />
          </div>
        </section>

        {/* ---------- تواصل ---------- */}
        <section className="lp-wrap" id="contact" aria-label="تواصل">
          <Head kicker="تواصل" line1="نحن هنا" line2="لمساعدتك." />
          <div className="lp-contact lp-reveal">
            <form className="lp-contact-form" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const msg = `اسم: ${fd.get('name')}\nهاتف: ${fd.get('phone')}\nرسالة: ${fd.get('msg')}`; window.open(`https://wa.me/963932400182?text=${encodeURIComponent(msg)}`, '_blank') }}>
              <label>الاسم<input name="name" required /></label>
              <label>الهاتف<input name="phone" required dir="ltr" /></label>
              <label>الرسالة<textarea name="msg" rows={4} required /></label>
              <button type="submit" className="lp-btn primary">إرسال عبر WhatsApp</button>
            </form>
            <div className="lp-contact-info">
              <a href="mailto:skylandsy@gmail.com" dir="ltr">skylandsy@gmail.com</a>
              <a href="tel:+963932400182" dir="ltr">0932400182</a>
              <a href="tel:+963951754889" dir="ltr">0951754889</a>
              <a href="https://wa.me/963932400182" target="_blank" rel="noreferrer">WhatsApp</a>
            </div>
          </div>
        </section>

        {/* ---------- المزايا ---------- */}
        <section className="lp-wrap" id="features" aria-label="المزايا">
          <Head
            kicker="المزايا"
            line1="كل ما يحتاجه المكتب،"
            line2="في تطبيق واحد."
            desc="من أول طلب لآخر اليوم: تنظيم، حساب دقيق، وتقارير واضحة."
          />

          <div className="lp-bento">
            {BENTO.map((card, index) => {
              const cardColor = card.id === 'theme' ? themeColor : card.color
              const colorStyle =
                card.id === 'theme'
                  ? {
                      '--c': cardColor,
                      '--d': `${(index % 4) * 70}ms`,
                      borderColor: `${cardColor}66`,
                      background: `linear-gradient(165deg, ${hexToRgba(cardColor, 0.22)}, rgba(7, 14, 26, 0.72))`,
                      boxShadow: `0 0 40px -12px ${hexToRgba(cardColor, 0.55)}`,
                    }
                  : { '--c': cardColor, '--d': `${(index % 4) * 70}ms` }
              return (
                <article
                  key={card.id}
                  className={card.span === 'wide' ? 'lp-bento-card wide lp-reveal' : 'lp-bento-card lp-reveal'}
                  style={colorStyle as CSSProperties}
                  data-testid={`landing-feature-${card.id}`}
                >
                  <span className="lp-bento-icon">
                    <Icon name={card.icon} />
                  </span>
                  <h3>{card.title}</h3>
                  <p>{card.desc}</p>
                  {card.id === 'theme' ? (
                    <div className="lp-swatches" aria-hidden="true">
                      {THEME_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={themeColor === c ? 'lp-swatch is-active' : 'lp-swatch'}
                          style={{ background: c }}
                          onClick={() => setThemeColor(c)}
                          aria-label={`لون ${c}`}
                        />
                      ))}
                    </div>
                  ) : (
                    card.extra
                  )}
                </article>
              )
            })}
          </div>
        </section>

        {/* ---------- جولة في التطبيق ---------- */}
        <section className="lp-wrap lp-tour" id="tour" aria-label="جولة في التطبيق">
          <Head
            kicker="جولة في التطبيق"
            line1="شوف التطبيق"
            line2="من الداخل."
            desc="شاشات حقيقية من DeliverIT — بالعربي ومن اليمين لليسار."
          />

          <div className="lp-tour-rows">
            {TOUR.map((row, index) => (
              <article key={row.id} className={index % 2 === 1 ? 'lp-tour-row flip' : 'lp-tour-row'}>
                <div className="lp-tour-copy lp-reveal from-start">
                  <p className="lp-tour-step">0{index + 1}</p>
                  <h3>{row.title}</h3>
                  <p>{row.desc}</p>
                  <ul>
                    {row.points.map((point) => (
                      <li key={point}>
                        <span className="lp-check" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="14" height="14">
                            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="lp-tour-media lp-reveal from-end" style={{ '--d': '120ms' } as CSSProperties}>
                  <div className="lp-shot">
                    <img src={row.img} alt={row.alt} loading="lazy" width={1400} height={875} />
                  </div>                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- كيف تعمل ---------- */}
        <section className="lp-wrap" aria-label="كيف تعمل">
          <Head
            kicker="طريقة العمل"
            line1="ابدأ خلال"
            line2="أربع خطوات."
            desc="بدون تدريب طويل: افتح، سجّل، وابدأ يومك."
          />
          <ol className="lp-steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="lp-step lp-reveal" style={{ '--d': `${index * 90}ms` } as CSSProperties}>
                <span className="lp-step-num num">{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- أرقام ---------- */}
        <section className="lp-stats-band" aria-label="أرقام DeliverIT">
          <div className="lp-wrap lp-stats">
            {STATS.map((stat, index) => (
              <div key={stat.text} className="lp-stat lp-reveal" style={{ '--d': `${index * 80}ms` } as CSSProperties}>
                <CountUp to={stat.value} suffix={stat.suffix} still={stat.staticValue} />
                <span>{stat.text}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- الأقسام (معرض متحرك) ---------- */}
        <section className="lp-wrap" id="sections" aria-label="أقسام النظام">
          <Head
            kicker="أقسام النظام"
            line1="عشرات الشاشات،"
            line2="وتجربة واحدة متناسقة."
            desc="كل قسم يخدم غرضه، وكلها تكلّم بعضها: الطلب يغذّي التحصيل، والتحصيل يغذّي التقرير."
          />
          <div className="lp-gallery">
            <div className="lp-gallery-track">
              {gallery.map((item, index) => (
                <figure className="lp-shot-card" key={`${item.title}-g-${index}`} aria-hidden={index >= GALLERY.length}>
                  <div className="lp-shot">
                    <img src={item.img} alt="" width={1400} height={875} />
                  </div>
                  <figcaption>
                    <b>{item.title}</b>
                    <span>{item.desc}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- الأسئلة ---------- */}
        <section className="lp-wrap lp-faq" id="faq" aria-label="الأسئلة الشائعة">
          <Head kicker="الأسئلة الشائعة" line1="عندك سؤال؟" line2="الجواب هون." />
          <div className="lp-faq-list">
            {FAQ.map((item, index) => (
              <details key={item.q} className="lp-faq-item lp-reveal" style={{ '--d': `${index * 60}ms` } as CSSProperties}>
                <summary>
                  <span>{item.q}</span>
                  <i aria-hidden="true" />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------- الدعوة الأخيرة ---------- */}
        <section className="lp-wrap lp-cta-wrap" aria-label="ابدأ الآن">
          <div className="lp-cta lp-reveal">
            <div className="lp-cta-bg" aria-hidden="true" />
            <div className="lp-cta-glow" aria-hidden="true" />
            <img className="lp-cta-logo" src="/brand/mark.png" alt="" width={72} height={72} loading="lazy" />
            <h2>
              <span className="lp-line">
                <span>جاهز ترتّب مكتبك؟</span>
              </span>{' '}
              <span className="lp-line">
                <span className="lp-grad">ابدأ من هلق.</span>
              </span>
            </h2>
            <p>ادخل إلى حساب مكتبك وتابع طلباتك من أول لحظة.</p>
            <button type="button" className="lp-btn primary lg" onClick={goLogin} data-testid="landing-login-cta">
              <span>تسجيل الدخول</span>
              <ArrowIcon />
            </button>
          </div>
        </section>
      </main>

      <a className="lp-wa-float" href="https://wa.me/963932400182" target="_blank" rel="noreferrer" aria-label="WhatsApp">
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.66.15-.2.3-.76.97-.93 1.17-.17.2-.34.22-.64.07-.3-.15-1.26-.47-2.4-1.49-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.34.44-.51.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.66-1.59-.9-2.18-.24-.57-.48-.5-.66-.5-.17 0-.37-.02-.57-.02-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.09 3.2 5.07 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.69.25-1.28.17-1.41-.07-.12-.27-.2-.57-.35z" fill="currentColor"/><path d="M12 2a10 10 0 0 0-8.6 14.9L2 22l5.25-1.38A10 10 0 1 0 12 2z" fill="none" stroke="currentColor" strokeWidth="1.4"/></svg>
      </a>

      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-brand">
            <img src="/brand/logo.png" alt="DeliverIT" />
            <p>نظام التوصيل الذكي — إدارة مكاتب التوصيل من الطلب حتى التقارير.</p>
          </div>
          <nav className="lp-footer-links" aria-label="روابط التذييل">
            {NAV_LINKS.map((link) => (
              <a key={link.id} href={`#${link.id}`} onClick={jump(link.id)}>
                {link.label}
              </a>
            ))}
            <a href="/about">عن التطبيق</a>
            <a href="/privacy">الخصوصية والشروط</a>
          </nav>
          <div className="lp-footer-contact">
            <span>تواصل معنا</span>
            <a href="mailto:skylandsy@gmail.com" dir="ltr">skylandsy@gmail.com</a>
            <a href="tel:+963932400182" dir="ltr">0932400182</a>
            <a href="tel:+963951754889" dir="ltr">0951754889</a>
          </div>
        </div>
        <p className="lp-footer-credit">DeliverIT © 2026 — Developed &amp; designed by the Sky Land Engineering Team</p>
      </footer>

      {intro !== 'done' ? (
        <div className={intro === 'leaving' ? 'lp-intro is-leaving' : 'lp-intro'} aria-hidden="true">
          <div className="lp-intro-suck" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="lp-intro-inner">
            <img className="lp-intro-logo" src="/brand/logo.png" alt="DeliverIT" width={1429} height={357} />
            <span className="lp-intro-bar">
              <i />
            </span>
            <p className="lp-intro-tag">نظام إدارة مكاتب التوصيل</p>
          </div>
        </div>
      ) : null}

      {leaving ? (
        <div className="lp-leave" role="status" aria-live="polite">
          <img src="/brand/mark.png" alt="" width={56} height={56} />
          <span>جارٍ فتح صفحة الدخول…</span>
        </div>
      ) : null}
    </div>
  )
}
