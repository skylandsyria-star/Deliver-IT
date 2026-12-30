// منطق الشركات والاشتراكات على الخادم. الخادم هو المرجع: كل تعديل يُتحقق منه هنا ويُحفظ في PostgreSQL.
import type pg from 'pg'
import { randomInt } from 'node:crypto'
import { tx } from './db.ts'
import { validateJsonShape } from './validate.ts'
import { emitOfficeEvents } from './webhooks.ts'
import { hashPassword, verifyPassword } from './security.ts'
import { createCompanySeed, createEmptyState } from './seed/seeders.mjs'
import type { SeedCompany } from './seed/seeders.mjs'

export type AccountStatus = 'active' | 'hold' | 'stopped'
export type PlanId = 'month1' | 'month3' | 'month6' | 'month9' | 'year1'

export const PLANS: { id: PlanId; label: string; note: string; days: number }[] = [
  { id: 'month1', label: 'اشتراك شهر واحد', note: '30 يوماً', days: 30 },
  { id: 'month3', label: 'اشتراك 3 أشهر', note: '90 يوماً', days: 90 },
  { id: 'month6', label: 'اشتراك 6 أشهر', note: '180 يوماً', days: 180 },
  { id: 'month9', label: 'اشتراك 9 أشهر', note: '270 يوماً', days: 270 },
  { id: 'year1', label: 'اشتراك سنوي', note: '365 يوماً', days: 365 },
]

export function planDays(planId: PlanId | string) {
  return PLANS.find((plan) => plan.id === planId)?.days ?? 30
}

export function planLabel(planId: PlanId | string) {
  return PLANS.find((plan) => plan.id === planId)?.label ?? 'باقة غير معروفة'
}

export function isPlanId(value: string): value is PlanId {
  return PLANS.some((plan) => plan.id === value)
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

function pad2(value: number) {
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
  return endOfDay
    ? new Date(year, month - 1, day, 23, 59, 59, 999).getTime()
    : new Date(year, month - 1, day).getTime()
}

export function subscriptionState(record: Pick<CompanyRecord, 'active' | 'from' | 'to'>, now = Date.now()): SubscriptionState {
  if (!record.active) return 'inactive'
  const today = todayYmd(now)
  if (today < record.from) return 'pending'
  if (today > record.to) return 'expired'
  return 'active'
}

export function loginBlockReason(
  record: Pick<CompanyRecord, 'accountStatus' | 'active' | 'from' | 'to'>,
  now = Date.now(),
): string | null {
  if (record.accountStatus === 'hold') return 'حساب هذه الشركة معلّق مؤقتاً. راجع مدير التطبيق.'
  if (record.accountStatus === 'stopped') return 'حساب هذه الشركة موقوف. راجع مدير التطبيق.'
  const state = subscriptionState(record, now)
  if (state === 'inactive') return 'اشتراك هذه الشركة غير مفعّل. راجع مدير التطبيق.'
  if (state === 'pending') return 'اشتراك هذه الشركة لم يبدأ بعد. راجع مدير التطبيق.'
  if (state === 'expired') return 'انتهى اشتراك هذه الشركة. راجع مدير التطبيق.'
  return null
}

export function subscriptionFromRecord(record: CompanyRecord, now = Date.now()) {
  const state = subscriptionState(record, now)
  return {
    plan: planLabel(record.planId),
    status: (state === 'active' || state === 'pending' ? 'active' : state === 'expired' ? 'expired' : 'suspended') as
      | 'active'
      | 'expired'
      | 'suspended',
    startedAt: ymdToTime(record.from, false),
    endsAt: ymdToTime(record.to, true),
  }
}

function normalizePrefix(value: string) {
  return (value ?? '').trim().toUpperCase()
}

function validatePrefix(rawPrefix: string): string | null {
  const prefix = normalizePrefix(rawPrefix)
  if (!prefix) return 'اكتب أول ثلاثة أحرف من معرف الشركة.'
  if (!/^[A-Z]{3}$/.test(prefix)) return 'معرف الشركة يبدأ بثلاثة أحرف إنكليزية فقط (A-Z).'
  return null
}

function generateCompanyId(
  rawPrefix: string,
  existingIds: string[],
  random: () => number = () => randomInt(0, 1_000_000) / 1_000_000,
) {
  const prefixError = validatePrefix(rawPrefix)
  if (prefixError) return { ok: false as const, error: prefixError }
  const prefix = normalizePrefix(rawPrefix)
  const taken = new Set(existingIds.map((id) => id.toUpperCase()))
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const value = Math.floor(random() * 10000)
    const digits = String(Math.min(9999, Math.max(0, value))).padStart(4, '0')
    const id = `${prefix}${digits}`
    if (!taken.has(id)) return { ok: true as const, id }
  }
  return { ok: false as const, error: 'تعذر توليد معرف فريد. حاول مرة أخرى أو غيّر البادئة.' }
}

