export const BOOK_LIMIT = 150
export const OFFICE_PERCENT = 7

export type OrderStatus = 'waiting' | 'assigned' | 'completed' | 'cancelled'

export type OverrideNote = { reason: string; at: number }

export type Order = {
  number: number
  customerName: string
  phone: string
  pickup: string
  dropoff: string
  fee: number
  status: OrderStatus
  captainId: string | null
  registeredAt: number
  assignedAt: number | null
  closedAt: number | null
  cancelReason: string | null
  consumeSheet: boolean
  bookNumber: string | null
  override: OverrideNote | null
}

export type ClosedBook = { number: string; consumed: number; closedAt: number }

export type Captain = {
  id: string
  name: string
  phone: string
  active: boolean
  bookLimit: number
  bookNumber: string
  openingConsumed: number
  previousBooks: ClosedBook[]
}

export type Payment = { id: string; captainId: string; amount: number; at: number }

export type DebtDirection = 'للمكتب' | 'على المكتب'

export type Debt = {
  id: string
  party: string
  phone: string
  place: string
  direction: DebtDirection
  amount: number
  settled: number
  at: number
}

export type Expense = {
  id: string
  category: string
  place: string
  amount: number
  note: string
  at: number
}

export type ActivityKind = 'شام كاش' | 'تصريف دولار'

export type ActivityLog = {
  id: string
  kind: ActivityKind
  party: string
  place: string
  detail: string
  note: string
  at: number
}

export type OfficeSettings = {
  branch: string
}

export type OfficeState = {
  version: 5
  nextNumber: number
  captains: Captain[]
  orders: Order[]
  payments: Payment[]
  debts: Debt[]
  expenses: Expense[]
  activity: ActivityLog[]
  settings: OfficeSettings
}

export type OrderDraft = {
  customerName: string
  phone: string
  pickup: string
  dropoff: string
  fee: string
}

export type DebtDraft = {
  party: string
  phone: string
  place: string
  direction: DebtDirection
  amount: string
}

export type ExpenseDraft = {
  category: string
  place: string
  amount: string
  note: string
}

export type ActivityDraft = {
  kind: ActivityKind
  party: string
  place: string
  detail: string
}

export type Ok = { ok: true; state: OfficeState; message: string; orderNumber: number }
export type Err = { ok: false; error: string }
export type Result = Ok | Err

export const STATUS_LABEL: Record<OrderStatus, string> = {
  waiting: 'بالانتظار',
  assigned: 'انطلاق',
  completed: 'منتهي',
  cancelled: 'ملغى',
}

export function usesSheet(order: Order) {
  return order.status === 'completed' || (order.status === 'cancelled' && order.consumeSheet)
}

export function sheetEntries(state: OfficeState, captain: Captain) {
  return state.orders.filter(
    (order) =>
      order.captainId === captain.id &&
      order.bookNumber === captain.bookNumber &&
      usesSheet(order),
  )
}

export function consumedCount(state: OfficeState, captain: Captain) {
  return captain.openingConsumed + sheetEntries(state, captain).length
}

export function isFull(state: OfficeState, captain: Captain) {
  return consumedCount(state, captain) >= captain.bookLimit
}

export function officeShare(fee: number) {
  return Math.round((fee * OFFICE_PERCENT) / 100)
}

export function captainDue(state: OfficeState, captainId: string) {
  return state.orders
    .filter((order) => order.status === 'completed' && order.captainId === captainId)
    .reduce((sum, order) => sum + officeShare(order.fee), 0)
}

export function captainPaid(state: OfficeState, captainId: string) {
  return state.payments.filter((payment) => payment.captainId === captainId).reduce((sum, payment) => sum + payment.amount, 0)
}

export function captainBalance(state: OfficeState, captainId: string) {
  return Math.max(0, captainDue(state, captainId) - captainPaid(state, captainId))
}

export function officeProfit(state: OfficeState) {
  return state.payments.reduce((sum, payment) => sum + payment.amount, 0)
}

export function tryPay(state: OfficeState, captainId: string, amount: number, now: number): Result {
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'الكابتن غير موجود.' }
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, error: 'اكتب مبلغ الدفعة بأرقام صحيحة.' }
  const balance = captainBalance(state, captainId)
  if (balance === 0) return { ok: false, error: 'لا يوجد مبلغ مستحق على هذا الكابتن.' }
  if (amount > balance) return { ok: false, error: 'المبلغ أكبر من الباقي على الكابتن.' }
  const left = balance - amount
  return {
    ok: true,
    orderNumber: 0,
    message:
      left === 0
        ? `سُجّلت دفعة ${amount} ل.س من ${captain.name}. رصيده للمكتب صفر.`
        : `سُجّلت دفعة ${amount} ل.س من ${captain.name}. الباقي عليه ${left} ل.س.`,
    state: {
      ...state,
      payments: [...state.payments, { id: `${captainId}-${now}`, captainId, amount, at: now }],
    },
  }
}

