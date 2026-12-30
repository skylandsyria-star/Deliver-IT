import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyPolicy } from './policy'
import { clearPersistedPages } from '../ui/persist'
import { navigate } from '../auth/router'
import type { CompanyLoginInput, CompanyLoginResult } from '../auth/auth'
import {
  companyDbKey,
  loadCompanyDb,
  readCompanySession,
  saveCompanyDb,
  syncRegistryIdentity,
  writeCompanySession,
} from '../admin/companies'
import { api as apiRequest, errorMessage } from '../api'
import { logoutRemote, saveCompanyRemote } from '../sync'
import {
  DEFAULT_SETTINGS,
  createCompanySeed,
  tryAddShift,
  tryAddSupervisor,
  tryDeleteSupervisor,
  trySetSupervisorActive,
  tryUpdateManager,
  tryUpdateSupervisor,
  tryUpdateCompany,
  tryUpdateAccentColor,
  accentTokens,
  type CompanyAccount,
  type CompanyResult,
  type CompanySettingsDraft,
  type SessionRole,
  type ShiftDraft,
  type ShiftSlot,
  type SupervisorAccount,
} from './model'

type CompanyApi = {
  company: CompanyAccount
  role: SessionRole | null
  activeCompanyId: string | null
  trialExpiresAt: number | null
  isTrial: boolean
  login: (input: CompanyLoginInput) => Promise<CompanyLoginResult>
  leave: () => void
  updateCompany: (draft: CompanySettingsDraft) => CompanyResult
  updateManager: (draft: { name: string; username: string; password: string; currentPassword: string }) => Promise<CompanyResult>
  updateAccentColor: (color: string) => CompanyResult
  addSupervisor: (draft: { name: string; phone: string; username: string; password: string }) => Promise<CompanyResult>
  setSupervisorActive: (id: string, active: boolean) => CompanyResult
  deleteSupervisor: (id: string) => CompanyResult
  updateSupervisor: (id: string, draft: { name: string; phone: string; username: string; password: string }) => Promise<CompanyResult>
  addShift: (draft: ShiftDraft) => CompanyResult
}

const CompanyContext = createContext<CompanyApi | null>(null)

async function saveUserCredentials(input: {
  role: 'manager' | 'supervisor'
  username: string
  name?: string
  password?: string
  previousUsername?: string
  currentPassword?: string
}): Promise<{ ok: false; error: string } | null> {
  try {
    await apiRequest('/api/company/users', { method: 'POST', body: input })
    return null
  } catch (error) {
    return { ok: false, error: errorMessage(error) }
  }
}

