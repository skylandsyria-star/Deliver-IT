// سجل التدقيق: نسجّل العمليات الحساسة (دخول، تغيير كلمات مرور، إنشاء/حذف شركات، تغيير حالة الاشتراك...).
import { pool } from './db.ts'

export async function logAudit(
  actor: string,
  companyId: string | null,
  action: string,
  detail?: Record<string, unknown>,
): Promise<void> {
  try {
    await pool.query(
      'INSERT INTO audit_log (at, actor, company_id, action, detail) VALUES ($1, $2, $3, $4, $5::jsonb)',
      [Date.now(), String(actor ?? '').slice(0, 120), companyId, action, JSON.stringify(detail ?? {})],
    )
  } catch (error) {
    // فشل التسجيل لا يجب أن يعطّل العملية الأصلية.
    console.error('[audit] تعذر تسجيل العملية:', (error as Error).message)
  }
}
