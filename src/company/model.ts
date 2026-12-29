import type { CommissionMode, CurrencyCode, DailyClosePolicy } from './policy'
import { clockOk, shiftName } from './shifts'

export type SessionRole = 'manager' | 'supervisor'

export type SubscriptionStatus = 'active' | 'expired' | 'suspended'

export type SupervisorAccount = {
  id: string
  name: string
  phone: string
  username: string
  active: boolean
}

export type ManagerAccount = {
  name: string
  username: string
}

export type CompanySettings = {
  currency: CurrencyCode
  commissionPercent: number
  commissionMode: CommissionMode
  commissionFixed: number
  dollarRate: number
  bookLimit: number
  dayStart: string
  dayEnd: string
  dailyClosePolicy: DailyClosePolicy
  city: string
  latitude: number
  longitude: number
  accentColor: string
}

export type AccentColor = {
  id: string
  label: string
  hex: string
  rgb: string
  ink: string
}

export const ACCENT_COLORS: AccentColor[] = [
  { id: 'red', label: 'أحمر', hex: '#ef4444', rgb: '239, 68, 68', ink: '#ffffff' },
  { id: 'orange', label: 'برتقالي', hex: '#f97316', rgb: '249, 115, 22', ink: '#ffffff' },
  { id: 'yellow', label: 'أصفر', hex: '#f5b942', rgb: '245, 185, 66', ink: '#1a1306' },
  { id: 'green', label: 'أخضر', hex: '#22c55e', rgb: '34, 197, 94', ink: '#ffffff' },
  { id: 'blue', label: 'أزرق', hex: '#3b82f6', rgb: '59, 130, 246', ink: '#ffffff' },
  { id: 'indigo', label: 'نيلي', hex: '#6366f1', rgb: '99, 102, 241', ink: '#ffffff' },
  { id: 'violet', label: 'بنفسجي', hex: '#a855f7', rgb: '168, 85, 247', ink: '#ffffff' },
]

export function accentTokens(hex: string): AccentColor {
  const found = ACCENT_COLORS.find((color) => color.hex.toLowerCase() === String(hex).trim().toLowerCase())
  return found ?? ACCENT_COLORS.find((color) => color.id === 'yellow')!
}

export type CompanySettingsDraft = {
  name: string
  office: string
  currency: CurrencyCode
  commissionMode: CommissionMode
  commissionPercent: string
  commissionFixed: string
  dollarRate: string
  bookLimit: string
  dayStart: string
  dayEnd: string
  dailyClosePolicy: DailyClosePolicy
  city: string
  latitude: string
  longitude: string
}

export type CompanyAccount = {
  version: 2
  companyId: string
  name: string
  office: string
  manager: ManagerAccount
  settings: CompanySettings
  subscription: {
    plan: string
    status: SubscriptionStatus
    startedAt: number
    endsAt: number
  }
  supervisors: SupervisorAccount[]
  shifts: ShiftSlot[]
}

export type ShiftSlot = {
  id: string
  start: string
  end: string
  label: string
  createdAt: number
}

export type ShiftDraft = {
  start: string
  end: string
}

export type CompanyResult = { ok: true; company: CompanyAccount; message: string } | { ok: false; error: string }

export const SESSION_KEY = 'deliverit.session.v1'
export const COMPANY_KEY = 'deliverit.company.v1'

export const DEFAULT_SETTINGS: CompanySettings = {
  currency: 'SYP',
  commissionPercent: 7,
  commissionMode: 'percent',
  commissionFixed: 1000,
  dollarRate: 15000,
  bookLimit: 150,
  dayStart: '00:00',
  dayEnd: '00:00',
  dailyClosePolicy: 'carry',
  city: 'طرطوس',
  latitude: 34.889,
  longitude: 35.886,
  accentColor: '#f5b942',
}

