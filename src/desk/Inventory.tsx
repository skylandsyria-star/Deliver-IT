import { useEffect, useRef, useState } from 'react'
import { money } from '../data'
import {
  STATUS_LABEL,
  captainBalance,
  closePreview,
  currentCycleOrders,
  cycleClosedToday,
  dayInventory,
  textMatches,
  type CycleClose,
  type OfficeState,
  type Order,
} from '../orders/logic'
import { useOrders } from '../orders/store'
import { currentDailyClosePolicy, operatingDayLabel, operatingDayYmd } from '../company/policy'
import { ResetFilters, useWindowScrollMemory } from '../ui/state'

function statusLabel(remaining: number, paid: number, due: number) {
  if (remaining === 0 && paid === 0 && due === 0) return 'لا مستحق'
  if (remaining === 0) return 'دفع الكل'
  if (paid > 0) return 'دفع قسم'
  return 'ما دفع'
}

export function archiveTitle(operatingDay: string) {
  const weekday = new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    weekday: 'long',
  }).format(new Date(`${operatingDay}T12:00:00+03:00`))
  const day = operatingDay.slice(8, 10)
  const month = operatingDay.slice(5, 7)
  return `جرد يوم ${weekday} ${day}/${month}`
}

function useEscape(onClose: () => void) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}

export function CloseDayDialog({
  onClose,
  onClosed,
}: {
  onClose: () => void
  onClosed?: (message: string) => void
}) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const [error, setError] = useState('')
  useEscape(onClose)
  const preview = closePreview(state)
  const policy = currentDailyClosePolicy()
  const blocked = policy === 'block' && preview.totalRemaining > 0
  const closed = cycleClosedToday(state, Date.now())
  const customerDebts = preview.customerDebts.reduce((sum, debt) => sum + debt.remaining, 0)

  return (
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="modal glass close-day-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-day-title"
        data-testid="daily-close-dialog"
      >
        <h2 id="close-day-title">إغلاق اليوم</h2>
        <p className="fine">
          سيُغلق يوم المكتب الحالي وتُصفَّر بيانات اليوم النشطة. تُحفظ الطلبات والمعاملات في أرشيف الجرودات.
        </p>
        <ul className="close-totals close-day-summary">
          <li><b>طلبات اليوم</b><strong className="num">{preview.ordersTotal}</strong></li>
          <li><b>المدفوع</b><strong className="num">{money(preview.totalPaid)}</strong></li>
          <li><b>ذمم الكباتن</b><strong className="num">{money(preview.totalRemaining)}</strong></li>
          <li><b>ذمم العملاء</b><strong className="num">{money(customerDebts)}</strong></li>
          <li><b>الأرباح (حصة المكتب)</b><strong className="num">{money(preview.profit)}</strong></li>
          <li><b>معاملات غير منتهية</b><strong className="num">{preview.incompleteOrders.length}</strong></li>
        </ul>
        <p className="fine">
          المعاملات المكتملة وغير المكتملة تُسجَّل في سجل الجرد. المعاملات غير المنتهية تحمل وسم «للمراجعة».
        </p>
        {closed ? (
          <p className="banner mid">
            يوم المكتب مغلق أصلاً. يمكن الإغلاق مجدداً بعد بداية اليوم التشغيلي التالي. {operatingDayLabel()}
          </p>
        ) : blocked ? (
          <p className="banner bad">سياسة الشركة تمنع الإغلاق وفي باقي على الكباتن.</p>
        ) : null}
        {error ? <p className="banner bad" role="alert">{error}</p> : null}
        <div className="row-actions modal-actions">
          <button type="button" className="btn ghost" data-testid="cancel-daily-close" onClick={onClose}>
            تراجع
          </button>
          <button
            type="button"
            className="btn primary"
            data-testid="confirm-daily-close"
            disabled={closed || blocked}
            onClick={() => {
              const result = ordersApi.closeDay()
              if (!result.ok) {
                setError(result.error)
                return
              }
              onClosed?.(result.message)
              onClose()
            }}
          >
            تأكيد إغلاق اليوم
          </button>
        </div>
      </section>
    </div>
  )
}

