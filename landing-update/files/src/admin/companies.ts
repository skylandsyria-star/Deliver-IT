import { createCompanySeed, type CompanyAccount, type SessionRole } from '../company/model'
import { createEmptyState, createSeed } from '../orders/seed'

// بنية التخزين:
// - deliverit.companies.v1: سجل الشركات (ما يديره صاحب التطبيق).
// - deliverit.db.<COMPANY_ID>.company: بيانات الشركة وحساباتها.
// - deliverit.db.<COMPANY_ID>.orders: بيانات مكتب الشركة (الطلبات والكباتن...).
// معرّف الشركة يختار قاعدة البيانات المناسبة.

export const REGISTRY_KEY = 'deliverit.companies.v1'
export const SESSION_KEY = 'deliverit.session.v1'
export const LEGACY_COMPANY_KEY = 'deliverit.company.v1'
export const LEGACY_ORDERS_KEY = 'deliverit.orders.v1'

export function companyDbKey(companyId: string, part: 'company' | 'orders') {
  return `deliverit.db.${companyId}.${part}`
}

export type AccountStatus = 'active' | 'hold' | 'stopped'
export type PlanId = 'month1' | 'month3' | 'month6' | 'month9' | 'year1'
export type PlanConfig = { id: PlanId; label: string; days: number; price: number }

export const PLANS: { id: PlanId; label: string; note: string; days: number }[] = [
  { id: 'month1', label: 'اشتراك شهر واحد', note: '30 يوماً', days: 30 },
  { id: 'month3', label: 'اشتراك 3 أشهر', note: '90 يوماً', days: 90 },
  { id: 'month6', label: 'اشتراك 6 أشهر', note: '180 يوماً', days: 180 },
  { id: 'month9', label: 'اشتراك 9 أشهر', note: '270 يوماً', days: 270 },
  { id: 'year1', label: 'اشتراك سنوي', note: '365 يوماً', days: 365 },
]

export function planDays(planId: PlanId | string, plans?: PlanConfig[]) {
  const fromPlans = plans?.find((plan) => plan.id === planId)?.days
  if (fromPlans) return fromPlans
  return PLANS.find((plan) => plan.id === planId)?.days ?? 30
}

export function planLabel(planId: PlanId | string, plans?: PlanConfig[]) {
  const fromPlans = plans?.find((plan) => plan.id === planId)?.label
  if (fromPlans) return fromPlans
  return PLANS.find((plan) => plan.id === planId)?.label ?? 'باقة غير معروفة'
}

export type CompanyRecord = {
  companyId: string
  name: string
  managerUsername: string
  planId: PlanId
  active: boolean
  paid: boolean
  from: string
  to: string
  accountStatus: AccountStatus
  createdAt: number
  updatedAt: number
  haltedAt: number | null
  paidAt: number | null
}

export type Registry = { version: 1; companies: CompanyRecord[] }

export type CompanyDraft = {
  name: string
  prefix: string
  companyId?: string
  managerUsername: string
  managerPassword: string
  planId: PlanId | ''
  from: string
  to: string
  active: boolean
  paid: boolean
}

export type DraftErrors = Partial<Record<keyof CompanyDraft | 'companyId', string>>

export type RegistryResult = { ok: true; registry: Registry; message: string } | { ok: false; error: string }

export type CreateResult =
  | { ok: true; registry: Registry; record: CompanyRecord; managerPassword: string; message: string }
  | { ok: false; error: string; errors?: DraftErrors }

export type SubscriptionState = 'active' | 'inactive' | 'pending' | 'expired'

const DAY = 24 * 60 * 60 * 1000

export function pad2(value: number) {
  return String(value).padStart(2, '0')
}

