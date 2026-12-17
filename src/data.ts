export type SectionId =
  | 'home'
  | 'orders'
  | 'captains'
  | 'customers'
  | 'collection'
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
    note: 'لكل كابتن دفتر مستقل، والحد الافتراضي 150 فاتورة.',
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
    purpose: 'حصة المكتب من الكباتن، وإغلاقات اليوم، والذمم المستحقة.',
    note: 'تُحسب الحصة من أجرة التوصيل فقط، وعلى الطلبات المنتهية.',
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
    note: 'اليوم التشغيلي يبدأ عند منتصف الليل وينتهي عند منتصف الليل.',
  },
  {
    id: 'settings',
    label: 'الإعدادات',
    icon: 'settings',
    purpose: 'المستخدمون والفروع والعمولات والدفاتر والمظهر.',
    note: 'العملة الأساسية: الليرة السورية.',
  },
]

export type Stat = { label: string; value: string; detail: string }

export const STATS: Stat[] = [
  {
    label: 'طلبات اليوم',
    value: '48',
    detail: '12 انتظار · 9 انطلاق · 24 منتهية · 3 ملغاة',
  },
  {
    label: 'أجور التوصيل',
    value: '1,240,000',
    detail: 'ل.س للطلبات المنتهية اليوم',
  },
  {
    label: 'حصة المكتب',
    value: '86,800',
    detail: 'محصّل 61,000 · متبقي 25,800 ل.س',
  },
  {
    label: 'الإغلاقات',
    value: '8',
    detail: '6 مكتملة · 2 قيد المراجعة',
  },
]

export const SHORTCUTS = ['إضافة طلب', 'تسجيل دين', 'إغلاق حساب كابتن', 'إضافة مصروف']

export type QueueSeed = {
  id: string
  from: string
  to: string
  fee: number
  elapsed: number
}

export const QUEUE_SEED: QueueSeed[] = [
  { id: '1038', from: 'المزة', to: 'كفرسوسة', fee: 15000, elapsed: 16 * 60 + 40 },
  { id: '1041', from: 'باب توما', to: 'الشعلان', fee: 9500, elapsed: 8 * 60 + 15 },
  { id: '1042', from: 'حي المالكي', to: 'أبو رمانة', fee: 12000, elapsed: 6 * 60 + 42 },
  { id: '1044', from: 'الصالحية', to: 'ركن الدين', fee: 8000, elapsed: 2 * 60 + 18 },
]

export type Alert = { title: string; body: string }

export const ALERTS: Alert[] = [
  {
    title: 'دفتر ممتلئ',
    body: 'وصل أحد الكباتن إلى 150 ورقة. الإسناد إليه متوقف حتى فتح دفتر جديد.',
  },
  {
    title: 'إغلاق ناقص',
    body: 'كشف قيد المراجعة بمتبقٍ 4,200 ل.س. يُنشأ دين للمكتب عند الاعتماد.',
  },
  {
    title: 'طلب متأخر',
    body: 'طلب تجاوز 15 دقيقة وما زال بالانتظار. يحتاج قرار المشرف.',
  },
]

export const FEATURES = [
  'قائمة انتظار حيّة تُرتّب الأقدم أولاً، ويتبدّل لونها عند 5 و7 و15 دقيقة.',
  'دفتر فواتير لكل كابتن، وإغلاق حسابه وحده حين ينهي ورديته.',
  'حصة المكتب من أجرة التوصيل فقط، ثم ديون ودفعات دون تكرار الإيراد.',
]

export function money(value: number) {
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
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Damascus',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0')
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0')
  const progress = Math.min(100, Math.round(((hour * 60 + minute) / (24 * 60)) * 100))
  return { dateLabel, clock, progress }
}
