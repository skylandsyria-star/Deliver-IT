import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { DateField } from './DateField'
import {
  PLANS,
  type PlanConfig,
  accountStatusLabel,
  addDaysYmd,
  daysLeft,
  firstDraftError,
  formatYmd,
  loadRegistry,
  planDays,
  planLabel,
  subscriptionState,
  subscriptionStateLabel,
  todayYmd,
  validateCompanyDraft,
  validatePrefix,
  tryGenerateCompanyId,
  type CompanyDraft,
  type CompanyRecord,
  type DraftErrors,
  type PlanId,
  type Registry,
} from './companies'
import { api, errorMessage } from '../api'
import { BrandLogo } from '../ui/BrandLogo'

type Notice = { tone: 'ok' | 'bad'; text: string } | null
type View = { mode: 'list' } | { mode: 'create' } | { mode: 'edit'; id: string }
type ConfirmKind = 'hold' | 'stop' | 'resume' | 'delete'
type ConfirmState = { kind: ConfirmKind; id: string }

function emptyDraft(): CompanyDraft {
  const from = todayYmd()
  return {
    name: '',
    prefix: '',
    managerUsername: '',
    managerPassword: '',
    planId: '',
    from,
    to: addDaysYmd(from, 30),
    active: true,
    paid: false,
  }
}

function draftFromRecord(record: CompanyRecord): CompanyDraft {
  return {
    name: record.name,
    prefix: record.companyId.slice(0, 3),
    managerUsername: record.managerUsername,
    managerPassword: '',
    planId: record.planId,
    from: record.from,
    to: record.to,
    active: record.active,
    paid: record.paid,
  }
}