export function todayYmd(now = Date.now()) {
  const date = new Date(now)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function isYmd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function addDaysYmd(ymd: string, days: number) {
  if (!isYmd(ymd)) return ymd
  const [year, month, day] = ymd.split('-').map(Number)
  const date = new Date(year, month - 1, day + days)
  return todayYmd(date.getTime())
}

export function ymdToTime(ymd: string, endOfDay: boolean) {
  if (!isYmd(ymd)) return 0
  const [year, month, day] = ymd.split('-').map(Number)
  return endOfDay ? new Date(year, month - 1, day, 23, 59, 59, 999).getTime() : new Date(year, month - 1, day).getTime()
}

export function formatYmd(ymd: string) {
  if (!isYmd(ymd)) return '—'
  const [year, month, day] = ymd.split('-')
  return `${day}/${month}/${year}`
}

export function formatYmdLong(ymd: string) {
  if (!isYmd(ymd)) return '—'
  return new Intl.DateTimeFormat('ar-SY', { day: 'numeric', month: 'long', year: 'numeric' }).format(ymdToTime(ymd, false))
}


export function isPlanId(value: string): value is PlanId {
  return PLANS.some((plan) => plan.id === value)
}

export function normalizePrefix(value: string) {
  return value.trim().toUpperCase()
}

export function validatePrefix(rawPrefix: string): string | null {
  const prefix = normalizePrefix(rawPrefix)
  if (!prefix) return 'اكتب أول ثلاثة أحرف من معرف الشركة.'
  if (!/^[A-Z]{3}$/.test(prefix)) return 'معرف الشركة يبدأ بثلاثة أحرف إنكليزية فقط (A-Z).'
  return null
}

export function tryGenerateCompanyId(
  rawPrefix: string,
  existingIds: string[],
  random: () => number = Math.random,
): { ok: true; id: string } | { ok: false; error: string } {
  const prefixError = validatePrefix(rawPrefix)
  if (prefixError) return { ok: false, error: prefixError }
  const prefix = normalizePrefix(rawPrefix)
  const taken = new Set(existingIds.map((id) => id.toUpperCase()))
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const value = Math.floor(random() * 10000)
    const digits = String(Math.min(9999, Math.max(0, value))).padStart(4, '0')
    const id = `${prefix}${digits}`
    if (!taken.has(id)) return { ok: true, id }
  }
  return { ok: false, error: 'تعذر توليد معرف فريد. حاول مرة أخرى أو غيّر البادئة.' }
}

export function subscriptionState(record: Pick<CompanyRecord, 'active' | 'from' | 'to'>, now = Date.now()): SubscriptionState {
  if (!record.active) return 'inactive'
  const today = todayYmd(now)
  if (today < record.from) return 'pending'
  if (today > record.to) return 'expired'
  return 'active'
}

export function subscriptionStateLabel(state: SubscriptionState) {
  if (state === 'active') return 'الاشتراك ساري'
  if (state === 'pending') return 'لم يبدأ الاشتراك'
  if (state === 'expired') return 'انتهى الاشتراك'
  return 'الاشتراك غير مفعّل'
}

export function daysLeft(record: Pick<CompanyRecord, 'from' | 'to'>, now = Date.now()) {
  const diff = ymdToTime(record.to, true) - now
  return Math.max(0, Math.ceil(diff / DAY))
}

export function accountStatusLabel(status: AccountStatus) {
  if (status === 'active') return 'نشط'
  if (status === 'hold') return 'تعليق مؤقت'
  return 'موقوف'
}

export function loginBlockReason(record: Pick<CompanyRecord, 'accountStatus' | 'active' | 'from' | 'to'>, now = Date.now()) {
  if (record.accountStatus === 'hold') return 'حساب هذه الشركة معلّق مؤقتاً. راجع مدير التطبيق.'
  if (record.accountStatus === 'stopped') return 'حساب هذه الشركة موقوف. راجع مدير التطبيق.'
  const state = subscriptionState(record, now)
  if (state === 'inactive') return 'اشتراك هذه الشركة غير مفعّل. راجع مدير التطبيق.'
  if (state === 'pending') return 'اشتراك هذه الشركة لم يبدأ بعد. راجع مدير التطبيق.'
  if (state === 'expired') return 'انتهى اشتراك هذه الشركة. راجع مدير التطبيق.'
  return null
}

