export const DEBTS = [
  {
    id: 'debt-souq',
    party: 'عميل السوق',
    phone: '0933101031',
    place: 'سوق بسام حمشو',
    direction: 'للمكتب' as const,
    amount: 20000,
    settled: 0,
    status: 'قائم',
  },
  {
    id: 'debt-corniche',
    party: 'عميل الكورنيش',
    phone: '0933101038',
    place: 'كورنيش',
    direction: 'للمكتب' as const,
    amount: 25000,
    settled: 10000,
    status: 'مسدد جزئياً',
  },
  {
    id: 'debt-fuel',
    party: 'محطة الكراج القديم',
    phone: '0944200011',
    place: 'الكراج القديم',
    direction: 'على المكتب' as const,
    amount: 15000,
    settled: 15000,
    status: 'مسدد',
  },
]

export const EXPENSES = [
  { id: 'fuel', category: 'وقود', place: 'الكراج القديم', amount: 18000, note: 'تعبئة دراجات الفرع' },
  { id: 'phone', category: 'اتصالات', place: 'طرطوس', amount: 7000, note: 'خطوط الكباتن' },
  { id: 'service', category: 'صيانة', place: 'كراج جديد', amount: 12000, note: 'إطار دراجة الكورنيش' },
]

export const ACTIVITY = [
  {
    id: 'sham',
    kind: 'شام كاش',
    party: 'عميل البورتو',
    place: 'البورتو',
    detail: 'تحويل 400,000 ل.س',
    note: 'سجل تشغيلي. لا يدخل الإيراد ولا المصروف.',
  },
  {
    id: 'fx',
    kind: 'تصريف دولار',
    party: 'مكتب الكورنيش',
    place: 'كورنيش',
    detail: '100 دولار بسعر 15,000',
    note: 'سعر التصريف للسجل فقط، وليس أجرة توصيل.',
  },
]
