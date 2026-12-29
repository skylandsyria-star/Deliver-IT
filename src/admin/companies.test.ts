import assert from 'node:assert/strict'
import {
  LEGACY_COMPANY_KEY,
  LEGACY_ORDERS_KEY,
  SESSION_KEY,
  addDaysYmd,
  companyDbKey,
  createCompanyDatabase,
  deleteCompanyDatabase,
  loadCompanyDb,
  loadRegistry,
  readCompanySession,
  saveRegistry,
  syncStoredCompany,
  writeCompanySession,
  daysLeft,
  isYmd,
  loginBlockReason,
  subscriptionState,
  todayYmd,
  tryCreateCompany,
  tryDeleteCompany,
  tryGenerateCompanyId,
  trySetAccountStatus,
  trySetPaid,
  trySetSubscriptionActive,
  tryUpdateCompanyRecord,
  validateCompanyDraft,
  validatePrefix,
  type CompanyDraft,
  type CompanyRecord,
  type Registry,
} from './companies'

const now = new Date(2026, 11, 26, 12, 0, 0).getTime()
const today = todayYmd(now)
assert.equal(today, '2026-12-26')
assert.ok(isYmd(today))
assert.ok(!isYmd('2026-02-30'))
assert.equal(addDaysYmd(today, 30), '2027-01-25')

// توليد المعرف
assert.equal(validatePrefix('TAK'), null)
assert.ok(validatePrefix('') !== null)
assert.ok(validatePrefix('T4K') !== null)
assert.ok(validatePrefix('ت ك') !== null)
assert.deepEqual(tryGenerateCompanyId('tak', [], () => 0.7756), { ok: true, id: 'TAK7756' })
assert.equal(tryGenerateCompanyId('TAK', ['TAK7756'], () => 0.7756).ok, false)
{
  const values = [0.7756, 0.1234]
  let index = 0
  const result = tryGenerateCompanyId('TAK', ['TAK7756'], () => values[index++ % values.length])
  assert.deepEqual(result, { ok: true, id: 'TAK1234' })
}
assert.equal(tryGenerateCompanyId('T4K', []).ok, false)

const validDraft: CompanyDraft = {
  name: 'شركة التكة للتوصيل',
  prefix: 'tak',
  managerUsername: 'manager1',
  managerPassword: 'secret1',
  planId: 'month1',
  from: today,
  to: addDaysYmd(today, 30),
  active: true,
  paid: false,
}

// التحقق من النموذج
assert.deepEqual(validateCompanyDraft(validDraft, 'create'), {})
assert.ok(validateCompanyDraft({ ...validDraft, name: ' ' }, 'create').name)
assert.ok(validateCompanyDraft({ ...validDraft, prefix: 'T4' }, 'create').prefix)
assert.ok(validateCompanyDraft({ ...validDraft, managerUsername: 'a' }, 'create').managerUsername)
assert.ok(validateCompanyDraft({ ...validDraft, managerPassword: '123' }, 'create').managerPassword)
assert.equal(validateCompanyDraft({ ...validDraft, managerPassword: '' }, 'edit').managerPassword, undefined)
assert.ok(validateCompanyDraft({ ...validDraft, to: addDaysYmd(today, -1) }, 'create').to)
assert.ok(validateCompanyDraft({ ...validDraft, planId: '' }, 'create').planId)

// إنشاء شركة
const empty: Registry = { version: 1, companies: [] }
const created = tryCreateCompany(empty, validDraft, now, () => 0.7756)
assert.ok(created.ok)
if (!created.ok) throw new Error('create failed')
assert.equal(created.record.companyId, 'TAK7756')
assert.equal(created.record.name, 'شركة التكة للتوصيل')
assert.equal(created.record.accountStatus, 'active')
assert.equal(created.record.paid, false)
assert.equal(created.registry.companies.length, 1)

const fixed = tryCreateCompany(empty, { ...validDraft, companyId: 'TAK7756' }, now, () => 0.9999)
assert.ok(fixed.ok)
if (fixed.ok) {
  assert.equal(fixed.record.companyId, 'TAK7756')
  assert.equal(tryCreateCompany(fixed.registry, { ...validDraft, companyId: 'TAK7756' }, now).ok, false)
}
assert.equal(tryCreateCompany(empty, { ...validDraft, companyId: 'DEL7756' }, now).ok, false)

const bad = tryCreateCompany(empty, { ...validDraft, prefix: '' }, now)
assert.equal(bad.ok, false)

// الاشتراك وحالات الدخول
const base: CompanyRecord = { ...created.record }
assert.equal(subscriptionState(base, now), 'active')
assert.equal(loginBlockReason(base, now), null)
assert.equal(subscriptionState({ ...base, active: false }, now), 'inactive')
assert.ok(loginBlockReason({ ...base, active: false }, now)?.includes('غير مفعّل'))
assert.equal(subscriptionState({ ...base, from: addDaysYmd(today, 3) }, now), 'pending')
assert.ok(loginBlockReason({ ...base, from: addDaysYmd(today, 3) }, now)?.includes('لم يبدأ'))
assert.equal(subscriptionState({ ...base, to: addDaysYmd(today, -1) }, now), 'expired')
assert.ok(loginBlockReason({ ...base, to: addDaysYmd(today, -1) }, now)?.includes('انتهى'))
assert.ok(loginBlockReason({ ...base, accountStatus: 'hold' }, now)?.includes('معلّق'))
assert.ok(loginBlockReason({ ...base, accountStatus: 'stopped' }, now)?.includes('موقوف'))
assert.equal(subscriptionState({ ...base, accountStatus: 'hold' }, now), 'active')
assert.ok(daysLeft(base, now) >= 29)