export function validateCompanyDraft(draft: CompanyDraft, mode: 'create' | 'edit'): DraftErrors {
  const errors: DraftErrors = {}
  const name = draft.name.trim()
  const username = draft.managerUsername.trim()
  if (name.length < 2) errors.name = 'اكتب اسم الشركة (حرفان على الأقل).'
  if (mode === 'create') {
    const prefixError = validatePrefix(draft.prefix)
    if (prefixError) errors.prefix = prefixError
  }
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
    errors.managerUsername = 'اسم مستخدم المدير 3–30 محرفاً: أحرف إنكليزية وأرقام ونقطة أو شرطة.'
  }
  if (mode === 'create') {
    if (draft.managerPassword.length < 6) errors.managerPassword = 'كلمة المرور 6 أحرف على الأقل.'
  } else if (draft.managerPassword && draft.managerPassword.length < 6) {
    errors.managerPassword = 'كلمة المرور الجديدة 6 أحرف على الأقل، أو اتركها فارغة.'
  }
  if (!draft.planId || !isPlanId(draft.planId)) errors.planId = 'اختر خطة الاشتراك.'
  if (!isYmd(draft.from)) errors.from = 'اختر تاريخ بداية الاشتراك.'
  if (!isYmd(draft.to)) errors.to = 'اختر تاريخ نهاية الاشتراك.'
  if (isYmd(draft.from) && isYmd(draft.to) && draft.to < draft.from) {
    errors.to = 'تاريخ النهاية يجب أن يكون في تاريخ البداية أو بعده.'
  }
  return errors
}

export function firstDraftError(errors: DraftErrors): string {
  const order: (keyof DraftErrors)[] = [
    'name',
    'prefix',
    'companyId',
    'managerUsername',
    'managerPassword',
    'planId',
    'from',
    'to',
  ]
  for (const key of order) {
    if (errors[key]) return errors[key] as string
  }
  return ''
}

export function tryCreateCompany(
  registry: Registry,
  draft: CompanyDraft,
  now: number,
  random: () => number = Math.random,
): CreateResult {
  const errors = validateCompanyDraft(draft, 'create')
  if (!errors.prefix) {
    const prefix = normalizePrefix(draft.prefix)
    const existing = registry.companies.map((item) => item.companyId.toUpperCase())
    let companyId = ''
    if (draft.companyId && draft.companyId.trim()) {
      // نستخدم المعرف المعروض في النموذج حتى يطابق ما رآه المستخدم.
      const wanted = draft.companyId.trim().toUpperCase()
      if (!new RegExp(`^${prefix}\\d{4}$`).test(wanted)) {
        errors.companyId = 'معرف الشركة يجب أن يتكون من البادئة و أربعة أرقام.'
      } else if (existing.includes(wanted)) {
        errors.companyId = 'هذا المعرف مستخدم. ولّد أرقاماً جديدة.'
      } else {
        companyId = wanted
      }
    } else {
      const idResult = tryGenerateCompanyId(draft.prefix, existing, random)
      if (!idResult.ok) {
        errors.companyId = idResult.error
        return { ok: false, error: idResult.error, errors }
      }
      companyId = idResult.id
    }
    const generatedError = firstDraftError(errors)
    if (generatedError) return { ok: false, error: generatedError, errors }
    const record: CompanyRecord = {
      companyId,
      name: draft.name.trim(),
      managerUsername: draft.managerUsername.trim(),
      planId: draft.planId as PlanId,
      active: draft.active,
      paid: draft.paid,
      from: draft.from,
      to: draft.to,
      accountStatus: 'active',
      createdAt: now,
      updatedAt: now,
      haltedAt: null,
      paidAt: draft.paid ? now : null,
    }
    return {
      ok: true,
      registry: { ...registry, companies: [record, ...registry.companies] },
      record,
      managerPassword: draft.managerPassword,
      message: `أُنشئت الشركة ${record.name} بمعرف ${record.companyId}. لها قاعدة بيانات مستقلة.`,
    }
  }
  const error = firstDraftError(errors)
  return { ok: false, error, errors }
}

