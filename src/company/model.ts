import type { CommissionMode, CurrencyCode, DailyClosePolicy } from './policy'
import { clockOk, shiftName } from './shifts'

export type SessionRole = 'manager' | 'supervisor'

export type SubscriptionStatus = 'active' | 'expired' | 'suspended'

export type SupervisorAccount = {
  id: string
  name: string
  phone: string
  active: boolean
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
  name: string
  office: string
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
}

export function createCompanySeed(now = Date.now()): CompanyAccount {
  const day = 24 * 60 * 60 * 1000
  return {
    version: 2,
    name: 'شركة النموذج',
    office: 'مكتب طرطوس',
    settings: { ...DEFAULT_SETTINGS },
    subscription: {
      plan: 'باقة المكتب الواحد',
      status: 'active',
      startedAt: now - 20 * day,
      endsAt: now + 40 * day,
    },
    supervisors: [
      { id: 'desk-1', name: 'مشرف المكتب', phone: '0933500001', active: true },
      { id: 'desk-2', name: 'مشرف المساء', phone: '0933500002', active: true },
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
      },
    },
  }
}

export function tryAddSupervisor(company: CompanyAccount, draft: { name: string; phone: string }, now: number): CompanyResult {
  const name = clean(draft.name)
  const phone = clean(draft.phone).replace(/\s/g, '')
  if (name.length < 2) return { ok: false, error: 'اكتب اسم المشرف.' }
  if (!phoneOk(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (company.supervisors.some((item) => item.phone === phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لمشرف آخر.' }
  }
  return {
    ok: true,
    message: `أُضيف المشرف ${name}.`,
    company: {
      ...company,
      supervisors: [...company.supervisors, { id: `desk-${now}`, name, phone, active: true }],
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
