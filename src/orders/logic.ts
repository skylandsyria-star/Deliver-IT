import {
  currentBookLimit,
  currentCommission,
  currentCommissionFixed,
  currentCommissionMode,
  currentDailyClosePolicy,
  operatingDayYmd,
} from '../company/policy'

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
  items: string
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
  // وقت أرشفة الطلب عند إغلاق اليوم. الطلب المؤرشف لا يظهر في دورة اليوم النشطة.
  archivedAt?: number | null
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
  shiftId: string | null
}

export type Payment = { id: string; captainId: string; amount: number; at: number }

export type DailyClosePolicy = 'carry' | 'block'

export type CycleCloseCaptain = {
  captainId: string
  name: string
  due: number
  paid: number
  carriedIn: number
  remaining: number
}

export type CycleCloseDebt = {
  party: string
  phone: string
  remaining: number
}

export type CycleClose = {
  id: string
  operatingDay: string
  closedAt: number
  policy: DailyClosePolicy
  captains: CycleCloseCaptain[]
  totalDue: number
  totalPaid: number
  totalRemaining: number
  ordersTotal: number
  ordersWaiting: number
  ordersAssigned: number
  ordersCompleted: number
  ordersCancelled: number
  fees: number
  share: number
  profit: number
  incompleteOrders: number[]
  customerDebts: CycleCloseDebt[]
  orderNumbers: number[]
}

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

export const INDIVIDUAL_CUSTOMER = 'زبون عادي'
export const CUSTOMER_CATEGORIES = [INDIVIDUAL_CUSTOMER, 'المطاعم', 'الشركات', 'محلات', 'شركات صرافة وشحن', 'صيدليات']
export const MAX_CUSTOMER_CATEGORY = 30
export const MAX_LOGO_LENGTH = 400_000

export type Customer = {
  id: string
  name: string
  phone: string
  address: string
  notes: string
  category: string
  logo: string | null
  createdAt: number
}

export type CustomerDraft = {
  name: string
  phone: string
  address: string
  notes: string
  category: string
  logo: string | null
}

export type CustomerResult = { ok: true; state: OfficeState; message: string } | { ok: false; error: string }

export type OfficeState = {
  version: 8
  nextNumber: number
  captains: Captain[]
  orders: Order[]
  customers: Customer[]
  customerCategories: string[]
  payments: Payment[]
  debts: Debt[]
  expenses: Expense[]
  activity: ActivityLog[]
  settings: OfficeSettings
  lastClosedAt: number
  lastClosedDay: string | null
  carriedByCaptain: Record<string, number>
  closes: CycleClose[]
}

export const EMPTY_CYCLE = {
  lastClosedAt: 0,
  lastClosedDay: null as string | null,
  carriedByCaptain: {} as Record<string, number>,
  closes: [] as CycleClose[],
}