function normalizeCompany(parsed: Partial<CompanyAccount> & { version?: number }): CompanyAccount | null {
  if (!parsed.name || !parsed.office || !Array.isArray(parsed.supervisors)) return null
  const seed = createCompanySeed()
  const settings = (parsed.settings ?? DEFAULT_SETTINGS) as Partial<CompanyAccount['settings']>
  const companyId =
    typeof parsed.companyId === 'string' && parsed.companyId.trim() ? parsed.companyId.trim().toUpperCase() : seed.companyId
  const rawManager = parsed.manager as Partial<CompanyAccount['manager']> | undefined
  const manager = {
    name: typeof rawManager?.name === 'string' && rawManager.name.trim() ? rawManager.name : seed.manager.name,
    username:
      typeof rawManager?.username === 'string' && rawManager.username.trim()
        ? rawManager.username.trim()
        : seed.manager.username,
  }
  const used = new Set<string>([manager.username.toLowerCase()])
  const supervisors: SupervisorAccount[] = parsed.supervisors.map((raw, index) => {
    const item = raw as Partial<SupervisorAccount>
    const fallback = seed.supervisors.find((candidate) => candidate.id === item.id)
    let username =
      typeof item.username === 'string' && item.username.trim()
        ? item.username.trim()
        : fallback?.username ?? `supervisor${index + 1}`
    while (used.has(username.toLowerCase())) username = `${username}${index + 1}`
    used.add(username.toLowerCase())
    return {
      id: String(item.id ?? `desk-${index + 1}`),
      name: String(item.name ?? ''),
      phone: String(item.phone ?? ''),
      username,
      active: item.active !== false,
    }
  })
  return {
    version: 2,
    companyId,
    name: parsed.name,
    office: parsed.office,
    manager,
    settings: {
      currency: settings.currency === 'USD' ? 'USD' : 'SYP',
      commissionPercent: Number(settings.commissionPercent) > 0 ? Number(settings.commissionPercent) : DEFAULT_SETTINGS.commissionPercent,
      commissionMode: settings.commissionMode === 'fixed' ? 'fixed' : 'percent',
      commissionFixed: Number(settings.commissionFixed) > 0 ? Math.round(Number(settings.commissionFixed)) : DEFAULT_SETTINGS.commissionFixed,
      dollarRate: Number(settings.dollarRate) > 0 ? Number(settings.dollarRate) : DEFAULT_SETTINGS.dollarRate,
      bookLimit: Number(settings.bookLimit) > 0 ? Math.round(Number(settings.bookLimit)) : DEFAULT_SETTINGS.bookLimit,
      dayStart: /^\d{2}:\d{2}$/.test(settings.dayStart ?? '') ? settings.dayStart! : DEFAULT_SETTINGS.dayStart,
      dayEnd: /^\d{2}:\d{2}$/.test(settings.dayEnd ?? '') ? settings.dayEnd! : DEFAULT_SETTINGS.dayEnd,
      dailyClosePolicy: settings.dailyClosePolicy === 'block' ? 'block' : 'carry',
      city: typeof settings.city === 'string' && settings.city.trim() ? settings.city : DEFAULT_SETTINGS.city,
      latitude:
        Number.isFinite(Number(settings.latitude)) && Math.abs(Number(settings.latitude)) <= 90
          ? Number(settings.latitude)
          : DEFAULT_SETTINGS.latitude,
      longitude:
        Number.isFinite(Number(settings.longitude)) && Math.abs(Number(settings.longitude)) <= 180
          ? Number(settings.longitude)
          : DEFAULT_SETTINGS.longitude,
      accentColor: accentTokens(String(settings.accentColor ?? DEFAULT_SETTINGS.accentColor)).hex,
    },
    subscription: parsed.subscription ?? seed.subscription,
    supervisors,
    shifts: Array.isArray(parsed.shifts) ? (parsed.shifts as ShiftSlot[]) : [],
  }
}

function loadCompanyFromDb(companyId: string): CompanyAccount | null {
  const stored = loadCompanyDb(companyId)
  if (!stored) return null
  return normalizeCompany({ ...stored, companyId })
}

