import { currentCommissionMode, currentPolicy, operatingProgress } from './company/policy'

export type SectionId =
  | 'home'
  | 'orders'
  | 'captains'
  | 'customers'
  | 'collection'
  | 'inventory'
  | 'debts'
  | 'expenses'
  | 'activity'
  | 'reports'
  | 'settings'

export type IconName =
  | 'home'
  | 'orders'
  | 'captains'
  | 'customers'
  | 'collection'
  | 'inventory'
  | 'debts'
  | 'expenses'
  | 'activity'
  | 'reports'
  | 'settings'
  | 'close'

export type NavItem = {
  id: SectionId
  label: string
  icon: IconName
  purpose: string
  note: string
}

export const NAV: NavItem[] = [
  {
    id: 'home',
    label: 'الرئيسية',
    icon: 'home',
    purpose: 'ملخص التشغيل والتحصيل والتنبيهات وأهم أرقام اليوم.',
    note: '',
  },
  {
    id: 'orders',
    label: 'الطلبات',
    icon: 'orders',
    purpose: 'قائمة الانتظار والطلبات المسندة والمنتهية والملغاة.',
    note: 'الأقدم أولاً، مع مؤقت حي يتبدّل لونه عند 5 و7 و15 دقيقة.',
  },
  {
    id: 'captains',
    label: 'الكباتن',
    icon: 'captains',
    purpose: 'ملفات الكباتن ودفاتر الفواتير وطلباتهم وكشوف الإغلاق.',
    note: 'لكل كابتن دفتر مستقل، وحد الورق يحدده مدير الشركة.',
  },
  {
    id: 'customers',
    label: 'العملاء',
    icon: 'customers',
    purpose: 'ملفات العملاء وعناوينهم وطلباتهم وديونهم ودفعاتهم.',
    note: 'ملف العميل: الاسم، الهاتف، والعنوان.',
  },
  {
    id: 'collection',
    label: 'التحصيل',
    icon: 'collection',
    purpose: 'حصة المكتب من الكباتن، والدفعات، والذمم المستحقة.',
    note: 'حصة المكتب نسبة من الأجرة أو مبلغ ثابت عن كل طلب منتهٍ، حسب إعداد المدير.',
  },
  {
    id: 'inventory',
    label: 'جرد اليوم',
    icon: 'inventory',
    purpose: 'جرد الطلبات والكباتن والديون، ثم إغلاق يوم المكتب.',
    note: 'بعد الإغلاق تنتقل طلبات اليوم للأرشيف، والباقي يبقى ظاهراً.',
  },
  {
    id: 'debts',
    label: 'الديون',
    icon: 'debts',
    purpose: 'ديون مستحقة للمكتب وديون على المكتب، مع حالات السداد.',
    note: 'تسديد الدين يسوي رصيداً قائماً ولا يُنشئ إيراداً جديداً.',
  },
  {
    id: 'expenses',
    label: 'المصروفات',
    icon: 'expenses',
    purpose: 'المصروفات وتصنيفاتها خلال يوم العمل.',
    note: 'صافي الربح = حصة المكتب المعترف بها − المصروفات.',
  },
  {
    id: 'activity',
    label: 'النشاطات',
    icon: 'activity',
    purpose: 'سجلات شام كاش وتصريف الدولار كتفاعلات تشغيلية فقط.',
    note: 'لا تُحتسب تلقائياً كإيراد أو مصروف.',
  },
  {
    id: 'reports',
    label: 'التقارير والجرد',
    icon: 'reports',
    purpose: 'تقارير تشغيلية ومالية وفترات المقارنة والتصدير.',
    note: 'اليوم التشغيلي يتبع الساعات التي يحددها مدير الشركة.',
  },
  {
    id: 'settings',
    label: 'الإعدادات',
    icon: 'settings',
    purpose: 'اسم المكتب والعملة والعمولة والدفاتر.',
    note: 'العملة الأساسية: الليرة السورية.',
  },
]

export const SHORTCUTS = ['إغلاق اليوم', 'إضافة طلب', 'تسجيل دين', 'إغلاق حساب كابتن', 'إضافة مصروف']

export const FEATURES = [
  'قائمة انتظار حيّة تُرتّب الأقدم أولاً، ويتبدّل لونها عند 5 و7 و15 دقيقة.',
  'دفتر فواتير لكل كابتن، وإغلاق حسابه وحده حين ينهي ورديته.',
  'حصة المكتب نسبة من الأجرة أو مبلغ ثابت عن كل طلب ينفّذه الكابتن، ثم ديون ودفعات دون تكرار الإيراد.',
]

export function commissionPolicyLabel() {
  const policy = currentPolicy()
  if (currentCommissionMode() === 'fixed') {
    return `مبلغ ثابت ${money(policy.commissionFixed)} عن كل طلب ينفّذه الكابتن`
  }
  return `${policy.commissionPercent}% من أجرة التوصيل`
}

export function money(value: number) {
  const policy = currentPolicy()
  if (policy.currency === 'USD' && policy.dollarRate > 0) {
    const dollars = value / policy.dollarRate
    return `${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(dollars)} $`
  }
  return `${new Intl.NumberFormat('en-US').format(value)} ل.س`
}

export function waitLabel(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function waitTone(totalSeconds: number) {
  if (totalSeconds <= 5 * 60) {
    return { key: 'fresh' as const, label: 'حديث', hint: 'طلب حديث' }
  }
  if (totalSeconds <= 7 * 60) {
    return { key: 'mid' as const, label: 'متوسط', hint: 'انتظار متوسط' }
  }
  if (totalSeconds <= 15 * 60) {
    return { key: 'long' as const, label: 'طويل', hint: 'انتظار طويل' }
  }
  return { key: 'late' as const, label: 'متأخر', hint: 'يحتاج تدخلاً' }
}

export function damascusClock(value: number) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Damascus',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(value)
}

export type DeskFocus = {
  compose?: 'debt' | 'expense' | 'activity' | 'closeCaptain'
} | null

export function damascusHour(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Damascus',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  return Number(parts.find((part) => part.type === 'hour')?.value ?? '0')
}

export function damascusGreeting(date: Date) {
  const hour = damascusHour(date)
  if (hour < 12) return 'صباح الخير'
  if (hour < 17) return 'طاب يومك'
  return 'مساء الخير'
}

export function damascusNow(date: Date) {
  const dateLabel = new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Damascus',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
  const hour = damascusHour(date)
  const progress = operatingProgress(date.getTime())
  return { dateLabel, clock, progress, hour }
}

export function damascusYmd(value: number | Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Damascus',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value)
}

export function damascusMonth(value: number | Date) {
  return damascusYmd(value).slice(0, 7)
}

function damascusNoon(ymd: string) {
  return new Date(`${ymd}T12:00:00+03:00`)
}

export function shiftYmd(ymd: string, days: number) {
  const date = damascusNoon(ymd)
  date.setUTCDate(date.getUTCDate() + days)
  return damascusYmd(date)
}

export function damascusWeek(ymd: string) {
  const weekday = damascusNoon(ymd).getUTCDay()
  const sinceSaturday = (weekday + 1) % 7
  const start = shiftYmd(ymd, -sinceSaturday)
  return { start, end: shiftYmd(start, 6) }
}

export function damascusDayLabel(ymd: string) {
  return new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(damascusNoon(ymd))
}