export function elapsedSeconds(order: Order, now: number) {
  return Math.max(0, Math.floor((now - order.registeredAt) / 1000))
}

export function findOrder(state: OfficeState, orderNumber: number) {
  return state.orders.find((order) => order.number === orderNumber) ?? null
}

export function findCaptain(state: OfficeState, captainId: string | null) {
  if (!captainId) return null
  return state.captains.find((captain) => captain.id === captainId) ?? null
}

export function ordersByStatus(state: OfficeState, status: OrderStatus) {
  const rows = state.orders.filter((order) => order.status === status)
  if (status === 'waiting') return rows.sort((a, b) => a.registeredAt - b.registeredAt)
  if (status === 'assigned') return rows.sort((a, b) => (a.assignedAt ?? 0) - (b.assignedAt ?? 0))
  return rows.sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
}

export function matchesQuery(order: Order, query: string) {
  const needle = query.trim()
  if (!needle) return true
  return [String(order.number), order.customerName, order.phone, order.pickup, order.dropoff]
    .join(' ')
    .includes(needle)
}

export function matchingOrders(state: OfficeState, query: string, status?: OrderStatus) {
  const rows = state.orders.filter((order) => matchesQuery(order, query) && (!status || order.status === status))
  return rows.sort(
    (a, b) =>
      (b.closedAt ?? b.assignedAt ?? b.registeredAt) - (a.closedAt ?? a.assignedAt ?? a.registeredAt),
  )
}

export function debtRemaining(debt: Debt) {
  return Math.max(0, debt.amount - debt.settled)
}

export function debtStatus(debt: Debt) {
  if (debtRemaining(debt) === 0) return 'مسدد'
  if (debt.settled > 0) return 'مسدد جزئياً'
  return 'قائم'
}

export function replaceOrder(state: OfficeState, order: Order): OfficeState {
  return { ...state, orders: state.orders.map((item) => (item.number === order.number ? order : item)) }
}

export function replaceCaptain(state: OfficeState, captain: Captain): OfficeState {
  return { ...state, captains: state.captains.map((item) => (item.id === captain.id ? captain : item)) }
}

function clean(value: string) {
  return value.trim()
}

