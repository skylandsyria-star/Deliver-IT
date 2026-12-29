import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64

function derive(password: string, salt: string, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // scrypt غير المتزامن لا يوقف الخادم أثناء التحقق من كلمات المرور.
    scrypt(password, salt, length, (error, derived) => {
      if (error) reject(error)
      else resolve(derived)
    })
  })
}

// تخزين كلمة المرور بصيغة scrypt$<salt>$<hash>.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const hash = (await derive(password, salt, KEY_LENGTH)).toString('hex')
  return `scrypt$${salt}$${hash}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = String(stored ?? '').split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hash] = parts
  if (!/^[0-9a-f]{2,512}$/i.test(hash)) return false
  try {
    const expected = Buffer.from(hash, 'hex')
    const actual = await derive(password, salt, expected.length)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

// تجزئة وهمية للمقارنة عند عدم وجود الحساب، حتى لا يكشف زمن الاستجابة وجود اسم المستخدم.
let dummyHashPromise: Promise<string> | null = null
export function dummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) dummyHashPromise = hashPassword('deliverit-dummy-password')
  return dummyHashPromise
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex')
}

// تجزئة رمز الجلسة قبل تخزينه في قاعدة البيانات (SHA-256).
// الرمز الأصلي يبقى في كوكي المتصفح فقط.
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    const key = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (!key) continue
    try {
      out[key] = decodeURIComponent(value)
    } catch {
      out[key] = value
    }
  }
  return out
}