export function tryUpdateCompanyRecord(
  registry: Registry,
  companyId: string,
  draft: CompanyDraft,
  now: number,
): RegistryResult {
  const errors = validateCompanyDraft(draft, 'edit')
  const record = registry.companies.find((item) => item.companyId === companyId)
  if (!record) return { ok: false, error: 'الشركة غير موجودة.' }
  const error = firstDraftError(errors)
  if (error) return { ok: false, error }
  const username = draft.managerUsername.trim()
  // اسم المستخدم يمكن أن يتكرر بين الشركات: كل شركة لها قاعدة بيانات مستقلة ويُدخل بمعرفها.
  const updated: CompanyRecord = {
    ...record,
    name: draft.name.trim(),
    managerUsername: username,
    planId: draft.planId as PlanId,
    active: draft.active,
    paid: draft.paid,
    from: draft.from,
    to: draft.to,
    updatedAt: now,
    paidAt: draft.paid ? (record.paid ? record.paidAt ?? now : now) : null,
  }
  return {
    ok: true,
    registry: {
      ...registry,
      companies: registry.companies.map((item) => (item.companyId === companyId ? updated : item)),
    },
    message: `حُفظت بيانات الشركة ${updated.name}.`,
  }
}

export function trySetAccountStatus(
  registry: Registry,
  companyId: string,
  status: AccountStatus,
  now: number,
): RegistryResult {
  const record = registry.companies.find((item) => item.companyId === companyId)
  if (!record) return { ok: false, error: 'الشركة غير موجودة.' }
  if (record.accountStatus === status) return { ok: false, error: 'حساب الشركة بهذه الحالة أصلاً.' }
  const updated: CompanyRecord = {
    ...record,
    accountStatus: status,
    haltedAt: status === 'active' ? null : now,
    updatedAt: now,
  }
  const message =
    status === 'hold'
      ? `عُلّق حساب شركة ${record.name} مؤقتاً. لا يمكنها الدخول الآن، وبياناتها محفوظة.`
      : status === 'stopped'
        ? `أُوقف حساب شركة ${record.name}. لا يمكنها الدخول الآن، وبياناتها محفوظة.`
        : `أُعيد تفعيل حساب شركة ${record.name}.`
  return {
    ok: true,
    registry: {
      ...registry,
      companies: registry.companies.map((item) => (item.companyId === companyId ? updated : item)),
    },
    message,
  }
}

export function trySetPaid(registry: Registry, companyId: string, paid: boolean, now: number): RegistryResult {
  const record = registry.companies.find((item) => item.companyId === companyId)
  if (!record) return { ok: false, error: 'الشركة غير موجودة.' }
  if (record.paid === paid) return { ok: false, error: paid ? 'الشركة مسددة أصلاً.' : 'الشركة غير مسددة أصلاً.' }
  const updated: CompanyRecord = {
    ...record,
    paid,
    paidAt: paid ? now : null,
    updatedAt: now,
  }
  return {
    ok: true,
    registry: {
      ...registry,
      companies: registry.companies.map((item) => (item.companyId === companyId ? updated : item)),
    },
    message: paid ? `سُجّل دفع اشتراك شركة ${record.name}.` : `أُلغي تسجيل دفع شركة ${record.name}.`,
  }
}