export function tryCreate(state: OfficeState, draft: OrderDraft, now: number): Result {
  const customerName = clean(draft.customerName)
  const phone = clean(draft.phone).replace(/\s/g, '')
  const pickup = clean(draft.pickup)
  const dropoff = clean(draft.dropoff)
  const feeDigits = clean(draft.fee).replace(/[^\d]/g, '')
  const fee = Number(feeDigits)

  if (customerName.length < 2) return { ok: false, error: 'اكتب اسم العميل.' }
  if (!/^09\d{8}$/.test(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (pickup.length < 2) return { ok: false, error: 'اكتب عنوان الاستلام.' }
  if (dropoff.length < 2) return { ok: false, error: 'اكتب عنوان التسليم.' }
  if (!feeDigits || !Number.isInteger(fee) || fee <= 0) {
    return { ok: false, error: 'أجرة التوصيل مبلغ صحيح أكبر من صفر. لا تُسجَّل قيمة المشتريات.' }
  }

  const order: Order = {
    number: state.nextNumber,
    customerName,
    phone,
    pickup,
    dropoff,
    fee,
    status: 'waiting',
    captainId: null,
    registeredAt: now,
    assignedAt: null,
    closedAt: null,
    cancelReason: null,
    consumeSheet: false,
    bookNumber: null,
    override: null,
  }

  return {
    ok: true,
    orderNumber: order.number,
    message: `سُجّل الطلب #${order.number} في قائمة الانتظار.`,
    state: { ...state, nextNumber: state.nextNumber + 1, orders: [...state.orders, order] },
  }
}

export function tryAssign(
  state: OfficeState,
  orderNumber: number,
  captainId: string,
  overrideReason: string,
  now: number,
): Result {
  const order = findOrder(state, orderNumber)
  if (!order) return { ok: false, error: 'الطلب غير موجود.' }
  if (order.status !== 'waiting') return { ok: false, error: 'هذا الطلب لم يعد في قائمة الانتظار.' }
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'اختر كابتنًا من القائمة.' }
  if (!captain.active) return { ok: false, error: 'الكابتن موقوف. لا يمكن إسناد طلب جديد إليه.' }

  const full = isFull(state, captain)
  const reason = clean(overrideReason)
  if (full && reason.length < 3) {
    return { ok: false, error: 'دفتر هذا الكابتن ممتلئ. اكتب سبب التجاوز ليُسجَّل مع الإسناد.' }
  }

  const next = replaceOrder(state, {
    ...order,
    status: 'assigned',
    captainId: captain.id,
    assignedAt: now,
    override: full ? { reason, at: now } : null,
  })

  return {
    ok: true,
    orderNumber: order.number,
    message: full
      ? `أُسند #${order.number} إلى ${captain.name} مع تجاوز الدفتر. السبب محفوظ، والورقة لم تُستهلك بعد.`
      : `أُسند #${order.number} إلى ${captain.name} وخرج من قائمة الانتظار. الورقة تُستهلك عند الإنهاء فقط.`,
    state: next,
  }
}

export function tryComplete(state: OfficeState, orderNumber: number, now: number): Result {
  const order = findOrder(state, orderNumber)
  if (!order || order.status !== 'assigned' || !order.captainId) {
    return { ok: false, error: 'الإنهاء متاح للطلب المسند فقط.' }
  }
  const captain = findCaptain(state, order.captainId)
  if (!captain) return { ok: false, error: 'كابتن الطلب غير موجود.' }

  const next = replaceOrder(state, {
    ...order,
    status: 'completed',
    closedAt: now,
    consumeSheet: true,
    bookNumber: captain.bookNumber,
  })
  return {
    ok: true,
    orderNumber: order.number,
    message: `اكتملت خدمة #${order.number}. استُهلكت ورقة من دفتر ${captain.name}. الحصة تُستحق عند إغلاق اليوم ولا تُحصَّل الآن.`,
    state: next,
  }
}

export function tryCancel(
  state: OfficeState,
  orderNumber: number,
  cancelReason: string,
  consumeSheet: boolean,
  now: number,
): Result {
  const order = findOrder(state, orderNumber)
  if (!order) return { ok: false, error: 'الطلب غير موجود.' }
  if (order.status === 'completed' || order.status === 'cancelled') {
    return { ok: false, error: 'هذا الطلب مغلق ولا يُلغى مرة أخرى.' }
  }
  const reason = clean(cancelReason)
  if (reason.length < 3) return { ok: false, error: 'اكتب سبب الإلغاء.' }

  const captain = findCaptain(state, order.captainId)
  const takeSheet = Boolean(consumeSheet && captain && order.status === 'assigned')
  const next = replaceOrder(state, {
    ...order,
    status: 'cancelled',
    closedAt: now,
    cancelReason: reason,
    consumeSheet: takeSheet,
    bookNumber: takeSheet && captain ? captain.bookNumber : null,
  })

  return {
    ok: true,
    orderNumber: order.number,
    message: takeSheet
      ? `أُلغي #${order.number} بلا عمولة، واستهلك ورقة من دفتر ${captain?.name ?? 'الكابتن'}.`
      : `أُلغي #${order.number} بلا عمولة وبلا استهلاك ورقة.`,
    state: next,
  }
}

export function tryOpenBook(state: OfficeState, captainId: string, now: number): Result {
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'الكابتن غير موجود.' }
  const consumed = consumedCount(state, captain)
  if (consumed === 0) return { ok: false, error: 'الدفتر الحالي فارغ. لا حاجة لفتح دفتر جديد.' }

  const numbers = state.captains.flatMap((item) => [
    Number(item.bookNumber),
    ...item.previousBooks.map((book) => Number(book.number)),
  ])
  const nextNumber = String(Math.max(0, ...numbers.filter((value) => Number.isFinite(value))) + 1)

  const next = replaceCaptain(state, {
    ...captain,
    bookNumber: nextNumber,
    openingConsumed: 0,
    previousBooks: [...captain.previousBooks, { number: captain.bookNumber, consumed, closedAt: now }],
  })

  return {
    ok: true,
    orderNumber: 0,
    message: `أُغلق دفتر ${captain.bookNumber} لـ ${captain.name} وفُتح الدفتر ${nextNumber}. الإسناد يعود بلا قيد الامتلاء.`,
    state: next,
  }
}

function positiveAmount(value: string) {
  const digits = clean(value).replace(/[^\d]/g, '')
  const amount = Number(digits)
  if (!digits || !Number.isInteger(amount) || amount <= 0) return null
  return amount
}

