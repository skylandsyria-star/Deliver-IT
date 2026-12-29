import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { addDaysYmd, subscriptionFromRecord, todayYmd, type CompanyRecord } from './companies.ts'
import { hashPassword } from './security.ts'
import { createCompanySeed, createSeed } from './seed/seeders.mjs'

const { Pool } = pg

const here = dirname(fileURLToPath(import.meta.url))
const connectionString =
  process.env.DATABASE_URL || 'postgres://deliverit:deliverit@127.0.0.1:55432/deliverit'

export const pool = new Pool({
  connectionString,
  max: 10,
  // مهلات حتى لا يعلّق الطلب للأبد إذا تعطلت قاعدة البيانات.
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
  statement_timeout: 15_000,
  query_timeout: 15_000,
})

// خطأ مفاجئ في اتصال خامل لا يجب أن يُسقط الخادم.
pool.on('error', (error) => {
  console.error('[db] خطأ في اتصال خامل بقاعدة البيانات:', error.message)
})

export async function tx<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      // تجاهل فشل التراجع؛ الخطأ الأصلي أهم.
    }
    throw error
  } finally {
    client.release()
  }
}

export function todayUtcYmd(now = Date.now()) {
  return todayYmd(now)
}

export async function initDb(): Promise<void> {
  const schema = readFileSync(join(here, 'schema.sql'), 'utf8')
  await pool.query(schema)
  const now = Date.now()

  const owners = await pool.query<{ count: string }>('SELECT count(*)::text AS count FROM owner_accounts')
  if (owners.rows[0]?.count === '0') {
    // يمكن تعيين كلمة مرور المالك الأولى من البيئة (OWNER_PASSWORD) بدل الافتراضية التجريبية.
    const ownerPassword = process.env.OWNER_PASSWORD?.trim() || 'owner123'
    await pool.query('INSERT INTO owner_accounts (username, password_hash, created_at) VALUES ($1, $2, $3)', [
      'owner',
      await hashPassword(ownerPassword),
      now,
    ])
    console.log('[db] أُنشئ حساب المالك التجريبي.')
  }

  const companies = await pool.query<{ count: string }>('SELECT count(*)::text AS count FROM companies')
  if (companies.rows[0]?.count === '0') {
    await seedDemoCompany(now)
    console.log('[db] أُنشئت الشركة التجريبية TARTOUS.')
  }

  await migratePlaintextPasswords()
  await migrateSessionHashes()
  // الجلسات القديمة (سنة كاملة) تُقصّ إلى 30 يوماً من الآن؛ التمديد التلقائي يتكفل بالباقي.
  await pool.query('UPDATE sessions SET expires_at = LEAST(expires_at, $1)', [
    Date.now() + 30 * 24 * 60 * 60 * 1000,
  ])
}

// ترحيل لمرة واحدة: الرموز القديمة كانت نصاً صريحاً؛ نحذفها لأن البحث صار بالتجزئة.
async function migrateSessionHashes() {
  await pool.query('CREATE TABLE IF NOT EXISTS schema_meta (key text PRIMARY KEY, value text NOT NULL)')
  const done = await pool.query("SELECT 1 FROM schema_meta WHERE key = 'session_hash_v1'")
  if (done.rowCount) return
  await tx(async (client) => {
    await client.query('DELETE FROM sessions')
    await client.query("INSERT INTO schema_meta (key, value) VALUES ('session_hash_v1', '1') ON CONFLICT (key) DO NOTHING")
  })
  console.log('[db] رُحّلت جلسات الدخول إلى صيغة مجزّأة.')
}