export function trySetSubscriptionActive(
  registry: Registry,
  companyId: string,
  active: boolean,
  now: number,
): RegistryResult {
  const record = registry.companies.find((item) => item.companyId === companyId)
  if (!record) return { ok: false, error: 'الشركة غير موجودة.' }
  if (record.active === active) {
    return { ok: false, error: active ? 'الاشتراك مفعّل أصلاً.' : 'الاشتراك غير مفعّل أصلاً.' }
  }
  const updated: CompanyRecord = { ...record, active, updatedAt: now }
  return {
    ok: true,
    registry: {
      ...registry,
      companies: registry.companies.map((item) => (item.companyId === companyId ? updated : item)),
    },
    message: active ? `فُعّل اشتراك شركة ${record.name}.` : `أُلغي تفعيل اشتراك شركة ${record.name}.`,
  }
}

export function tryDeleteCompany(registry: Registry, companyId: string, confirmText: string): RegistryResult {
  const record = registry.companies.find((item) => item.companyId === companyId)
  if (!record) return { ok: false, error: 'الشركة غير موجودة.' }
  if (confirmText.trim().toUpperCase() !== record.companyId) {
    return { ok: false, error: `اكتب معرف الشركة ${record.companyId} للتأكيد.` }
  }
  return {
    ok: true,
    registry: { ...registry, companies: registry.companies.filter((item) => item.companyId !== companyId) },
    message: `حُذفت شركة ${record.name} نهائياً مع قاعدة بياناتها.`,
  }
}

export function subscriptionFromRecord(record: CompanyRecord, now = Date.now()): CompanyAccount['subscription'] {
  const state = subscriptionState(record, now)
  return {
    plan: planLabel(record.planId),
    status: state === 'active' || state === 'pending' ? 'active' : state === 'expired' ? 'expired' : 'suspended',
    startedAt: ymdToTime(record.from, false),
    endsAt: ymdToTime(record.to, true),
  }
}

// ---------- التخزين ----------

function numberOr(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeRecord(raw: Partial<CompanyRecord>): CompanyRecord | null {
  if (typeof raw.companyId !== 'string' || !raw.companyId.trim()) return null
  const now = Date.now()
  const companyId = raw.companyId.trim().toUpperCase()
  const from = typeof raw.from === 'string' && isYmd(raw.from) ? raw.from : todayYmd(now)
  const to = typeof raw.to === 'string' && isYmd(raw.to) ? raw.to : addDaysYmd(from, 30)
  return {
    companyId,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : companyId,
    managerUsername:
      typeof raw.managerUsername === 'string' && raw.managerUsername.trim() ? raw.managerUsername.trim() : 'manager',
    planId: typeof raw.planId === 'string' && isPlanId(raw.planId) ? raw.planId : 'month1',
    active: raw.active !== false,
    paid: raw.paid === true,
    from,
    to: to < from ? from : to,
    accountStatus: raw.accountStatus === 'hold' || raw.accountStatus === 'stopped' ? raw.accountStatus : 'active',
    createdAt: numberOr(raw.createdAt, now),
    updatedAt: numberOr(raw.updatedAt, now),
    haltedAt: typeof raw.haltedAt === 'number' ? raw.haltedAt : null,
    paidAt: typeof raw.paidAt === 'number' ? raw.paidAt : null,
  }
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function migrateLegacy(now: number): Registry {
  const stored = readJson(LEGACY_COMPANY_KEY) as Partial<CompanyAccount> | null
  const valid =
    stored &&
    typeof stored.name === 'string' &&
    typeof stored.office === 'string' &&
    stored.manager &&
    typeof stored.manager.username === 'string' &&
    Array.isArray(stored.supervisors)
  const legacyCompany: CompanyAccount = valid ? (stored as CompanyAccount) : createCompanySeed(now)
  const companyId = (legacyCompany.companyId || 'TARTOUS').trim().toUpperCase()
  const companyKey = companyDbKey(companyId, 'company')
  const ordersKey = companyDbKey(companyId, 'orders')
  try {
    if (!localStorage.getItem(companyKey)) {
      localStorage.setItem(
        companyKey,
        JSON.stringify({
          ...legacyCompany,
          companyId,
          manager: { name: legacyCompany.manager.name, username: legacyCompany.manager.username },
          supervisors: legacyCompany.supervisors.map((item) => ({
            id: item.id,
            name: item.name,
            phone: item.phone,
            username: item.username,
            active: item.active,
          })),
        }),
      )
    }
    if (!localStorage.getItem(ordersKey)) {
      const legacyOrders = localStorage.getItem(LEGACY_ORDERS_KEY)
      localStorage.setItem(ordersKey, legacyOrders ?? JSON.stringify(createSeed(now)))
    }
  } catch {
    // إن فشل النسخ نكمل؛ ستظهر رسالة عند أول حفظ.
  }
  const subscription = legacyCompany.subscription
  const from =
    typeof subscription?.startedAt === 'number' && subscription.startedAt > 0
      ? todayYmd(subscription.startedAt)
      : todayYmd(now)
  const to =
    typeof subscription?.endsAt === 'number' && subscription.endsAt > 0
      ? todayYmd(subscription.endsAt)
      : addDaysYmd(from, 30)
  const record: CompanyRecord = {
    companyId,
    name: legacyCompany.name,
    managerUsername: legacyCompany.manager.username,
    planId: 'month1',
    active: subscription?.status === 'active',
    paid: true,
    from,
    to,
    accountStatus: 'active',
    createdAt: now,
    updatedAt: now,
    haltedAt: null,
    paidAt: now,
  }
  return { version: 1, companies: [record] }
}

export function loadRegistry(now = Date.now()): Registry {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Registry>
      if (parsed && Array.isArray(parsed.companies)) {
        const companies = parsed.companies
          .map((item) => normalizeRecord((item ?? {}) as Partial<CompanyRecord>))
          .filter((item): item is CompanyRecord => item !== null)
        return { version: 1, companies }
      }
    }
  } catch {
    // سجل تالف: نعيد بناءه من البيانات القديمة.
  }
  const migrated = migrateLegacy(now)
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(migrated))
  } catch {
    // التخزين غير متاح.
  }
  return migrated
}

