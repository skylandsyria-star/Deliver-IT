import { damascusClock, damascusDayLabel, money, shiftYmd } from '../data'
import {
  STATUS_LABEL,
  captainBalance,
  dayInventory,
  officeShare,
  type CycleClose,
  type CycleCloseCaptain,
  type OfficeState,
  type Order,
} from '../orders/logic'
import { operatingDayYmd, operatingWindowForDate } from './policy'

export type ReportKind = 'daily' | 'monthly' | 'yearly' | 'profit' | 'expenses' | 'customers'

export const REPORT_KINDS: { id: ReportKind; label: string }[] = [
  { id: 'daily', label: 'جرد يومي' },
  { id: 'monthly', label: 'جرد شهري' },
  { id: 'yearly', label: 'جرد سنوي' },
  { id: 'profit', label: 'تقرير الأرباح' },
  { id: 'expenses', label: 'تقرير المصروفات' },
  { id: 'customers', label: 'أفضل العملاء' },
]

export type ReportPeriod = { mode: 'day' | 'month' | 'year'; value: string }

export type ReportSection = {
  title: string
  note?: string
  columns?: string[]
  rows: string[][]
  totals?: string[]
  empty?: string
}

export type ReportDoc = {
  kind: ReportKind
  title: string
  periodLabel: string
  summary: { label: string; value: string }[]
  sections: ReportSection[]
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function monthBounds(ym: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(ym)
  const year = match ? Number(match[1]) : new Date().getUTCFullYear()
  const month = match ? Math.min(12, Math.max(1, Number(match[2]))) : 1
  const start = `${year}-${pad(month)}-01`
  const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
  return { start, end: shiftYmd(next, -1) }
}

function yearBounds(year: string) {
  const value = /^\d{4}$/.test(year) ? year : String(new Date().getUTCFullYear())
  return { start: `${value}-01-01`, end: `${value}-12-31` }
}

function listDays(start: string, end: string) {
  const days: string[] = []
  let day = start
  for (let guard = 0; guard < 400 && day <= end; guard += 1) {
    days.push(day)
    day = shiftYmd(day, 1)
  }
  return days
}

function rangeWindow(start: string, end: string) {
  return {
    start: operatingWindowForDate(start).start,
    end: operatingWindowForDate(shiftYmd(end, 1)).start,
  }
}

function inWindow(stamp: number, window: { start: number; end: number }) {
  return stamp >= window.start && stamp < window.end
}

function shortDay(ymd: string) {
  return new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${ymd}T12:00:00+03:00`))
}

function monthLabel(ym: string) {
  return new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${ym}-15T12:00:00+03:00`))
}

function stampLabel(stamp: number) {
  return `${new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    day: 'numeric',
    month: 'short',
  }).format(stamp)} · ${damascusClock(stamp)}`
}

function orderDayMap(state: OfficeState) {
  const map = new Map<number, string>()
  for (const close of state.closes ?? []) {
    for (const number of close.orderNumbers ?? []) map.set(number, close.operatingDay)
  }
  return map
}

function orderDay(order: Order, map: Map<number, string>) {
  return map.get(order.number) ?? operatingDayYmd(order.closedAt ?? order.registeredAt)
}

function ordersInRange(state: OfficeState, start: string, end: string) {
  const map = orderDayMap(state)
  return state.orders.filter((order) => {
    const day = orderDay(order, map)
    return day >= start && day <= end
  })
}

function captainName(state: OfficeState, captainId: string | null) {
  if (!captainId) return '—'
  return state.captains.find((captain) => captain.id === captainId)?.name ?? '—'
}

function expenseRows(state: OfficeState, window: { start: number; end: number }) {
  return state.expenses.filter((expense) => inWindow(expense.at, window)).sort((a, b) => b.at - a.at)
}

function paymentRows(state: OfficeState, window: { start: number; end: number }) {
  return state.payments.filter((payment) => inWindow(payment.at, window)).sort((a, b) => b.at - a.at)
}