// ترحيل لمرة واحدة: نقل أي كلمات مرور نصية صريحة من وثيقة الشركة إلى جدول company_users مجزّأة، ثم حذفها من الوثيقة.
async function migratePlaintextPasswords() {
  const rows = await pool.query<{ company_id: string; data: Record<string, unknown> }>(
    'SELECT company_id, data FROM company_dbs',
  )
  for (const row of rows.rows) {
    const data = row.data ?? {}
    let changed = false
    const manager = data.manager as { username?: string; password?: unknown } | undefined
    const supervisors = Array.isArray(data.supervisors) ? (data.supervisors as { username?: string; password?: unknown }[]) : []
    const accounts: { username: string; password: string; role: 'manager' | 'supervisor'; name: string; active: boolean }[] = []
    if (manager && typeof manager.password === 'string' && typeof manager.username === 'string') {
      accounts.push({
        username: manager.username,
        password: manager.password,
        role: 'manager',
        name: (manager as { name?: string }).name || 'مدير الشركة',
        active: true,
      })
      changed = true
    }
    for (const item of supervisors) {
      if (item && typeof item.password === 'string' && typeof item.username === 'string') {
        accounts.push({
          username: item.username,
          password: item.password,
          role: 'supervisor',
          name: (item as { name?: string }).name || item.username,
          active: (item as { active?: boolean }).active !== false,
        })
        changed = true
      }
    }
    if (!changed) continue
    const clean = { ...data }
    if (clean.manager && typeof clean.manager === 'object') {
      const { password: _drop, ...rest } = clean.manager as Record<string, unknown>
      clean.manager = rest
    }
    clean.supervisors = supervisors.map((item) => {
      if (!item || typeof item !== 'object') return item
      const { password: _drop, ...rest } = item as Record<string, unknown>
      return rest
    })
    await tx(async (client) => {
      for (const account of accounts) {
        const username = account.username.trim().toLowerCase()
        if (!username) continue
        await client.query(
          `INSERT INTO company_users (company_id, username, role, name, password_hash, active)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (company_id, username) DO NOTHING`,
          [row.company_id, username, account.role, account.name, await hashPassword(account.password), account.active],
        )
      }
      await client.query('UPDATE company_dbs SET data = $2::jsonb WHERE company_id = $1', [
        row.company_id,
        JSON.stringify(clean),
      ])
    })
    console.log(`[db] أُزيلت كلمات المرور النصية من وثيقة الشركة ${row.company_id}.`)
  }
}

async function seedDemoCompany(now: number) {
  const companyId = 'TARTOUS'
  const from = todayUtcYmd(now)
  const record: CompanyRecord = {
    companyId,
    name: 'شركة النموذج',
    managerUsername: 'manager',
    planId: 'year1',
    active: true,
    paid: true,
    from,
    to: addDaysYmd(from, 365),
    accountStatus: 'active',
    createdAt: now,
    updatedAt: now,
    haltedAt: null,
    paidAt: now,
  }
  const company = {
    ...createCompanySeed(now),
    companyId,
    subscription: subscriptionFromRecord(record, now),
  }
  const officeState = createSeed(now)
  const storedCompany = {
    ...company,
    manager: { name: company.manager.name, username: company.manager.username },
    supervisors: company.supervisors.map((item) => ({
      id: item.id,
      name: item.name,
      phone: item.phone,
      username: item.username,
      active: item.active,
    })),
  }
  await tx(async (client) => {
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
      JSON.stringify(storedCompany),
      now,
    ])
    await client.query('INSERT INTO office_states (company_id, data, updated_at) VALUES ($1, $2::jsonb, $3)', [
      companyId,
      JSON.stringify(officeState),
      now,
    ])
    const users: [string, 'manager' | 'supervisor', string, string, boolean][] = [
      [company.manager.username.toLowerCase(), 'manager', company.manager.name, company.manager.password, true],
      ...company.supervisors.map(
        (item): [string, 'supervisor', string, string, boolean] => [
          item.username.toLowerCase(),
          'supervisor',
          item.name,
          item.password,
          item.active,
        ],
      ),
    ]
    for (const [username, role, name, password, active] of users) {
      await client.query(
        `INSERT INTO company_users (company_id, username, role, name, password_hash, active)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (company_id, username) DO UPDATE SET role = $3, name = $4, password_hash = $5, active = $6`,
        [companyId, username, role, name, await hashPassword(password), active],
      )
    }
  })
}
