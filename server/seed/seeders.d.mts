// أنواع الحزمة المبنية server/seed/seeders.mjs (تولّد من src عبر npm run seed:build).
export type SeedCompany = {
  companyId: string
  name: string
  office: string
  manager: { name: string; username: string; password: string }
  supervisors: { id: string; name: string; phone: string; username: string; password: string; active: boolean }[]
  subscription: { plan: string; status: 'active' | 'expired' | 'suspended'; startedAt: number; endsAt: number }
  [key: string]: unknown
}

export function createCompanySeed(now?: number): SeedCompany
export function createEmptyState(branch?: string): Record<string, unknown>
export function createSeed(now?: number): Record<string, unknown>
