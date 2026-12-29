import assert from 'node:assert/strict'
import {
  assignableCaptains,
  captainActiveCount,
  captainActiveOrders,
  captainAvailability,
  captainOnOrder,
  captainOrderSequence,
  consumedCount,
  elapsedSeconds,
  findCaptain,
  findOrder,
  isFull,
  matchingOrders,
  officeShare,
  ordersByStatus,
  tryAddActivity,
  tryAddCaptain,
  tryAddDebt,
  tryAddExpense,
  tryAssign,
  tryCancel,
  tryComplete,
  tryCreate,
  tryOpenBook,
  tryPay,
  tryCloseDay,
  trySettleDebt,
  tryUpdateFee,
  tryUpdateSettings,
  captainBalance,
  captainCarried,
  captainDue,
  currentCycleOrders,
  debtRemaining,
  officeProfit,
} from './logic.ts'
import { applyPolicy, currentPolicy } from '../company/policy.ts'
import { createSeed } from './seed.ts'

const now = Date.parse('2026-12-17T12:00:00.000Z')
let state = createSeed(now)

const waiting = ordersByStatus(state, 'waiting')
assert.deepEqual(
  waiting.map((order) => order.number),
  [1038, 1037, 1041, 1039, 1042, 1043, 1044, 1045],
)
assert.ok(elapsedSeconds(waiting[0], now) > 15 * 60)
assert.ok(elapsedSeconds(waiting[6], now) <= 5 * 60)
assert.equal(officeShare(15000), 1050)
applyPolicy({ ...currentPolicy(), commissionMode: 'fixed', commissionFixed: 2000 })
assert.equal(officeShare(15000), 2000)
assert.equal(officeShare(25000), 2000)
applyPolicy({ ...currentPolicy(), commissionMode: 'percent', commissionPercent: 7 })
assert.equal(officeShare(15000), 1050)

const shaalan = findCaptain(state, 'shaalan')
assert.ok(shaalan)
assert.equal(consumedCount(state, shaalan), 1)

// Captains on an active order are not available for assignment.
assert.equal(captainOnOrder(state, 'shaalan'), true)
assert.equal(captainAvailability(state, shaalan), 'assigned')
assert.equal(assignableCaptains(state).some((captain) => captain.id === 'shaalan'), false)
assert.equal(assignableCaptains(state).some((captain) => captain.id === 'mazzeh'), false)
assert.equal(assignableCaptains(state).some((captain) => captain.id === 'malki'), false)
assert.equal(assignableCaptains(state).some((captain) => captain.id === 'kafr-souseh'), true)
// Extra order for a busy captain is allowed and numbered after the running ones.
const busy = tryAssign(state, 1045, 'shaalan', '', now)
assert.equal(busy.ok, true)
if (!busy.ok) throw new Error('busy add')
assert.equal(captainActiveCount(busy.state, 'shaalan'), 2)
assert.deepEqual(
  captainActiveOrders(busy.state, 'shaalan').map((order) => order.number),
  [1034, 1045],
)
assert.equal(captainOrderSequence(busy.state, findOrder(busy.state, 1045)!), 2)
// Closing one order keeps the others open, and the captain stays busy.
const closedFirst = tryComplete(busy.state, 1045, now + 100)
assert.equal(closedFirst.ok, true)
if (!closedFirst.ok) throw new Error('close extra')
assert.equal(captainOnOrder(closedFirst.state, 'shaalan'), true)
assert.equal(assignableCaptains(closedFirst.state).some((captain) => captain.id === 'shaalan'), false)
const closedLast = tryComplete(closedFirst.state, 1034, now + 200)
assert.equal(closedLast.ok, true)
if (!closedLast.ok) throw new Error('close last')
assert.equal(captainOnOrder(closedLast.state, 'shaalan'), false)
assert.equal(assignableCaptains(closedLast.state).some((captain) => captain.id === 'shaalan'), true)
// Selective close of a middle order renumbers the rest.
const many = tryAssign(busy.state, 1041, 'shaalan', '', now + 150)
assert.equal(many.ok, true)
if (!many.ok) throw new Error('third')
assert.deepEqual(
  captainActiveOrders(many.state, 'shaalan').map((order) => order.number),
  [1034, 1045, 1041],
)
const closeMiddle = tryComplete(many.state, 1045, now + 160)
assert.equal(closeMiddle.ok, true)
if (!closeMiddle.ok) throw new Error('close middle')
assert.deepEqual(
  captainActiveOrders(closeMiddle.state, 'shaalan').map((order) => order.number),
  [1034, 1041],
)
assert.equal(captainOrderSequence(closeMiddle.state, findOrder(closeMiddle.state, 1041)!), 2)