export type OrderDraft = {
  customerName: string
  phone: string
  pickup: string
  dropoff: string
  items?: string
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

export type CaptainDraft = {
  name: string
  phone: string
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
  return consumedCount(state, captain) >= currentBookLimit()
}

export function officeShare(fee: number) {
  if (currentCommissionMode() === 'fixed') return currentCommissionFixed()
  return Math.round((fee * currentCommission()) / 100)
}

function paidSinceClose(state: OfficeState, captainId: string) {
  const closedAt = state.lastClosedAt ?? 0
  return state.payments
    .filter((payment) => payment.captainId === captainId && payment.at > closedAt)
    .reduce((sum, payment) => sum + payment.amount, 0)
}

export function captainDue(state: OfficeState, captainId: string) {
  return state.orders
    .filter(
      (order) =>
        order.status === 'completed' &&
        order.captainId === captainId &&
        order.closedAt != null &&
        order.closedAt > (state.lastClosedAt ?? 0),
    )
    .reduce((sum, order) => sum + officeShare(order.fee), 0)
}

export function captainPaid(state: OfficeState, captainId: string) {
  const carried = state.carriedByCaptain?.[captainId] ?? 0
  return Math.max(0, paidSinceClose(state, captainId) - carried)
}

export function captainCarried(state: OfficeState, captainId: string) {
  return Math.max(0, (state.carriedByCaptain?.[captainId] ?? 0) - paidSinceClose(state, captainId))
}

export function captainBalance(state: OfficeState, captainId: string) {
  return captainCarried(state, captainId) + Math.max(0, captainDue(state, captainId) - captainPaid(state, captainId))
}

export function captainCycleStatus(state: OfficeState, captainId: string) {
  const remaining = captainBalance(state, captainId)
  const paid = paidSinceClose(state, captainId)
  if (remaining === 0) return 'مسدّد'
  if (paid > 0) return 'دفع جزئي'
  return 'لم يدفع'
}

export function settlementRows(state: OfficeState): CycleCloseCaptain[] {
  return state.captains.map((captain) => ({
    captainId: captain.id,
    name: captain.name,
    due: captainDue(state, captain.id),
    paid: paidSinceClose(state, captain.id),
    carriedIn: state.carriedByCaptain?.[captain.id] ?? 0,
    remaining: captainBalance(state, captain.id),
  }))
}

export function cycleClosedToday(state: OfficeState, now: number) {
  return state.lastClosedDay === operatingDayYmd(now)
}

export function dayInventory(state: OfficeState) {
  const orders = currentCycleOrders(state)
  const completed = orders.filter((order) => order.status === 'completed')
  const fees = completed.reduce((sum, order) => sum + order.fee, 0)
  return {
    ordersTotal: orders.length,
    ordersWaiting: orders.filter((order) => order.status === 'waiting').length,
    ordersAssigned: orders.filter((order) => order.status === 'assigned').length,
    ordersCompleted: completed.length,
    ordersCancelled: orders.filter((order) => order.status === 'cancelled').length,
    fees,
    share: completed.reduce((sum, order) => sum + officeShare(order.fee), 0),
    captains: settlementRows(state),
    customerDebts: state.debts
      .filter((debt) => debt.direction === 'للمكتب' && debtRemaining(debt) > 0)
      .map((debt) => ({ party: debt.party, phone: debt.phone, remaining: debtRemaining(debt) })),
    orderNumbers: orders.map((order) => order.number),
  }
}

// ملخص ما سيُسجَّل في الجرد عند إغلاق اليوم: المدفوع، ذمم الكباتن، ذمم العملاء،
// الأرباح (حصة المكتب)، والطلبات غير المنتهية التي تُوسم للمراجعة.
export function closePreview(state: OfficeState) {
  const inventory = dayInventory(state)
  const totalDue = inventory.captains.reduce((sum, row) => sum + row.due + row.carriedIn, 0)
  const totalPaid = inventory.captains.reduce((sum, row) => sum + row.paid, 0)
  const totalRemaining = inventory.captains.reduce((sum, row) => sum + row.remaining, 0)
  const incompleteOrders = currentCycleOrders(state)
    .filter((order) => order.status === 'waiting' || order.status === 'assigned')
    .map((order) => order.number)
  return {
    ...inventory,
    totalDue,
    totalPaid,
    totalRemaining,
    profit: inventory.share,
    incompleteOrders,
  }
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
  const carried = captainCarried(state, captainId)
  return {
    ok: true,
    orderNumber: 0,
    message:
      left === 0
        ? `سُجّلت دفعة ${amount} ل.س من ${captain.name}. رصيده للمكتب صفر.`
        : carried > 0
          ? `سُجّلت دفعة ${amount} ل.س من ${captain.name}. سُدّد الدين السابق أولاً، والباقي عليه ${left} ل.س.`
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

export type CaptainAvailability = 'waiting' | 'assigned' | 'suspended'

// طلبات الكابتن الجارية (قيد الانطلاق) مرتبة زمنياً: طلب #1، طلب #2، ...
export function captainActiveOrders(state: OfficeState, captainId: string) {
  return state.orders
    .filter((order) => order.captainId === captainId && order.status === 'assigned' && order.archivedAt == null)
    .sort((a, b) => (a.assignedAt ?? 0) - (b.assignedAt ?? 0) || a.number - b.number)
}

export function captainActiveCount(state: OfficeState, captainId: string) {
  return state.orders.filter(
    (order) => order.captainId === captainId && order.status === 'assigned' && order.archivedAt == null,
  ).length
}

// رقم الطلب ضمن طلبات الكابتن الجارية (1 للأقدم). يعود 0 إذا لم يكن الطلب جارياً.
export function captainOrderSequence(state: OfficeState, order: Order) {
  if (order.status !== 'assigned' || !order.captainId) return 0
  const index = captainActiveOrders(state, order.captainId).findIndex((item) => item.number === order.number)
  return index + 1
}

// الكابتن منطلق إذا كان عليه طلب قيد الانطلاق. الحالة تُشتق من الطلبات مباشرة
// حتى يتحدّث التوفر فوراً عند الإسناد أو الإنهاء أو الإلغاء أو الاستعادة.
export function captainOnOrder(state: OfficeState, captainId: string) {
  return captainActiveCount(state, captainId) > 0
}

export function captainAvailability(state: OfficeState, captain: Captain): CaptainAvailability {
  if (!captain.active) return 'suspended'
  return captainOnOrder(state, captain.id) ? 'assigned' : 'waiting'
}

export function assignableCaptains(state: OfficeState) {
  return state.captains.filter((captain) => captainAvailability(state, captain) === 'waiting')
}

export function busyCaptains(state: OfficeState) {
  return state.captains.filter((captain) => captain.active && captainOnOrder(state, captain.id))
}

export function orderInCurrentCycle(state: OfficeState, order: Order) {
  if (order.archivedAt != null) return false
  if (order.status === 'waiting' || order.status === 'assigned') return true
  const stamp = order.closedAt ?? order.registeredAt
  return stamp > (state.lastClosedAt ?? 0)
}

export function currentCycleOrders(state: OfficeState) {
  return state.orders.filter((order) => orderInCurrentCycle(state, order))
}

export function ordersByStatus(state: OfficeState, status: OrderStatus) {
  const rows = currentCycleOrders(state).filter((order) => order.status === status)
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
  const items = clean(draft.items ?? '')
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
    items,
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

export function tryUpdateFee(state: OfficeState, orderNumber: number, feeText: string): Result {
  const order = findOrder(state, orderNumber)
  if (!order) return { ok: false, error: 'الطلب غير موجود.' }
  if (order.status !== 'waiting' && order.status !== 'assigned') {
    return { ok: false, error: 'تعديل الأجرة متاح قبل الإنهاء النهائي فقط.' }
  }
  const feeDigits = clean(feeText).replace(/[^\d]/g, '')
  const fee = Number(feeDigits)
  if (!feeDigits || !Number.isInteger(fee) || fee <= 0) {
    return { ok: false, error: 'أجرة التوصيل مبلغ صحيح أكبر من صفر.' }
  }
  if (fee === order.fee) return { ok: false, error: 'الأجرة لم تتغير.' }
  return {
    ok: true,
    orderNumber: order.number,
    message: `عُدّلت أجرة #${order.number}. حصة المكتب تُحسب من سياسة المدير الحالية على كل الطلبات المنتهية.`,
    state: replaceOrder(state, { ...order, fee }),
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

  // الإسناد الإضافي مسموح: يُضاف الطلب إلى طلبات الكابتن الجارية بترتيب زمني.
  const wasBusy = captainOnOrder(state, captain.id)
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

  const running = captainActiveOrders(next, captain.id)
  const seq = running.findIndex((item) => item.number === order.number) + 1
  const count = running.length
  const fullNote = full ? ' مع تجاوز الدفتر. السبب محفوظ.' : ''

  return {
    ok: true,
    orderNumber: order.number,
    message: wasBusy
      ? `أُسند #${order.number} إلى ${captain.name} كطلب إضافي (طلب #${seq} من ${count}). لديه ${count} طلبات جارية.${fullNote}`
      : full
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

export function tryRestoreOrder(state: OfficeState, orderNumber: number, now: number): Result {
  const order = findOrder(state, orderNumber)
  if (!order) return { ok: false, error: 'الطلب غير موجود.' }
  if (order.status !== 'cancelled') return { ok: false, error: 'الاستعادة متاحة للطلبات الملغية فقط.' }
  const next = replaceOrder(state, {
    ...order,
    status: 'waiting',
    captainId: null,
    registeredAt: now,
    assignedAt: null,
    closedAt: null,
    cancelReason: null,
    consumeSheet: false,
    bookNumber: null,
    override: null,
  })
  return {
    ok: true,
    orderNumber: order.number,
    message: `استُعيد الطلب #${order.number} إلى قائمة الانتظار بلا كابتن. جاهز للإسناد من جديد.`,
    state: next,
  }
}

export function trySetCaptainShift(state: OfficeState, captainId: string, shiftId: string | null): Result {
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'الكابتن غير موجود.' }
  const next = shiftId || null
  if ((captain.shiftId ?? null) === next) {
    return { ok: false, error: next ? 'هذه المناوبة مسندة للكابتن أصلاً.' : 'الكابتن بلا مناوبة أصلاً.' }
  }
  return {
    ok: true,
    orderNumber: 0,
    message: next ? `أُسندت المناوبة إلى ${captain.name}.` : `أُزيلت المناوبة عن ${captain.name}.`,
    state: replaceCaptain(state, { ...captain, shiftId: next }),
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
  if (next.length < 3) return { ok: false, error: 'اكتب اسم المكتب.' }
  return {
    ok: true,
    orderNumber: 0,
    message: 'حُفظ اسم المكتب.',
    state: { ...state, settings: { branch: next } },
  }
}

function nextBookNumber(state: OfficeState) {
  const numbers = state.captains.flatMap((item) => [
    Number(item.bookNumber),
    ...item.previousBooks.map((book) => Number(book.number)),
  ])
  return String(Math.max(0, ...numbers.filter((value) => Number.isFinite(value))) + 1)
}

export function tryAddCaptain(state: OfficeState, draft: CaptainDraft, now: number): Result {
  const name = clean(draft.name)
  const phone = clean(draft.phone).replace(/\s/g, '')
  if (name.length < 2) return { ok: false, error: 'اكتب اسم الكابتن.' }
  if (!/^09\d{8}$/.test(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (state.captains.some((captain) => captain.phone === phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لكابتن آخر.' }
  }
  const captain: Captain = {
    id: `captain-${now}`,
    name,
    phone,
    active: true,
    bookLimit: currentBookLimit(),
    bookNumber: nextBookNumber(state),
    openingConsumed: 0,
    previousBooks: [],
    shiftId: null,
  }
  return {
    ok: true,
    orderNumber: 0,
    message: `أُضيف ${captain.name} وفُتح له الدفتر ${captain.bookNumber}.`,
    state: { ...state, captains: [...state.captains, captain] },
  }
}

export function tryUpdateCaptain(state: OfficeState, captainId: string, draft: CaptainDraft): Result {
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'الكابتن غير موجود.' }
  const name = clean(draft.name)
  const phone = clean(draft.phone).replace(/\s/g, '')
  if (name.length < 2) return { ok: false, error: 'اكتب اسم الكابتن.' }
  if (!/^09\d{8}$/.test(phone)) return { ok: false, error: 'رقم الهاتف يجب أن يبدأ بـ 09 ويتكوّن من 10 أرقام.' }
  if (state.captains.some((item) => item.id !== captainId && item.phone === phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لكابتن آخر.' }
  }
  return {
    ok: true,
    orderNumber: 0,
    message: `حُدّث ${name}.`,
    state: replaceCaptain(state, { ...captain, name, phone }),
  }
}

export function trySetCaptainActive(state: OfficeState, captainId: string, active: boolean): Result {
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'الكابتن غير موجود.' }
  if (captain.active === active) {
    return { ok: false, error: active ? 'الكابتن نشط أصلاً.' : 'الكابتن موقوف أصلاً.' }
  }
  if (!active && state.orders.some((order) => order.captainId === captainId && order.status === 'assigned')) {
    return { ok: false, error: 'لا يمكن إيقاف كابتن عليه طلب قيد الانطلاق.' }
  }
  return {
    ok: true,
    orderNumber: 0,
    message: active ? `أُعيد تفعيل ${captain.name}.` : `أُوقف ${captain.name}. لن يُسند إليه طلب جديد.`,
    state: replaceCaptain(state, { ...captain, active }),
  }
}

export function tryCloseDay(state: OfficeState, now: number): Result {
  if (cycleClosedToday(state, now)) {
    return { ok: false, error: 'دورة هذا اليوم التشغيلي مغلقة أصلاً.' }
  }
  const preview = closePreview(state)
  const rows = preview.captains
  const totalRemaining = preview.totalRemaining
  const policy = currentDailyClosePolicy()
  if (policy === 'block' && totalRemaining > 0) {
    return { ok: false, error: 'سياسة الشركة تمنع إغلاق الدورة وفي باقي على الكباتن.' }
  }
  const carriedByCaptain = Object.fromEntries(rows.map((row) => [row.captainId, row.remaining]))
  const cycleOrders = currentCycleOrders(state)
  const close: CycleClose = {
    id: `close-${now}`,
    operatingDay: operatingDayYmd(now),
    closedAt: now,
    policy,
    captains: rows,
    totalDue: preview.totalDue,
    totalPaid: preview.totalPaid,
    totalRemaining,
    ordersTotal: preview.ordersTotal,
    ordersWaiting: preview.ordersWaiting,
    ordersAssigned: preview.ordersAssigned,
    ordersCompleted: preview.ordersCompleted,
    ordersCancelled: preview.ordersCancelled,
    fees: preview.fees,
    share: preview.share,
    profit: preview.profit,
    incompleteOrders: preview.incompleteOrders,
    customerDebts: preview.customerDebts,
    orderNumbers: preview.orderNumbers,
  }
  // أرشفة كل طلبات الدورة: تُصفَّر عدادات اليوم النشطة وتعود الكباتن للمتاحين.
  const archivedNumbers = new Set(cycleOrders.map((order) => order.number))
  const orders = state.orders.map((order) =>
    archivedNumbers.has(order.number) ? { ...order, archivedAt: now } : order,
  )
  const incompleteNote =
    preview.incompleteOrders.length > 0
      ? ` ${preview.incompleteOrders.length} معاملة غير منتهية حُفظت للمراجعة.`
      : ''
  return {
    ok: true,
    orderNumber: 0,
    message:
      totalRemaining === 0
        ? `أُغلق اليوم وتُصفّرت بياناته النشطة.${incompleteNote || ' حسابات الكباتن المسدّدة رجعت صفر.'}`
        : `أُغلق اليوم وتُصفّرت بياناته النشطة.${incompleteNote} الباقي ${totalRemaining} ل.س ظاهر كدين على الكباتن.`,
    state: {
      ...state,
      orders,
      lastClosedAt: now,
      lastClosedDay: close.operatingDay,
      carriedByCaptain,
      closes: [close, ...(state.closes ?? [])],
    },
  }
}

export function tryDeleteCaptain(state: OfficeState, captainId: string): Result {
  const captain = findCaptain(state, captainId)
  if (!captain) return { ok: false, error: 'الكابتن غير موجود.' }
  if (state.orders.some((order) => order.captainId === captainId)) {
    return { ok: false, error: 'لا يمكن حذف كابتن مرتبط بطلبات. أوقفه بدل الحذف.' }
  }
  if (state.payments.some((payment) => payment.captainId === captainId)) {
    return { ok: false, error: 'لا يمكن حذف كابتن له دفعات مسجّلة. أوقفه بدل الحذف.' }
  }
  return {
    ok: true,
    orderNumber: 0,
    message: `حُذف ${captain.name} من المكتب.`,
    state: { ...state, captains: state.captains.filter((item) => item.id !== captainId) },
  }
}

export function customersFromOrders(orders: Order[]): Customer[] {
  const map = new Map<string, { name: string; places: string[]; createdAt: number; stamp: number }>()
  for (const order of orders) {
    const stamp = order.closedAt ?? order.assignedAt ?? order.registeredAt
    const current = map.get(order.phone)
    if (!current) {
      map.set(order.phone, {
        name: order.customerName,
        places: [order.pickup, order.dropoff],
        createdAt: order.registeredAt,
        stamp,
      })
      continue
    }
    for (const place of [order.pickup, order.dropoff]) {
      if (!current.places.includes(place)) current.places.push(place)
    }
    if (order.registeredAt < current.createdAt) current.createdAt = order.registeredAt
    if (stamp >= current.stamp) {
      current.stamp = stamp
      current.name = order.customerName
    }
  }
  return [...map.entries()].map(([phone, item]) => ({
    id: `customer-${phone}`,
    name: item.name,
    phone,
    address: item.places.join(' · '),
    notes: '',
    category: INDIVIDUAL_CUSTOMER,
    logo: null,
    createdAt: item.createdAt,
  }))
}

const ARABIC_MARKS = /[\u064B-\u065F\u0670\u0640]/g

export function normalizeSearchText(value: string) {
  return String(value ?? '')
    .toLowerCase()
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
}

export function textMatches(values: (string | null | undefined)[], query: string) {
  const needle = normalizeSearchText(query)
  if (!needle) return true
  return values.some((value) => normalizeSearchText(value ?? '').includes(needle))
}

export function allowedCustomerCategories(state: OfficeState) {
  const extra = Array.isArray(state.customerCategories) ? state.customerCategories.filter((item) => typeof item === 'string' && item.trim()) : []
  return [...CUSTOMER_CATEGORIES, ...extra]
}

function customerFields(draft: CustomerDraft) {
  const category = clean(draft.category ?? '') || INDIVIDUAL_CUSTOMER
  return {
    name: clean(draft.name),
    phone: clean(draft.phone).replace(/\s/g, ''),
    address: clean(draft.address),
    notes: clean(draft.notes),
    category,
    logo: category === INDIVIDUAL_CUSTOMER ? null : draft.logo ?? null,
  }
}

function customerPhoneValid(phone: string) {
  if (!phone) return true
  if (!/^[\d\s/\-+()]+$/.test(phone)) return false
  return (phone.match(/\d/g) ?? []).length >= 6
}

function customerError(state: OfficeState, fields: CustomerDraft) {
  if (fields.name.length < 2) return 'اكتب اسم الزبون.'
  if (!customerPhoneValid(fields.phone)) {
    return 'رقم الهاتف غير صحيح. اكتب الأرقام فقط، ويمكنك وضع أكثر من رقم مفصولاً بشرطة مائلة /.'
  }
  if (!allowedCustomerCategories(state).includes(fields.category)) return 'اختر تصنيفاً من القائمة.'
  if (fields.logo !== null) {
    if (typeof fields.logo !== 'string' || !fields.logo.startsWith('data:image/png;base64,')) {
      return 'الشعار يجب أن يكون صورة PNG.'
    }
    if (fields.logo.length > MAX_LOGO_LENGTH) return 'حجم الشعار كبير جداً بعد الضغط. اختر صورة أصغر.'
  }
  return ''
}

export function tryAddCustomerCategory(state: OfficeState, rawName: string): CustomerResult {
  const name = clean(rawName ?? '')
  if (name.length < 2) return { ok: false, error: 'اكتب اسم التصنيف.' }
  if (name.length > MAX_CUSTOMER_CATEGORY) return { ok: false, error: `اسم التصنيف طويل. الحد ${MAX_CUSTOMER_CATEGORY} حرفاً.` }
  if (allowedCustomerCategories(state).some((item) => normalizeSearchText(item) === normalizeSearchText(name))) {
    return { ok: false, error: 'هذا التصنيف موجود أصلاً.' }
  }
  const current = Array.isArray(state.customerCategories) ? state.customerCategories : []
  return {
    ok: true,
    message: `أُضيف التصنيف ${name}.`,
    state: { ...state, customerCategories: [...current, name] },
  }
}

export function tryAddCustomer(state: OfficeState, draft: CustomerDraft, now: number): CustomerResult {
  const fields = customerFields(draft)
  const error = customerError(state, fields)
  if (error) return { ok: false, error }
  const customers = state.customers ?? []
  if (fields.phone && customers.some((item) => item.phone === fields.phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لزبون آخر.' }
  }
  const customer: Customer = { id: `customer-${now}`, ...fields, createdAt: now }
  return {
    ok: true,
    message: `أُضيف الزبون ${fields.name}.`,
    state: { ...state, customers: [customer, ...customers] },
  }
}

export function tryUpdateCustomer(state: OfficeState, customerId: string, draft: CustomerDraft): CustomerResult {
  const customers = state.customers ?? []
  const current = customers.find((item) => item.id === customerId)
  if (!current) return { ok: false, error: 'الزبون غير موجود.' }
  const fields = customerFields(draft)
  const error = customerError(state, fields)
  if (error) return { ok: false, error }
  if (fields.phone && customers.some((item) => item.id !== customerId && item.phone === fields.phone)) {
    return { ok: false, error: 'هذا الرقم مسجّل لزبون آخر.' }
  }
  const next: Customer = { ...current, ...fields }
  const phoneChanged = current.phone !== fields.phone
  return {
    ok: true,
    message: `حُفظت بيانات الزبون ${fields.name}.`,
    state: {
      ...state,
      customers: customers.map((item) => (item.id === customerId ? next : item)),
      orders:
        current.phone !== fields.phone || current.name !== fields.name
          ? state.orders.map((order) =>
              order.phone === current.phone ? { ...order, customerName: fields.name, phone: fields.phone } : order,
            )
          : state.orders,
      debts: phoneChanged
        ? state.debts.map((debt) => (debt.phone === current.phone ? { ...debt, phone: fields.phone } : debt))
        : state.debts,
    },
  }
}

function moneyPlain(value: number) {
  return `${new Intl.NumberFormat('en-US').format(value)} ل.س`
}