export function tryAddDebt(state: OfficeState, draft: DebtDraft, now: number): Result {
  const party = clean(draft.party)
  const phone = clean(draft.phone).replace(/\s/g, '')
  const place = clean(draft.place)
  const amount = positiveAmount(draft.amount)
  if (party.length < 2) return { ok: false, error: 'اكتب اسم الطرف.' }
  if (!/^09\d{8}$/.test(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (place.length < 2) return { ok: false, error: 'اكتب المكان.' }
  if (!amount) return { ok: false, error: 'اكتب مبلغ الدين بأرقام صحيحة.' }
  const debt: Debt = {
    id: `debt-${now}`,
    party,
    phone,
    place,
    direction: draft.direction,
    amount,
    settled: 0,
    at: now,
  }
  return {
    ok: true,
    orderNumber: 0,
    message: `سُجّل دين ${moneyPlain(amount)} ${draft.direction} على ${party}. التسديد لا يُنشئ إيراداً.`,
    state: { ...state, debts: [debt, ...state.debts] },
  }
}

export function trySettleDebt(state: OfficeState, debtId: string, amountText: string, _now: number): Result {
  const debt = state.debts.find((item) => item.id === debtId)
  if (!debt) return { ok: false, error: 'الدين غير موجود.' }
  const amount = positiveAmount(amountText)
  if (!amount) return { ok: false, error: 'اكتب مبلغ التسديد بأرقام صحيحة.' }
  const left = debtRemaining(debt)
  if (left === 0) return { ok: false, error: 'هذا الدين مسدد بالكامل.' }
  if (amount > left) return { ok: false, error: 'المبلغ أكبر من الباقي على الدين.' }
  const next: Debt = { ...debt, settled: debt.settled + amount }
  const remaining = debtRemaining(next)
  return {
    ok: true,
    orderNumber: 0,
    message:
      remaining === 0
        ? `سُدّد دين ${debt.party} بالكامل. الرصيد صار صفراً بلا إيراد جديد.`
        : `سُجّل تسديد ${moneyPlain(amount)} لدين ${debt.party}. الباقي ${moneyPlain(remaining)}.`,
    state: { ...state, debts: state.debts.map((item) => (item.id === debtId ? next : item)) },
  }
}

export function tryAddExpense(state: OfficeState, draft: ExpenseDraft, now: number): Result {
  const category = clean(draft.category)
  const place = clean(draft.place)
  const note = clean(draft.note)
  const amount = positiveAmount(draft.amount)
  if (category.length < 2) return { ok: false, error: 'اكتب تصنيف المصروف.' }
  if (place.length < 2) return { ok: false, error: 'اكتب المكان.' }
  if (!amount) return { ok: false, error: 'اكتب مبلغ المصروف بأرقام صحيحة.' }
  const expense: Expense = { id: `expense-${now}`, category, place, amount, note, at: now }
  return {
    ok: true,
    orderNumber: 0,
    message: `سُجّل مصروف ${category} بقيمة ${moneyPlain(amount)}.`,
    state: { ...state, expenses: [expense, ...state.expenses] },
  }
}

export function tryAddActivity(state: OfficeState, draft: ActivityDraft, now: number): Result {
  const party = clean(draft.party)
  const place = clean(draft.place)
  const detail = clean(draft.detail)
  if (party.length < 2) return { ok: false, error: 'اكتب اسم الطرف.' }
  if (place.length < 2) return { ok: false, error: 'اكتب المكان.' }
  if (detail.length < 2) return { ok: false, error: 'اكتب تفاصيل العملية.' }
  const note =
    draft.kind === 'شام كاش'
      ? 'سجل تشغيلي. لا يدخل الإيراد ولا المصروف.'
      : 'سعر التصريف للسجل فقط، وليس أجرة توصيل.'
  const item: ActivityLog = { id: `activity-${now}`, kind: draft.kind, party, place, detail, note, at: now }
  return {
    ok: true,
    orderNumber: 0,
    message: `سُجّل نشاط ${draft.kind} دون احتسابه إيراداً أو مصروفاً.`,
    state: { ...state, activity: [item, ...state.activity] },
  }
}

export function tryUpdateSettings(state: OfficeState, branch: string): Result {
  const next = clean(branch)
  if (next.length < 3) return { ok: false, error: 'اكتب اسم الفرع.' }
  return {
    ok: true,
    orderNumber: 0,
    message: 'حُفظ اسم الفرع. النسبة وحد الدفتر يبقيان سياسة النظام.',
    state: { ...state, settings: { branch: next } },
  }
}

function moneyPlain(value: number) {
  return `${new Intl.NumberFormat('en-US').format(value)} ل.س`
}
