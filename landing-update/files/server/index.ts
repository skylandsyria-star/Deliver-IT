import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { type NextFunction, type Request, type Response } from 'express'
import { initDb, pool } from './db.ts'
import {
  createCompanyAccount,
  deleteCompanyAccount,
  getCompanyDoc,
  getCompanyRecord,
  getCompanyUpdatedAt,
  getOfficeState,
  getOfficeUpdatedAt,
  getPlans,
  listRegistry,
  setPlans,
  loginBlockReason,
  saveCompanyDocFromClient,
  saveCompanyUser,
  saveOfficeStateFromClient,
  setAccountStatus,
  setPaid,
  setSubscriptionActive,
  updateCompanyAccount,
  verifyCompanyUser,
  type AccountStatus,
  type CompanyDraft,
} from './companies.ts'
import { dummyPasswordHash, hashToken, parseCookies, randomToken, verifyPassword } from './security.ts'
import { logAudit } from './audit.ts'

const here = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT) || 8787
const COOKIE = 'deliverit_sid'
// الجلسة تنتهي بعد 30 يوماً بلا استخدام، وكل استخدام يمددها 30 يوماً جديدة.
const SESSION_DAYS = 30
const DAY = 24 * 60 * 60 * 1000
const SESSION_MS = SESSION_DAYS * DAY
// نجدّد تاريخ الانتهاء والكوكي مرة واحدة يومياً على الأكثر عند الاستخدام.
const SESSION_RENEW_AFTER = DAY

type SessionRow = {
  token: string
  kind: 'company' | 'owner'
  company_id: string | null
  username: string
  role: 'manager' | 'supervisor' | null
  expires_at: string | number
}

type AppSession = {
  token: string
  kind: 'company' | 'owner'
  companyId: string | null
  username: string
  role: 'manager' | 'supervisor' | null
}

const app = express()
app.disable('x-powered-by')
// خلف Nginx: نثق بوسيط واحد محلي حتى يصل IP الزائر الحقيقي إلى حدّ محاولات الدخول.
if (
  process.env.TRUST_PROXY === '1' ||
  process.env.TRUST_PROXY === 'true' ||
  process.env.NODE_ENV === 'production'
) {
  app.set('trust proxy', 1)
}

// رؤوس حماية لجميع الاستجابات.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "manifest-src 'self'",
      "worker-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  )
  if (isProdSecure()) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  next()
})

// في الإنتاج نمنع العمل عبر HTTP غير المشفّر (Nginx ينهي TLS ويمرر X-Forwarded-Proto).
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'production') {
    next()
    return
  }
  if (req.secure) {
    next()
    return
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    res.redirect(301, `https://${req.headers.host}${req.originalUrl}`)
    return
  }
  next(new HttpError(403, 'يجب استخدام HTTPS.'))
})

// استجابات الـ API لا تُخزّن في المتصفح أو الوسيط (بيانات حساسة).
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Pragma', 'no-cache')
  next()
})

app.use(express.json({ limit: '6mb' }))

function isProdSecure() {
  return process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production'
}