export function AdminApp({ username, onLeave }: { username: string; onLeave: () => void }) {
  const [registry, setRegistry] = useState<Registry>(() => loadRegistry())
  const [view, setView] = useState<View>({ mode: 'list' })
  const [notice, setNotice] = useState<Notice>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [tab, setTab] = useState<'companies' | 'plans'>('companies')
  const [plans, setPlans] = useState<PlanConfig[]>([])
  const [plansLoading, setPlansLoading] = useState(false)
  const [plansNotice, setPlansNotice] = useState<Notice>(null)

  useEffect(() => {
    if (!confirm) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirm(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirm])

  useEffect(() => {
    let alive = true
    setPlansLoading(true)
    api<{ plans: PlanConfig[] }>('/api/plans')
      .then((data) => {
        if (alive) setPlans(data.plans)
      })
      .catch(() => {
        if (alive) setPlans([])
      })
      .finally(() => {
        if (alive) setPlansLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // سجل الشركات يأتي من الخادم (PostgreSQL)؛ النسخة المحلية مجرد ذاكرة مؤقتة.
  useEffect(() => {
    let alive = true
    api<{ registry: Registry }>('/api/owner/companies')
      .then((data) => {
        if (alive) setRegistry(data.registry)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const now = Date.now()
  const companies = registry.companies

  function findRecord(source: Registry, id: string) {
    return source.companies.find((item) => item.companyId === id) ?? null
  }

  async function createCompany(draft: CompanyDraft): Promise<string | null> {
    try {
      const result = await api<{ registry: Registry; message: string }>('/api/owner/companies', {
        method: 'POST',
        body: { draft },
      })
      setRegistry(result.registry)
      setNotice({ tone: 'ok', text: result.message })
      setView({ mode: 'list' })
      return null
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function updateCompany(id: string, draft: CompanyDraft): Promise<string | null> {
    try {
      const result = await api<{ registry: Registry; message: string }>(
        `/api/owner/companies/${encodeURIComponent(id)}`,
        { method: 'PATCH', body: { draft } },
      )
      setRegistry(result.registry)
      setNotice({ tone: 'ok', text: result.message })
      setView({ mode: 'list' })
      return null
    } catch (error) {
      return errorMessage(error)
    }
  }

  async function togglePaid(record: CompanyRecord) {
    try {
      const result = await api<{ registry: Registry; message: string }>(
        `/api/owner/companies/${encodeURIComponent(record.companyId)}/paid`,
        { method: 'POST', body: { paid: !record.paid } },
      )
      setRegistry(result.registry)
      setNotice({ tone: 'ok', text: result.message })
    } catch (error) {
      setNotice({ tone: 'bad', text: errorMessage(error) })
    }
  }

  async function toggleActive(record: CompanyRecord) {
    try {
      const result = await api<{ registry: Registry; message: string }>(
        `/api/owner/companies/${encodeURIComponent(record.companyId)}/active`,
        { method: 'POST', body: { active: !record.active } },
      )
      setRegistry(result.registry)
      setNotice({ tone: 'ok', text: result.message })
    } catch (error) {
      setNotice({ tone: 'bad', text: errorMessage(error) })
    }
  }

  async function confirmStatus(kind: ConfirmKind, id: string): Promise<string | null> {
    const next = kind === 'hold' ? 'hold' : kind === 'stop' ? 'stopped' : 'active'
    try {
      const result = await api<{ registry: Registry; message: string }>(
        `/api/owner/companies/${encodeURIComponent(id)}/status`,
        { method: 'POST', body: { status: next } },
      )
      setRegistry(result.registry)
      setNotice({ tone: 'ok', text: result.message })
      setConfirm(null)
      return null
    } catch (error) {
      const message = errorMessage(error)
      setNotice({ tone: 'bad', text: message })
      return message
    }
  }

  async function confirmDelete(id: string, confirmText: string): Promise<string | null> {
    try {
      const result = await api<{ registry: Registry; message: string }>(
        `/api/owner/companies/${encodeURIComponent(id)}`,
        { method: 'DELETE', body: { confirmText } },
      )
      setRegistry(result.registry)
      setNotice({ tone: 'ok', text: result.message })
      setConfirm(null)
      if (view.mode === 'edit' && view.id === id) setView({ mode: 'list' })
      return null
    } catch (error) {
      const message = errorMessage(error)
      setNotice({ tone: 'bad', text: message })
      return message
    }
  }

  const stats = {
    total: companies.length,
    running: companies.filter((item) => item.accountStatus === 'active' && subscriptionState(item, now) === 'active')
      .length,
    halted: companies.filter((item) => item.accountStatus !== 'active').length,
    unpaid: companies.filter((item) => !item.paid).length,
  }

  const query = search.trim().toLowerCase()
  const visible = companies.filter((item) => {
    if (query && !item.name.toLowerCase().includes(query) && !item.companyId.toLowerCase().includes(query)) {
      return false
    }
    const state = subscriptionState(item, now)
    if (filter === 'active') return item.accountStatus === 'active' && state === 'active'
    if (filter === 'hold') return item.accountStatus === 'hold'
    if (filter === 'stopped') return item.accountStatus === 'stopped'
    if (filter === 'expired') return state === 'expired'
    if (filter === 'unpaid') return !item.paid
    return true
  })

  const editing = view.mode === 'edit' ? findRecord(registry, view.id) : null
  const confirmRecord = confirm ? findRecord(registry, confirm.id) : null

  return (
    <div className="adm-app-stage" data-testid="owner-home">
      <div className="adm-glow adm-glow-a" aria-hidden="true" />
      <div className="adm-glow adm-glow-b" aria-hidden="true" />
      <div className="adm-grid" aria-hidden="true" />

      <header className="adm-topbar">
        <div className="adm-topbar-brand">
          <BrandLogo className="adm-topbar-logo" />
          <small>إدارة المنصة</small>
        </div>
        <div className="adm-topbar-actions">
          <span className="adm-owner-chip">
            <i />
            {username}
          </span>
          <a className="adm-link" href="/login">
            واجهة الشركات
          </a>
          <button type="button" className="adm-logout" data-testid="owner-leave" onClick={onLeave}>
            تسجيل الخروج
          </button>
        </div>
      </header>

      <main className="adm-content">
        {notice ? (
          <div className={notice.tone === 'ok' ? 'adm-notice ok' : 'adm-notice bad'} role="status" data-testid="admin-notice">
            <span>{notice.text}</span>
            <button type="button" aria-label="إغلاق التنبيه" onClick={() => setNotice(null)}>
              ×
            </button>
          </div>
        ) : null}

        <div className="adm-tabs" role="tablist" aria-label="أقسام لوحة المالك">
          <button type="button" className={tab === 'companies' ? 'active' : ''} onClick={() => setTab('companies')}>الشركات</button>
          <button type="button" className={tab === 'plans' ? 'active' : ''} onClick={() => setTab('plans')}>الباقات والأسعار</button>
        </div>

        {tab === 'plans' ? (
          <PlansEditor
            plans={plans}
            loading={plansLoading}
            notice={plansNotice}
            onSave={async (next) => {
              try {
                const result = await api<{ plans: PlanConfig[] }>('/api/owner/plans', {
                  method: 'PUT',
                  body: { plans: next },
                })
                setPlans(result.plans)
                setPlansNotice({ tone: 'ok', text: 'حُفظت الباقات.' })
                return null
              } catch (error) {
                const msg = errorMessage(error)
                setPlansNotice({ tone: 'bad', text: msg })
                return msg
              }
            }}
          />
        ) : view.mode === 'list' ? (
          <>
            <section className="adm-hero">
              <div>
                <p className="adm-kicker">لوحة المالك</p>
                <h1>الشركات والاشتراكات</h1>
                <p className="adm-lead">أنشئ الشركات، وتابع اشتراكاتها ومدفوعاتها، وتحكم بحالة كل حساب.</p>
              </div>
              <button
                type="button"
                className="adm-submit adm-submit-inline"
                data-testid="admin-new-company"
                onClick={() => {
                  setNotice(null)
                  setView({ mode: 'create' })
                }}
              >
                + شركة جديدة
              </button>
            </section>

            <section className="adm-stats" aria-label="ملخص الشركات">
              <article className="adm-stat">
                <span>إجمالي الشركات</span>
                <strong>{stats.total}</strong>
              </article>
              <article className="adm-stat">
                <span>اشتراكات سارية</span>
                <strong>{stats.running}</strong>
              </article>
              <article className="adm-stat">
                <span>حسابات معلّقة أو موقوفة</span>
                <strong>{stats.halted}</strong>
              </article>
              <article className="adm-stat">
                <span>اشتراكات غير مدفوعة</span>
                <strong>{stats.unpaid}</strong>
              </article>
            </section>

            <section className="adm-toolbar" aria-label="بحث وتصفية">
              <label className="adm-search">
                <span className="sr-only">ابحث عن شركة</span>
                <input
                  data-testid="admin-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ابحث بالاسم أو معرف الشركة..."
                />
              </label>
              <select
                className="adm-select adm-filter"
                data-testid="admin-filter"
                aria-label="تصفية الشركات"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="all">كل الشركات</option>
                <option value="active">اشتراك ساري وحساب نشط</option>
                <option value="hold">تعليق مؤقت</option>
                <option value="stopped">موقوفة</option>
                <option value="expired">اشتراك منتهٍ</option>
                <option value="unpaid">غير مدفوعة</option>
              </select>
            </section>

            {companies.length === 0 ? (
              <div className="adm-empty">
                <h2>لا شركات بعد</h2>
                <p>ابدأ بإنشاء أول شركة. النظام يولد معرف الشركة وينشئ لها قاعدة بيانات مستقلة.</p>
                <button type="button" className="adm-submit adm-submit-inline" onClick={() => setView({ mode: 'create' })}>
                  + شركة جديدة
                </button>
              </div>
            ) : visible.length === 0 ? (
              <div className="adm-empty">
                <h2>لا نتائج</h2>
                <p>لا توجد شركة تطابق البحث أو التصفية.</p>
              </div>
            ) : (
              <section className="adm-list" aria-label="قائمة الشركات">
                {visible.map((record) => {
                  const state = subscriptionState(record, now)
                  const left = daysLeft(record, now)
                  return (
                    <article key={record.companyId} className="adm-company" data-testid={`company-card-${record.companyId}`}>
                      <header className="adm-company-head">
                        <div className="adm-company-id">
                          <span>معرف الشركة</span>
                          <b dir="ltr" className="num">{record.companyId}</b>
                        </div>
                        <div className="adm-company-title">
                          <h3>{record.name}</h3>
                          <p>
                            {planLabel(record.planId)} · مدير الشركة: <b dir="ltr">{record.managerUsername}</b>
                          </p>
                        </div>
                        <div className="adm-chips">
                          <span className={`adm-chip tone-${record.accountStatus}`}>{accountStatusLabel(record.accountStatus)}</span>
                          <span className={`adm-chip tone-sub-${state}`}>{subscriptionStateLabel(state)}</span>
                          <span className={`adm-chip ${record.paid ? 'tone-paid' : 'tone-unpaid'}`}>
                            {record.paid ? 'مدفوع' : 'غير مدفوع'}
                          </span>
                        </div>
                      </header>

                      <div className="adm-company-range">
                        <span>
                          من <b className="num" dir="ltr">{formatYmd(record.from)}</b>
                        </span>
                        <span className="adm-range-sep" aria-hidden="true" />
                        <span>
                          إلى <b className="num" dir="ltr">{formatYmd(record.to)}</b>
                        </span>
                        <span className="adm-range-note">
                          {state === 'active'
                            ? `متبقي ${left} ${left === 1 ? 'يوم' : 'يوماً'}`
                            : state === 'pending'
                              ? 'لم يبدأ بعد'
                              : state === 'expired'
                                ? 'انتهت الفترة'
                                : 'التفعيل ملغى'}
                        </span>
                      </div>

                      <footer className="adm-company-actions">
                        <div className="adm-action-group">
                          <span className="adm-group-label">الاشتراك</span>
                          <button
                            type="button"
                            className={`adm-toggle${record.active ? ' on' : ''}`}
                            role="switch"
                            aria-checked={record.active}
                            data-testid={`company-active-${record.companyId}`}
                            onClick={() => toggleActive(record)}
                          >
                            <i />
                            {record.active ? 'مفعّل' : 'غير مفعّل'}
                          </button>
                          <button
                            type="button"
                            className={`adm-toggle${record.paid ? ' on gold' : ''}`}
                            role="switch"
                            aria-checked={record.paid}
                            data-testid={`company-paid-${record.companyId}`}
                            onClick={() => togglePaid(record)}
                          >
                            <i />
                            {record.paid ? 'مدفوع' : 'غير مدفوع'}
                          </button>
                          <button
                            type="button"
                            className="adm-mini"
                            data-testid={`company-edit-${record.companyId}`}
                            onClick={() => {
                              setNotice(null)
                              setView({ mode: 'edit', id: record.companyId })
                            }}
                          >
                            تعديل
                          </button>
                        </div>
                        <div className="adm-action-group">
                          <span className="adm-group-label">الحساب</span>
                          {record.accountStatus !== 'active' ? (
                            <button
                              type="button"
                              className="adm-mini ok"
                              data-testid={`company-resume-${record.companyId}`}
                              onClick={() => setConfirm({ kind: 'resume', id: record.companyId })}
                            >
                              استئناف
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="adm-mini warn"
                              data-testid={`company-hold-${record.companyId}`}
                              onClick={() => setConfirm({ kind: 'hold', id: record.companyId })}
                            >
                              تعليق مؤقت
                            </button>
                          )}
                          {record.accountStatus !== 'stopped' ? (
                            <button
                              type="button"
                              className="adm-mini warn"
                              data-testid={`company-stop-${record.companyId}`}
                              onClick={() => setConfirm({ kind: 'stop', id: record.companyId })}
                            >
                              إيقاف
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="adm-mini danger"
                            data-testid={`company-delete-${record.companyId}`}
                            onClick={() => setConfirm({ kind: 'delete', id: record.companyId })}
                          >
                            حذف
                          </button>
                        </div>
                      </footer>
                    </article>
                  )
                })}
              </section>
            )}
          </>
        ) : (
          <CompanyForm
            key={view.mode === 'edit' ? `edit-${view.id}` : 'create'}
            mode={view.mode}
            record={editing}
            registry={registry}
            onCancel={() => {
              setNotice(null)
              setView({ mode: 'list' })
            }}
            onCreate={createCompany}
            onUpdate={updateCompany}
          />
        )}
      </main>

      {confirm && confirmRecord ? (
        <ConfirmDialog
          kind={confirm.kind}
          record={confirmRecord}
          onCancel={() => setConfirm(null)}
          onConfirm={(text) =>
            confirm.kind === 'delete'
              ? confirmDelete(confirm.id, text)
              : confirmStatus(confirm.kind, confirm.id)
          }
        />
      ) : null}
    </div>
  )
}

function CompanyForm({
  mode,
  record,
  registry,
  onCancel,
  onCreate,
  onUpdate,
}: {
  mode: 'create' | 'edit'
  record: CompanyRecord | null
  registry: Registry
  onCancel: () => void
  onCreate: (draft: CompanyDraft) => Promise<string | null>
  onUpdate: (id: string, draft: CompanyDraft) => Promise<string | null>
}) {
  const [draft, setDraft] = useState<CompanyDraft>(() => (record ? draftFromRecord(record) : emptyDraft()))
  const [errors, setErrors] = useState<DraftErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)
  const [regen, setRegen] = useState(0)

  const existingIds = useMemo(() => registry.companies.map((item) => item.companyId), [registry])
  const prefixValid = !validatePrefix(draft.prefix)
  const generated = useMemo(() => {
    if (mode !== 'create' || !prefixValid) return { id: '', error: '' }
    const result = tryGenerateCompanyId(draft.prefix, existingIds, Math.random)
    return result.ok ? { id: result.id, error: '' } : { id: '', error: result.error }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, draft.prefix, prefixValid, regen, existingIds])

  function setField<K extends keyof CompanyDraft>(key: K, value: CompanyDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!current[key] && !(key === 'prefix' ? current.companyId : undefined)) return current
      const next = { ...current }
      delete next[key]
      if (key === 'prefix') delete next.companyId
      return next
    })
    setSubmitError('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const nextErrors = validateCompanyDraft(draft, mode)
    if (mode === 'create' && !nextErrors.prefix && generated.error) nextErrors.companyId = generated.error
    if (mode === 'create' && !nextErrors.prefix && !generated.id) {
      nextErrors.companyId = 'تعذر توليد معرف الشركة. حاول مرة أخرى.'
    }
    setErrors(nextErrors)
    const first = firstDraftError(nextErrors)
    if (first) {
      setSubmitError(first)
      return
    }
    setSaving(true)
    const error =
      mode === 'create'
        ? await onCreate({ ...draft, companyId: generated.id })
        : record
          ? await onUpdate(record.companyId, draft)
          : 'الشركة غير موجودة.'
    setSaving(false)
    if (error) setSubmitError(error)
  }

  function toggleField(key: 'active' | 'paid') {
    setDraft((current) => ({ ...current, [key]: !current[key] }))
  }

  if (mode === 'edit' && !record) {
    return (
      <section className="adm-formcard">
        <p className="adm-notice bad">الشركة غير موجودة. ربما حُذفت.</p>
        <button type="button" className="adm-mini" onClick={onCancel}>
          رجوع إلى الشركات
        </button>
      </section>
    )
  }

  return (
    <section className="adm-formcard" data-testid="company-form">
      <header className="adm-form-head">
        <button type="button" className="adm-mini" onClick={onCancel}>
          › رجوع إلى الشركات
        </button>
        <h1>{mode === 'create' ? 'شركة جديدة' : `تعديل شركة ${record?.companyId ?? ''}`}</h1>
        <p className="adm-lead">
          {mode === 'create'
            ? 'المعرّف يولّده النظام: ثلاث أحرف منك وأربعة أرقام عشوائية منه. عند الإنشاء تُنشأ قاعدة بيانات مستقلة للشركة.'
            : 'عدّل بيانات الشركة واشتراكها. معرّف الشركة وقاعدة بياناتها لا يتغيران.'}
        </p>
      </header>

      {submitError ? (
        <p className="adm-notice bad" role="alert" data-testid="company-form-error">{submitError}</p>
      ) : null}

      <form className="adm-company-form" onSubmit={submit} noValidate>
        <fieldset className="adm-fieldset">
          <legend>بيانات الشركة</legend>
          <div className="adm-grid2">
            <label className="adm-field">
              اسم الشركة
              <input
                className="adm-input"
                data-testid="field-name"
                value={draft.name}
                onChange={(event) => setField('name', event.target.value)}
                placeholder="مثال: شركة التكة للتوصيل"
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name ? <span className="adm-field-error" role="alert">{errors.name}</span> : null}
            </label>

            {mode === 'create' ? (
              <div className="adm-field">
                <label htmlFor="adm-prefix-input">بادئة معرف الشركة (3 أحرف إنكليزية)</label>
                <div className="adm-prefix-row">
                  <input
                    id="adm-prefix-input"
                    className="adm-input adm-prefix-input"
                    data-testid="field-prefix"
                    value={draft.prefix}
                    onChange={(event) => setField('prefix', event.target.value.toUpperCase().slice(0, 3))}
                    placeholder="TAK"
                    dir="ltr"
                    maxLength={3}
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={Boolean(errors.prefix || errors.companyId)}
                  />
                  <div className="adm-id-preview" data-testid="generated-id" aria-live="polite">
                    {prefixValid && generated.id ? (
                      <>
                        <span className="num" dir="ltr">{generated.id.slice(0, 3)}</span>
                        <b className="num" dir="ltr">{generated.id.slice(3)}</b>
                      </>
                    ) : (
                      <em>المعرّف يظهر هنا</em>
                    )}
                  </div>
                  <button
                    type="button"
                    className="adm-mini"
                    data-testid="regenerate-id"
                    disabled={!prefixValid}
                    title="توليد أربعة أرقام جديدة"
                    onClick={() => setRegen((value) => value + 1)}
                  >
                    أرقام جديدة
                  </button>
                </div>
                {errors.prefix || errors.companyId ? (
                  <span className="adm-field-error" role="alert">{errors.prefix ?? errors.companyId}</span>
                ) : (
                  <span className="adm-field-hint">الأرقام الأربعة يولدها النظام تلقائياً وتكون فريدة.</span>
                )}
              </div>
            ) : (
              <div className="adm-field">
                <span className="adm-field-label">معرف الشركة</span>
                <div className="adm-fixed-id">
                  <b className="num" dir="ltr">{record?.companyId}</b>
                  <span>ثابت — يختار قاعدة بيانات الشركة</span>
                </div>
              </div>
            )}
          </div>

          <div className="adm-grid2">
            <label className="adm-field">
              خطة الاشتراك
              <select
                className="adm-select"
                data-testid="field-plan"
                value={draft.planId}
                onChange={(event) => {
                  const planId = event.target.value as PlanId | ''
                  setField('planId', planId)
                  if (planId) setField('to', addDaysYmd(draft.from, planDays(planId)))
                }}
                aria-invalid={Boolean(errors.planId)}
              >
                <option value="">اختر مدة الاشتراك...</option>
                {PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.label} — {plan.note}
                  </option>
                ))}
              </select>
              {errors.planId ? <span className="adm-field-error" role="alert">{errors.planId}</span> : null}
            </label>
          </div>
        </fieldset>

        <fieldset className="adm-fieldset">
          <legend>حساب مدير الشركة</legend>
          <div className="adm-grid2">
            <label className="adm-field">
              اسم مستخدم المدير
              <input
                className="adm-input"
                data-testid="field-manager-username"
                value={draft.managerUsername}
                onChange={(event) => setField('managerUsername', event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                dir="ltr"
                placeholder="manager"
                aria-invalid={Boolean(errors.managerUsername)}
              />
              {errors.managerUsername ? (
                <span className="adm-field-error" role="alert">{errors.managerUsername}</span>
              ) : (
                <span className="adm-field-hint">3–30 محرفاً: أحرف إنكليزية وأرقام ونقطة أو شرطة.</span>
              )}
            </label>
            <label className="adm-field">
              {mode === 'create' ? 'كلمة مرور المدير' : 'كلمة مرور جديدة (اختياري)'}
              <input
                className="adm-input"
                data-testid="field-manager-password"
                type="password"
                value={draft.managerPassword}
                onChange={(event) => setField('managerPassword', event.target.value)}
                autoComplete="new-password"
                dir="ltr"
                placeholder={mode === 'create' ? '6 أحرف على الأقل' : 'اتركها فارغة للإبقاء على الحالية'}
                aria-invalid={Boolean(errors.managerPassword)}
              />
              {errors.managerPassword ? (
                <span className="adm-field-error" role="alert">{errors.managerPassword}</span>
              ) : (
                <span className="adm-field-hint">
                  {mode === 'create' ? '6 أحرف على الأقل.' : 'اكتب كلمة مرور جديدة لتغييرها، أو اتركها فارغة.'}
                </span>
              )}
            </label>
          </div>
        </fieldset>

        <fieldset className="adm-fieldset">
          <legend>فترة الاشتراك</legend>
          <div className="adm-grid2">
            <DateField
              label="من تاريخ"
              value={draft.from}
              onChange={(value) => setField('from', value)}
              error={errors.from}
              testId="field-from"
            />
            <DateField
              label="إلى تاريخ"
              value={draft.to}
              onChange={(value) => setField('to', value)}
              error={errors.to}
              testId="field-to"
            />
          </div>
          <div className="adm-form-toggles">
            <div className="adm-switch-row">
              <span>
                <strong>تفعيل الاشتراك</strong>
                <small>{draft.active ? 'الشركة تستطيع الدخول ضمن الفترة المحددة.' : 'الدخول ممنوع حتى لو كان التاريخ سارياً.'}</small>
              </span>
              <button
                type="button"
                className={`adm-toggle${draft.active ? ' on' : ''}`}
                role="switch"
                aria-checked={draft.active}
                aria-label="تفعيل الاشتراك"
                data-testid="toggle-active"
                onClick={() => toggleField('active')}
              >
                <i />
                {draft.active ? 'مفعّل' : 'غير مفعّل'}
              </button>
            </div>
            <div className="adm-switch-row">
              <span>
                <strong>دفع الاشتراك</strong>
                <small>{draft.paid ? 'يُسجّل أن الشركة دفعت.' : 'يُسجّل أن الشركة لم تدفع بعد.'}</small>
              </span>
              <button
                type="button"
                className={`adm-toggle${draft.paid ? ' on gold' : ''}`}
                role="switch"
                aria-checked={draft.paid}
                aria-label="دفع الاشتراك"
                data-testid="toggle-paid"
                onClick={() => toggleField('paid')}
              >
                <i />
                {draft.paid ? 'مدفوع' : 'غير مدفوع'}
              </button>
            </div>
          </div>
        </fieldset>

        <footer className="adm-form-actions">
          <button type="submit" className="adm-submit adm-submit-inline" data-testid="submit-company">
            {mode === 'create' ? 'إنشاء الشركة وقاعدة بياناتها' : 'حفظ التعديلات'}
          </button>
          <button type="button" className="adm-submit adm-submit-ghost adm-submit-inline" data-testid="cancel-company" onClick={onCancel}>
            إلغاء
          </button>
        </footer>
      </form>
    </section>
  )
}

const CONFIRM_COPY: Record<ConfirmKind, { title: string; body: string; action: string; tone: string }> = {
  hold: {
    title: 'تعليق مؤقت',
    body: 'يتوقف دخول الشركة وعملها مؤقتاً. تبقى كل بياناتها محفوظة، ويمكن استئناف الحساب في أي وقت.',
    action: 'تعليق الحساب مؤقتاً',
    tone: 'warn',
  },
  stop: {
    title: 'إيقاف الحساب',
    body: 'تُمنع الشركة من الدخول. تبقى البيانات محفوظة، لكن الحساب لا يعمل حتى تعيد تفعيله.',
    action: 'إيقاف الحساب',
    tone: 'warn',
  },
  resume: {
    title: 'استئناف الحساب',
    body: 'يعود الحساب نشطاً. يستطيع الدخول إذا كان الاشتراك مفعّلاً وتاريخه سارياً.',
    action: 'استئناف الحساب',
    tone: 'ok',
  },
  delete: {
    title: 'حذف نهائي',
    body: 'يُحذف الحساب وكل بيانات الشركة وقاعدة بياناتها نهائياً. لا يمكن التراجع عن هذه الخطوة.',
    action: 'حذف نهائي',
    tone: 'danger',
  },
}

function ConfirmDialog({
  kind,
  record,
  onCancel,
  onConfirm,
}: {
  kind: ConfirmKind
  record: CompanyRecord
  onCancel: () => void
  onConfirm: (confirmText: string) => Promise<string | null>
}) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const copy = CONFIRM_COPY[kind]

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const message = await onConfirm(kind === 'delete' ? typed : '')
    setBusy(false)
    if (message) setError(message)
  }

  return (
    <div className="adm-overlay" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <form
        className="adm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adm-dialog-title"
        data-testid="confirm-dialog"
        onSubmit={submit}
      >
        <p className={`adm-badge adm-badge-${copy.tone}`}>{copy.title}</p>
        <h2 id="adm-dialog-title">{record.name}</h2>
        <p className="adm-dialog-id">
          معرف الشركة: <b className="num" dir="ltr">{record.companyId}</b>
        </p>
        <p className="adm-lead">{copy.body}</p>

        {kind === 'delete' ? (
          <label className="adm-field">
            للتأكيد اكتب معرف الشركة
            <input
              className="adm-input"
              data-testid="confirm-typed-id"
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value)
                setError('')
              }}
              dir="ltr"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder={record.companyId}
            />
          </label>
        ) : null}

        {error ? <p className="adm-notice bad" role="alert" data-testid="confirm-error">{error}</p> : null}

        <footer className="adm-dialog-actions">
          <button
            type="submit"
            className={`adm-submit adm-submit-inline ${copy.tone === 'danger' ? 'adm-submit-danger' : ''}`}
            data-testid="confirm-submit"
            disabled={busy || (kind === 'delete' && !typed.trim())}
          >
            {copy.action}
          </button>
          <button type="button" className="adm-submit adm-submit-ghost adm-submit-inline" data-testid="confirm-cancel" onClick={onCancel}>
            إلغاء
          </button>
        </footer>
      </form>
    </div>
  )
}

function PlansEditor({
  plans,
  loading,
  notice,
  onSave,
}: {
  plans: PlanConfig[]
  loading: boolean
  notice: Notice
  onSave: (next: PlanConfig[]) => Promise<string | null>
}) {
  const [draft, setDraft] = useState<PlanConfig[]>(plans)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(plans)
  }, [plans])

  function update(id: PlanConfig['id'], field: 'label' | 'days' | 'price', value: string) {
    setDraft((current) =>
      current.map((p) =>
        p.id === id
          ? {
              ...p,
              [field]: field === 'label' ? value : Number(value) || 0,
            }
          : p,
      ),
    )
  }

  async function submit() {
    if (saving) return
    setError('')
    setSaving(true)
    const message = await onSave(draft)
    setSaving(false)
    if (message) setError(message)
  }

  return (
    <section className="adm-formcard" data-testid="plans-editor">
      <header className="adm-form-head">
        <h1>الباقات والأسعار</h1>
        <p className="adm-lead">عدّل عنوان كل باقة ومدتها (بالأيام) وسعرها (ل.س). التغييرات تُطبَّق على صفحة الهبوط.</p>
      </header>
      {notice ? <div className={notice.tone === 'ok' ? 'adm-notice ok' : 'adm-notice bad'}>{notice.text}</div> : null}
      {error ? <p className="adm-notice bad">{error}</p> : null}
      {loading ? <p className="adm-lead">جارٍ التحميل...</p> : null}
      <div className="adm-plans-table">
        {draft.map((p) => (
          <div key={p.id} className="adm-plan-row">
            <span className="adm-plan-id" dir="ltr">{p.id}</span>
            <label className="adm-field">
              العنوان
              <input className="adm-input" value={p.label} onChange={(e) => update(p.id, 'label', e.target.value)} />
            </label>
            <label className="adm-field">
              المدة (أيام)
              <input className="adm-input" type="number" min={1} value={p.days} onChange={(e) => update(p.id, 'days', e.target.value)} />
            </label>
            <label className="adm-field">
              السعر (ل.س)
              <input className="adm-input" type="number" min={0} value={p.price} onChange={(e) => update(p.id, 'price', e.target.value)} />
            </label>
          </div>
        ))}
      </div>
      <footer className="adm-form-actions">
        <button type="button" className="adm-submit adm-submit-inline" onClick={submit} disabled={saving || loading}>
          {saving ? 'جارٍ الحفظ...' : 'حفظ الباقات'}
        </button>
      </footer>
    </section>
  )
}