function expensesByCategory(expenses: OfficeState['expenses']) {
  const map = new Map<string, { count: number; total: number }>()
  for (const expense of expenses) {
    const key = expense.category.trim() || 'غير مصنف'
    const current = map.get(key) ?? { count: 0, total: 0 }
    map.set(key, { count: current.count + 1, total: current.total + expense.amount })
  }
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  return { total, rows: [...map.entries()].sort((a, b) => b[1].total - a[1].total) }
}

function captainStatus(remaining: number, paid: number, due: number) {
  if (remaining === 0 && paid === 0 && due === 0) return 'لا مستحق'
  if (remaining === 0) return 'دفع الكل'
  if (paid > 0) return 'دفع قسم'
  return 'ما دفع'
}

function captainSection(captains: CycleCloseCaptain[]): ReportSection {
  return {
    title: 'الكباتن',
    note: 'مين دفع، ومين دفع قسم، ومين ما دفع',
    columns: ['الكابتن', 'عليه', 'دفع', 'الباقي', 'الحالة'],
    rows: captains.map((row) => {
      const due = row.due + row.carriedIn
      return [row.name, money(due), money(row.paid), money(row.remaining), captainStatus(row.remaining, row.paid, due)]
    }),
    empty: 'لا كباتن مسجّلين.',
  }
}

function debtsSection(debts: CycleClose['customerDebts']): ReportSection {
  return {
    title: 'ديون العملاء',
    columns: ['العميل', 'الهاتف', 'الباقي'],
    rows: debts.map((debt) => [debt.party, debt.phone || '—', money(debt.remaining)]),
    empty: 'لا يوجد زبون عليه دين للمكتب.',
  }
}