export function saveRegistry(registry: Registry): { ok: true } | { ok: false; error: string } {
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry))
    return { ok: true }
  } catch {
    return { ok: false, error: 'تعذر حفظ سجل الشركات. مساحة التخزين ممتلئة أو غير متاحة.' }
  }
}

export function loadCompanyDb(companyId: string): CompanyAccount | null {
  const parsed = readJson(companyDbKey(companyId, 'company')) as Partial<CompanyAccount> | null
  if (!parsed || typeof parsed.name !== 'string' || typeof parsed.office !== 'string') return null
  if (!parsed.manager || typeof parsed.manager.username !== 'string' || !Array.isArray(parsed.supervisors)) return null
  return { ...(parsed as CompanyAccount), companyId }
}

export function saveCompanyDb(company: CompanyAccount): { ok: true } | { ok: false; error: string } {
  try {
    localStorage.setItem(companyDbKey(company.companyId, 'company'), JSON.stringify(company))
    return { ok: true }
  } catch {
    return { ok: false, error: 'تعذر حفظ بيانات الشركة. مساحة التخزين ممتلئة أو غير متاحة.' }
  }
}

export function createCompanyDatabase(
  record: CompanyRecord,
  _managerPassword: string,
  now: number,
): { ok: true; company: CompanyAccount } | { ok: false; error: string } {
  const seed = createCompanySeed(now)
  const company: CompanyAccount = {
    ...seed,
    companyId: record.companyId,
    name: record.name,
    office: 'المكتب الرئيسي',
    manager: { name: 'مدير الشركة', username: record.managerUsername },
    supervisors: [],
    shifts: [],
    subscription: subscriptionFromRecord(record, now),
  }
  const companyKey = companyDbKey(record.companyId, 'company')
  const ordersKey = companyDbKey(record.companyId, 'orders')
  try {
    localStorage.setItem(companyKey, JSON.stringify(company))
    // الشركة الجديدة تبدأ بقاعدة بيانات فارغة بلا بيانات نموذجية.
    localStorage.setItem(ordersKey, JSON.stringify(createEmptyState(`${record.name} · المكتب الرئيسي`)))
    return { ok: true, company }
  } catch {
    try {
      localStorage.removeItem(companyKey)
      localStorage.removeItem(ordersKey)
    } catch {
      // تجاهل.
    }
    return { ok: false, error: 'تعذر إنشاء قاعدة بيانات الشركة. مساحة التخزين ممتلئة أو غير متاحة.' }
  }
}