export function validateCompanyDraft(draft: CompanyDraft, mode: 'create' | 'edit'): DraftErrors {
  const errors: DraftErrors = {}
  const name = (draft.name ?? '').trim()
  const username = (draft.managerUsername ?? '').trim()
  const password = draft.managerPassword ?? ''
  if (name.length < 2) errors.name = 'اكتب اسم الشركة (حرفان على الأقل).'
  if (mode === 'create') {
    const prefixError = validatePrefix(draft.prefix)
    if (prefixError) errors.prefix = prefixError
  }
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
    errors.managerUsername = 'اسم مستخدم المدير 3–30 محرفاً: أحرف إنكليزية وأرقام ونقطة أو شرطة.'
  }
  if (mode === 'create') {
    if (password.length < 6) errors.managerPassword = 'كلمة المرور 6 أحرف على الأقل.'
  } else if (password && password.length < 6) {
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

function firstDraftError(errors: DraftErrors): string {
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

type CompanyRow = {
  company_id: string
  name: string
  manager_username: string
  plan_id: string
  active: boolean
  paid: boolean
  from_ymd: string
  to_ymd: string
  account_status: string
  created_at: string | number
  updated_at: string | number
  halted_at: string | number | null
  paid_at: string | number | null
}

function num(value: string | number | null): number | null {
  if (value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function rowToRecord(row: CompanyRow): CompanyRecord {
  const from = isYmd(row.from_ymd) ? row.from_ymd : todayYmd()
  const to = isYmd(row.to_ymd) && row.to_ymd >= from ? row.to_ymd : addDaysYmd(from, 30)
  return {
    companyId: row.company_id,
    name: row.name,
    managerUsername: row.manager_username,
    planId: isPlanId(row.plan_id) ? row.plan_id : 'month1',
    active: row.active,
    paid: row.paid,
    from,
    to,
    accountStatus:
      row.account_status === 'hold' || row.account_status === 'stopped' ? row.account_status : 'active',
    createdAt: num(row.created_at) ?? 0,
    updatedAt: num(row.updated_at) ?? 0,
    haltedAt: num(row.halted_at),
    paidAt: num(row.paid_at),
  }
}

export async function listRegistry(client?: pg.PoolClient, ): Promise<Registry> {
  const executor = client ?? (await import('./db.ts')).pool
  const result = await executor.query<CompanyRow>('SELECT * FROM companies ORDER BY created_at DESC, company_id ASC')
  return { version: 1, companies: result.rows.map(rowToRecord) }
}

export async function getCompanyRecord(companyId: string): Promise<CompanyRecord | null> {
  const { pool } = await import('./db.ts')
  const result = await pool.query<CompanyRow>('SELECT * FROM companies WHERE company_id = $1', [companyId])
  return result.rows[0] ? rowToRecord(result.rows[0]) : null
}

// نزيل أي كلمات مرور من وثيقة الشركة قبل تخزينها أو إرسالها للمتصفح.
// كلمات المرور تُحفظ مجزّأة في جدول company_users فقط.
export function stripCompanySecrets<T>(doc: T): T {
  if (!doc || typeof doc !== 'object') return doc
  const copy = { ...(doc as Record<string, unknown>) }
  if (copy.manager && typeof copy.manager === 'object') {
    const { password: _drop, ...manager } = copy.manager as Record<string, unknown>
    copy.manager = manager
  }
  if (Array.isArray(copy.supervisors)) {
    copy.supervisors = copy.supervisors.map((item) => {
      if (!item || typeof item !== 'object') return item
      const { password: _drop, ...rest } = item as Record<string, unknown>
      return rest
    })
  }
  return copy as T
}

export async function getCompanyDoc(companyId: string): Promise<Record<string, unknown> | null> {
  const { pool } = await import('./db.ts')
  const result = await pool.query<{ data: Record<string, unknown> }>('SELECT data FROM company_dbs WHERE company_id = $1', [
    companyId,
  ])
  return result.rows[0]?.data ? stripCompanySecrets(result.rows[0].data) : null
}

export async function getOfficeState(companyId: string): Promise<Record<string, unknown> | null> {
  const { pool } = await import('./db.ts')
  const result = await pool.query<{ data: Record<string, unknown> }>(
    'SELECT data FROM office_states WHERE company_id = $1',
    [companyId],
  )
  return result.rows[0]?.data ?? null
}

type CompanyDocShape = {
  name: string
  office: string
  manager: { name: string; username: string }
  supervisors: { id: string; name: string; phone: string; username: string; active: boolean }[]
  [key: string]: unknown
}

function looksLikeCompanyDoc(value: unknown): value is CompanyDocShape {
  if (!value || typeof value !== 'object') return false
  const doc = value as Partial<CompanyDocShape>
  return (
    typeof doc.name === 'string' &&
    typeof doc.office === 'string' &&
    !!doc.manager &&
    typeof doc.manager.username === 'string' &&
    Array.isArray(doc.supervisors)
  )
}

function looksLikeOfficeState(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false
  const state = value as Record<string, unknown>
  return (
    Array.isArray(state.orders) &&
    Array.isArray(state.captains) &&
    Array.isArray(state.customers) &&
    Array.isArray(state.payments) &&
    Array.isArray(state.debts) &&
    Array.isArray(state.expenses) &&
    state.nextNumber != null
  )
}

// يبطل جلسات مستخدم. يمكن الإبقاء على جلسة واحدة (جلسة من قام بالتغيير على حسابه).
async function revokeUserSessions(
  client: pg.PoolClient,
  companyId: string,
  username: string,
  keepToken?: string,
) {
  if (keepToken) {
    await client.query(
      "DELETE FROM sessions WHERE kind = 'company' AND company_id = $1 AND username = $2 AND token <> $3",
      [companyId, username, keepToken],
    )
    return
  }
  await client.query("DELETE FROM sessions WHERE kind = 'company' AND company_id = $1 AND username = $2", [
    companyId,
    username,
  ])
}

// يزامن جدول حسابات الدخول مع وثيقة الشركة دون تخزين كلمات المرور في الوثيقة.
// الحسابات الموجودة تحتفظ بكلمة المرور المجزّأة؛ الحسابات الجديدة تُنشأ عبر مسار تغيير كلمة المرور.
async function syncCompanyUsers(
  client: pg.PoolClient,
  companyId: string,
  doc: CompanyDocShape,
  options?: { managerPassword?: string; keepSessionToken?: string },
) {
  const managerUsername = doc.manager.username.trim().toLowerCase()
  const wanted: { username: string; role: 'manager' | 'supervisor'; name: string; active: boolean }[] = [
    { username: managerUsername, role: 'manager', name: doc.manager.name || 'مدير الشركة', active: true },
  ]
  for (const item of doc.supervisors) {
    if (!item || typeof item.username !== 'string') continue
    const username = item.username.trim().toLowerCase()
    if (!username) continue
    wanted.push({ username, role: 'supervisor', name: item.name || username, active: item.active !== false })
  }
  const unique = new Map<string, (typeof wanted)[number]>()
  for (const account of wanted) {
    if (account.username) unique.set(account.username, account)
  }
  const accounts = [...unique.values()]
  const wantedNames = new Set(accounts.map((item) => item.username))
  const existing = await client.query<{ username: string; role: string }>(
    'SELECT username, role FROM company_users WHERE company_id = $1',
    [companyId],
  )
  const existingNames = new Set(existing.rows.map((row) => row.username))

  // إذا غيّر المدير اسم مستخدمه ننقل الحساب القديم مع الحفاظ على كلمة المرور المجزّأة.
  // كل الجلسات القديمة تُبطل، وتبقى جلسة من قام بالتغيير فقط (إن وُجدت) وتُحدَّث باسمه الجديد.
  const oldManager = existing.rows.find((row) => row.role === 'manager' && row.username !== managerUsername)
  if (oldManager && !existingNames.has(managerUsername)) {
    await client.query('UPDATE company_users SET username = $2 WHERE company_id = $1 AND username = $3', [
      companyId,
      managerUsername,
      oldManager.username,
    ])
    await revokeUserSessions(client, companyId, oldManager.username, options?.keepSessionToken)
    if (options?.keepSessionToken) {
      await client.query(
        "UPDATE sessions SET username = $2 WHERE kind = 'company' AND company_id = $1 AND token = $3 AND username = $4",
        [companyId, managerUsername, options.keepSessionToken, oldManager.username],
      )
    }
    existingNames.delete(oldManager.username)
    existingNames.add(managerUsername)
  }

  for (const account of accounts) {
    if (existingNames.has(account.username)) {
      await client.query(
        'UPDATE company_users SET role = $3, name = $4, active = $5 WHERE company_id = $1 AND username = $2',
        [companyId, account.username, account.role, account.name, account.active],
      )
      if (account.active === false) await revokeUserSessions(client, companyId, account.username)
      continue
    }
    if (account.role === 'manager' && options?.managerPassword) {
      await client.query(
        `INSERT INTO company_users (company_id, username, role, name, password_hash, active)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [companyId, account.username, 'manager', account.name, await hashPassword(options.managerPassword), true],
      )
      existingNames.add(account.username)
    }
  }

  for (const username of [...existingNames]) {
    if (!wantedNames.has(username)) {
      await client.query('DELETE FROM company_users WHERE company_id = $1 AND username = $2', [companyId, username])
      await client.query("DELETE FROM sessions WHERE kind = 'company' AND company_id = $1 AND username = $2", [
        companyId,
        username,
      ])
    }
  }

  if (options?.managerPassword) {
    await client.query('UPDATE company_users SET password_hash = $3 WHERE company_id = $1 AND username = $2', [
      companyId,
      managerUsername,
      await hashPassword(options.managerPassword),
    ])
    await revokeUserSessions(client, companyId, managerUsername)
  }
}

export async function createCompanyAccount(
  draft: CompanyDraft,
  now: number,
  random: () => number = Math.random,
): Promise<CreateResult> {
  const errors = validateCompanyDraft(draft, 'create')
  if (!errors.prefix) {
    const prefix = normalizePrefix(draft.prefix)
    const existing = (await listRegistry()).companies.map((item) => item.companyId.toUpperCase())
    let companyId = ''
    if (draft.companyId && draft.companyId.trim()) {
      const wanted = draft.companyId.trim().toUpperCase()
      if (!new RegExp(`^${prefix}\\d{4}$`).test(wanted)) {
        errors.companyId = 'معرف الشركة يجب أن يتكون من البادئة وأربعة أرقام.'
      } else if (existing.includes(wanted)) {
        errors.companyId = 'هذا المعرف مستخدم. ولّد أرقاماً جديدة.'
      } else {
        companyId = wanted
      }
    } else {
      const generated = generateCompanyId(draft.prefix, existing, random)
      if (!generated.ok) {
        errors.companyId = generated.error
        return { ok: false, error: generated.error, errors }
      }
      companyId = generated.id
    }
    const error = firstDraftError(errors)
    if (error) return { ok: false, error, errors }

    const record: CompanyRecord = {
      companyId,
      name: draft.name.trim(),
      managerUsername: draft.managerUsername.trim(),
      planId: draft.planId as PlanId,
      active: draft.active !== false,
      paid: draft.paid === true,
      from: draft.from,
      to: draft.to,
      accountStatus: 'active',
      createdAt: now,
      updatedAt: now,
      haltedAt: null,
      paidAt: draft.paid ? now : null,
    }
    const seed: SeedCompany = createCompanySeed(now)
    const doc = stripCompanySecrets({
      ...seed,
      companyId,
      name: record.name,
      office: 'المكتب الرئيسي',
      manager: { name: 'مدير الشركة', username: record.managerUsername },
      supervisors: [],
      shifts: [],
      subscription: subscriptionFromRecord(record, now),
    })
    const officeState = createEmptyState(`${record.name} · المكتب الرئيسي`)

    try {
      const registry = await tx(async (client) => {
        await client.query(
          `INSERT INTO companies
            (company_id, name, manager_username, plan_id, active, paid, from_ymd, to_ymd, account_status, created_at, updated_at, halted_at, paid_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            record.companyId,
            record.name,
            record.managerUsername,
            record.planId,
            record.active,
            record.paid,
            record.from,
            record.to,
            record.accountStatus,
            record.createdAt,
            record.updatedAt,
            record.haltedAt,
            record.paidAt,
          ],
        )
        await client.query('INSERT INTO company_dbs (company_id, data, updated_at) VALUES ($1, $2::jsonb, $3)', [
          companyId,
          JSON.stringify(doc),
          now,
        ])
        await client.query('INSERT INTO office_states (company_id, data, updated_at) VALUES ($1, $2::jsonb, $3)', [
          companyId,
          JSON.stringify(officeState),
          now,
        ])
        await syncCompanyUsers(client, companyId, doc as CompanyDocShape, { managerPassword: draft.managerPassword })
        return listRegistry(client)
      })
      return {
        ok: true,
        registry,
        record,
        managerPassword: draft.managerPassword,
        message: `أُنشئت الشركة ${record.name} بمعرف ${record.companyId}. لها قاعدة بيانات مستقلة.`,
      }
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code === '23505') return { ok: false, error: 'معرف الشركة مستخدم. ولّد أرقاماً جديدة.', errors: { companyId: 'هذا المعرف مستخدم.' } }
      throw error
    }
  }
  const error = firstDraftError(errors)
  return { ok: false, error, errors }
}

export async function updateCompanyAccount(companyId: string, draft: CompanyDraft, now: number): Promise<RegistryResult> {
  const errors = validateCompanyDraft(draft, 'edit')
  const error = firstDraftError(errors)
  if (error) return { ok: false, error }
  try {
    return await tx(async (client) => {
      const found = await client.query<CompanyRow>('SELECT * FROM companies WHERE company_id = $1 FOR UPDATE', [companyId])
      if (!found.rows[0]) return { ok: false as const, error: 'الشركة غير موجودة.' }
      const record = rowToRecord(found.rows[0])
      const docRow = await client.query<{ data: CompanyDocShape }>('SELECT data FROM company_dbs WHERE company_id = $1', [
        companyId,
      ])
      const doc = docRow.rows[0]?.data
      if (!doc) return { ok: false as const, error: `قاعدة بيانات الشركة ${companyId} غير موجودة.` }

      const updated: CompanyRecord = {
        ...record,
        name: draft.name.trim(),
        managerUsername: draft.managerUsername.trim(),
        planId: draft.planId as PlanId,
        active: draft.active !== false,
        paid: draft.paid === true,
        from: draft.from,
        to: draft.to,
        updatedAt: now,
        paidAt: draft.paid ? (record.paid ? record.paidAt ?? now : now) : null,
      }
      const newDoc: CompanyDocShape = stripCompanySecrets({
        ...doc,
        name: updated.name,
        manager: {
          ...doc.manager,
          username: updated.managerUsername,
        },
        subscription: subscriptionFromRecord(updated, now),
      })
      await client.query(
        `UPDATE companies SET name=$2, manager_username=$3, plan_id=$4, active=$5, paid=$6, from_ymd=$7, to_ymd=$8,
           updated_at=$9, paid_at=$10 WHERE company_id=$1`,
        [
          companyId,
          updated.name,
          updated.managerUsername,
          updated.planId,
          updated.active,
          updated.paid,
          updated.from,
          updated.to,
          updated.updatedAt,
          updated.paidAt,
        ],
      )
      await client.query('UPDATE company_dbs SET data = $2::jsonb, updated_at = $3 WHERE company_id = $1', [
        companyId,
        JSON.stringify(newDoc),
        now,
      ])
      await syncCompanyUsers(client, companyId, newDoc, {
        managerPassword: draft.managerPassword ? draft.managerPassword : undefined,
      })
      if (loginBlockReason(updated, now)) {
        await client.query("DELETE FROM sessions WHERE kind = 'company' AND company_id = $1", [companyId])
      }
      return { ok: true as const, registry: await listRegistry(client), message: `حُفظت بيانات الشركة ${updated.name}.` }
    })
  } catch (error) {
    console.error('[companies] update failed', error)
    return { ok: false, error: 'تعذر حفظ بيانات الشركة.' }
  }
}

export async function setAccountStatus(companyId: string, status: AccountStatus, now: number): Promise<RegistryResult> {
  return tx(async (client) => {
    const found = await client.query<CompanyRow>('SELECT * FROM companies WHERE company_id = $1 FOR UPDATE', [companyId])
    if (!found.rows[0]) return { ok: false as const, error: 'الشركة غير موجودة.' }
    const record = rowToRecord(found.rows[0])
    if (record.accountStatus === status) return { ok: false as const, error: 'حساب الشركة بهذه الحالة أصلاً.' }
    await client.query('UPDATE companies SET account_status = $2, halted_at = $3, updated_at = $4 WHERE company_id = $1', [
      companyId,
      status,
      status === 'active' ? null : now,
      now,
    ])
    if (status !== 'active') {
      await client.query("DELETE FROM sessions WHERE kind = 'company' AND company_id = $1", [companyId])
    }
    const message =
      status === 'hold'
        ? `عُلّق حساب شركة ${record.name} مؤقتاً. لا يمكنها الدخول الآن، وبياناتها محفوظة.`
        : status === 'stopped'
          ? `أُوقف حساب شركة ${record.name}. لا يمكنها الدخول الآن، وبياناتها محفوظة.`
          : `أُعيد تفعيل حساب شركة ${record.name}.`
    return { ok: true as const, registry: await listRegistry(client), message }
  })
}

export async function setPaid(companyId: string, paid: boolean, now: number): Promise<RegistryResult> {
  return tx(async (client) => {
    const found = await client.query<CompanyRow>('SELECT * FROM companies WHERE company_id = $1 FOR UPDATE', [companyId])
    if (!found.rows[0]) return { ok: false as const, error: 'الشركة غير موجودة.' }
    const record = rowToRecord(found.rows[0])
    if (record.paid === paid) {
      return { ok: false as const, error: paid ? 'الشركة مسددة أصلاً.' : 'الشركة غير مسددة أصلاً.' }
    }
    await client.query('UPDATE companies SET paid = $2, paid_at = $3, updated_at = $4 WHERE company_id = $1', [
      companyId,
      paid,
      paid ? now : null,
      now,
    ])
    const message = paid ? `سُجّل دفع اشتراك شركة ${record.name}.` : `أُلغي تسجيل دفع شركة ${record.name}.`
    return { ok: true as const, registry: await listRegistry(client), message }
  })
}

export async function setSubscriptionActive(companyId: string, active: boolean, now: number): Promise<RegistryResult> {
  return tx(async (client) => {
    const found = await client.query<CompanyRow>('SELECT * FROM companies WHERE company_id = $1 FOR UPDATE', [companyId])
    if (!found.rows[0]) return { ok: false as const, error: 'الشركة غير موجودة.' }
    const record = rowToRecord(found.rows[0])
    if (record.active === active) {
      return { ok: false as const, error: active ? 'الاشتراك مفعّل أصلاً.' : 'الاشتراك غير مفعّل أصلاً.' }
    }
    await client.query('UPDATE companies SET active = $2, updated_at = $3 WHERE company_id = $1', [companyId, active, now])
    const updated: CompanyRecord = { ...record, active, updatedAt: now }
    await client.query('UPDATE company_dbs SET data = jsonb_set(data, $2::text[], $3::jsonb), updated_at = $4 WHERE company_id = $1', [
      companyId,
      '{subscription}',
      JSON.stringify(subscriptionFromRecord(updated, now)),
      now,
    ])
    if (!active) {
      await client.query("DELETE FROM sessions WHERE kind = 'company' AND company_id = $1", [companyId])
    }
    const message = active ? `فُعّل اشتراك شركة ${record.name}.` : `أُلغي تفعيل اشتراك شركة ${record.name}.`
    return { ok: true as const, registry: await listRegistry(client), message }
  })
}

export async function deleteCompanyAccount(companyId: string, confirmText: string): Promise<RegistryResult> {
  return tx(async (client) => {
    const found = await client.query<CompanyRow>('SELECT * FROM companies WHERE company_id = $1 FOR UPDATE', [companyId])
    if (!found.rows[0]) return { ok: false as const, error: 'الشركة غير موجودة.' }
    const record = rowToRecord(found.rows[0])
    if ((confirmText ?? '').trim().toUpperCase() !== record.companyId) {
      return { ok: false as const, error: `اكتب معرف الشركة ${record.companyId} للتأكيد.` }
    }
    await client.query('DELETE FROM sessions WHERE company_id = $1', [companyId])
    await client.query('DELETE FROM companies WHERE company_id = $1', [companyId])
    return {
      ok: true as const,
      registry: await listRegistry(client),
      message: `حُذفت شركة ${record.name} نهائياً مع قاعدة بياناتها.`,
    }
  })
}

export async function verifyCompanyUser(companyId: string, username: string) {
  const { pool } = await import('./db.ts')
  const result = await pool.query<{
    username: string
    role: 'manager' | 'supervisor'
    name: string
    password_hash: string
    active: boolean
  }>('SELECT username, role, name, password_hash, active FROM company_users WHERE company_id = $1 AND username = $2', [
    companyId,
    username.trim().toLowerCase(),
  ])
  return result.rows[0] ?? null
}

export type SaveResult =
  | { ok: true; savedAt: number }
  | { ok: false; error: string; conflict?: boolean; updatedAt?: number }

export async function getCompanyUpdatedAt(companyId: string): Promise<number | null> {
  const { pool } = await import('./db.ts')
  const result = await pool.query<{ updated_at: string | number }>(
    'SELECT updated_at FROM company_dbs WHERE company_id = $1',
    [companyId],
  )
  return result.rows[0] ? Number(result.rows[0].updated_at) : null
}

export async function getOfficeUpdatedAt(companyId: string): Promise<number | null> {
  const { pool } = await import('./db.ts')
  const result = await pool.query<{ updated_at: string | number }>(
    'SELECT updated_at FROM office_states WHERE company_id = $1',
    [companyId],
  )
  return result.rows[0] ? Number(result.rows[0].updated_at) : null
}

export async function saveCompanyDocFromClient(
  companyId: string,
  raw: unknown,
  role: 'manager' | 'supervisor',
  sessionToken?: string,
  baseUpdatedAt?: number,
): Promise<SaveResult> {
  if (role !== 'manager') return { ok: false, error: 'تعديل إعدادات الشركة متاح لمدير الشركة فقط.' }
  if (!looksLikeCompanyDoc(raw)) return { ok: false, error: 'بيانات الشركة غير مكتملة.' }
  const shapeError = validateJsonShape(raw, { maxDepth: 8, maxString: 2_500_000, maxArray: 500, maxKeys: 100, maxTotal: 6_000_000 })
  if (shapeError) return { ok: false, error: shapeError }
  const doc: CompanyDocShape = stripCompanySecrets({ ...raw, name: raw.name.slice(0, 120), office: raw.office.slice(0, 120), companyId })
  const now = Date.now()
  const conflict = await tx(async (client): Promise<number | null> => {
    const row = await client.query<{ updated_at: string | number }>(
      'SELECT updated_at FROM company_dbs WHERE company_id = $1 FOR UPDATE',
      [companyId],
    )
    if (!row.rowCount) throw new Error('company db missing')
    const current = Number(row.rows[0].updated_at)
    // كشف التعارض: جهاز آخر حفظ نسخة أحدث قبل هذا الحفظ.
    if (typeof baseUpdatedAt === 'number' && current > baseUpdatedAt) return current
    const updated = await client.query(
      'UPDATE company_dbs SET data = $2::jsonb, updated_at = $3 WHERE company_id = $1',
      [companyId, JSON.stringify(doc), now],
    )
    if (updated.rowCount === 0) throw new Error('company db missing')
    await client.query('UPDATE companies SET name = $2, manager_username = $3, updated_at = $4 WHERE company_id = $1', [
      companyId,
      doc.name,
      doc.manager.username.trim(),
      now,
    ])
    await syncCompanyUsers(client, companyId, doc, { keepSessionToken: sessionToken })
    return null
  })
  if (conflict !== null) {
    return { ok: false, conflict: true, updatedAt: conflict, error: 'جهاز آخر عدّل بيانات الشركة قبلك. حُمّلت أحدث نسخة من الخادم؛ حدّث الصفحة وأعد تعديلك.' }
  }
  return { ok: true, savedAt: now }
}

export type CompanyUserInput = {
  role: 'manager' | 'supervisor'
  username: string
  name?: string
  password?: string
  previousUsername?: string
  currentPassword?: string
  actorUsername: string
  sessionToken?: string
}

// مسار تغيير كلمة المرور وإنشاء حسابات المشرفين.
// كلمة المرور تُجزّأ هنا ولا تُرسل لأي متصفح ولا تُخزّن نصاً صريحاً.
export async function saveCompanyUser(
  companyId: string,
  input: CompanyUserInput,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const role = input.role === 'manager' || input.role === 'supervisor' ? input.role : null
  if (!role) return { ok: false, error: 'نوع الحساب غير صحيح.' }
  const username = String(input.username ?? '').trim().toLowerCase()
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
    return { ok: false, error: 'اسم المستخدم 3–30 محرفاً: أحرف إنكليزية وأرقام ونقطة أو شرطة.' }
  }
  const previous = String(input.previousUsername ?? '').trim().toLowerCase()
  const actor = String(input.actorUsername ?? '').trim().toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''
  const currentPassword = typeof input.currentPassword === 'string' ? input.currentPassword : ''
  if (password && (password.length < 6 || password.length > 200)) {
    return { ok: false, error: 'كلمة المرور 6 أحرف على الأقل.' }
  }
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 80) : ''
  const keepToken = typeof input.sessionToken === 'string' && input.sessionToken ? input.sessionToken : undefined

  const result = await tx(async (client): Promise<{ ok: true; message: string } | { ok: false; error: string }> => {
    const targetUsername = role === 'manager' ? previous || actor : previous || username
    const found = await client.query<{ username: string; role: string; password_hash: string; name: string }>(
      'SELECT username, role, password_hash, name FROM company_users WHERE company_id = $1 AND username = $2 FOR UPDATE',
      [companyId, targetUsername],
    )
    const row = found.rows[0]

    if (role === 'manager') {
      if (!row || row.role !== 'manager' || targetUsername !== actor) {
        return { ok: false, error: 'حساب المدير غير موجود.' }
      }
      if (password) {
        if (!currentPassword) return { ok: false, error: 'اكتب كلمة المرور الحالية لتغيير كلمة المرور.' }
        if (!(await verifyPassword(currentPassword, row.password_hash))) {
          return { ok: false, error: 'كلمة المرور الحالية غير صحيحة.' }
        }
      }
    } else if (row && row.role === 'manager') {
      return { ok: false, error: 'لا يمكن تعديل حساب المدير من هنا.' }
    }

    if (!row && !password) {
      return { ok: false, error: 'كلمة المرور مطلوبة لحساب المشرف الجديد.' }
    }

    if (username !== targetUsername) {
      const taken = await client.query(
        'SELECT 1 FROM company_users WHERE company_id = $1 AND username = $2',
        [companyId, username],
      )
      if (taken.rowCount) return { ok: false, error: 'اسم المستخدم محجوز. اختر اسماً آخر.' }
    }

    const nextName = name || row?.name || username
    const nextHash = password ? await hashPassword(password) : row?.password_hash ?? ''

    if (row) {
      await client.query(
        'UPDATE company_users SET username = $2, name = $3, password_hash = $4 WHERE company_id = $1 AND username = $5',
        [companyId, username, nextName, nextHash, targetUsername],
      )
      const usernameChanged = username !== targetUsername
      const passwordChanged = Boolean(password)
      if (passwordChanged || usernameChanged) {
        // تغيير كلمة المرور أو اسم المستخدم يبطل الجلسات القديمة.
        // المدير الذي يغيّر بياناته بنفسه تبقى جلسته الحالية فقط.
        const selfChange = role === 'manager' && targetUsername === actor
        const keep = selfChange ? keepToken : undefined
        await revokeUserSessions(client, companyId, targetUsername, keep)
        if (usernameChanged) {
          await client.query(
            "DELETE FROM sessions WHERE kind = 'company' AND company_id = $1 AND username = $2",
            [companyId, username],
          )
          if (keep) {
            await client.query(
              "UPDATE sessions SET username = $2 WHERE kind = 'company' AND company_id = $1 AND token = $3",
              [companyId, username, keep],
            )
          }
        }
      }
    } else {
      await client.query(
        `INSERT INTO company_users (company_id, username, role, name, password_hash, active)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [companyId, username, role, nextName, nextHash, true],
      )
    }

    return {
      ok: true,
      message: role === 'manager' ? 'حُدّث حساب المدير.' : `حُفظ حساب المشرف ${nextName}.`,
    }
  })
  return result
}

export async function saveOfficeStateFromClient(
  companyId: string,
  raw: unknown,
  baseUpdatedAt?: number,
): Promise<SaveResult> {
  if (!looksLikeOfficeState(raw)) return { ok: false, error: 'بيانات المكتب غير مكتملة.' }
  const shapeError = validateJsonShape(raw, { maxDepth: 9, maxString: 20_000, maxArray: 20_000, maxKeys: 200, maxTotal: 5_000_000 })
  if (shapeError) return { ok: false, error: shapeError }
  const now = Date.now()
  const result = await tx(async (client): Promise<{ conflict: number } | { prev: unknown }> => {
    const row = await client.query<{ data: unknown; updated_at: string | number }>(
      'SELECT data, updated_at FROM office_states WHERE company_id = $1 FOR UPDATE',
      [companyId],
    )
    if (!row.rowCount) return { prev: undefined }
    const current = Number(row.rows[0].updated_at)
    // كشف التعارض: جهاز آخر حفظ نسخة أحدث قبل هذا الحفظ.
    if (typeof baseUpdatedAt === 'number' && current > baseUpdatedAt) return { conflict: current }
    await client.query('UPDATE office_states SET data = $2::jsonb, updated_at = $3 WHERE company_id = $1', [
      companyId,
      JSON.stringify(raw),
      now,
    ])
    return { prev: row.rows[0].data }
  })
  if ('conflict' in result) {
    return { ok: false, conflict: true, updatedAt: result.conflict, error: 'جهاز آخر عدّل بيانات المكتب قبلك. حُمّلت أحدث نسخة من الخادم؛ حدّث الصفحة وأعد تعديلك.' }
  }
  if (result.prev === undefined) return { ok: false, error: 'قاعدة بيانات المكتب غير موجودة.' }
  emitOfficeEvents(companyId, result.prev, raw)
  return { ok: true, savedAt: now }
}

// ---------- باقات الاشتراك (إعدادات المنصة) ----------
export type PlanConfig = { id: PlanId; label: string; days: number; price: number }

export const DEFAULT_PLANS: PlanConfig[] = [
  { id: 'month1', label: 'باقة شهر واحد', days: 30, price: 2500 },
  { id: 'month3', label: 'باقة 3 أشهر', days: 90, price: 6000 },
  { id: 'month6', label: 'باقة 6 أشهر', days: 180, price: 10000 },
  { id: 'month9', label: 'باقة 9 أشهر', days: 270, price: 14000 },
  { id: 'year1', label: 'باقة سنة', days: 365, price: 20000 },
]

export function normalizePlans(value: unknown): PlanConfig[] {
  if (!Array.isArray(value)) return DEFAULT_PLANS
  const result: PlanConfig[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const raw = item as Record<string, unknown>
    const id = String(raw.id ?? '')
    if (!isPlanId(id)) continue
    const label = String(raw.label ?? '').trim() || planLabel(id)
    const days = Number(raw.days)
    const price = Number(raw.price)
    result.push({
      id: id as PlanId,
      label,
      days: Number.isFinite(days) && days > 0 ? Math.round(days) : (PLANS.find((p) => p.id === id)?.days ?? 30),
      price: Number.isFinite(price) && price >= 0 ? Math.round(price) : 0,
    })
  }
  // ensure all ids present
  for (const def of DEFAULT_PLANS) {
    if (!result.some((p) => p.id === def.id)) result.push({ ...def })
  }
  // order by default
  return DEFAULT_PLANS.map((def) => result.find((p) => p.id === def.id) ?? { ...def })
}

export async function getPlans(): Promise<PlanConfig[]> {
  try {
    const { pool } = await import('./db.ts')
    const r = await pool.query<{ value: unknown }>("SELECT value FROM platform_settings WHERE key = 'plans'")
    if (r.rows[0]) return normalizePlans(r.rows[0].value)
  } catch {
    // fall through
  }
  return DEFAULT_PLANS.map((p) => ({ ...p }))
}

export async function setPlans(plans: unknown): Promise<PlanConfig[]> {
  const normalized = normalizePlans(plans)
  const { pool } = await import('./db.ts')
  await pool.query(
    "INSERT INTO platform_settings (key, value, updated_at) VALUES ('plans', $1::jsonb, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at",
    [JSON.stringify(normalized), Date.now()],
  )
  return normalized
}
