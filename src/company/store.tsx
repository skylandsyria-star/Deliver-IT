import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyPolicy } from './policy'
import { clearPersistedPages } from '../ui/persist'
import {
  COMPANY_KEY,
  DEFAULT_SETTINGS,
  SESSION_KEY,
  createCompanySeed,
  tryAddShift,
  tryAddSupervisor,
  tryDeleteSupervisor,
  trySetSupervisorActive,
  tryUpdateCompany,
  type CompanyAccount,
  type CompanyResult,
  type CompanySettingsDraft,
  type SessionRole,
  type ShiftDraft,
  type ShiftSlot,
} from './model'

type CompanyApi = {
  company: CompanyAccount
  role: SessionRole | null
  enter: (role: SessionRole) => void
  leave: () => void
  updateCompany: (draft: CompanySettingsDraft) => CompanyResult
  addSupervisor: (draft: { name: string; phone: string }) => CompanyResult
  setSupervisorActive: (id: string, active: boolean) => CompanyResult
  deleteSupervisor: (id: string) => CompanyResult
  addShift: (draft: ShiftDraft) => CompanyResult
}

const CompanyContext = createContext<CompanyApi | null>(null)

function normalizeCompany(parsed: Partial<CompanyAccount> & { version?: number }): CompanyAccount | null {
  if (!parsed.name || !parsed.office || !Array.isArray(parsed.supervisors)) return null
  const seed = createCompanySeed()
  const settings = (parsed.settings ?? DEFAULT_SETTINGS) as Partial<CompanyAccount['settings']>
  return {
    version: 2,
    name: parsed.name,
    office: parsed.office,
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
    },
    subscription: parsed.subscription ?? seed.subscription,
    supervisors: parsed.supervisors,
    shifts: Array.isArray(parsed.shifts) ? (parsed.shifts as ShiftSlot[]) : [],
  }
}

function loadCompany(): CompanyAccount {
  try {
    const raw = localStorage.getItem(COMPANY_KEY)
    if (!raw) return createCompanySeed()
    const parsed = JSON.parse(raw) as Partial<CompanyAccount> & { version?: number }
    return normalizeCompany(parsed) ?? createCompanySeed()
  } catch {
    return createCompanySeed()
  }
}

function loadRole(): SessionRole | null {
  const raw = localStorage.getItem(SESSION_KEY)
  return raw === 'manager' || raw === 'supervisor' ? raw : null
}

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [company, setCompany] = useState<CompanyAccount>(() => {
    const loaded = loadCompany()
    applyPolicy(loaded.settings)
    return loaded
  })
  const [role, setRole] = useState<SessionRole | null>(loadRole)

  useEffect(() => {
    localStorage.setItem(COMPANY_KEY, JSON.stringify(company))
    applyPolicy(company.settings)
  }, [company])

  useEffect(() => {
    if (role) localStorage.setItem(SESSION_KEY, role)
    else localStorage.removeItem(SESSION_KEY)
  }, [role])

  const api = useMemo<CompanyApi>(() => {
    const commit = (result: CompanyResult) => {
      if (result.ok) setCompany(result.company)
      return result
    }
    return {
      company,
      role,
      enter: (next) => setRole(next),
      leave: () => {
        clearPersistedPages()
        setRole(null)
      },
      updateCompany: (draft) => commit(tryUpdateCompany(company, draft)),
      addSupervisor: (draft) => commit(tryAddSupervisor(company, draft, Date.now())),
      setSupervisorActive: (id, active) => commit(trySetSupervisorActive(company, id, active)),
      deleteSupervisor: (id) => commit(tryDeleteSupervisor(company, id)),
      addShift: (draft) => commit(tryAddShift(company, draft, Date.now())),
    }
  }, [company, role])

  return <CompanyContext.Provider value={api}>{children}</CompanyContext.Provider>
}

export function useCompany() {
  const value = useContext(CompanyContext)
  if (!value) throw new Error('useCompany must be used inside CompanyProvider')
  return value
}