export function deleteCompanyDatabase(companyId: string) {
  try {
    localStorage.removeItem(companyDbKey(companyId, 'company'))
    localStorage.removeItem(companyDbKey(companyId, 'orders'))
  } catch {
    // التخزين غير متاح.
  }
}

// يحدّث نسخة بيانات الشركة (الاسم، حساب المدير، حالة الاشتراك) بعد تغيير سجل المالك.
export function syncStoredCompany(
  record: CompanyRecord,
  _patch?: { managerPassword?: string },
): { ok: true } | { ok: false; error: string } {
  const company = loadCompanyDb(record.companyId)
  if (!company) return { ok: false, error: `قاعدة بيانات الشركة ${record.companyId} غير موجودة.` }
  const updated: CompanyAccount = {
    ...company,
    name: record.name,
    manager: {
      name: company.manager.name,
      username: record.managerUsername,
    },
    subscription: subscriptionFromRecord(record),
  }
  return saveCompanyDb(updated)
}

// يحافظ على اسم الشركة واسم مستخدم المدير في السجل عند تعديلهما من حساب المدير.
export function syncRegistryIdentity(companyId: string, company: CompanyAccount) {
  try {
    const registry = loadRegistry()
    const record = registry.companies.find((item) => item.companyId === companyId)
    if (!record) return
    if (record.name === company.name && record.managerUsername === company.manager.username) return
    const updated: CompanyRecord = {
      ...record,
      name: company.name,
      managerUsername: company.manager.username,
      updatedAt: Date.now(),
    }
    saveRegistry({
      ...registry,
      companies: registry.companies.map((item) => (item.companyId === companyId ? updated : item)),
    })
  } catch {
    // لا نعطل حفظ الشركة بسبب السجل.
  }
}

export const LOGIN_NOTICE_KEY = 'deliverit.login.notice.v1'

export function writeLoginNotice(text: string) {
  try {
    sessionStorage.setItem(LOGIN_NOTICE_KEY, text)
  } catch {
    // التخزين غير متاح.
  }
}

export function readLoginNotice() {
  try {
    return sessionStorage.getItem(LOGIN_NOTICE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearLoginNotice() {
  try {
    sessionStorage.removeItem(LOGIN_NOTICE_KEY)
  } catch {
    // التخزين غير متاح.
  }
}

export type CompanySession = { companyId: string; role: SessionRole; trial?: boolean; trialExpiresAt?: number }

export function readCompanySession(): CompanySession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    if (raw === 'manager' || raw === 'supervisor') return { companyId: 'TARTOUS', role: raw }
    const parsed = JSON.parse(raw) as Partial<CompanySession>
    if (
      parsed &&
      typeof parsed.companyId === 'string' &&
      parsed.companyId.trim() &&
      (parsed.role === 'manager' || parsed.role === 'supervisor')
    ) {
      return {
        companyId: parsed.companyId.trim().toUpperCase(),
        role: parsed.role,
        trial: parsed.trial === true,
        trialExpiresAt: typeof parsed.trialExpiresAt === 'number' ? parsed.trialExpiresAt : undefined,
      }
    }
  } catch {
    // جلسة غير صالحة.
  }
  return null
}

export function writeCompanySession(session: CompanySession | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // التخزين غير متاح.
  }
}

export function clearCompanySessionIf(companyId: string) {
  const session = readCompanySession()
  if (session && session.companyId === companyId.toUpperCase()) writeCompanySession(null)
}