export function createCompanySeed(now = Date.now()): CompanyAccount {
  const day = 24 * 60 * 60 * 1000
  return {
    version: 2,
    companyId: 'TARTOUS',
    name: 'شركة النموذج',
    office: 'مكتب طرطوس',
    manager: { name: 'مدير الشركة', username: 'manager' },
    settings: { ...DEFAULT_SETTINGS },
    subscription: {
      plan: 'باقة المكتب الواحد',
      status: 'active',
      startedAt: now - 20 * day,
      endsAt: now + 40 * day,
    },
    supervisors: [
      { id: 'desk-1', name: 'مشرف المكتب', phone: '0933500001', username: 'supervisor1', active: true },
      { id: 'desk-2', name: 'مشرف المساء', phone: '0933500002', username: 'supervisor2', active: true },
    ],
    shifts: [],
  }
}

export function officeLabel(company: CompanyAccount) {
  return `${company.name} · ${company.office}`
}

export function subscriptionLabel(status: SubscriptionStatus) {
  if (status === 'active') return 'نشط'
  if (status === 'expired') return 'منتهٍ'
  return 'موقوف'
}

export function remainingDays(endsAt: number, now: number) {
  return Math.max(0, Math.ceil((endsAt - now) / (24 * 60 * 60 * 1000)))
}

function clean(value: string) {
  return value.trim()
}

function clockValue(value: string) {
  const match = clean(value).match(/^(\d{2}):(\d{2})/)
  if (!match) return ''
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return ''
  return `${match[1]}:${match[2]}`
}

function phoneOk(phone: string) {
  return /^09\d{8}$/.test(phone)
}

export function tryUpdateCompany(company: CompanyAccount, draft: CompanySettingsDraft): CompanyResult {
  const name = clean(draft.name)
  const office = clean(draft.office)
  const commissionMode: CommissionMode = draft.commissionMode === 'fixed' ? 'fixed' : 'percent'
  const commissionPercent = Number(clean(draft.commissionPercent).replace(/[^\d.]/g, ''))
  const commissionFixed = Number(clean(draft.commissionFixed).replace(/[^\d]/g, ''))
  const dollarRate = Number(clean(draft.dollarRate).replace(/[^\d]/g, ''))
  const bookLimit = Number(clean(draft.bookLimit).replace(/[^\d]/g, ''))
  const dayStart = clockValue(draft.dayStart)
  const dayEnd = clockValue(draft.dayEnd)
  if (name.length < 2) return { ok: false, error: 'اكتب اسم الشركة.' }
  if (office.length < 2) return { ok: false, error: 'اكتب اسم المكتب.' }
  if (!Number.isFinite(commissionPercent) || commissionPercent <= 0 || commissionPercent > 100) {
    return { ok: false, error: 'نسبة العمولة رقم بين 1 و 100.' }
  }
  if (!Number.isInteger(commissionFixed) || commissionFixed <= 0) {
    return { ok: false, error: 'المبلغ الثابت مبلغ صحيح أكبر من صفر بالليرة.' }
  }
  if (!Number.isInteger(dollarRate) || dollarRate <= 0) {
    return { ok: false, error: 'سعر صرف الدولار مبلغ صحيح أكبر من صفر.' }
  }
  if (!Number.isInteger(bookLimit) || bookLimit < 1) {
    return { ok: false, error: 'حد الدفتر رقم صحيح أكبر من صفر.' }
  }
  if (!/^\d{2}:\d{2}$/.test(dayStart) || !/^\d{2}:\d{2}$/.test(dayEnd)) {
    return { ok: false, error: 'حدّد ساعة بداية اليوم التشغيلي وساعة نهايته.' }
  }
  const latitude = Number(clean(draft.latitude))
  const longitude = Number(clean(draft.longitude))
  const city = clean(draft.city) || 'موقع مخصص'
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, error: 'خط العرض رقم بين -90 و 90.' }
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, error: 'خط الطول رقم بين -180 و 180.' }
  }
  const dailyClosePolicy = draft.dailyClosePolicy === 'block' ? 'block' : 'carry'
  return {
    ok: true,
    message:
      commissionMode === 'fixed'
        ? 'حُفظت إعدادات الشركة. حصة المكتب مبلغ ثابت عن كل طلب منتهٍ، وتسري فوراً على الطلبات السابقة واللاحقة.'
        : 'حُفظت إعدادات الشركة. حصة المكتب نسبة من أجرة التوصيل، وتسري فوراً على الطلبات السابقة واللاحقة.',
    company: {
      ...company,
      name,
      office,
      settings: {
        currency: draft.currency === 'USD' ? 'USD' : 'SYP',
        commissionPercent,
        commissionMode,
        commissionFixed,
        dollarRate,
        bookLimit,
        dayStart,
        dayEnd,
        dailyClosePolicy,
        city,
        latitude,
        longitude,
        accentColor: company.settings.accentColor,
      },
    },
  }
}

