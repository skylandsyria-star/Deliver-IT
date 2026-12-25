export type CurrencyCode = 'SYP' | 'USD'
export type DailyClosePolicy = 'carry' | 'block'
export type CommissionMode = 'percent' | 'fixed'

export type Policy = {
  currency: CurrencyCode
  commissionPercent: number
  commissionMode: CommissionMode
  commissionFixed: number
  dollarRate: number
  bookLimit: number
  dayStart: string
  dayEnd: string
  dailyClosePolicy: DailyClosePolicy
}

const DEFAULT_POLICY: Policy = {
  currency: 'SYP',
  commissionPercent: 7,
  commissionMode: 'percent',
  commissionFixed: 1000,
  dollarRate: 15000,
  bookLimit: 150,
  dayStart: '00:00',
  dayEnd: '00:00',
  dailyClosePolicy: 'carry',
}

let policy: Policy = { ...DEFAULT_POLICY }

export function applyPolicy(next: Policy) {
  policy = {
    currency: next.currency === 'USD' ? 'USD' : 'SYP',
    commissionPercent: next.commissionPercent,
    commissionMode: next.commissionMode === 'fixed' ? 'fixed' : 'percent',
    commissionFixed: Number(next.commissionFixed) > 0 ? Math.round(Number(next.commissionFixed)) : DEFAULT_POLICY.commissionFixed,
    dollarRate: next.dollarRate,
    bookLimit: next.bookLimit,
    dayStart: next.dayStart,
    dayEnd: next.dayEnd,
    dailyClosePolicy: next.dailyClosePolicy === 'block' ? 'block' : 'carry',
  }
}

export function currentPolicy() {
  return policy
}

export function currentCommission() {
  return policy.commissionPercent
}

export function currentCommissionMode(): CommissionMode {
  return policy.commissionMode === 'fixed' ? 'fixed' : 'percent'
}

export function currentCommissionFixed() {
  return policy.commissionFixed
}

export function currentBookLimit() {
  return policy.bookLimit
}

export function currentDailyClosePolicy() {
  return policy.dailyClosePolicy
}

export function dailyClosePolicyLabel(policyValue: DailyClosePolicy = policy.dailyClosePolicy) {
  return policyValue === 'block' ? 'منع الإغلاق إذا بقي مبلغ على أي كابتن' : 'ترحيل الباقي كدين للدورة التالية'
}

export function currencyLabel(currency: CurrencyCode = policy.currency) {
  return currency === 'USD' ? 'دولار أمريكي' : 'ليرة سورية'
}

function minutesOf(value: string) {
  const [hour, minute] = value.split(':').map(Number)
  return (hour || 0) * 60 + (minute || 0)
}

function damascusParts(value: number) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Damascus',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value)
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'
  return {
    ymd: `${read('year')}-${read('month')}-${read('day')}`,
    minutes: Number(read('hour')) * 60 + Number(read('minute')),
  }
}

function shiftYmd(ymd: string, days: number) {
  const date = new Date(`${ymd}T12:00:00+03:00`)
  date.setUTCDate(date.getUTCDate() + days)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Damascus',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function atDamascus(ymd: string, hhmm: string) {
  return Date.parse(`${ymd}T${hhmm}:00+03:00`)
}

export function operatingWindowForDate(ymd: string) {
  const startMin = minutesOf(policy.dayStart)
  const endMin = minutesOf(policy.dayEnd)
  const start = atDamascus(ymd, policy.dayStart)
  if (startMin === endMin) return { start, end: start + 24 * 60 * 60 * 1000 }
  if (startMin < endMin) return { start, end: atDamascus(ymd, policy.dayEnd) }
  return { start, end: atDamascus(shiftYmd(ymd, 1), policy.dayEnd) }
}

export function operatingWindow(now: number) {
  const startMin = minutesOf(policy.dayStart)
  const endMin = minutesOf(policy.dayEnd)
  const current = damascusParts(now)
  const today = current.ymd

  if (startMin === endMin) {
    const startYmd = current.minutes >= startMin ? today : shiftYmd(today, -1)
    return operatingWindowForDate(startYmd)
  }

  if (startMin < endMin) {
    if (current.minutes < startMin) return operatingWindowForDate(shiftYmd(today, -1))
    return operatingWindowForDate(today)
  }

  if (current.minutes >= startMin) return operatingWindowForDate(today)
  return operatingWindowForDate(shiftYmd(today, -1))
}

export function operatingDayYmd(now: number) {
  return damascusParts(operatingWindow(now).start).ymd
}

export function inOperatingDay(value: number, now: number) {
  const window = operatingWindow(now)
  return value >= window.start && value < window.end
}

export function inOperatingDayOn(value: number, ymd: string) {
  const window = operatingWindowForDate(ymd)
  return value >= window.start && value < window.end
}

export function operatingProgress(now: number) {
  const window = operatingWindow(now)
  const span = Math.max(1, window.end - window.start)
  return Math.min(100, Math.max(0, Math.round(((now - window.start) / span) * 100)))
}

export function operatingDayLabel() {
  if (policy.dayStart === policy.dayEnd) {
    return `من ${policy.dayStart} حتى ${policy.dayEnd} اليوم التالي، توقيت دمشق`
  }
  if (minutesOf(policy.dayStart) > minutesOf(policy.dayEnd)) {
    return `من ${policy.dayStart} حتى ${policy.dayEnd} اليوم التالي، توقيت دمشق`
  }
  return `من ${policy.dayStart} حتى ${policy.dayEnd}، توقيت دمشق`
}

export function operatingOpenLabel() {
  if (policy.dayStart === '00:00' && policy.dayEnd === '00:00') {
    return 'اليوم التشغيلي مفتوح حتى منتصف الليل'
  }
  if (policy.dayStart === policy.dayEnd || minutesOf(policy.dayStart) > minutesOf(policy.dayEnd)) {
    return `اليوم التشغيلي من ${policy.dayStart} حتى ${policy.dayEnd} اليوم التالي`
  }
  return `اليوم التشغيلي من ${policy.dayStart} حتى ${policy.dayEnd}`
}
