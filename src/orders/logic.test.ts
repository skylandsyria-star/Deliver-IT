import assert from 'node:assert/strict'
import {
  consumedCount,
  elapsedSeconds,
  findCaptain,
  isFull,
  officeShare,
  ordersByStatus,
  tryAssign,
  tryCancel,
  tryComplete,
  tryCreate,
  tryOpenBook,
} from './logic.ts'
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

const shaalan = findCaptain(state, 'shaalan')
assert.ok(shaalan)
assert.equal(consumedCount(state, shaalan), 1)

const assigned = tryAssign(state, 1045, 'shaalan', '', now)
assert.equal(assigned.ok, true)
if (!assigned.ok) throw new Error('assign')
state = assigned.state
assert.equal(ordersByStatus(state, 'waiting').some((order) => order.number === 1045), false)
assert.equal(consumedCount(state, findCaptain(state, 'shaalan')!), 1)

const suspended = tryAssign(state, 1044, 'malki', '', now)
assert.equal(suspended.ok, false)

const blocked = tryAssign(state, 1044, 'kafr-souseh', '', now)
assert.equal(blocked.ok, false)
const overridden = tryAssign(state, 1044, 'kafr-souseh', 'الزبون طلب هذا الكابتن', now)
assert.equal(overridden.ok, true)
if (!overridden.ok) throw new Error('override')
state = overridden.state
assert.equal(consumedCount(state, findCaptain(state, 'kafr-souseh')!), 150)

const stillOpen = tryAssign(state, 1043, 'bab-touma', '', now)
assert.equal(stillOpen.ok, true)
if (!stillOpen.ok) throw new Error('other captain')
state = stillOpen.state

const completed = tryComplete(state, 1045, now + 1000)
assert.equal(completed.ok, true)
if (!completed.ok) throw new Error('complete')
state = completed.state
assert.equal(consumedCount(state, findCaptain(state, 'shaalan')!), 2)
assert.equal(state.orders.find((order) => order.number === 1045)?.bookNumber, '3')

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

const cancelFree = tryCancel(state, 1042, 'عنوان غير واضح', true, now + 4000)
assert.equal(cancelFree.ok, true)
if (!cancelFree.ok) throw new Error('cancel waiting')
state = cancelFree.state
const cancelled = state.orders.find((order) => order.number === 1042)
assert.equal(cancelled?.consumeSheet, false)
assert.equal(cancelled?.bookNumber, null)

const created = tryCreate(
  state,
  { customerName: 'عميل جديد', phone: '0933111999', pickup: 'طرطوس', dropoff: 'كورنيش', fee: '16000' },
  now + 5000,
)
assert.equal(created.ok, true)
if (!created.ok) throw new Error('create')
assert.equal(created.orderNumber, 1046)
state = created.state
assert.equal(state.nextNumber, 1047)
assert.equal(state.orders.filter((order) => order.number === 1046).length, 1)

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

console.log('orders logic ok')