function dailyReport(state: OfficeState, dayYmd: string, now: number): ReportDoc {
  const closes = state.closes ?? []
  const close = closes.find((item) => item.operatingDay === dayYmd) ?? null
  const liveDay = operatingDayYmd(now)
  const isLive = !close && dayYmd === liveDay
  const window = rangeWindow(dayYmd, dayYmd)
  const map = orderDayMap(state)
  const liveInventory = isLive ? dayInventory(state) : null

  const orders: Order[] = close
    ? state.orders
        .filter((order) => (close.orderNumbers ?? []).includes(order.number))
        .sort((a, b) => a.number - b.number)
    : isLive
      ? state.orders
          .filter((order) => order.archivedAt == null && orderDay(order, map) === dayYmd)
          .sort((a, b) => a.number - b.number)
      : []

  const completed = orders.filter((order) => order.status === 'completed')
  const ordersTotal = close ? (close.ordersTotal ?? orders.length) : orders.length
  const ordersCompleted = close ? (close.ordersCompleted ?? completed.length) : completed.length
  const ordersCancelled = close ? (close.ordersCancelled ?? 0) : orders.filter((order) => order.status === 'cancelled').length
  const ordersWaiting = close
    ? (close.ordersWaiting ?? 0)
    : liveInventory
      ? liveInventory.ordersWaiting
      : orders.filter((order) => order.status === 'waiting').length
  const ordersAssigned = close
    ? (close.ordersAssigned ?? 0)
    : liveInventory
      ? liveInventory.ordersAssigned
      : orders.filter((order) => order.status === 'assigned').length
  const fees = close ? (close.fees ?? completed.reduce((sum, order) => sum + order.fee, 0)) : completed.reduce((sum, order) => sum + order.fee, 0)
  const share = close
    ? (close.profit ?? close.share ?? 0)
    : completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const captains: CycleCloseCaptain[] = close
    ? close.captains
    : liveInventory
      ? liveInventory.captains
      : []
  const debts = close ? (close.customerDebts ?? []) : liveInventory ? liveInventory.customerDebts : []
  const paidTotal = close
    ? close.totalPaid
    : captains.reduce((sum, row) => sum + row.paid, 0)
  const remainingTotal = close
    ? close.totalRemaining
    : captains.reduce((sum, row) => sum + row.remaining, 0)
  const customerDebtsTotal = debts.reduce((sum, debt) => sum + debt.remaining, 0)
  const expenses = expenseRows(state, window)
  const spent = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const payments = paymentRows(state, window)

  const sections: ReportSection[] = [
    {
      title: 'ملخص الطلبات',
      columns: ['الحالة', 'العدد'],
      rows: [
        ['انتظار', String(ordersWaiting)],
        ['انطلاق', String(ordersAssigned)],
        ['منتهية', String(ordersCompleted)],
        ['ملغاة', String(ordersCancelled)],
      ],
      totals: ['إجمالي الطلبات', String(ordersTotal)],
    },
    captainSection(captains),
    debtsSection(debts),
    {
      title: 'طلبات اليوم',
      note: 'العناوين وأسعار التوصيل كما سُجّلت',
      columns: ['الطلب', 'الحالة', 'العميل', 'الكابتن', 'الاستلام', 'التسليم', 'سعر التوصيل'],
      rows: orders.map((order) => [
        `#${order.number}`,
        STATUS_LABEL[order.status],
        order.customerName || '—',
        captainName(state, order.captainId),
        order.pickup || '—',
        order.dropoff || '—',
        money(order.fee),
      ]),
      empty: close || isLive ? 'لا طلبات في هذا اليوم.' : 'لا يوجد جرد محفوظ لهذا اليوم.',
    },
    {
      title: 'المصروفات',
      columns: ['التصنيف', 'المكان', 'الملاحظة', 'المبلغ'],
      rows: expenses.map((expense) => [expense.category || 'غير مصنف', expense.place || '—', expense.note || '—', money(expense.amount)]),
      totals: ['إجمالي المصروفات', '', '', money(spent)],
      empty: 'لا مصروفات في هذا اليوم.',
    },
    {
      title: 'الدفعات',
      columns: ['الكابتن', 'المبلغ', 'الوقت'],
      rows: payments.map((payment) => [captainName(state, payment.captainId), money(payment.amount), stampLabel(payment.at)]),
      totals: ['إجمالي المحصّل', money(payments.reduce((sum, payment) => sum + payment.amount, 0)), ''],
      empty: 'لا دفعات في هذا اليوم.',
    },
  ]

  return {
    kind: 'daily',
    title: 'الجرد اليومي',
    periodLabel: damascusDayLabel(dayYmd),
    summary: [
      { label: 'طلبات اليوم', value: String(ordersTotal) },
      { label: 'منتهية', value: String(ordersCompleted) },
      { label: 'ملغاة', value: String(ordersCancelled) },
      { label: 'أجور التوصيل', value: money(fees) },
      { label: 'أرباح المكتب', value: money(share) },
      { label: 'المصروفات', value: money(spent) },
      { label: 'صافي اليوم', value: money(share - spent) },
      { label: 'المحصّل من الكباتن', value: money(paidTotal) },
      { label: 'الباقي على الكباتن', value: money(remainingTotal) },
      { label: 'ذمم العملاء', value: money(customerDebtsTotal) },
    ],
    sections,
  }
}

type DayRow = {
  day: string
  closed: boolean
  ordersTotal: number
  ordersCompleted: number
  ordersCancelled: number
  ordersOpen: number
  fees: number
  share: number
  spent: number
  paid: number
}