export function tryAddSupervisor(
  company: CompanyAccount,
  draft: { name: string; phone: string; username: string; password: string },
  now: number,
): CompanyResult {
  const name = clean(draft.name)
  const phone = clean(draft.phone).replace(/\s/g, '')
  const username = clean(draft.username)
  const password = draft.password
  if (name.length < 2) return { ok: false, error: 'اكتب اسم المشرف.' }
  if (!phoneOk(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (company.supervisors.some((item) => item.phone === phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لمشرف آخر.' }
  }
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
    return { ok: false, error: 'اسم المستخدم 3 أحرف على الأقل: أحرف إنكليزية وأرقام ونقطة أو شرطة.' }
  }
  if (password.length < 6) return { ok: false, error: 'كلمة المرور 6 أحرف على الأقل.' }
  const taken =
    company.manager.username.toLowerCase() === username.toLowerCase() ||
    company.supervisors.some((item) => item.username.toLowerCase() === username.toLowerCase())
  if (taken) return { ok: false, error: 'اسم المستخدم محجوز. اختر اسماً آخر.' }
  return {
    ok: true,
    message: `أُضيف المشرف ${name}. اسم الدخول: ${username}، ومعرف الشركة: ${company.companyId}.`,
    company: {
      ...company,
      supervisors: [...company.supervisors, { id: `desk-${now}`, name, phone, username, active: true }],
    },
  }
}

export function tryAddShift(company: CompanyAccount, draft: ShiftDraft, now: number): CompanyResult {
  const start = clean(draft.start)
  const end = clean(draft.end)
  if (!clockOk(start) || !clockOk(end)) {
    return { ok: false, error: 'حدّد وقت البداية ووقت النهاية.' }
  }
  if (start === end) {
    return { ok: false, error: 'وقت البداية ووقت النهاية متساويان. اختر وقتين مختلفين.' }
  }
  const label = shiftName(start, end)
  if (!label) return { ok: false, error: 'حدّد وقت البداية ووقت النهاية.' }
  const shifts = company.shifts ?? []
  if (shifts.some((slot) => slot.label === label)) {
    return { ok: false, error: 'هذه الفترة موجودة أصلاً بنفس الاسم.' }
  }
  return {
    ok: true,
    message: `أُضيفت الفترة «${label}». صارت متاحة لكل الكباتن.`,
    company: {
      ...company,
      shifts: [...shifts, { id: `shift-${now}`, start, end, label, createdAt: now }],
    },
  }
}

export function trySetSupervisorActive(company: CompanyAccount, id: string, active: boolean): CompanyResult {
  const supervisor = company.supervisors.find((item) => item.id === id)
  if (!supervisor) return { ok: false, error: 'المشرف غير موجود.' }
  if (supervisor.active === active) {
    return { ok: false, error: active ? 'المشرف نشط أصلاً.' : 'المشرف موقوف أصلاً.' }
  }
  if (!active && company.supervisors.filter((item) => item.active).length <= 1) {
    return { ok: false, error: 'يجب أن يبقى مشرف نشط واحد على الأقل.' }
  }
  return {
    ok: true,
    message: active ? `أُعيد تفعيل ${supervisor.name}.` : `أُوقف ${supervisor.name}.`,
    company: {
      ...company,
      supervisors: company.supervisors.map((item) => (item.id === id ? { ...item, active } : item)),
    },
  }
}

export function tryDeleteSupervisor(company: CompanyAccount, id: string): CompanyResult {
  const supervisor = company.supervisors.find((item) => item.id === id)
  if (!supervisor) return { ok: false, error: 'المشرف غير موجود.' }
  if (company.supervisors.length <= 1) return { ok: false, error: 'لا يمكن حذف آخر مشرف في المكتب.' }
  return {
    ok: true,
    message: `حُذف المشرف ${supervisor.name}.`,
    company: { ...company, supervisors: company.supervisors.filter((item) => item.id !== id) },
  }
}

export function tryUpdateManager(
  company: CompanyAccount,
  draft: { name: string; username: string; password: string },
): CompanyResult {
  const name = clean(draft.name)
  const username = clean(draft.username)
  const password = draft.password
  if (name.length < 2) return { ok: false, error: 'اكتب اسم المدير.' }
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
    return { ok: false, error: 'اسم المستخدم 3 أحرف على الأقل: أحرف إنكليزية وأرقام ونقطة أو شرطة.' }
  }
  const taken = company.supervisors.some((item) => item.username.toLowerCase() === username.toLowerCase())
  if (taken) return { ok: false, error: 'اسم المستخدم محجوز لمشرف. اختر اسماً آخر.' }
  if (password.trim() && password.length < 6) return { ok: false, error: 'كلمة المرور 6 أحرف على الأقل.' }
  return {
    ok: true,
    message: `حُدّث حساب المدير ${name}.`,
    company: {
      ...company,
      manager: { name, username },
    },
  }
}

export function tryUpdateAccentColor(company: CompanyAccount, color: string): CompanyResult {
  const tokens = accentTokens(color)
  if (!tokens) return { ok: false, error: 'لون غير مدعوم.' }
  return {
    ok: true,
    message: `حُدّث لون الواجهة إلى ${tokens.label}.`,
    company: {
      ...company,
      settings: { ...company.settings, accentColor: tokens.hex },
    },
  }
}

export function tryUpdateSupervisor(
  company: CompanyAccount,
  id: string,
  draft: { name: string; phone: string; username: string; password: string },
): CompanyResult {
  const supervisor = company.supervisors.find((item) => item.id === id)
  if (!supervisor) return { ok: false, error: 'المشرف غير موجود.' }
  const name = clean(draft.name)
  const phone = clean(draft.phone).replace(/\s/g, '')
  const username = clean(draft.username)
  const password = draft.password
  if (name.length < 2) return { ok: false, error: 'اكتب اسم المشرف.' }
  if (!phoneOk(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (company.supervisors.some((item) => item.id !== id && item.phone === phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لمشرف آخر.' }
  }
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
    return { ok: false, error: 'اسم المستخدم 3 أحرف على الأقل: أحرف إنكليزية وأرقام ونقطة أو شرطة.' }
  }
  const taken =
    company.manager.username.toLowerCase() === username.toLowerCase() ||
    company.supervisors.some((item) => item.id !== id && item.username.toLowerCase() === username.toLowerCase())
  if (taken) return { ok: false, error: 'اسم المستخدم محجوز. اختر اسماً آخر.' }
  if (password.trim() && password.length < 6) return { ok: false, error: 'كلمة المرور 6 أحرف على الأقل.' }
  return {
    ok: true,
    message: `حُدّث المشرف ${name}.`,
    company: {
      ...company,
      supervisors: company.supervisors.map((item) =>
        item.id === id ? { ...item, name, phone, username } : item,
      ),
    },
  }
}
