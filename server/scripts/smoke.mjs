// فحص دخاني شامل للخادم: المصادقة، الصلاحيات، التحقق من المدخلات، SQL injection،
// حدود الحجم (DoS)، التعارض، إبطال الجلسات، والرؤوس الأمنية.
// ينشئ شركة فحص مؤقتة عبر حساب المالك ثم يحذفها في النهاية. لا يحتاج بيانات الشركة التجريبية.
// التشغيل: node server/scripts/smoke.mjs   (أو SMOKE_BASE=https://... node server/scripts/smoke.mjs)
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:8787'
const OWNER_USER = process.env.SMOKE_OWNER_USER || 'owner'
const OWNER_PASS = process.env.SMOKE_OWNER_PASS || 'owner123'

let failures = 0
function check(name, condition, detail = '') {
  if (condition) console.log(`  ok  ${name}`)
  else {
    failures += 1
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function client() {
  let cookie = ''
  async function call(method, path, body, extra = {}) {
    const headers = { ...(body !== undefined && !extra.raw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(extra.headers || {}) }
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : extra.raw ? body : JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) {
      const pair = setCookie.split(';')[0]
      cookie = pair.endsWith('=') ? '' : pair
    }
    let data = null
    try {
      data = await response.json()
    } catch {
      data = null
    }
    return { status: response.status, data, headers: response.headers, setCookie }
  }
  return { call, get cookie() { return cookie } }
}

const suffix = `${String(Date.now()).slice(-4)}${Math.floor(Math.random() * 10)}`
const companyId = `SMK${suffix.slice(0, 4)}`
const managerUser = `sm${suffix}`
const managerPass = 'secret123'
let owner
let created = false

try {
  // ---------- أساسيات ورؤوس الحماية ----------
  const health = await fetch(`${BASE}/api/health`)
  const healthJson = await health.json()
  check('health', health.status === 200 && healthJson.ok === true && healthJson.db === 'postgres')
  check('nosniff header', health.headers.get('x-content-type-options') === 'nosniff')
  check('api no-store', (health.headers.get('cache-control') || '').includes('no-store'))

  const home = await fetch(`${BASE}/`)
  check('home page served', home.status === 200 && (home.headers.get('content-type') || '').includes('text/html'))
  const csp = home.headers.get('content-security-policy') || ''
  check('CSP is strict', csp.includes("script-src 'self'") && !csp.includes("script-src 'self' 'unsafe-inline'"), csp)
  check('frame denied', home.headers.get('x-frame-options') === 'DENY')
  check('referrer policy', home.headers.get('referrer-policy') === 'strict-origin-when-cross-origin')

  const admin = await fetch(`${BASE}/administrator/`)
  check('admin page served', admin.status === 200 && (await admin.text()).includes('admin-root'))

  const missing = await fetch(`${BASE}/api/does-not-exist`)
  check('unknown api is 404 json', missing.status === 404)

  // ---------- مدخلات خبيثة (SQL injection / أشكال خاطئة) ----------
  const guest = client()
  check('company requires login', (await guest.call('GET', '/api/company')).status === 401)
  check('office-state requires login', (await guest.call('GET', '/api/office-state')).status === 401)
  check('owner api requires login', (await guest.call('GET', '/api/owner/companies')).status === 401)

  const sqli = client()
  const sqliLogin = await sqli.call('POST', '/api/auth/company/login', {
    companyId: "TARTOUS' OR '1'='1",
    username: "' OR 1=1 --",
    password: "' OR '1'='1",
  })
  check('SQLi login rejected', sqliLogin.status === 401 && !sqliLogin.data?.ok, JSON.stringify(sqliLogin.data))
  const sqliOwner = await client().call('POST', '/api/auth/owner/login', { username: "owner' --", password: "' OR 1=1 --" })
  check('SQLi owner login rejected', sqliOwner.status === 401)
  const sqliPath = await guest.call('GET', "/api/owner/companies/1'%20OR%20'1'='1")
  check('SQLi path rejected', sqliPath.status === 401 || sqliPath.status === 404)

  const malformed = await fetch(`${BASE}/api/auth/company/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"companyId": "TARTOUS", ',
  })
  check('malformed JSON is 400', malformed.status === 400)

  const huge = 'x'.repeat(6 * 1024 * 1024 + 1000)
  const tooBig = await fetch(`${BASE}/api/auth/company/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: `{"companyId":"${huge}"}`,
  })
  check('oversized body is 413 (DoS guard)', tooBig.status === 413, `status ${tooBig.status}`)

  const nested = '['.repeat(5000) + ']'.repeat(5000)
  const deep = await fetch(`${BASE}/api/auth/company/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: nested,
  })
  check('deep JSON rejected', deep.status === 400, `status ${deep.status}`)

  const missingFields = await client().call('POST', '/api/auth/company/login', { companyId: '', username: '', password: '' })
  check('empty login fields rejected', missingFields.status === 400)
  const badCoords = await guest.call('GET', '/api/weather?latitude=999&longitude=abc')
  check('bad weather coords rejected', badCoords.status === 400)
  const noCoords = await guest.call('GET', '/api/weather')
  check('missing weather coords rejected', noCoords.status === 400)

  // ---------- المالك: إنشاء شركة فحص ----------
  owner = client()
  check('owner login', (await owner.call('POST', '/api/auth/owner/login', { username: OWNER_USER, password: OWNER_PASS })).status === 200)
  check('owner cannot be forged', (await client().call('GET', '/api/owner/companies')).status === 401)

  const today = new Date()
  const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const end = new Date(today.getTime() + 30 * 86400000)
  const ymdEnd = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
  const draft = {
    name: 'شركة الفحص',
    prefix: 'SMK',
    companyId,
    managerUsername: managerUser,
    managerPassword: managerPass,
    planId: 'month1',
    from: ymd,
    to: ymdEnd,
    active: true,
    paid: false,
  }
  const createdRes = await owner.call('POST', '/api/owner/companies', { draft })
  check('owner creates company', createdRes.status === 200 && createdRes.data?.record?.companyId === companyId, JSON.stringify(createdRes.data))
  created = createdRes.status === 200
  if (!created) throw new Error('cannot continue without test company')
  check('duplicate company rejected', (await owner.call('POST', '/api/owner/companies', { draft })).status === 400)

  const xssDraft = await owner.call('POST', '/api/owner/companies', { draft: { ...draft, companyId: `${companyId}X`, name: '<script>alert(1)</script>' } })
  // معرّف غير مطابق للبادئة يجب أن يُرفض؛ لا نتحقق من تخزين النص هنا لأنه يُهرَّب عند العرض.
  check('bad company id rejected', xssDraft.status === 400)

  // ---------- المدير: الدخول والحفظ ----------
  const manager = client()
  const badLogin = await manager.call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: 'wrong' })
  check('wrong password rejected', badLogin.status === 401)
  const login = await manager.call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: managerPass })
  check('manager login', login.status === 200 && login.data?.role === 'manager', JSON.stringify(login.data))
  const cookieHeader = login.setCookie || ''
  check('session cookie HttpOnly + SameSite + Path', /HttpOnly/i.test(cookieHeader) && /SameSite=Lax/i.test(cookieHeader) && /Path=\//.test(cookieHeader), cookieHeader)

  const loaded = await manager.call('GET', '/api/company')
  check('company doc loaded', loaded.status === 200 && loaded.data?.company?.companyId === companyId && Array.isArray(loaded.data?.officeState?.orders))
  check('no password leaked in company doc', !JSON.stringify(loaded.data).toLowerCase().includes('password'))
  const sessionCheck = await manager.call('GET', '/api/auth/session')
  check('session restored', sessionCheck.data?.session?.kind === 'company' && sessionCheck.data.session.role === 'manager')
  check('manager cannot call owner api', (await manager.call('GET', '/api/owner/companies')).status === 401)

  const doc = loaded.data.company
  const docBase = loaded.data.companyUpdatedAt
  const updatedDoc = { ...doc, office: 'مكتب طرطوس الرئيسي', settings: { ...doc.settings, commissionPercent: 8 } }
  const saveDoc = await manager.call('PUT', '/api/company', { company: updatedDoc, baseUpdatedAt: docBase })
  check('manager saves company doc', saveDoc.status === 200 && saveDoc.data?.ok === true, JSON.stringify(saveDoc.data))
  const reloaded = await manager.call('GET', '/api/company')
  check('company doc persisted', reloaded.data?.company?.settings?.commissionPercent === 8 && reloaded.data?.company?.office === 'مكتب طرطوس الرئيسي')

  const staleDoc = await manager.call('PUT', '/api/company', { company: updatedDoc, baseUpdatedAt: 1 })
  check('stale company save returns 409', staleDoc.status === 409 && staleDoc.data?.conflict === true)

  // حقول ضخمة/عميقة داخل وثيقة الشركة يجب أن تُرفض.
  const hugeDoc = await manager.call('PUT', '/api/company', { company: { ...updatedDoc, office: 'x'.repeat(3_000_000) } })
  check('oversized company field rejected', hugeDoc.status === 400)
  const badDoc = await manager.call('PUT', '/api/company', { company: { name: 'x' } })
  check('invalid company doc rejected', badDoc.status === 400)

  // حالة المكتب
  const state = loaded.data.officeState
  const stateBase = loaded.data.officeUpdatedAt
  const nextState = { ...state, expenses: [...state.expenses, { id: `smoke-${suffix}`, title: 'فحص', amount: 1000, at: Date.now(), note: '' }] }
  const saveState = await manager.call('PUT', '/api/office-state', { state: nextState, baseUpdatedAt: stateBase })
  check('office state saved', saveState.status === 200 && saveState.data?.ok === true, JSON.stringify(saveState.data))
  const stateBack = await manager.call('GET', '/api/office-state')
  check('office state persisted', stateBack.data?.state?.expenses?.some((item) => item.id === `smoke-${suffix}`))
  check('invalid office state rejected', (await manager.call('PUT', '/api/office-state', { state: { foo: 1 } })).status === 400)
  const staleState = await manager.call('PUT', '/api/office-state', { state: nextState, baseUpdatedAt: 1 })
  check('stale office save returns 409', staleState.status === 409 && staleState.data?.conflict === true)

  // ---------- المشرف: الصلاحيات ----------
  const supCreate = await manager.call('POST', '/api/company/users', {
    role: 'supervisor',
    username: `sup${suffix}`,
    name: 'مشرف الفحص',
    password: 'super123',
  })
  check('manager creates supervisor via users api', supCreate.status === 200, JSON.stringify(supCreate.data))
  const supervisor = client()
  const supLogin = await supervisor.call('POST', '/api/auth/company/login', { companyId, username: `sup${suffix}`, password: 'super123' })
  check('supervisor login', supLogin.status === 200 && supLogin.data?.role === 'supervisor', JSON.stringify(supLogin.data))
  check('supervisor cannot edit company doc', (await supervisor.call('PUT', '/api/company', { company: doc })).status === 403)
  check('supervisor cannot create users', (await supervisor.call('POST', '/api/company/users', { role: 'manager', username: 'hack', password: 'hack123' })).status === 403)
  check('supervisor can save office state', (await supervisor.call('PUT', '/api/office-state', { state: nextState })).status === 200)
  check('supervisor cannot use owner api', (await supervisor.call('GET', '/api/owner/companies')).status === 401)

  // تعطيل المشرف من وثيقة الشركة يبطل جلسته فوراً.
  const freshDoc = (await manager.call('GET', '/api/company')).data.company
  const disabledDoc = {
    ...freshDoc,
    supervisors: freshDoc.supervisors.map((item) => (item.username === `sup${suffix}` ? { ...item, active: false } : item)),
  }
  const disableRes = await manager.call('PUT', '/api/company', { company: disabledDoc })
  check('manager deactivates supervisor', disableRes.status === 200)
  check('deactivated supervisor session rejected', (await supervisor.call('GET', '/api/company')).status === 401)

  // ---------- تغيير كلمة مرور المدير يبطل الجلسة القديمة ----------
  const otherManager = client()
  check('second manager login', (await otherManager.call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: managerPass })).status === 200)
  const changePass = await manager.call('POST', '/api/company/users', {
    role: 'manager',
    username: managerUser,
    password: 'newsecret1',
    currentPassword: managerPass,
  })
  check('manager changes own password', changePass.status === 200, JSON.stringify(changePass.data))
  check('old manager session revoked', (await otherManager.call('GET', '/api/company')).status === 401)
  check('current manager session kept', (await manager.call('GET', '/api/company')).status === 200)
  check('wrong current password rejected', (await manager.call('POST', '/api/company/users', { role: 'manager', username: managerUser, password: 'another1', currentPassword: 'wrong' })).status === 400)

  const relogin = await client().call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: 'newsecret1' })
  check('new manager password works', relogin.status === 200)

  // ---------- حالة الشركة من المالك ----------
  check('owner edits company', (await owner.call('PATCH', `/api/owner/companies/${companyId}`, { draft: { ...draft, name: 'شركة الفحص المعدلة', managerPassword: 'newsecret1', paid: true } })).status === 200)
  check('owner holds company', (await owner.call('POST', `/api/owner/companies/${companyId}/status`, { status: 'hold' })).status === 200)
  check('held company login blocked', (await client().call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: 'newsecret1' })).status === 403)
  check('held company session revoked', (await manager.call('GET', '/api/company')).status === 401)
  check('owner reactivates company', (await owner.call('POST', `/api/owner/companies/${companyId}/status`, { status: 'active' })).status === 200)
  check('invalid status rejected', (await owner.call('POST', `/api/owner/companies/${companyId}/status`, { status: 'hacked' })).status === 400)

  // ---------- الخروج ----------
  const manager2 = client()
  await manager2.call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: 'newsecret1' })
  check('logout', (await manager2.call('POST', '/api/auth/logout')).status === 200 && (await manager2.call('GET', '/api/company')).status === 401)

  // ---------- حذف شركة الفحص قبل فحص حد الطلبات ----------
  const cleaned = await owner.call('DELETE', `/api/owner/companies/${companyId}`, { confirmText: companyId })
  check('owner deletes test company', cleaned.status === 200 && !cleaned.data?.registry?.companies?.some((c) => c.companyId === companyId))
  if (cleaned.status === 200) created = false
  check('deleted company cannot login', (await client().call('POST', '/api/auth/company/login', { companyId, username: managerUser, password: 'newsecret1' })).status === 401)

  // ---------- حد طلبات API (حماية DoS) — آخر فحص لأن الحظر مؤقت لدقيقة ----------
  let burstHit = false
  for (let i = 0; i < 700 && !burstHit; i += 1) {
    const res = await fetch(`${BASE}/api/health`)
    if (res.status === 429) burstHit = true
  }
  check('API rate limit returns 429 under burst', burstHit)
} catch (error) {
  failures += 1
  console.log('FAIL  unexpected error —', error?.stack || error)
} finally {
  // حذف شركة الفحص حتى لا تبقى بيانات زائدة.
  if (created && owner) {
    try {
      const confirmText = companyId
      const del = await owner.call('DELETE', `/api/owner/companies/${companyId}`, { confirmText })
      check('cleanup test company', del.status === 200)
    } catch (error) {
      console.log('FAIL  cleanup —', error?.message || error)
      failures += 1
    }
  }
}

console.log(failures === 0 ? '\nكل الفحوص نجحت.' : `\nفشل ${failures} فحصاً.`)
process.exit(failures === 0 ? 0 : 1)