function collectDays(state: OfficeState, start: string, end: string, now: number) {
  const window = rangeWindow(start, end)
  const closes = new Map((state.closes ?? []).map((close) => [close.operatingDay, close]))
  const liveDay = operatingDayYmd(now)
  const expenses = expenseRows(state, window)
  const payments = paymentRows(state, window)
  const spentByDay = new Map<string, number>()
  const paidByDay = new Map<string, number>()
  for (const expense of expenses) {
    const day = operatingDayYmd(expense.at)
    spentByDay.set(day, (spentByDay.get(day) ?? 0) + expense.amount)
  }
  for (const payment of payments) {
    const day = operatingDayYmd(payment.at)
    paidByDay.set(day, (paidByDay.get(day) ?? 0) + payment.amount)
  }

  const seedDays = new Set<string>()
  for (const day of closes.keys()) if (day >= start && day <= end) seedDays.add(day)
  for (const day of spentByDay.keys()) if (day >= start && day <= end) seedDays.add(day)
  for (const day of paidByDay.keys()) if (day >= start && day <= end) seedDays.add(day)
  if (liveDay >= start && liveDay <= end && !closes.has(liveDay)) seedDays.add(liveDay)

  const rows: DayRow[] = [...seedDays].sort().map((day) => {
    const close = closes.get(day)
    if (close) {
      const open = (close.ordersWaiting ?? 0) + (close.ordersAssigned ?? 0)
      return {
        day,
        closed: true,
        ordersTotal: close.ordersTotal ?? close.orderNumbers?.length ?? 0,
        ordersCompleted: close.ordersCompleted ?? 0,
        ordersCancelled: close.ordersCancelled ?? 0,
        ordersOpen: open,
        fees: close.fees ?? 0,
        share: close.profit ?? close.share ?? 0,
        spent: spentByDay.get(day) ?? 0,
        paid: paidByDay.get(day) ?? 0,
      }
    }
    if (day === liveDay) {
      const live = dayInventory(state)
      return {
        day,
        closed: false,
        ordersTotal: live.ordersTotal,
        ordersCompleted: live.ordersCompleted,
        ordersCancelled: live.ordersCancelled,
        ordersOpen: live.ordersWaiting + live.ordersAssigned,
        fees: live.fees,
        share: live.share,
        spent: spentByDay.get(day) ?? 0,
        paid: paidByDay.get(day) ?? 0,
      }
    }
    return {
      day,
      closed: false,
      ordersTotal: 0,
      ordersCompleted: 0,
      ordersCancelled: 0,
      ordersOpen: 0,
      fees: 0,
      share: 0,
      spent: spentByDay.get(day) ?? 0,
      paid: paidByDay.get(day) ?? 0,
    }
  })

  return { rows, expenses, payments }
}

function sum(rows: DayRow[], pick: (row: DayRow) => number) {
  return rows.reduce((total, row) => total + pick(row), 0)
}

function totalsRow(label: string, values: string[], tail: number): string[] {
  const row = new Array<string>(tail).fill('')
  row[0] = label
  values.forEach((value, index) => {
    row[index + 1] = value
  })
  return row
}

