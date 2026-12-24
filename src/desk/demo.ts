import type { ActivityLog, Debt, Expense, OfficeSettings } from '../orders/logic'

export const SETTINGS: OfficeSettings = {
  branch: 'شركة النموذج · مكتب طرطوس',
}

export const DEBTS: Debt[] = [
  {
    id: 'debt-souq',
    party: 'عميل السوق',
    phone: '0933101031',
    place: 'سوق بسام حمشو',
    direction: 'للمكتب',
    amount: 20000,
    settled: 0,
    at: 0,
  },
  {
    id: 'debt-corniche',
    party: 'عميل الكورنيش',
    phone: '0933101038',
    place: 'كورنيش',
    direction: 'للمكتب',
    amount: 25000,
    settled: 10000,
    at: 0,
  },
  {
    id: 'debt-fuel',
    party: 'محطة الكراج القديم',
    phone: '0944200011',
    place: 'الكراج القديم',
    direction: 'على المكتب',
    amount: 15000,
    settled: 15000,
    at: 0,
  },
]

export const EXPENSES: Expense[] = [
  { id: 'fuel', category: 'وقود', place: 'الكراج القديم', amount: 18000, note: 'تعبئة دراجات المكتب', at: 0 },
  { id: 'phone', category: 'اتصالات', place: 'طرطوس', amount: 7000, note: 'خطوط الكباتن', at: 0 },
  { id: 'service', category: 'صيانة', place: 'كراج جديد', amount: 12000, note: 'إطار دراجة الكورنيش', at: 0 },
]

export const ACTIVITY: ActivityLog[] = [
  {
    id: 'sham',
    kind: 'شام كاش',
    party: 'عميل البورتو',
    place: 'البورتو',
    detail: 'تحويل 400,000 ل.س',
    note: 'سجل تشغيلي. لا يدخل الإيراد ولا المصروف.',
    at: 0,
  },
  {
    id: 'fx',
    kind: 'تصريف دولار',
    party: 'مكتب الكورنيش',
    place: 'كورنيش',
    detail: '100 دولار بسعر 15,000',
    note: 'سعر التصريف للسجل فقط، وليس أجرة توصيل.',
    at: 0,
  },
]

export function stampDesk(now: number) {
  return {
    settings: SETTINGS,
    debts: DEBTS.map((item, index) => ({ ...item, at: now - (index + 1) * 60_000 })),
    expenses: EXPENSES.map((item, index) => ({ ...item, at: now - (index + 1) * 60_000 })),
    activity: ACTIVITY.map((item, index) => ({ ...item, at: now - (index + 1) * 60_000 })),
  }
}