const addedA = tryAddCaptain(state, { name: 'بشار', phone: '0933000001' }, now)
assert.equal(addedA.ok, true)
if (!addedA.ok) throw new Error('add a')
state = addedA.state
const freeA = state.captains[state.captains.length - 1].id
const addedB = tryAddCaptain(state, { name: 'كابتن تجريبي', phone: '0933000002' }, now + 1)
assert.equal(addedB.ok, true)
if (!addedB.ok) throw new Error('add b')
state = addedB.state
const freeB = state.captains[state.captains.length - 1].id

const assigned = tryAssign(state, 1045, freeA, '', now)
assert.equal(assigned.ok, true)
if (!assigned.ok) throw new Error('assign')
state = assigned.state
assert.equal(ordersByStatus(state, 'waiting').some((order) => order.number === 1045), false)
assert.equal(consumedCount(state, findCaptain(state, freeA)!), 0)
assert.equal(assignableCaptains(state).some((captain) => captain.id === freeA), false)
const doubleBooked = tryAssign(state, 1044, freeA, '', now)
assert.equal(doubleBooked.ok, true)
if (!doubleBooked.ok) throw new Error('double booked')
assert.equal(captainActiveCount(doubleBooked.state, freeA), 2)

const suspended = tryAssign(state, 1044, 'malki', '', now)
assert.equal(suspended.ok, false)

const blocked = tryAssign(state, 1044, 'kafr-souseh', '', now)
assert.equal(blocked.ok, false)
const overridden = tryAssign(state, 1044, 'kafr-souseh', 'الزبون طلب هذا الكابتن', now)
assert.equal(overridden.ok, true)
if (!overridden.ok) throw new Error('override')
state = overridden.state
assert.equal(consumedCount(state, findCaptain(state, 'kafr-souseh')!), 150)

const stillOpen = tryAssign(state, 1043, freeB, '', now)
assert.equal(stillOpen.ok, true)
if (!stillOpen.ok) throw new Error('other captain')
state = stillOpen.state

const completed = tryComplete(state, 1045, now + 1000)
assert.equal(completed.ok, true)
if (!completed.ok) throw new Error('complete')
state = completed.state
assert.equal(consumedCount(state, findCaptain(state, freeA)!), 1)
assert.equal(state.orders.find((order) => order.number === 1045)?.bookNumber, '22')
assert.equal(assignableCaptains(state).some((captain) => captain.id === freeA), true)

const overLimit = tryComplete(state, 1044, now + 2000)
assert.equal(overLimit.ok, true)
if (!overLimit.ok) throw new Error('complete full')
state = overLimit.state
assert.equal(consumedCount(state, findCaptain(state, 'kafr-souseh')!), 151)

const cancelSheet = tryCancel(state, 1033, 'الزبون تراجع بعد التحرك', true, now + 3000)
assert.equal(cancelSheet.ok, true)
if (!cancelSheet.ok) throw new Error('cancel sheet')
const beforeMazzeh = consumedCount(state, findCaptain(state, 'mazzeh')!)
state = cancelSheet.state
assert.equal(consumedCount(state, findCaptain(state, 'mazzeh')!), beforeMazzeh + 1)
assert.equal(assignableCaptains(state).some((captain) => captain.id === 'mazzeh'), true)