function periodInventoryReport(state: OfficeState, kind: 'monthly' | 'yearly', period: ReportPeriod, now: number): ReportDoc {
  const bounds =
    kind === 'monthly'
      ? monthBounds(period.mode === 'month' ? period.value : operatingDayYmd(now).slice(0, 7))
      : yearBounds(period.mode === 'year' ? period.value : String(new Date(now).getFullYear()))
  const { rows, expenses } = collectDays(state, bounds.start, bounds.end, now)
  const totalOrders = sum(rows, (row) => row.ordersTotal)
  const totalCompleted = sum(rows, (row) => row.ordersCompleted)
  const totalCancelled = sum(rows, (row) => row.ordersCancelled)
  const totalOpen = sum(rows, (row) => row.ordersOpen)
  const totalFees = sum(rows, (row) => row.fees)
  const totalShare = sum(rows, (row) => row.share)
  const totalSpent = expenses.reduce((total, expense) => total + expense.amount, 0)
  const totalPaid = sum(rows, (row) => row.paid)
  const liveDay = operatingDayYmd(now)
  const closesInRange = (state.closes ?? []).filter((close) => close.operatingDay >= bounds.start && close.operatingDay <= bounds.end)
  const lastClose = closesInRange.sort((a, b) => b.operatingDay.localeCompare(a.operatingDay))[0]
  const remaining =
    liveDay >= bounds.start && liveDay <= bounds.end
      ? state.captains.reduce((total, captain) => total + captainBalance(state, captain.id), 0)
      : lastClose
        ? lastClose.totalRemaining
        : 0
  const closedCount = rows.filter((row) => row.closed).length
  const byCategory = expensesByCategory(expenses)

  return {
    kind,
    title: kind === 'monthly' ? 'الجرد الشهري' : 'الجرد السنوي',
    periodLabel: kind === 'monthly' ? monthLabel(bounds.start.slice(0, 7)) : `سنة ${bounds.start.slice(0, 4)}`,
    summary: [
      { label: 'أيام مغلقة', value: `${closedCount} من ${listDays(bounds.start, bounds.end).length}` },
      { label: 'إجمالي الطلبات', value: String(totalOrders) },
      { label: 'منتهية', value: String(totalCompleted) },
      { label: 'ملغاة', value: String(totalCancelled) },
      { label: 'غير منتهية (للمراجعة)', value: String(totalOpen) },
      { label: 'أجور التوصيل', value: money(totalFees) },
      { label: 'أرباح المكتب', value: money(totalShare) },
      { label: 'المحصّل من الكباتن', value: money(totalPaid) },
      { label: 'المصروفات', value: money(totalSpent) },
      { label: 'صافي الربح', value: money(totalShare - totalSpent) },
      { label: 'الباقي على الكباتن', value: money(remaining) },
    ],
    sections: [
      {
        title: 'الجرد اليومي للفترة',
        note: 'كل يوم فيه حركة أو جرد محفوظ',
        columns: ['اليوم', 'الطلبات', 'منتهية', 'ملغاة', 'غير منتهية', 'أجور التوصيل', 'أرباح المكتب', 'المصروفات', 'المحصّل'],
        rows: rows.map((row) => [
          `${shortDay(row.day)}${row.closed ? '' : ' (جاري)'}`,
          String(row.ordersTotal),
          String(row.ordersCompleted),
          String(row.ordersCancelled),
          String(row.ordersOpen),
          money(row.fees),
          money(row.share),
          money(row.spent),
          money(row.paid),
        ]),
        totals: totalsRow(
          'الإجمالي',
          [
            String(totalOrders),
            String(totalCompleted),
            String(totalCancelled),
            String(totalOpen),
            money(totalFees),
            money(totalShare),
            money(totalSpent),
            money(totalPaid),
          ],
          9,
        ),
        empty: 'لا حركة ولا جرود في هذه الفترة.',
      },
      {
        title: 'المصروفات حسب التصنيف',
        columns: ['التصنيف', 'العدد', 'المبلغ'],
        rows: byCategory.rows.map(([category, value]) => [category, String(value.count), money(value.total)]),
        totals: totalsRow('الإجمالي', [String(expenses.length), money(byCategory.total)], 3),
        empty: 'لا مصروفات في هذه الفترة.',
      },
    ],
  }
}