// تعديل الشركة
const updated = tryUpdateCompanyRecord(created.registry, 'TAK7756', { ...validDraft, name: 'شركة جديدة', paid: true }, now)
assert.ok(updated.ok)
if (updated.ok) {
  assert.equal(updated.registry.companies[0].name, 'شركة جديدة')
  assert.equal(updated.registry.companies[0].paid, true)
  assert.equal(tryDeleteCompany(updated.registry, 'TAK7756', 'WRONG').ok, false)
  assert.equal(tryDeleteCompany(updated.registry, 'TAK7756', 'tak7756').ok, true)

  const held = trySetAccountStatus(updated.registry, 'TAK7756', 'hold', now)
  assert.ok(held.ok)
  if (held.ok) {
    assert.equal(held.registry.companies[0].accountStatus, 'hold')
    assert.equal(trySetAccountStatus(held.registry, 'TAK7756', 'hold', now).ok, false)
    const resumed = trySetAccountStatus(held.registry, 'TAK7756', 'active', now)
    assert.ok(resumed.ok)
  }

  const paidOff = trySetPaid(updated.registry, 'TAK7756', false, now)
  assert.ok(paidOff.ok)
  const activeOff = trySetSubscriptionActive(updated.registry, 'TAK7756', false, now)
  assert.ok(activeOff.ok)
  if (activeOff.ok) assert.equal(activeOff.registry.companies[0].active, false)
}

// نظامان بمعرفين مختلفين وقاعدة كل شركة لا تتأثر بالأخرى
const secondDraft: CompanyDraft = { ...validDraft, name: 'شركة ثانية', prefix: 'DEL', managerUsername: 'manager1' }
let first = created.registry
const firstSecond = tryCreateCompany(first, secondDraft, now, () => 0.1111)
assert.ok(firstSecond.ok)
if (firstSecond.ok) {
  first = firstSecond.registry
  assert.equal(firstSecond.record.companyId, 'DEL1111')
  assert.equal(first.companies.length, 2)
  assert.notEqual(first.companies[0].companyId, first.companies[1].companyId)
}

// التخزين: ترحيل البيانات القديمة، قاعدة بيانات لكل شركة، الجلسة
import { createCompanySeed } from '../company/model'
import { createSeed } from '../orders/seed'

const store = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (key: string) => (store.has(key) ? (store.get(key) as string) : null),
  setItem: (key: string, value: string) => {
    store.set(key, String(value))
  },
  removeItem: (key: string) => {
    store.delete(key)
  },
  clear: () => store.clear(),
  key: (index: number) => Array.from(store.keys())[index] ?? null,
  get length() {
    return store.size
  },
} as Storage

const legacy = { ...createCompanySeed(now), companyId: 'TARTOUS' }
store.set(LEGACY_COMPANY_KEY, JSON.stringify(legacy))
store.set(LEGACY_ORDERS_KEY, JSON.stringify(createSeed(now)))
const migrated = loadRegistry(now)
assert.equal(migrated.companies.length, 1)
assert.equal(migrated.companies[0].companyId, 'TARTOUS')
assert.ok(store.has(companyDbKey('TARTOUS', 'company')))
assert.ok(store.has(companyDbKey('TARTOUS', 'orders')))

const createdNew = tryCreateCompany(migrated, validDraft, now, () => 0.7756)
assert.ok(createdNew.ok)
if (!createdNew.ok) throw new Error('create failed')
const newDb = createCompanyDatabase(createdNew.record, createdNew.managerPassword, now)
assert.ok(newDb.ok)
assert.ok(saveRegistry(createdNew.registry).ok)
const loadedDb = loadCompanyDb('TAK7756')
assert.ok(loadedDb)
assert.equal(loadedDb?.companyId, 'TAK7756')
assert.equal(loadedDb?.manager.username, 'manager1')
assert.equal('password' in (loadedDb?.manager ?? {}), false)
assert.equal(loadedDb?.name, 'شركة التكة للتوصيل')
assert.ok(store.has(companyDbKey('TAK7756', 'orders')))

const synced = syncStoredCompany(
  { ...createdNew.record, name: 'شركة معدلة', managerUsername: 'mgr2' },
  { managerPassword: 'newpass1' },
)
assert.ok(synced.ok)
const syncedDb = loadCompanyDb('TAK7756')
assert.equal(syncedDb?.name, 'شركة معدلة')
assert.equal(syncedDb?.manager.username, 'mgr2')
assert.equal('password' in (syncedDb?.manager ?? {}), false)
assert.equal(syncedDb?.subscription.plan, 'اشتراك شهر واحد')

// الشركة الجديدة تبدأ بقاعدة بيانات فارغة بلا بيانات نموذجية
{
  const orders = JSON.parse(store.get(companyDbKey('TAK7756', 'orders')) ?? '{}') as {
    orders?: unknown[]
    captains?: unknown[]
    debts?: unknown[]
  }
  assert.equal(orders.orders?.length, 0)
  assert.equal(orders.captains?.length, 0)
  assert.equal(orders.debts?.length, 0)
}

writeCompanySession({ companyId: 'TAK7756', role: 'manager' })
assert.deepEqual(readCompanySession(), { companyId: 'TAK7756', role: 'manager' })
store.set(SESSION_KEY, 'supervisor')
assert.deepEqual(readCompanySession(), { companyId: 'TARTOUS', role: 'supervisor' })

deleteCompanyDatabase('TAK7756')
assert.equal(loadCompanyDb('TAK7756'), null)
assert.equal(store.has(companyDbKey('TAK7756', 'orders')), false)
assert.equal(loadCompanyDb('TARTOUS') !== null, true)

console.log('companies logic ok')