const cancelFree = tryCancel(state, 1042, 'عنوان غير واضح', true, now + 4000)
assert.equal(cancelFree.ok, true)
if (!cancelFree.ok) throw new Error('cancel waiting')
state = cancelFree.state
const cancelled = state.orders.find((order) => order.number === 1042)
assert.equal(cancelled?.consumeSheet, false)
assert.equal(cancelled?.bookNumber, null)

const created = tryCreate(
  state,
  { customerName: 'عميل جديد', phone: '0933111999', pickup: 'طرطوس', dropoff: 'كورنيش', items: 'دواء من الصيدلية', fee: '16000' },
  now + 5000,
)
assert.equal(created.ok, true)
if (!created.ok) throw new Error('create')
assert.equal(created.orderNumber, 1046)
state = created.state
assert.equal(state.orders.find((order) => order.number === 1046)?.items, 'دواء من الصيدلية')
assert.equal(state.nextNumber, 1047)
assert.equal(state.orders.filter((order) => order.number === 1046).length, 1)
const feeEdit = tryUpdateFee(state, 1046, '17500')
assert.equal(feeEdit.ok, true)
if (!feeEdit.ok) throw new Error('fee')
state = feeEdit.state
assert.equal(state.orders.find((order) => order.number === 1046)?.fee, 17500)
const lateFee = tryUpdateFee(state, 1045, '18000')
assert.equal(lateFee.ok, false)

const reused = tryCreate(
  state,
  { customerName: 'عميل آخر', phone: '0933111888', pickup: 'الحمرات', dropoff: 'البورتو', fee: '18000' },
  now + 6000,
)
assert.equal(reused.ok, true)
if (!reused.ok) throw new Error('second')
assert.equal(reused.orderNumber, 1047)

const badPhone = tryCreate(state, { customerName: 'عميل', phone: '123', pickup: 'طرطوس', dropoff: 'الشيخ سعد', fee: '15000' }, now)
assert.equal(badPhone.ok, false)

const opened = tryOpenBook(state, 'mazzeh', now + 7000)
assert.equal(opened.ok, true)
if (!opened.ok) throw new Error('book')
const mazzeh = findCaptain(opened.state, 'mazzeh')
assert.ok(mazzeh)
assert.equal(mazzeh.openingConsumed, 0)
assert.equal(consumedCount(opened.state, mazzeh), 0)
assert.equal(isFull(opened.state, mazzeh), false)
assert.ok(mazzeh.previousBooks.some((book) => book.number === '12'))
const again = tryOpenBook(opened.state, 'mazzeh', now + 8000)
assert.equal(again.ok, false)

const due = captainBalance(state, 'mazzeh')
assert.ok(due > 0)
const partial = tryPay(state, 'mazzeh', due - 100, now + 9000)
assert.equal(partial.ok, true)
if (!partial.ok) throw new Error('pay')
assert.equal(captainBalance(partial.state, 'mazzeh'), 100)
assert.equal(officeProfit(partial.state), officeProfit(state) + due - 100)
const over = tryPay(partial.state, 'mazzeh', 101, now + 9100)
assert.equal(over.ok, false)
const rest = tryPay(partial.state, 'mazzeh', 100, now + 9200)
assert.equal(rest.ok, true)
if (!rest.ok) throw new Error('rest')
assert.equal(captainBalance(rest.state, 'mazzeh'), 0)