function boot(): { company: CompanyAccount; role: SessionRole | null; activeCompanyId: string | null; trialExpiresAt: number | null } {
  try {
    const session = readCompanySession()
    if (session) {
      if (session.trial && session.trialExpiresAt && session.trialExpiresAt <= Date.now()) {
        writeCompanySession(null)
        return { company: createCompanySeed(), role: null, activeCompanyId: null, trialExpiresAt: null }
      }
      const companyId = session.companyId.toUpperCase()
      const dbCompany = loadCompanyFromDb(companyId)
      if (dbCompany) return { company: dbCompany, role: session.role, activeCompanyId: companyId, trialExpiresAt: session.trial ? session.trialExpiresAt ?? null : null }
    }
  } catch {
    // بيانات تالفة: نعود إلى شاشة الدخول.
  }
  writeCompanySession(null)
  return { company: createCompanySeed(), role: null, activeCompanyId: null, trialExpiresAt: null }
}

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(boot)
  const [company, setCompany] = useState<CompanyAccount>(initial.company)
  const [role, setRole] = useState<SessionRole | null>(initial.role)
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(initial.activeCompanyId)
  const [trialExpiresAt, setTrialExpiresAt] = useState<number | null>(initial.trialExpiresAt)

  useEffect(() => {
    applyPolicy(company.settings)
    const tokens = accentTokens(company.settings.accentColor)
    const root = document.documentElement
    root.style.setProperty('--accent', tokens.hex)
    root.style.setProperty('--accent-rgb', tokens.rgb)
    root.style.setProperty('--accent-ink', tokens.ink)
  }, [company])

  useEffect(() => {
    if (!role || !activeCompanyId) return
    saveCompanyDb(company)
    const trial = trialExpiresAt != null
    if (!trial) syncRegistryIdentity(activeCompanyId, company)
    // وثيقة الشركة يحفظها المدير فقط؛ المشرف يحفظ حالة المكتب عبر مسار المزامنة.
    if (role === 'manager' && !trial) saveCompanyRemote(activeCompanyId, company)
  }, [company, role, activeCompanyId, trialExpiresAt])

  useEffect(() => {
    if (role && activeCompanyId) {
      writeCompanySession({
        companyId: activeCompanyId,
        role,
        trial: trialExpiresAt != null,
        trialExpiresAt: trialExpiresAt ?? undefined,
      })
    } else writeCompanySession(null)
  }, [role, activeCompanyId, trialExpiresAt])

  // حساب تجريبي: ينتهي بعد 30 دقيقة، ويُلغى فوراً عند انقطاع الإنترنت.
  useEffect(() => {
    if (!trialExpiresAt) return
    let done = false
    const finish = () => {
      if (done) return
      done = true
      try {
        if (activeCompanyId) {
          localStorage.removeItem(companyDbKey(activeCompanyId, 'company'))
          localStorage.removeItem(companyDbKey(activeCompanyId, 'orders'))
        }
      } catch {
        // ignore
      }
      writeCompanySession(null)
      setRole(null)
      setActiveCompanyId(null)
      setTrialExpiresAt(null)
      setCompany(createCompanySeed())
      navigate('/')
    }
    const check = () => {
      if (Date.now() >= trialExpiresAt) finish()
      if (typeof navigator !== 'undefined' && navigator.onLine === false) finish()
    }
    const interval = window.setInterval(check, 1000)
    const onOffline = () => finish()
    window.addEventListener('offline', onOffline)
    check()
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('offline', onOffline)
    }
  }, [trialExpiresAt, activeCompanyId])

  // لا نطرد المستخدم تلقائياً. حالة الاشتراك تُفحص عند الدخول وعند كل طلب (requireCompany).

  const api = useMemo<CompanyApi>(() => {
    const commit = (result: CompanyResult) => {
      if (result.ok) setCompany(result.company)
      return result
    }
    return {
      company,
      role,
      activeCompanyId,
      trialExpiresAt,
      isTrial: trialExpiresAt != null,
      login: async (input) => {
        try {
          const wanted = input.companyId.trim().toUpperCase()
          if (!wanted) return { ok: false, error: 'اكتب معرف الشركة.' }
          if (!input.username.trim()) return { ok: false, error: 'اكتب اسم المستخدم.' }
          if (!input.password) return { ok: false, error: 'اكتب كلمة المرور.' }
          const result = await apiRequest<{ role: 'manager' | 'supervisor'; name: string; companyId: string }>(
            '/api/auth/company/login',
            {
              method: 'POST',
              body: { companyId: wanted, username: input.username, password: input.password },
            },
          )
          const data = await apiRequest<{ company: Partial<CompanyAccount> & { version?: number }; officeState: unknown }>(
            '/api/company',
          )
          const synced = normalizeCompany({ ...data.company, companyId: result.companyId })
          if (!synced) return { ok: false, error: 'قاعدة بيانات الشركة غير موجودة. راجع مدير التطبيق.' }
          try {
            localStorage.setItem(companyDbKey(result.companyId, 'company'), JSON.stringify(data.company))
            localStorage.setItem(companyDbKey(result.companyId, 'orders'), JSON.stringify(data.officeState))
          } catch {
            // النسخة المحلية للسرعة فقط؛ المرجع يبقى على الخادم.
          }
          const expiry = input.trial ? Date.now() + 30 * 60 * 1000 : null
          setCompany(synced)
          setActiveCompanyId(result.companyId)
          setRole(result.role)
          setTrialExpiresAt(expiry)
          return { ok: true, role: result.role, name: result.name }
        } catch (error) {
          return { ok: false, error: errorMessage(error) }
        }
      },
      leave: () => {
        const wasTrial = trialExpiresAt != null
        const cid = activeCompanyId
        void logoutRemote()
        clearPersistedPages()
        if (wasTrial && cid) {
          try {
            localStorage.removeItem(companyDbKey(cid, 'company'))
            localStorage.removeItem(companyDbKey(cid, 'orders'))
          } catch {
            // ignore
          }
        }
        writeCompanySession(null)
        setRole(null)
        setActiveCompanyId(null)
        setTrialExpiresAt(null)
        setCompany(createCompanySeed())
        navigate(wasTrial ? '/' : '/login')
      },
      updateCompany: (draft) => commit(tryUpdateCompany(company, draft)),
      addSupervisor: async (draft) => {
        const result = tryAddSupervisor(company, draft, Date.now())
        if (!result.ok) return result
        const failed = await saveUserCredentials({
          role: 'supervisor',
          username: draft.username.trim(),
          name: draft.name.trim(),
          password: draft.password,
        })
        if (failed) return failed
        return commit(result)
      },
      setSupervisorActive: (id, active) => commit(trySetSupervisorActive(company, id, active)),
      deleteSupervisor: (id) => commit(tryDeleteSupervisor(company, id)),
      updateSupervisor: async (id, draft) => {
        const current = company.supervisors.find((item) => item.id === id)
        const result = tryUpdateSupervisor(company, id, draft)
        if (!result.ok) return result
        const passwordChanged = draft.password.trim() !== ''
        const usernameChanged = !!current && draft.username.trim().toLowerCase() !== current.username.toLowerCase()
        if (current && (passwordChanged || usernameChanged)) {
          const failed = await saveUserCredentials({
            role: 'supervisor',
            username: draft.username.trim(),
            name: draft.name.trim(),
            previousUsername: current.username,
            password: passwordChanged ? draft.password : undefined,
          })
          if (failed) return failed
        }
        return commit(result)
      },
      updateManager: async (draft) => {
        const result = tryUpdateManager(company, draft)
        if (!result.ok) return result
        const usernameChanged = draft.username.trim().toLowerCase() !== company.manager.username.toLowerCase()
        const passwordChanged = draft.password.trim() !== ''
        if (usernameChanged || passwordChanged) {
          if (passwordChanged && !draft.currentPassword.trim()) {
            return { ok: false, error: 'اكتب كلمة المرور الحالية لتغيير كلمة المرور.' }
          }
          const failed = await saveUserCredentials({
            role: 'manager',
            username: draft.username.trim(),
            name: draft.name.trim(),
            previousUsername: company.manager.username,
            password: passwordChanged ? draft.password : undefined,
            currentPassword: passwordChanged ? draft.currentPassword : undefined,
          })
          if (failed) return failed
        }
        return commit(result)
      },
      updateAccentColor: (color) => commit(tryUpdateAccentColor(company, color)),
      addShift: (draft) => commit(tryAddShift(company, draft, Date.now())),
    }
  }, [company, role, activeCompanyId])

  return <CompanyContext.Provider value={api}>{children}</CompanyContext.Provider>
}

export function useCompany() {
  const value = useContext(CompanyContext)
  if (!value) throw new Error('useCompany must be used inside CompanyProvider')
  return value
}
