import { useState } from 'react'
import { money } from '../data'
import { ACTIVITY, DEBTS, EXPENSES } from './demo'
import {
  BOOK_LIMIT,
  OFFICE_PERCENT,
  STATUS_LABEL,
  consumedCount,
  isFull,
  officeShare,
  sheetEntries,
  type OfficeState,
  type OrderStatus,
} from '../orders/logic'
import { useOrders } from '../orders/store'
import type { OrdersFocus } from '../orders/OrdersPage'
import type { SectionId } from '../data'

const PLACES = [
  'طرطوس',
  'دوير الشيخ سعد',
  'الشيخ سعد',
  'الحمرات',
  'الكراج القديم',
  'كراج جديد',
  'سوق بسام حمشو',
  'البورتو',
  'كورنيش',
  'مفرق الدوير',
]

export function SectionView({
  section,
  onOpenOrders,
}: {
  section: SectionId
  onOpenOrders: (focus: NonNullable<OrdersFocus>) => void
}) {
  if (section === 'captains') return <CaptainsSection onOpenOrders={onOpenOrders} />
  if (section === 'customers') return <CustomersSection onOpenOrders={onOpenOrders} />
  if (section === 'collection') return <CollectionSection onOpenOrders={onOpenOrders} />
  if (section === 'debts') return <DebtsSection onOpenOrders={onOpenOrders} />
  if (section === 'expenses') return <ExpensesSection />
  if (section === 'activity') return <ActivitySection />
  if (section === 'reports') return <ReportsSection onOpenOrders={onOpenOrders} />
  return <SettingsSection />
}

function CaptainsSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  return (
    <section className="desk" data-testid="section-captains" aria-label="الكباتن">
      <p className="banner mid">لكل كابتن دفتر مستقل حتى {BOOK_LIMIT} ورقة. فتح دفتر جديد يؤرشف العداد ولا يحصّل الحصة.</p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}
      <div className="ledger-grid">
        {state.captains.map((captain) => {
          const used = consumedCount(state, captain)
          const entries = sheetEntries(state, captain)
          const ratio = Math.min(100, Math.round((used / captain.bookLimit) * 100))
          return (
            <article key={captain.id} className="book glass">
              <div className="book-head">
                <span>
                  <strong>{captain.name}</strong>
                  <small className="num">{captain.phone}</small>
                </span>
                <em className={captain.active ? 'tag ok' : 'tag stop'}>{captain.active ? 'نشط' : 'موقوف'}</em>
              </div>
              <p className="book-meta">
                دفتر <b className="num">{captain.bookNumber}</b>
                {isFull(state, captain) ? <span className="tag stop">دفتر ممتلئ</span> : null}
              </p>
              <div className="meter" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={captain.bookLimit}>
                <span style={{ width: `${ratio}%` }} />
              </div>
              <p className="book-count num">
                {used}/{captain.bookLimit}
                <small>متبقي {Math.max(0, captain.bookLimit - used)}</small>
              </p>
              <div className="book-body">
                <ul>
                  {entries.length === 0 ? <li>لا أوراق مربوطة بطلبات في هذا الدفتر.</li> : null}
                  {entries.map((entry) => (
                    <li key={entry.number}>
                      <b className="num">#{entry.number}</b>
                      <span>{entry.pickup} ← {entry.dropoff}</span>
                      <small className="num">{money(entry.fee)}</small>
                    </li>
                  ))}
                </ul>
              </div>
              {captain.previousBooks.length > 0 ? (
                <p className="fine">
                  دفاتر سابقة: {captain.previousBooks.map((book) => `${book.number} (${book.consumed})`).join(' · ')}
                </p>
              ) : null}
              <button
                type="button"
                className="btn ghost"
                data-testid={`captain-orders-${captain.id}`}
                onClick={() => {
                  const latest = latestFor(state, (order) => order.captainId === captain.id)
                  onOpenOrders(latest ? { orderNumber: latest.number, captainId: captain.id } : { captainId: captain.id, tab: 'assigned' })
                }}
              >
                طلباته
              </button>
              <BookOpen
                captainId={captain.id}
                empty={used === 0}
                onOpen={() => {
                  const result = ordersApi.openBook(captain.id)
                    setNotice({ tone: result.ok ? 'ok' : 'bad', text: result.ok ? result.message : result.error })
                }}
              />
            </article>
          )
        })}
      </div>
    </section>
  )
}

function CustomersSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const { state } = useOrders()
  const customers = customersOf(state)
  return (
    <section className="desk" data-testid="section-customers" aria-label="العملاء">
      <p className="banner">ملف العميل من طلباته: الاسم، الهاتف، والعناوين في طرطوس.</p>
      <div className="ledger-grid">
        {customers.map((customer) => {
          const debt = DEBTS.find((item) => item.phone === customer.phone && item.direction === 'للمكتب')
          return (
            <article key={customer.phone} className="book glass">
              <strong>{customer.name}</strong>
              <p className="num">{customer.phone}</p>
              <p>{customer.places.join(' · ')}</p>
              <p className="fine">{customer.count} طلبات · آخرها {STATUS_LABEL[customer.last]}</p>
              <p className="fine">{debt ? `دين للمكتب ${money(debt.amount - debt.settled)}` : 'لا دين مسجّل'}</p>
              <button
                type="button"
                className="btn ghost"
                data-testid={`customer-orders-${customer.phone}`}
                onClick={() => {
                  const latest = latestFor(state, (order) => order.phone === customer.phone)
                  onOpenOrders(latest ? { orderNumber: latest.number, query: customer.phone } : { query: customer.phone, tab: 'waiting' })
                }}
              >
                طلباته
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function CollectionSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const { state } = useOrders()
  const completed = state.orders.filter((order) => order.status === 'completed')
  const fees = completed.reduce((sum, order) => sum + order.fee, 0)
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  return (
    <section className="desk" data-testid="section-collection" aria-label="التحصيل">
      <div className="stats">
        <button type="button" className="stat glass" data-testid="collect-fees" onClick={() => onOpenOrders({ tab: 'completed' })}>
          <p>أجور منتهية</p>
          <strong className="num">{money(fees).replace(' ل.س', '')}</strong>
          <small>ل.س من أجرة التوصيل فقط</small>
        </button>
        <article className="stat glass">
          <p>حصة المكتب</p>
          <strong className="num">{money(share).replace(' ل.س', '')}</strong>
          <small>مستحقة عند الإغلاق · لم تُحصَّل</small>
        </article>
      </div>
      <article className="panel glass">
        <header>
          <h2>حسب الكابتن</h2>
          <span>{OFFICE_PERCENT}% من الأجرة المنتهية</span>
        </header>
        <ul>
          {state.captains.map((captain) => {
            const rows = completed.filter((order) => order.captainId === captain.id)
            const captainFees = rows.reduce((sum, order) => sum + order.fee, 0)
            const captainShare = rows.reduce((sum, order) => sum + officeShare(order.fee), 0)
            return (
              <li key={captain.id}>
                <div>
                  <b>{captain.name}</b>
                  <span>{rows.length} طلبات منتهية</span>
                </div>
                <div>
                  <strong className="num">{money(captainShare)}</strong>
                  <small className="num">من {money(captainFees)}</small>
                </div>
                <button
                  type="button"
                  className="btn ghost"
                  data-testid={`collect-${captain.id}`}
                  onClick={() => {
                    const latest = latestFor(state, (order) => order.captainId === captain.id && order.status === 'completed')
                    onOpenOrders(latest ? { orderNumber: latest.number } : { tab: 'completed', captainId: captain.id })
                  }}
                >
                  طلباته
                </button>
              </li>
            )
          })}
        </ul>
      </article>
    </section>
  )
}

function DebtsSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const { state } = useOrders()
  return (
    <section className="desk" data-testid="section-debts" aria-label="الديون">
      <p className="banner mid">تسديد الدين يسوي رصيداً قائماً ولا يُنشئ إيراداً جديداً.</p>
      <article className="panel glass">
        <ul>
          {DEBTS.map((debt) => (
            <li key={debt.id}>
              <div>
                <b>{debt.party}</b>
                <span>{debt.direction} · {debt.place}</span>
                <small className="num">{debt.phone}</small>
              </div>
              <div>
                <strong className="num">{money(debt.amount - debt.settled)}</strong>
                <small>{debt.status} · الأصل {money(debt.amount)}</small>
              </div>
              {state.orders.some((order) => order.phone === debt.phone) ? (
                <button
                  type="button"
                  className="btn ghost"
                  data-testid={`debt-${debt.id}`}
                  onClick={() => {
                    const latest = latestFor(state, (order) => order.phone === debt.phone)
                    if (latest) onOpenOrders({ orderNumber: latest.number, query: debt.phone })
                  }}
                >
                  طلب العميل
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </article>
    </section>
  )
}

function ExpensesSection() {
  const { state } = useOrders()
  const share = state.orders.filter((order) => order.status === 'completed').reduce((sum, order) => sum + officeShare(order.fee), 0)
  const spent = EXPENSES.reduce((sum, item) => sum + item.amount, 0)
  return (
    <section className="desk" data-testid="section-expenses" aria-label="المصروفات">
      <div className="stats">
        <article className="stat glass">
          <p>مصروفات اليوم</p>
          <strong className="num">{money(spent).replace(' ل.س', '')}</strong>
          <small>ل.س داخل فرع طرطوس</small>
        </article>
        <article className="stat glass">
          <p>بعد الاعتراف بالحصة</p>
          <strong className="num">{money(share - spent).replace(' ل.س', '')}</strong>
          <small>الحصة المستحقة {money(share)} لم تُعتمد بعد</small>
        </article>
      </div>
      <article className="panel glass">
        <ul>
          {EXPENSES.map((item) => (
            <li key={item.id}>
              <div>
                <b>{item.category}</b>
                <span>{item.note}</span>
                <small>{item.place}</small>
              </div>
              <strong className="num">{money(item.amount)}</strong>
            </li>
          ))}
        </ul>
      </article>
    </section>
  )
}

function ActivitySection() {
  return (
    <section className="desk" data-testid="section-activity" aria-label="النشاطات">
      <p className="banner">شام كاش وتصريف الدولار تفاعلات تشغيلية. لا تُحتسب إيراداً ولا مصروفاً.</p>
      <div className="ledger-grid">
        {ACTIVITY.map((item) => (
          <article key={item.id} className="book glass">
            <div className="book-head">
              <strong>{item.kind}</strong>
              <em className="tag">{item.place}</em>
            </div>
            <p>{item.party}</p>
            <p className="num">{item.detail}</p>
            <p className="fine">{item.note}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function ReportsSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const { state } = useOrders()
  const counts = (['waiting', 'assigned', 'completed', 'cancelled'] as OrderStatus[]).map((status) => ({
    status,
    count: state.orders.filter((order) => order.status === status).length,
  }))
  return (
    <section className="desk" data-testid="section-reports" aria-label="التقارير والجرد">
      <p className="banner">اليوم التشغيلي من منتصف الليل إلى منتصف الليل، بتوقيت دمشق، لفرع طرطوس.</p>
      <article className="panel glass">
        <header>
          <h2>حركة الطلبات</h2>
        </header>
        <ul>
          {counts.map((row) => (
            <li key={row.status}>
              <button type="button" className="row-link" data-testid={`report-${row.status}`} onClick={() => onOpenOrders({ tab: row.status })}>
                <b>{STATUS_LABEL[row.status]}</b>
                <strong className="num">{row.count}</strong>
              </button>
            </li>
          ))}
        </ul>
      </article>
      <article className="panel glass">
        <header>
          <h2>العناوين</h2>
        </header>
        <ul>
          {PLACES.map((place) => {
            const count = state.orders.filter((order) => order.pickup === place || order.dropoff === place).length
            return (
              <li key={place}>
                <button
                  type="button"
                  className="row-link"
                  onClick={() => {
                    const latest = latestFor(state, (order) => order.pickup === place || order.dropoff === place)
                    onOpenOrders(latest ? { orderNumber: latest.number, query: place } : { query: place, tab: 'waiting' })
                  }}
                >
                  <span>{place}</span>
                  <strong className="num">{count}</strong>
                </button>
              </li>
            )
          })}
        </ul>
      </article>
    </section>
  )
}

function SettingsSection() {
  const rows = [
    ['الفرع', 'شركة النموذج · فرع طرطوس'],
    ['العملة', 'الليرة السورية'],
    ['حصة المكتب', `${OFFICE_PERCENT}% من أجرة التوصيل`],
    ['حد الدفتر', `${BOOK_LIMIT} ورقة لكل كابتن`],
    ['اليوم التشغيلي', 'منتصف الليل حتى منتصف الليل، توقيت دمشق'],
  ]
  return (
    <section className="desk" data-testid="section-settings" aria-label="الإعدادات">
      <article className="panel glass">
        <ul>
          {rows.map(([label, value]) => (
            <li key={label}>
              <b>{label}</b>
              <span>{value}</span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  )
}

function BookOpen({ captainId, empty, onOpen }: { captainId: string; empty: boolean; onOpen: () => void }) {
  const [confirm, setConfirm] = useState(false)
  if (empty) return null
  if (!confirm) {
    return (
      <button type="button" className="btn ghost" data-testid={`open-book-${captainId}`} onClick={() => setConfirm(true)}>
        فتح دفتر جديد
      </button>
    )
  }
  return (
    <div className="confirm">
      <p>سيُؤرشف استهلاك الدفتر الحالي ويبدأ دفتر جديد من صفر. الإسناد القديم يبقى في سجله.</p>
      <div className="row-actions">
        <button type="button" className="btn ghost" onClick={() => setConfirm(false)}>تراجع</button>
        <button type="button" className="btn primary" data-testid={`confirm-book-${captainId}`} onClick={onOpen}>
          تأكيد فتح الدفتر
        </button>
      </div>
    </div>
  )
}

function latestFor(state: OfficeState, match: (order: OfficeState['orders'][number]) => boolean) {
  return state.orders
    .filter(match)
    .sort((a, b) => (b.closedAt ?? b.assignedAt ?? b.registeredAt) - (a.closedAt ?? a.assignedAt ?? a.registeredAt))[0]
}

function customersOf(state: OfficeState) {
  const map = new Map<string, { name: string; phone: string; places: string[]; count: number; last: OrderStatus; closedAt: number }>()
  for (const order of state.orders) {
    const current = map.get(order.phone)
    const places = [order.pickup, order.dropoff]
    if (!current) {
      map.set(order.phone, {
        name: order.customerName,
        phone: order.phone,
        places,
        count: 1,
        last: order.status,
        closedAt: order.closedAt ?? order.registeredAt,
      })
      continue
    }
    current.count += 1
    for (const place of places) {
      if (!current.places.includes(place)) current.places.push(place)
    }
    const stamp = order.closedAt ?? order.registeredAt
    if (stamp >= current.closedAt) {
      current.closedAt = stamp
      current.last = order.status
      current.name = order.customerName
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count)
}