const unpaidBeforeClose = captainBalance(state, 'bab-touma')
assert.ok(unpaidBeforeClose > 0)
const closed = tryCloseDay(state, now + 9250)
assert.equal(closed.ok, true)
if (!closed.ok) throw new Error('close day')
assert.equal(captainDue(closed.state, 'mazzeh'), 0)
assert.ok((closed.state.closes[0].orderNumbers ?? []).length > 0)
assert.equal(closed.state.orders.filter((order) => order.status === 'completed' && (order.closedAt ?? 0) > closed.state.lastClosedAt).length, 0)
// Active day data is zeroed after close, and incomplete orders are flagged for review.
assert.equal(currentCycleOrders(closed.state).length, 0)
assert.equal(ordersByStatus(closed.state, 'waiting').length, 0)
assert.equal(ordersByStatus(closed.state, 'assigned').length, 0)
assert.equal(ordersByStatus(closed.state, 'completed').length, 0)
assert.equal(ordersByStatus(closed.state, 'cancelled').length, 0)
assert.ok(closed.state.closes[0].incompleteOrders.length > 0)
assert.equal(closed.state.closes[0].profit, closed.state.closes[0].share)
assert.equal(captainActiveCount(closed.state, freeA), 0)
assert.equal(captainBalance(closed.state, 'mazzeh'), captainBalance(state, 'mazzeh'))
assert.equal(captainCarried(closed.state, 'bab-touma'), unpaidBeforeClose)
assert.equal(captainBalance(closed.state, 'bab-touma'), unpaidBeforeClose)
const closedAgain = tryCloseDay(closed.state, now + 9260)
assert.equal(closedAgain.ok, false)
const carriedPay = tryPay(closed.state, 'bab-touma', unpaidBeforeClose, now + 9270)
assert.equal(carriedPay.ok, true)
if (!carriedPay.ok) throw new Error('carried pay')
assert.equal(captainBalance(carriedPay.state, 'bab-touma'), 0)
assert.equal(captainCarried(carriedPay.state, 'bab-touma'), 0)

applyPolicy({ ...currentPolicy(), dailyClosePolicy: 'block' })
const blockedClose = tryCloseDay(state, now + 9280)
assert.equal(blockedClose.ok, false)
applyPolicy({ ...currentPolicy(), dailyClosePolicy: 'carry' })

const corniche = matchingOrders(state, 'كورنيش')
assert.ok(corniche.length >= 4)
assert.equal(new Set(corniche.map((order) => order.status)).size > 1, true)

const debt = tryAddDebt(
  state,
  { party: 'عميل الدين', phone: '0933111222', place: 'طرطوس', direction: 'للمكتب', amount: '8000' },
  now + 9300,
)
assert.equal(debt.ok, true)
if (!debt.ok) throw new Error('debt')
assert.equal(debtRemaining(debt.state.debts[0]), 8000)
const settled = trySettleDebt(debt.state, debt.state.debts[0].id, '3000', now + 9400)
assert.equal(settled.ok, true)
if (!settled.ok) throw new Error('settle')
assert.equal(debtRemaining(settled.state.debts[0]), 5000)
assert.equal(officeProfit(settled.state), officeProfit(debt.state))
const overDebt = trySettleDebt(settled.state, settled.state.debts[0].id, '6000', now + 9500)
assert.equal(overDebt.ok, false)

const expense = tryAddExpense(
  settled.state,
  { category: 'وقود', place: 'الكراج القديم', amount: '2000', note: 'تجربة' },
  now + 9600,
)
assert.equal(expense.ok, true)
if (!expense.ok) throw new Error('expense')
assert.equal(expense.state.expenses[0].amount, 2000)

const activity = tryAddActivity(
  expense.state,
  { kind: 'شام كاش', party: 'عميل البورتو', place: 'البورتو', detail: 'تحويل 10,000' },
  now + 9700,
)
assert.equal(activity.ok, true)
if (!activity.ok) throw new Error('activity')
assert.equal(officeProfit(activity.state), officeProfit(expense.state))

const settings = tryUpdateSettings(activity.state, 'فرع التجربة')
assert.equal(settings.ok, true)
if (!settings.ok) throw new Error('settings')
assert.equal(settings.state.settings.branch, 'فرع التجربة')

console.log('orders logic ok')