function setSessionCookie(res: Response, token: string, maxAgeMs: number) {
  const parts = [
    `${COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
  ]
  if (isProdSecure()) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

function clearSessionCookie(res: Response) {
  const parts = [`${COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (isProdSecure()) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

function sessionToken(req: Request): string | null {
  return parseCookies(req.headers.cookie)[COOKIE] ?? null
}

type SessionLoad = { session: AppSession | null; terminated?: 'expired' | 'inactive' | 'revoked' }

async function dropSession(token: string, res?: Response) {
  await pool.query('DELETE FROM sessions WHERE token = $1', [hashToken(token)])
  if (res) clearSessionCookie(res)
}

// يقرأ الجلسة ويتحقق من صلاحيتها: موجودة، غير منتهية، وصاحبها ما زال موجوداً ونشطاً وبنفس الدور.
async function readSession(req: Request, res?: Response): Promise<SessionLoad> {
  const token = sessionToken(req)
  if (!token) return { session: null }
  // الجدول يخزّن تجزئة الرمز فقط؛ نبحث بتجزئة الكوكي.
  const result = await pool.query<SessionRow>('SELECT * FROM sessions WHERE token = $1', [hashToken(token)])
  const row = result.rows[0]
  if (!row) return { session: null }
  const now = Date.now()
  const expiresAt = Number(row.expires_at)
  if (expiresAt <= now) {
    await dropSession(token, res)
    return { session: null, terminated: 'expired' }
  }
  if (row.kind === 'owner') {
    const owner = await pool.query('SELECT 1 FROM owner_accounts WHERE username = $1', [row.username])
    if (!owner.rowCount) {
      await dropSession(token, res)
      return { session: null, terminated: 'revoked' }
    }
  } else {
    const companyId = row.company_id
    if (!companyId) {
      await dropSession(token, res)
      return { session: null, terminated: 'revoked' }
    }
    const user = await pool.query<{ role: string; active: boolean }>(
      'SELECT role, active FROM company_users WHERE company_id = $1 AND username = $2',
      [companyId, row.username],
    )
    const account = user.rows[0]
    if (!account || account.role !== row.role) {
      await dropSession(token, res)
      return { session: null, terminated: 'revoked' }
    }
    if (!account.active) {
      await dropSession(token, res)
      return { session: null, terminated: 'inactive' }
    }
  }
  // تمديد تلقائي للجلسة النشطة: تاريخ انتهاء جديد في قاعدة البيانات وكوكي جديد في المتصفح.
  if (res && expiresAt - now < SESSION_MS - SESSION_RENEW_AFTER) {
    await pool.query('UPDATE sessions SET expires_at = $2 WHERE token = $1', [row.token, now + SESSION_MS])
    setSessionCookie(res, token, SESSION_MS)
  }
  return {
    session: { token: row.token, kind: row.kind, companyId: row.company_id, username: row.username, role: row.role },
  }
}

async function loadSession(req: Request, res?: Response): Promise<AppSession | null> {
  return (await readSession(req, res)).session
}

async function startSession(
  res: Response,
  data: { kind: 'company' | 'owner'; companyId: string | null; username: string; role: 'manager' | 'supervisor' | null },
) {
  const token = randomToken(32)
  const now = Date.now()
  const expiresAt = now + SESSION_MS
  await pool.query(
    `INSERT INTO sessions (token, kind, company_id, username, role, created_at, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [hashToken(token), data.kind, data.companyId, data.username, data.role, now, expiresAt],
  )
  setSessionCookie(res, token, SESSION_MS)
}

function route(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next)
  }
}

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// منع الطلبات المعدِّلة القادمة من مواقع أخرى (حماية إضافية مع SameSite).
app.use('/api', (req, _res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next()
    return
  }
  const origin = req.headers.origin
  if (!origin) {
    next()
    return
  }
  try {
    if (new URL(origin).host !== req.headers.host) {
      next(new HttpError(403, 'الطلب مرفوض.'))
      return
    }
    next()
  } catch {
    next(new HttpError(403, 'الطلب مرفوض.'))
  }
})

// حدّ عام لطلبات API لكل عنوان IP (حماية من الإغراق).
const API_WINDOW = 60 * 1000
const API_MAX = 600
const apiHits = new Map<string, { count: number; resetAt: number }>()

app.use('/api', (req, res, next) => {
  const key = req.ip ?? 'unknown'
  const now = Date.now()
  const entry = apiHits.get(key)
  if (!entry || entry.resetAt <= now) {
    apiHits.set(key, { count: 1, resetAt: now + API_WINDOW })
    next()
    return
  }
  entry.count += 1
  if (entry.count > API_MAX) {
    res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)))
    next(new HttpError(429, 'طلبات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.'))
    return
  }
  next()
})

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of apiHits) {
    if (entry.resetAt <= now) apiHits.delete(key)
  }
}, API_WINDOW).unref()

// حدّ لمحاولات الدخول الفاشلة لمنع تخمين كلمات المرور.
const LOGIN_WINDOW = 10 * 60 * 1000
const LOGIN_MAX = 8
const LOGIN_BLOCK = 10 * 60 * 1000
const loginAttempts = new Map<string, { count: number; first: number; blockedUntil: number }>()

function loginKey(req: Request, scope: string) {
  return `${scope}:${req.ip ?? 'unknown'}`
}

function checkLoginLimit(req: Request, scope: string) {
  const entry = loginAttempts.get(loginKey(req, scope))
  const now = Date.now()
  if (!entry) return
  if (entry.blockedUntil > now) {
    const minutes = Math.ceil((entry.blockedUntil - now) / 60000)
    throw new HttpError(429, `محاولات دخول كثيرة. جرّب مرة أخرى بعد ${minutes} دقيقة.`)
  }
  if (now - entry.first > LOGIN_WINDOW) loginAttempts.delete(loginKey(req, scope))
}

function recordLoginFailure(req: Request, scope: string) {
  const key = loginKey(req, scope)
  const now = Date.now()
  const entry = loginAttempts.get(key)
  if (!entry || now - entry.first > LOGIN_WINDOW) {
    loginAttempts.set(key, { count: 1, first: now, blockedUntil: 0 })
    return
  }
  entry.count += 1
  if (entry.count >= LOGIN_MAX) {
    entry.blockedUntil = now + LOGIN_BLOCK
    entry.count = 0
    entry.first = now
  }
}

function clearLoginFailures(req: Request, scope: string) {
  loginAttempts.delete(loginKey(req, scope))
}

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of loginAttempts) {
    if (entry.blockedUntil <= now && now - entry.first > LOGIN_WINDOW) loginAttempts.delete(key)
  }
}, LOGIN_WINDOW).unref()

async function requireCompany(req: Request, res: Response, roles?: ('manager' | 'supervisor')[]) {
  const { session, terminated } = await readSession(req, res)
  if (!session || session.kind !== 'company' || !session.companyId || !session.role) {
    if (terminated === 'inactive') throw new HttpError(403, 'حساب المشرف موقوف. راجع مدير الشركة.')
    throw new HttpError(401, 'انتهت الجلسة. سجّل الدخول مرة أخرى.')
  }
  if (roles && !roles.includes(session.role)) {
    throw new HttpError(403, 'ليست لديك صلاحية لهذا الإجراء.')
  }
  const record = await getCompanyRecord(session.companyId)
  if (!record) throw new HttpError(403, 'حساب هذه الشركة لم يعد موجوداً. راجع مدير التطبيق.')
  const block = loginBlockReason(record, Date.now())
  if (block) throw new HttpError(403, block)
  return { session, record }
}

async function requireOwner(req: Request, res: Response) {
  const session = await loadSession(req, res)
  if (!session || session.kind !== 'owner') {
    throw new HttpError(401, 'انتهت جلسة المالك. سجّل الدخول مرة أخرى.')
  }
  return session
}

// ---------- الصحة ----------

app.get(
  '/api/health',
  route(async (_req, res) => {
    await pool.query('SELECT 1')
    res.json({ ok: true, db: 'postgres', time: Date.now() })
  }),
)

// ---------- الطقس ----------
// نجلب الطقس من الخادم حتى لا يرسل متصفح المستخدم إحداثيات المكتب إلى طرف ثالث.
const weatherCache = new Map<string, { at: number; body: unknown }>()
const WEATHER_TTL = 10 * 60 * 1000

app.get(
  '/api/weather',
  route(async (req, res) => {
    const lat = Number(req.query.latitude)
    const lon = Number(req.query.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new HttpError(400, 'إحداثيات الموقع غير صحيحة.')
    }
    const key = `${lat.toFixed(3)},${lon.toFixed(3)}`
    const now = Date.now()
    const hit = weatherCache.get(key)
    if (hit && now - hit.at < WEATHER_TTL) {
      res.json(hit.body)
      return
    }
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
      '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_probability_max' +
      '&timezone=auto&forecast_days=1'
    let upstream: Awaited<ReturnType<typeof fetch>>
    try {
      upstream = await fetch(url, { signal: AbortSignal.timeout(6000) })
    } catch {
      throw new HttpError(502, 'تعذر جلب حالة الطقس.')
    }
    if (!upstream.ok) throw new HttpError(502, 'تعذر جلب حالة الطقس.')
    let body: unknown
    try {
      body = await upstream.json()
    } catch {
      throw new HttpError(502, 'تعذر جلب حالة الطقس.')
    }
    if (weatherCache.size > 200) weatherCache.clear()
    weatherCache.set(key, { at: now, body })
    res.json(body)
  }),
)

// ---------- المصادقة ----------

app.get(
  '/api/auth/session',
  route(async (req, res) => {
    const { session, terminated } = await readSession(req, res)
    if (!session) {
      if (terminated === 'inactive') {
        res.json({ session: null, blocked: 'حساب المشرف موقوف. راجع مدير الشركة.' })
        return
      }
      res.json({ session: null })
      return
    }
    if (session.kind === 'owner') {
      res.json({ session: { kind: 'owner', username: session.username }, registry: await listRegistry() })
      return
    }
    const companyId = session.companyId!
    const record = await getCompanyRecord(companyId)
    if (!record) {
      await pool.query('DELETE FROM sessions WHERE token = $1', [session.token])
      clearSessionCookie(res)
      res.json({ session: null, blocked: 'حساب هذه الشركة لم يعد موجوداً. راجع مدير التطبيق.' })
      return
    }
    const block = loginBlockReason(record, Date.now())
    if (block) {
      await pool.query('DELETE FROM sessions WHERE token = $1', [session.token])
      clearSessionCookie(res)
      res.json({ session: null, blocked: block })
      return
    }
    res.json({
      session: { kind: 'company', companyId, role: session.role, username: session.username },
      company: await getCompanyDoc(companyId),
      officeState: await getOfficeState(companyId),
      companyUpdatedAt: await getCompanyUpdatedAt(companyId),
      officeUpdatedAt: await getOfficeUpdatedAt(companyId),
      record,
    })
  }),
)

app.post(
  '/api/auth/company/login',
  route(async (req, res) => {
    const { companyId, username, password } = (req.body ?? {}) as Record<string, unknown>
    const id = String(companyId ?? '').trim().toUpperCase()
    const name = String(username ?? '').trim()
    const pass = String(password ?? '')
    if (!id) throw new HttpError(400, 'اكتب معرف الشركة.')
    if (!name) throw new HttpError(400, 'اكتب اسم المستخدم.')
    if (!pass) throw new HttpError(400, 'اكتب كلمة المرور.')
    checkLoginLimit(req, 'company-login')
    const record = await getCompanyRecord(id)
    if (!record) {
      // نقارن مع تجزئة وهمية حتى لا يكشف زمن الاستجابة أن معرف الشركة غير موجود.
      await verifyPassword(pass, await dummyPasswordHash())
      recordLoginFailure(req, 'company-login')
      throw new HttpError(401, 'بيانات الدخول غير صحيحة.')
    }
    const block = loginBlockReason(record, Date.now())
    if (block) throw new HttpError(403, block)
    const user = await verifyCompanyUser(id, name)
    const passwordOk = user ? await verifyPassword(pass, user.password_hash) : false
    if (!user) await verifyPassword(pass, await dummyPasswordHash())
    if (!user || !passwordOk) {
      recordLoginFailure(req, 'company-login')
      void logAudit(name, id, 'login.failed')
      throw new HttpError(401, 'بيانات الدخول غير صحيحة.')
    }
    if (user.role === 'supervisor' && !user.active) {
      throw new HttpError(403, 'حساب المشرف موقوف. راجع مدير الشركة.')
    }
    clearLoginFailures(req, 'company-login')
    await startSession(res, { kind: 'company', companyId: id, username: user.username, role: user.role })
    void logAudit(user.username, id, 'login.success', { role: user.role })
    res.json({ ok: true, role: user.role, name: user.name, companyId: id })
  }),
)

app.post(
  '/api/auth/owner/login',
  route(async (req, res) => {
    const { username, password } = (req.body ?? {}) as Record<string, unknown>
    const name = String(username ?? '').trim()
    const pass = String(password ?? '')
    if (!name) throw new HttpError(400, 'اكتب اسم المستخدم.')
    if (!pass) throw new HttpError(400, 'اكتب كلمة المرور.')
    checkLoginLimit(req, 'owner-login')
    const result = await pool.query<{ username: string; password_hash: string }>(
      'SELECT username, password_hash FROM owner_accounts WHERE username = $1',
      [name.toLowerCase()],
    )
    const owner = result.rows[0]
    const ownerOk = owner ? await verifyPassword(pass, owner.password_hash) : false
    if (!owner) await verifyPassword(pass, await dummyPasswordHash())
    if (!owner || !ownerOk) {
      recordLoginFailure(req, 'owner-login')
      void logAudit(name, null, 'owner.login.failed')
      throw new HttpError(401, 'بيانات الدخول غير صحيحة.')
    }
    clearLoginFailures(req, 'owner-login')
    await startSession(res, { kind: 'owner', companyId: null, username: owner.username, role: null })
    void logAudit(owner.username, null, 'owner.login.success')
    res.json({ ok: true, username: owner.username })
  }),
)

app.post(
  '/api/auth/logout',
  route(async (req, res) => {
    const loaded = await readSession(req, res)
    const token = sessionToken(req)
    if (token) await dropSession(token)
    clearSessionCookie(res)
    if (loaded.session) {
      void logAudit(loaded.session.username, loaded.session.companyId, 'logout.success')
    }
    res.json({ ok: true })
  }),
)

// ---------- واجهة الشركة ----------

app.get(
  '/api/company',
  route(async (req, res) => {
    const { session, record } = await requireCompany(req, res)
    const companyId = session.companyId!
    const company = await getCompanyDoc(companyId)
    if (!company) throw new HttpError(404, 'قاعدة بيانات الشركة غير موجودة. راجع مدير التطبيق.')
    res.json({
      company,
      officeState: await getOfficeState(companyId),
      companyUpdatedAt: await getCompanyUpdatedAt(companyId),
      officeUpdatedAt: await getOfficeUpdatedAt(companyId),
      record,
    })
  }),
)

app.get(
  '/api/company/status',
  route(async (req, res) => {
    const { session, terminated } = await readSession(req, res)
    if (!session || session.kind !== 'company' || !session.companyId) {
      res.json({
        blocked: terminated === 'inactive' ? 'حساب المشرف موقوف. راجع مدير الشركة.' : 'انتهت الجلسة. سجّل الدخول مرة أخرى.',
      })
      return
    }
    const record = await getCompanyRecord(session.companyId)
    if (!record) {
      res.json({ blocked: 'حساب هذه الشركة لم يعد موجوداً. راجع مدير التطبيق.' })
      return
    }
    res.json({ blocked: loginBlockReason(record, Date.now()) })
  }),
)

app.put(
  '/api/company',
  route(async (req, res) => {
    const { session } = await requireCompany(req, res, ['manager'])
    const body = (req.body ?? {}) as Record<string, unknown>
    const base = typeof body.baseUpdatedAt === 'number' ? body.baseUpdatedAt : undefined
    const result = await saveCompanyDocFromClient(session.companyId!, body.company, 'manager', session.token, base)
    if (!result.ok) {
      if (result.conflict) {
        res.status(409).json({ error: result.error, conflict: true, updatedAt: result.updatedAt })
        return
      }
      throw new HttpError(400, result.error)
    }
    void logAudit(session.username, session.companyId, 'company.save')
    res.json(result)
  }),
)

// إنشاء حساب مشرف أو تغيير كلمة المرور (للمدير فقط).
app.post(
  '/api/company/users',
  route(async (req, res) => {
    const { session } = await requireCompany(req, res, ['manager'])
    const body = (req.body ?? {}) as Record<string, unknown>
    const result = await saveCompanyUser(session.companyId!, {
      role: body.role === 'manager' ? 'manager' : 'supervisor',
      username: String(body.username ?? ''),
      name: typeof body.name === 'string' ? body.name : undefined,
      password: typeof body.password === 'string' ? body.password : undefined,
      previousUsername: typeof body.previousUsername === 'string' ? body.previousUsername : undefined,
      currentPassword: typeof body.currentPassword === 'string' ? body.currentPassword : undefined,
      actorUsername: session.username,
      sessionToken: session.token,
    })
    if (!result.ok) throw new HttpError(400, result.error)
    void logAudit(session.username, session.companyId, 'company.user.save', {
      role: body.role === 'manager' ? 'manager' : 'supervisor',
      username: String(body.username ?? '').slice(0, 60),
      previousUsername: typeof body.previousUsername === 'string' ? body.previousUsername.slice(0, 60) : undefined,
      passwordChanged: typeof body.password === 'string' && body.password.length > 0,
    })
    res.json(result)
  }),
)

app.get(
  '/api/office-state',
  route(async (req, res) => {
    const { session } = await requireCompany(req, res)
    const state = await getOfficeState(session.companyId!)
    if (!state) throw new HttpError(404, 'قاعدة بيانات المكتب غير موجودة.')
    res.json({ state, updatedAt: await getOfficeUpdatedAt(session.companyId!) })
  }),
)

app.put(
  '/api/office-state',
  route(async (req, res) => {
    const { session } = await requireCompany(req, res)
    const body = (req.body ?? {}) as Record<string, unknown>
    const base = typeof body.baseUpdatedAt === 'number' ? body.baseUpdatedAt : undefined
    const result = await saveOfficeStateFromClient(session.companyId!, body.state, base)
    if (!result.ok) {
      if (result.conflict) {
        res.status(409).json({ error: result.error, conflict: true, updatedAt: result.updatedAt })
        return
      }
      throw new HttpError(400, result.error)
    }
    res.json(result)
  }),
)

// ---------- واجهة المالك ----------

app.get(
  '/api/owner/companies',
  route(async (req, res) => {
    await requireOwner(req, res)
    res.json({ registry: await listRegistry() })
  }),
)

app.post(
  '/api/owner/companies',
  route(async (req, res) => {
    await requireOwner(req, res)
    const draft = (req.body ?? {}).draft as CompanyDraft
    if (!draft || typeof draft !== 'object') throw new HttpError(400, 'بيانات الشركة ناقصة.')
    const owner = await requireOwner(req, res)
    const result = await createCompanyAccount(draft, Date.now())
    if (!result.ok) {
      res.status(400).json({ error: result.error, errors: result.errors })
      return
    }
    void logAudit(owner.username, null, 'owner.company.create', { companyId: result.record.companyId })
    res.json(result)
  }),
)

app.patch(
  '/api/owner/companies/:id',
  route(async (req, res) => {
    await requireOwner(req, res)
    const draft = (req.body ?? {}).draft as CompanyDraft
    if (!draft || typeof draft !== 'object') throw new HttpError(400, 'بيانات الشركة ناقصة.')
    const owner = await requireOwner(req, res)
    const result = await updateCompanyAccount(String(req.params.id).toUpperCase(), draft, Date.now())
    if (!result.ok) {
      res.status(400).json({ error: result.error })
      return
    }
    void logAudit(owner.username, String(req.params.id).toUpperCase(), 'owner.company.update')
    res.json(result)
  }),
)

app.post(
  '/api/owner/companies/:id/status',
  route(async (req, res) => {
    await requireOwner(req, res)
    const status = String((req.body ?? {}).status ?? '') as AccountStatus
    if (status !== 'active' && status !== 'hold' && status !== 'stopped') {
      throw new HttpError(400, 'حالة الحساب غير صحيحة.')
    }
    const owner = await requireOwner(req, res)
    const result = await setAccountStatus(String(req.params.id).toUpperCase(), status, Date.now())
    if (!result.ok) {
      res.status(400).json({ error: result.error })
      return
    }
    void logAudit(owner.username, String(req.params.id).toUpperCase(), 'owner.company.status', { status })
    res.json(result)
  }),
)

app.post(
  '/api/owner/companies/:id/paid',
  route(async (req, res) => {
    await requireOwner(req, res)
    const paid = Boolean((req.body ?? {}).paid)
    const owner = await requireOwner(req, res)
    const result = await setPaid(String(req.params.id).toUpperCase(), paid, Date.now())
    if (!result.ok) {
      res.status(400).json({ error: result.error })
      return
    }
    void logAudit(owner.username, String(req.params.id).toUpperCase(), 'owner.company.paid', { paid })
    res.json(result)
  }),
)

app.post(
  '/api/owner/companies/:id/active',
  route(async (req, res) => {
    await requireOwner(req, res)
    const active = Boolean((req.body ?? {}).active)
    const owner = await requireOwner(req, res)
    const result = await setSubscriptionActive(String(req.params.id).toUpperCase(), active, Date.now())
    if (!result.ok) {
      res.status(400).json({ error: result.error })
      return
    }
    void logAudit(owner.username, String(req.params.id).toUpperCase(), 'owner.company.active', { active })
    res.json(result)
  }),
)

app.delete(
  '/api/owner/companies/:id',
  route(async (req, res) => {
    await requireOwner(req, res)
    const confirmText = String((req.body ?? {}).confirmText ?? '')
    const owner = await requireOwner(req, res)
    const result = await deleteCompanyAccount(String(req.params.id).toUpperCase(), confirmText)
    if (!result.ok) {
      res.status(400).json({ error: result.error })
      return
    }
    void logAudit(owner.username, String(req.params.id).toUpperCase(), 'owner.company.delete')
    res.json(result)
  }),
)

// ---------- الباقات (عامة + مالك) ----------
app.get(
  '/api/plans',
  route(async (_req, res) => {
    res.json({ plans: await getPlans() })
  }),
)

app.put(
  '/api/owner/plans',
  route(async (req, res) => {
    const owner = await requireOwner(req, res)
    const plans = await setPlans((req.body ?? {}).plans)
    void logAudit(owner.username, null, 'owner.plans.update')
    res.json({ plans })
  }),
)

app.use('/api', (_req, _res, next) => {
  next(new HttpError(404, 'المسار غير موجود.'))
})

// تقديم الواجهة المبنية (dist) عند وجودها، للعمل على منفذ واحد.
const distDir = resolve(here, '../dist')
if (existsSync(join(distDir, 'index.html'))) {
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache')
        }
      },
    }),
  )
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-cache')
    if (req.path === '/administrator' || req.path.startsWith('/administrator/')) {
      res.sendFile('index.html', { root: join(distDir, 'administrator') })
      return
    }
    res.sendFile('index.html', { root: distDir })
  })
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) {
    res.end()
    return
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  const status = (error as { status?: number; statusCode?: number }).status ?? (error as { statusCode?: number }).statusCode
  if (status === 400) {
    res.status(400).json({ error: 'تعذر قراءة البيانات المرسلة.' })
    return
  }
  if (status === 413) {
    res.status(413).json({ error: 'حجم البيانات كبير جداً.' })
    return
  }
  if (status === 415) {
    res.status(415).json({ error: 'نوع البيانات غير مدعوم.' })
    return
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: 'الطلب غير صالح.' })
    return
  }
  console.error('[api] خطأ غير متوقع:', error)
  res.status(500).json({ error: 'حدث خطأ في الخادم. حاول مرة أخرى.' })
})

async function main() {
  await initDb()
  // تنظيف الجلسات المنتهية عند الإقلاع.
  await pool.query('DELETE FROM sessions WHERE expires_at <= $1', [Date.now()])
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`[api] خادم Deliver-IT يعمل على http://127.0.0.1:${PORT}`)
    console.log(`[api] قاعدة البيانات: PostgreSQL (${process.env.DATABASE_URL ? 'DATABASE_URL' : 'الافتراضية'})`)
  })

  // إغلاق لطيف: نوقف استقبال الطلبات الجديدة، ننهي الجارية، ثم نغلق اتصالات القاعدة.
  let shuttingDown = false
  const shutdown = (signal: string) => {
    if (shuttingDown) return
    shuttingDown = true
    console.log(`[api] إشارة ${signal}: جارٍ الإغلاق...`)
    const force = setTimeout(() => {
      console.error('[api] انتهت مهلة الإغلاق؛ خروج اضطراري.')
      process.exit(1)
    }, 10_000)
    force.unref()
    server.close(async (error) => {
      if (error) console.error('[api] خطأ أثناء إغلاق الخادم:', error.message)
      try {
        await pool.end()
      } catch (closeError) {
        console.error('[api] خطأ أثناء إغلاق قاعدة البيانات:', (closeError as Error).message)
      }
      clearTimeout(force)
      console.log('[api] أُغلق الخادم بهدوء.')
      process.exit(error ? 1 : 0)
    })
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

// شبكة أمان أخيرة: أي خطأ غير ملتقط يُسجَّل ولا يترك الخادم معلقاً بصمت.
process.on('unhandledRejection', (reason) => {
  console.error('[api] وعد مرفوض بلا معالجة:', reason)
})
process.on('uncaughtException', (error) => {
  console.error('[api] خطأ غير ملتقط:', error)
})

main().catch((error) => {
  console.error('[api] فشل الإقلاع:', error)
  process.exit(1)
})