function profitReport(state: OfficeState, period: ReportPeriod, now: number): ReportDoc {
  const ym = period.mode === 'month' ? period.value : operatingDayYmd(now).slice(0, 7)
  const bounds = monthBounds(ym)
  const orders = ordersInRange(state, bounds.start, bounds.end)
  const completed = orders.filter((order) => order.status === 'completed')
  const fees = completed.reduce((total, order) => total + order.fee, 0)
  const share = completed.reduce((total, order) => total + officeShare(order.fee), 0)
  const { rows, expenses, payments } = collectDays(state, bounds.start, bounds.end, now)
  const spent = expenses.reduce((total, expense) => total + expense.amount, 0)
  const collected = payments.reduce((total, payment) => total + payment.amount, 0)
  const net = share - spent
  const margin = share > 0 ? Math.round((net / share) * 100) : 0
  const byCategory = expensesByCategory(expenses)

  return {
    kind: 'profit',
    title: 'تقرير الأرباح',
    periodLabel: monthLabel(bounds.start.slice(0, 7)),
    summary: [
      { label: 'طلبات منتهية', value: String(completed.length) },
      { label: 'أجور التوصيل', value: money(fees) },
      { label: 'أرباح المكتب (حصة المكتب)', value: money(share) },
      { label: 'المصروفات', value: money(spent) },
      { label: 'صافي الربح', value: money(net) },
      { label: 'هامش الربح الصافي', value: `${margin}%` },
      { label: 'المحصّل من الكباتن', value: money(collected) },
      { label: 'الباقي على الكباتن', value: money(state.captains.reduce((total, captain) => total + captainBalance(state, captain.id), 0)) },
    ],
    sections: [
      {
        title: 'الأرباح اليومية',
        note: 'صافي الربح = حصة المكتب − المصروفات',
        columns: ['اليوم', 'طلبات منتهية', 'أجور التوصيل', 'حصة المكتب', 'المصروفات', 'صافي الربح'],
        rows: rows.map((row) => [
          `${shortDay(row.day)}${row.closed ? '' : ' (جاري)'}`,
          String(row.ordersCompleted),
          money(row.fees),
          money(row.share),
          money(row.spent),
          money(row.share - row.spent),
        ]),
        totals: totalsRow(
          'الإجمالي',
          [String(completed.length), money(fees), money(share), money(spent), money(net)],
          6,
        ),
        empty: 'لا حركة في هذا الشهر.',
      },
      {
        title: 'المصروفات حسب التصنيف',
        columns: ['التصنيف', 'العدد', 'المبلغ'],
        rows: byCategory.rows.map(([category, value]) => [category, String(value.count), money(value.total)]),
        totals: totalsRow('الإجمالي', [String(expenses.length), money(byCategory.total)], 3),
        empty: 'لا مصروفات في هذا الشهر.',
      },
    ],
  }
}

function expensesReport(state: OfficeState, period: ReportPeriod, now: number): ReportDoc {
  const ym = period.mode === 'month' ? period.value : operatingDayYmd(now).slice(0, 7)
  const bounds = monthBounds(ym)
  const window = rangeWindow(bounds.start, bounds.end)
  const expenses = expenseRows(state, window)
  const byCategory = expensesByCategory(expenses)
  const top = byCategory.rows[0]
  const total = byCategory.total

  return {
    kind: 'expenses',
    title: 'تقرير المصروفات',
    periodLabel: monthLabel(bounds.start.slice(0, 7)),
    summary: [
      { label: 'إجمالي المصروفات', value: money(total) },
      { label: 'عدد المصروفات', value: String(expenses.length) },
      { label: 'عدد التصنيفات', value: String(byCategory.rows.length) },
      { label: 'أكبر تصنيف', value: top ? `${top[0]} · ${money(top[1].total)}` : '—' },
    ],
    sections: [
      {
        title: 'المصروفات حسب التصنيف',
        columns: ['التصنيف', 'العدد', 'النسبة', 'المبلغ'],
        rows: byCategory.rows.map(([category, value]) => [
          category,
          String(value.count),
          `${total > 0 ? Math.round((value.total / total) * 100) : 0}%`,
          money(value.total),
        ]),
        totals: totalsRow('الإجمالي', [String(expenses.length), '100%', money(total)], 4),
        empty: 'لا مصروفات في هذا الشهر.',
      },
      {
        title: 'تفصيل المصروفات',
        note: 'الأحدث أولاً',
        columns: ['اليوم', 'التصنيف', 'المكان', 'الملاحظة', 'المبلغ'],
        rows: expenses.map((expense) => [
          stampLabel(expense.at),
          expense.category || 'غير مصنف',
          expense.place || '—',
          expense.note || '—',
          money(expense.amount),
        ]),
        totals: totalsRow('الإجمالي', ['', '', '', money(total)], 5),
        empty: 'لا مصروفات في هذا الشهر.',
      },
    ],
  }
}