function InventoryBody({
  title,
  ordersTotal,
  ordersWaiting,
  ordersAssigned,
  ordersCompleted,
  ordersCancelled,
  fees,
  share,
  captains,
  customerDebts,
  totalDue,
  totalPaid,
  totalRemaining,
}: {
  title: string
  ordersTotal: number
  ordersWaiting: number
  ordersAssigned: number
  ordersCompleted: number
  ordersCancelled: number
  fees: number
  share: number
  captains: CycleClose['captains']
  customerDebts: CycleClose['customerDebts']
  totalDue: number
  totalPaid: number
  totalRemaining: number
}) {
  return (
    <>
      <article className="panel glass">
        <header>
          <h2>{title}</h2>
        </header>
        <ul className="close-totals inventory-stats">
          <li><b>طلبات اليوم</b><strong className="num">{ordersTotal}</strong></li>
          <li><b>انتظار</b><strong className="num">{ordersWaiting}</strong></li>
          <li><b>انطلاق</b><strong className="num">{ordersAssigned}</strong></li>
          <li><b>منتهية</b><strong className="num">{ordersCompleted}</strong></li>
          <li><b>ملغاة</b><strong className="num">{ordersCancelled}</strong></li>
          <li><b>أجور التوصيل</b><strong className="num">{money(fees)}</strong></li>
        </ul>
      </article>

      <article className="panel glass">
        <header>
          <h2>الكباتن</h2>
          <span>مين دفع، ومين دفع قسم، ومين ما دفع</span>
        </header>
        <div className="orders-table-wrap">
          <table className="orders-table close-table" data-testid="inventory-captains">
            <thead>
              <tr>
                <th>الكابتن</th>
                <th>عليه</th>
                <th>دفع</th>
                <th>الباقي</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {captains.map((row) => (
                <tr key={row.captainId}>
                  <td>{row.name}</td>
                  <td className="num">{money(row.due + row.carriedIn)}</td>
                  <td className="num">{money(row.paid)}</td>
                  <td className="num">{money(row.remaining)}</td>
                  <td>{statusLabel(row.remaining, row.paid, row.due + row.carriedIn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="panel glass">
        <header>
          <h2>ديون الزبائن</h2>
        </header>
        {customerDebts.length === 0 ? (
          <p className="empty">لا يوجد زبون عليه دين للمكتب.</p>
        ) : (
          <ul>
            {customerDebts.map((debt) => (
              <li key={`${debt.phone}-${debt.party}`}>
                <b>{debt.party}</b>
                <span className="num">{debt.phone}</span>
                <strong className="num">{money(debt.remaining)}</strong>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="panel glass">
        <header>
          <h2>صندوق اليوم</h2>
        </header>
        <ul className="close-totals">
          <li><b>المستحق</b><strong className="num">{money(totalDue)}</strong></li>
          <li><b>المحصّل</b><strong className="num">{money(totalPaid)}</strong></li>
          <li><b>الباقي على الكباتن</b><strong className="num">{money(totalRemaining)}</strong></li>
          <li><b>حصة المكتب</b><strong className="num">{money(share)}</strong></li>
        </ul>
      </article>
    </>
  )
}

function closeView(close: CycleClose) {
  return {
    title: `جرد يوم ${close.operatingDay}`,
    ordersTotal: close.ordersTotal ?? close.orderNumbers?.length ?? 0,
    ordersWaiting: close.ordersWaiting ?? 0,
    ordersAssigned: close.ordersAssigned ?? 0,
    ordersCompleted: close.ordersCompleted ?? 0,
    ordersCancelled: close.ordersCancelled ?? 0,
    fees: close.fees ?? 0,
    share: close.share ?? 0,
    captains: close.captains,
    customerDebts: close.customerDebts ?? [],
    totalDue: close.totalDue,
    totalPaid: close.totalPaid,
    totalRemaining: close.totalRemaining,
  }
}

export function DayInventorySection({
  now,
  canClose,
}: {
  now: number
  canClose: boolean
}) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const [closeOpen, setCloseOpen] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [openDay, setOpenDay] = useState<string | null>(null)
  useWindowScrollMemory(openDay ? `inventory:day:${openDay}` : 'inventory')
  const closed = cycleClosedToday(state, now)
  const live = dayInventory(state)
  const lastClose = state.closes?.[0]
  const archived = (state.closes ?? []).find((item) => item.operatingDay === openDay) ?? null
  const remainingNow = state.captains.reduce((sum, captain) => sum + captainBalance(state, captain.id), 0)
  const policy = currentDailyClosePolicy()

  const liveDue = live.captains.reduce((sum, row) => sum + row.due + row.carriedIn, 0)
  const livePaid = live.captains.reduce((sum, row) => sum + row.paid, 0)

  return (
    <section className="desk" data-testid="section-inventory" aria-label="جرد اليوم">
      <p className="banner">
        جرد يوم {operatingDayYmd(now)} · {operatingDayLabel()}. الطلبات والعمولات والدفعات ظاهرة هنا، والباقي لا يضيع بعد الإغلاق.
      </p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}

      {archived ? (
        <>
          <button type="button" className="btn ghost" data-testid="inventory-back" onClick={() => setOpenDay(null)}>
            العودة إلى جرد اليوم
          </button>
          <InventoryBody {...closeView(archived)} />
          <ArchiveOrders state={state} close={archived} />
        </>
      ) : closed && lastClose ? (
        <>
          <p className="banner ok" data-testid="inventory-closed">يوم المكتب مغلق. طلبات هذا اليوم انتقلت للأرشيف، والباقي ظاهر تحت.</p>
          <InventoryBody {...closeView(lastClose)} />
          <ArchiveOrders state={state} close={lastClose} />
          <article className="panel glass" data-testid="carried-debts">
            <header>
              <h2>الباقي بعد الإغلاق</h2>
              <span>{money(remainingNow)}</span>
            </header>
            {remainingNow === 0 ? (
              <p className="empty">كل الكباتن مسدّدين.</p>
            ) : (
              <ul>
                {state.captains
                  .filter((captain) => captainBalance(state, captain.id) > 0)
                  .map((captain) => (
                    <li key={captain.id}>
                      <b>{captain.name}</b>
                      <strong className="num">{money(captainBalance(state, captain.id))}</strong>
                    </li>
                  ))}
              </ul>
            )}
          </article>
        </>
      ) : (
        <>
          <InventoryBody
            title="جرد اليوم الحالي"
            ordersTotal={live.ordersTotal}
            ordersWaiting={live.ordersWaiting}
            ordersAssigned={live.ordersAssigned}
            ordersCompleted={live.ordersCompleted}
            ordersCancelled={live.ordersCancelled}
            fees={live.fees}
            share={live.share}
            captains={live.captains}
            customerDebts={live.customerDebts}
            totalDue={liveDue}
            totalPaid={livePaid}
            totalRemaining={remainingNow}
          />
          <LiveOrders orders={currentCycleOrders(state)} />
          {canClose ? (
            <article className="panel glass" data-testid="daily-close">
              <header>
                <h2>إغلاق اليوم</h2>
              </header>
              <p className="fine">
                بعد الإغلاق تُصفَّر بيانات اليوم النشطة وتنتقل الطلبات والمعاملات إلى أرشيف الجرودات. الباقي على الكباتن لا يضيع.
              </p>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn primary"
                  data-testid="start-daily-close"
                  disabled={policy === 'block' && remainingNow > 0}
                  onClick={() => setCloseOpen(true)}
                >
                  إغلاق اليوم
                </button>
              </div>
            </article>
          ) : (
            <p className="banner mid">المدير يطّلع على الجرد. إغلاق اليوم يتم من حساب المشرف.</p>
          )}
        </>
      )}

      <article className="panel glass" data-testid="inventory-archive">
        <header>
          <h2>أرشيف الأيام</h2>
        </header>
        {(state.closes ?? []).length === 0 ? (
          <p className="empty">لا يوجد يوم مغلق بعد.</p>
        ) : (
          <ul>
            {(state.closes ?? []).map((close) => (
              <li key={close.id}>
                <button
                  type="button"
                  className="row-link"
                  data-testid={`archive-day-${close.operatingDay}`}
                  onClick={() => setOpenDay(close.operatingDay)}
                >
                  <span>
                    <b>{close.operatingDay}</b>
                    <small>محصّل {money(close.totalPaid)} · باقي {money(close.totalRemaining)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </article>

      {closeOpen ? (
        <CloseDayDialog
          onClose={() => setCloseOpen(false)}
          onClosed={(text) => setNotice({ tone: 'ok', text })}
        />
      ) : null}
    </section>
  )
}

function statusText(status: Order['status']) {
  if (status === 'completed') return 'منتهي'
  if (status === 'cancelled') return 'ملغى'
  if (status === 'assigned') return 'انطلاق'
  return 'انتظار'
}

function OrderList({ title, orders, empty }: { title: string; orders: Order[]; empty: string }) {
  return (
    <article className="panel glass inventory-orders">
      <header>
        <h2>{title}</h2>
        <span>{orders.length}</span>
      </header>
      {orders.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <ul>
          {orders.map((order) => (
            <li key={order.number}>
              <b className="num">#{order.number}</b>
              <span>{order.customerName}</span>
              <span>{statusText(order.status)}</span>
              <strong className="num">{money(order.fee)}</strong>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function LiveOrders({ orders }: { orders: Order[] }) {
  return <OrderList title="طلبات اليوم" orders={orders} empty="لا طلبات في يوم المكتب الحالي." />
}

function ArchiveOrders({ state, close }: { state: OfficeState; close: CycleClose }) {
  const numbers = close.orderNumbers ?? []
  const orders = state.orders.filter((order) => numbers.includes(order.number))
  return <OrderList title="طلبات هذا اليوم" orders={orders} empty="لا طلبات محفوظة لهذا اليوم." />
}

// بطاقة أرشيف الجرودات بعرض كامل بنمط زجاج أبيض ضبابي، مع نافذة «فتح الجرد».
export function InventoryArchiveCard({
  state,
  testId = 'inventory-archive-card',
}: {
  state: OfficeState
  testId?: string
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const closes = state.closes ?? []
  const visibleCloses = query.trim()
    ? closes.filter((close) => textMatches([close.operatingDay, archiveTitle(close.operatingDay)], query))
    : closes
  const open = closes.find((close) => close.id === openId) ?? null

  return (
    <>
      <article className="archive-card glass" data-testid={testId}>
        <header className="archive-card-head">
          <h2>أرشيف الجرودات</h2>
          <span>{closes.length ? `${visibleCloses.length} من ${closes.length} جرد محفوظ` : 'لا جرد بعد'}</span>
        </header>
        {closes.length > 0 ? (
          <div className="archive-search-row">
            <label className="search archive-search">
              <span>بحث في الأرشيف</span>
              <input
                data-testid="archive-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ابحث عن يوم"
                autoComplete="off"
              />
            </label>
            <input
              type="text"
              className="sr-only"
              data-testid="inventory-archive-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-hidden="true"
              tabIndex={-1}
            />
            <ResetFilters show={query.trim() !== ''} onReset={() => setQuery('')} testId="archive-reset-filters" />
          </div>
        ) : null}
        {closes.length === 0 ? (
          <p className="empty">لا يوجد جرد محفوظ بعد. استخدم «إغلاق اليوم» لتسجيل أول جرد.</p>
        ) : visibleCloses.length === 0 ? (
          <p className="empty">لا نتائج للبحث.</p>
        ) : (
          <ul className="archive-list">
            {visibleCloses.map((close) => {
              const incomplete = close.incompleteOrders?.length ?? 0
              return (
                <li key={close.id} className="archive-row" data-testid={`archive-entry-${close.operatingDay}`}>
                  <div className="archive-info">
                    <strong>{archiveTitle(close.operatingDay)}</strong>
                    <small className="num">
                      {close.ordersTotal} طلب · ربح {money(close.profit ?? close.share)}
                    </small>
                    {incomplete > 0 ? (
                      <em className="tag stop">معاملات غير منتهية {incomplete} · للمراجعة</em>
                    ) : (
                      <em className="tag ok">كل المعاملات منتهية</em>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn primary"
                    data-testid={`open-archive-${close.operatingDay}`}
                    onClick={() => setOpenId(close.id)}
                  >
                    فتح الجرد
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </article>
      {open ? <ArchiveModal state={state} close={open} onClose={() => setOpenId(null)} /> : null}
    </>
  )
}

function ArchiveModal({
  state,
  close,
  onClose,
}: {
  state: OfficeState
  close: CycleClose
  onClose: () => void
}) {
  useEscape(onClose)
  const numbers = new Set(close.orderNumbers ?? [])
  const incomplete = new Set(close.incompleteOrders ?? [])
  const orders = state.orders
    .filter((order) => numbers.has(order.number))
    .sort((a, b) => a.number - b.number)
  const incompleteOrders = orders.filter(
    (order) => incomplete.has(order.number) || order.status === 'waiting' || order.status === 'assigned',
  )
  const customerDebtsTotal = (close.customerDebts ?? []).reduce((sum, debt) => sum + debt.remaining, 0)

  return (
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="modal glass inventory-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-title"
        data-testid="inventory-modal"
      >
        <header className="modal-head archive-modal-head">
          <div>
            <h2 id="archive-title">{archiveTitle(close.operatingDay)}</h2>
            <p>الكباتن والطلبات والعناوين وأسعار التوصيل كما حُفظت عند الإغلاق.</p>
          </div>
          <button
            type="button"
            className="icon-btn archive-close"
            data-testid="inventory-modal-close"
            aria-label="إغلاق الجرد"
            onClick={onClose}
          >
            ✕
          </button>
        </header>
        <div className="archive-modal-body">
          <article className="panel glass">
            <header>
              <h2>ملخص الجرد</h2>
            </header>
            <ul className="close-totals inventory-stats">
              <li><b>طلبات اليوم</b><strong className="num">{close.ordersTotal}</strong></li>
              <li><b>منتهية</b><strong className="num">{close.ordersCompleted}</strong></li>
              <li><b>غير منتهية (للمراجعة)</b><strong className="num">{incompleteOrders.length}</strong></li>
              <li><b>ملغاة</b><strong className="num">{close.ordersCancelled}</strong></li>
              <li><b>أجور التوصيل</b><strong className="num">{money(close.fees)}</strong></li>
              <li><b>الأرباح (حصة المكتب)</b><strong className="num">{money(close.profit ?? close.share)}</strong></li>
              <li><b>المدفوع</b><strong className="num">{money(close.totalPaid)}</strong></li>
              <li><b>الباقي على الكباتن</b><strong className="num">{money(close.totalRemaining)}</strong></li>
              <li><b>ذمم العملاء</b><strong className="num">{money(customerDebtsTotal)}</strong></li>
            </ul>
          </article>

          <article className="panel glass">
            <header>
              <h2>الكباتن</h2>
            </header>
            <div className="orders-table-wrap">
              <table className="orders-table close-table" data-testid="archive-modal-captains">
                <thead>
                  <tr>
                    <th>الكابتن</th>
                    <th>عليه</th>
                    <th>دفع</th>
                    <th>الباقي</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {close.captains.map((row) => (
                    <tr key={row.captainId}>
                      <td>{row.name}</td>
                      <td className="num">{money(row.due + row.carriedIn)}</td>
                      <td className="num">{money(row.paid)}</td>
                      <td className="num">{money(row.remaining)}</td>
                      <td>{statusLabel(row.remaining, row.paid, row.due + row.carriedIn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="panel glass" data-testid="incomplete-transactions">
            <header>
              <h2>المعاملات غير المنتهية</h2>
              <span>موسومة للمراجعة</span>
            </header>
            {incompleteOrders.length === 0 ? (
              <p className="empty">كل المعاملات كانت منتهية عند الإغلاق.</p>
            ) : (
              <ul className="incomplete-list">
                {incompleteOrders.map((order) => (
                  <li key={order.number}>
                    <b className="num">#{order.number}</b>
                    <span>
                      {order.customerName} · {order.pickup} ← {order.dropoff}
                    </span>
                    <em className="tag stop">للمراجعة</em>
                    <strong className="num">{money(order.fee)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="panel glass">
            <header>
              <h2>الطلبات والعناوين وأسعار التوصيل</h2>
              <span>{orders.length} طلب</span>
            </header>
            {orders.length === 0 ? (
              <p className="empty">لا طلبات محفوظة لهذا الجرد.</p>
            ) : (
              <div className="orders-table-wrap">
                <table className="orders-table" data-testid="archive-modal-orders">
                  <thead>
                    <tr>
                      <th>الطلب</th>
                      <th>الحالة</th>
                      <th>العميل</th>
                      <th>الكابتن</th>
                      <th>الاستلام</th>
                      <th>التسليم</th>
                      <th>المشتريات / الأغراض</th>
                      <th>سعر التوصيل</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const review = incompleteOrders.some((item) => item.number === order.number)
                      const captain = state.captains.find((item) => item.id === order.captainId)
                      return (
                        <tr key={order.number}>
                          <td className="num">#{order.number}</td>
                          <td>
                            {STATUS_LABEL[order.status]}
                            {review ? <span className="tag stop archive-review">للمراجعة</span> : null}
                          </td>
                          <td>{order.customerName}</td>
                          <td>{captain?.name ?? '—'}</td>
                          <td>{order.pickup}</td>
                          <td>{order.dropoff}</td>
                          <td>{order.items || '—'}</td>
                          <td className="num">{money(order.fee)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </div>
      </section>
    </div>
  )
}
