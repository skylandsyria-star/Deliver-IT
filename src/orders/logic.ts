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

export type OfficeState = {
  version: 1
  nextNumber: number
  captains: Captain[]
  orders: Order[]
}

export type OrderDraft = {
  customerName: string
  phone: string
  pickup: string
  dropoff: string
  fee: string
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
  const used = consumedCount(next, findCaptain(next, captain.id) ?? captain)

  return {
    ok: true,
    orderNumber: order.number,
    message: `اكتملت خدمة #${order.number}. استُهلكت ورقة من دفتر ${captain.name} (${used}/${captain.bookLimit}). الحصة تُستحق عند إغلاق اليوم ولا تُحصَّل الآن.`,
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
