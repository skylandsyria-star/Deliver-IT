export type CompanyLoginInput = { companyId: string; username: string; password: string; trial?: boolean }

export type CompanyLoginResult =
  | { ok: true; role: 'manager' | 'supervisor'; name: string }
  | { ok: false; error: string }


export const OWNER_SESSION_KEY = 'deliverit.owner.session.v1'

export function ownerSession(): string | null {
  try {
    const raw = localStorage.getItem(OWNER_SESSION_KEY)
    return raw && raw.trim() ? raw : null
  } catch {
    return null
  }
}

export function setOwnerSession(username: string) {
  try {
    localStorage.setItem(OWNER_SESSION_KEY, username)
  } catch {
    // التخزين غير متاح.
  }
}

export function clearOwnerSession() {
  try {
    localStorage.removeItem(OWNER_SESSION_KEY)
  } catch {
    // التخزين غير متاح.
  }
}