function customersReport(state: OfficeState, period: ReportPeriod, now: number): ReportDoc {
  const ym = period.mode === 'month' ? period.value : operatingDayYmd(now).slice(0, 7)
  const bounds = monthBounds(ym)
  const orders = ordersInRange(state, bounds.start, bounds.end).filter((order) => order.status !== 'cancelled')
  const phones = new Map<string, string>()
  for (const customer of state.customers) {
    const key = customer.name.trim()
    if (key && customer.phone && !phones.has(key)) phones.set(key, customer.phone)
  }
  type Entry = { name: string; phone: string; count: number; completed: number; fees: number }
  const map = new Map<string, Entry>()
  for (const order of orders) {
    const name = order.customerName.trim() || 'عميل بدون اسم'
    const entry = map.get(name) ?? {
      name,
      phone: order.phone || phones.get(name) || '',
      count: 0,
      completed: 0,
      fees: 0,
    }
    entry.count += 1
    if (order.status === 'completed') {
      entry.completed += 1
      entry.fees += order.fee
    }
    if (!entry.phone && order.phone) entry.phone = order.phone
    map.set(name, entry)
  }
  const ranked = [...map.values()].sort(
    (a, b) => b.count - a.count || b.fees - a.fees || a.name.localeCompare(b.name, 'ar'),
  )
  const best = ranked[0]

  return {
    kind: 'customers',
    title: 'ترتيب أفضل العملاء',
    periodLabel: `${monthLabel(bounds.start.slice(0, 7))} · حسب عدد الطلبات`,
    summary: [
      { label: 'إجمالي الطلبات', value: String(orders.length) },
      { label: 'عدد العملاء', value: String(ranked.length) },
      { label: 'أفضل عميل', value: best ? `${best.name} · ${best.count} طلب` : '—' },
      { label: 'طلبات أفضل عميل', value: best ? String(best.count) : '0' },
    ],
    sections: [
      {
        title: 'ترتيب العملاء',
        note: 'الأفضل = الأكثر طلباً خلال الشهر. الطلبات الملغاة غير محسوبة.',
        columns: ['الترتيب', 'العميل', 'الهاتف', 'عدد الطلبات', 'المنتهية', 'إجمالي الأجور'],
        rows: ranked.slice(0, 50).map((entry, index) => [
          String(index + 1),
          entry.name,
          entry.phone || '—',
          String(entry.count),
          String(entry.completed),
          money(entry.fees),
        ]),
        totals: totalsRow(
          'الإجمالي',
          [
            String(ranked.length),
            '—',
            String(orders.length),
            String(orders.filter((order) => order.status === 'completed').length),
            money(orders.filter((order) => order.status === 'completed').reduce((total, order) => total + order.fee, 0)),
          ],
          6,
        ),
        empty: 'لا طلبات في هذا الشهر.',
      },
    ],
  }
}

export function buildReport(state: OfficeState, kind: ReportKind, period: ReportPeriod, now: number): ReportDoc {
  if (kind === 'daily') {
    const today = operatingDayYmd(now)
    const day = period.mode === 'day' && /^\d{4}-\d{2}-\d{2}$/.test(period.value) ? period.value : today
    return dailyReport(state, day, now)
  }
  if (kind === 'monthly' || kind === 'yearly') return periodInventoryReport(state, kind, period, now)
  if (kind === 'profit') return profitReport(state, period, now)
  if (kind === 'expenses') return expensesReport(state, period, now)
  return customersReport(state, period, now)
}

export function reportPeriodFor(kind: ReportKind, today: string, day: string, month: string, year: string): ReportPeriod {
  if (kind === 'daily') return { mode: 'day', value: day || today }
  if (kind === 'yearly') return { mode: 'year', value: year || today.slice(0, 4) }
  return { mode: 'month', value: month || today.slice(0, 7) }
}
