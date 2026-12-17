import { useState } from 'react'
import { damascusClock, money, waitLabel, waitTone } from '../data'
import {
  STATUS_LABEL,
  consumedCount,
  elapsedSeconds,
  findCaptain,
  findOrder,
  isFull,
  matchesQuery,
  officeShare,
  ordersByStatus,
  sheetEntries,
  type Order,
  type OrderStatus,
  type Result,
} from './logic'
import { useOrders } from './store'

const TABS: OrderStatus[] = ['waiting', 'assigned', 'completed', 'cancelled']

export type OrdersFocus = {
  orderNumber?: number
  compose?: boolean
  tab?: OrderStatus
  query?: string
  captainId?: string
} | null

export function OrdersPage({ now, focus }: { now: number; focus: OrdersFocus }) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const [tab, setTab] = useState<OrderStatus>('waiting')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const [compose, setCompose] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [openLedger, setOpenLedger] = useState<string | null>('mazzeh')
  const [seenFocus, setSeenFocus] = useState<OrdersFocus>(null)

  if (focus !== seenFocus) {
    setSeenFocus(focus)
    if (focus) {
      if (focus.query != null) setQuery(focus.query)
      else setQuery('')
      if (focus.captainId) setOpenLedger(focus.captainId)
      if (focus.compose) {
        setCompose(true)
        setTab('waiting')
        setNotice(null)
      } else if (focus.orderNumber) {
        const order = findOrder(state, focus.orderNumber)
        if (order) {
          setCompose(false)
          setTab(order.status)
          setSelected(order.number)
          setNotice(null)
        }
      } else if (focus.tab) {
        setCompose(false)
        setTab(focus.tab)
        setNotice(null)
      }
    }
  }

  function apply(result: Result) {
    if (!result.ok) return result
    setNotice({ tone: 'ok', text: result.message })
    if (result.orderNumber) {
      const next = result.state.orders.find((order) => order.number === result.orderNumber)
      if (next) {
        setCompose(false)
        setSelected(next.number)
        setTab(next.status)
        if (next.captainId) setOpenLedger(next.captainId)
      }
    }
    return result
  }

  const rows = ordersByStatus(state, tab).filter((order) => matchesQuery(order, query))
  const active = compose ? null : findOrder(state, selected ?? ordersByStatus(state, 'waiting')[0]?.number ?? 0)

  return (
    <section className="orders" aria-label="الطلبات">
      <div className="orders-toolbar">
        <label className="search">
          <span>بحث</span>
          <input
            data-testid="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="رقم أو اسم أو هاتف أو عنوان"
            autoComplete="off"
          />
        </label>
        <div className="segments" role="tablist" aria-label="حالات الطلب">
          {TABS.map((status) => {
            const count = state.orders.filter((order) => order.status === status).length
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={tab === status}
                className={tab === status ? 'chip active' : 'chip'}
                data-testid={`tab-${status}`}
                onClick={() => {
                  setTab(status)
                  setCompose(false)
                }}
              >
                {STATUS_LABEL[status]} <b className="num">{count}</b>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="btn primary"
          data-testid="compose"
          onClick={() => {
            setCompose(true)
            setNotice(null)
          }}
        >
          إضافة طلب
        </button>
        <button
          type="button"
          className="chip"
          data-testid="reset"
          onClick={() => {
            ordersApi.resetDemo()
            setSelected(null)
            setCompose(false)
            setTab('waiting')
            setQuery('')
            setNotice({ tone: 'ok', text: 'عادت بيانات النموذج كما كانت.' })
          }}
        >
          استعادة بيانات النموذج
        </button>
      </div>

      {notice ? (
        <p className={`banner ${notice.tone}`} role="status" data-testid="message">
          {notice.text}
        </p>
      ) : null}

      <div className="orders-layout">
        <div className="panel glass order-list">
          <header>
            <h2>{STATUS_LABEL[tab]}</h2>
            <span>{tab === 'waiting' || tab === 'assigned' ? 'الأقدم أولاً' : 'الأحدث إغلاقاً'}</span>
          </header>
          {rows.length === 0 ? (
            <p className="empty" data-testid="empty-list">
              {query.trim() ? 'لا نتائج لهذا البحث.' : 'لا طلبات في هذا التبويب.'}
            </p>
          ) : (
            <ul>
              {rows.map((order) => (
                <li key={order.number}>
                  <button
                    type="button"
                    className={active?.number === order.number ? 'order-row current' : 'order-row'}
                    data-testid={`order-${order.number}`}
                    aria-current={active?.number === order.number ? 'true' : undefined}
                    onClick={() => {
                      setSelected(order.number)
                      setCompose(false)
                    }}
                  >
                    <span>
                      <b className="num">#{order.number}</b>
                      <strong>{order.customerName}</strong>
                      <em>
                        من {order.pickup} إلى {order.dropoff}
                      </em>
                      <small className="num">{money(order.fee)}</small>
                    </span>
                    <WaitMark order={order} now={now} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="detail glass">
          {compose ? (
            <Composer
              onCancel={() => setCompose(false)}
              onSubmit={(draft) => {
                const result = ordersApi.createOrder(draft)
                apply(result)
                return result
              }}
            />
          ) : active ? (
            <OrderDetail
              key={active.number}
              order={active}
              onAssign={(captainId, reason) => {
                const result = ordersApi.assignOrder(active.number, captainId, reason)
                apply(result)
                return result
              }}
              onComplete={() => {
                const result = ordersApi.completeOrder(active.number)
                apply(result)
                return result
              }}
              onCancel={(reason, consume) => {
                const result = ordersApi.cancelOrder(active.number, reason, consume)
                apply(result)
                return result
              }}
            />
          ) : (
            <p className="empty">اختر طلباً من القائمة، أو أضف طلباً جديداً.</p>
          )}
        </div>
      </div>

      <section className="ledger" aria-label="دفاتر الكباتن">
        <header className="panel-title">
          <h2>دفاتر الكباتن</h2>
          <span>كل دفتر مستقل · الحد {state.captains[0]?.bookLimit ?? 150} ورقة</span>
        </header>
        <div className="ledger-grid">
          {state.captains.map((captain) => {
            const used = consumedCount(state, captain)
            const entries = sheetEntries(state, captain).sort(
              (a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0),
            )
            const open = openLedger === captain.id
            const ratio = Math.min(100, Math.round((used / captain.bookLimit) * 100))
            return (
              <article
                key={captain.id}
                className={open ? 'book glass current' : 'book glass'}
                data-testid={`book-${captain.id}`}
              >
                <button
                  type="button"
                  className="book-head"
                  onClick={() => setOpenLedger(open ? null : captain.id)}
                >
                  <span>
                    <strong>{captain.name}</strong>
                    <small className="num">{captain.phone}</small>
                  </span>
                  <em className={captain.active ? 'tag ok' : 'tag stop'}>
                    {captain.active ? 'نشط' : 'موقوف'}
                  </em>
                </button>
                <p className="book-meta">
                  دفتر <b className="num">{captain.bookNumber}</b>
                  {isFull(state, captain) ? <span className="tag stop">دفتر ممتلئ</span> : null}
                </p>
                <div className="meter" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={captain.bookLimit} aria-label={`استهلاك دفتر ${captain.name}`}>
                  <span style={{ width: `${ratio}%` }} />
                </div>
                <p className="book-count num">
                  {used}/{captain.bookLimit}
                  <small>متبقي {Math.max(0, captain.bookLimit - used)}</small>
                </p>
                {open ? (
                  <div className="book-body">
                    {captain.openingConsumed > 0 ? (
                      <p className="fine">
                        أوراق سابقة في هذا الدفتر: <b className="num">{captain.openingConsumed}</b>
                      </p>
                    ) : null}
                    {entries.length === 0 ? (
                      <p className="empty">لا أوراق مربوطة بطلبات في هذا الدفتر.</p>
                    ) : (
                      <ul>
                        {entries.map((entry) => (
                          <li key={entry.number}>
                            <b className="num">#{entry.number}</b>
                            <span>{entry.status === 'completed' ? 'منتهي' : 'إلغاء استهلك ورقة'}</span>
                            <small className="num">{money(entry.fee)}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                    {captain.previousBooks.length > 0 ? (
                      <p className="fine">
                        دفاتر سابقة:{' '}
                        {captain.previousBooks
                          .map((book) => `${book.number} (${book.consumed})`)
                          .join(' · ')}
                      </p>
                    ) : null}
                    <BookOpen
                      captainId={captain.id}
                      empty={used === 0}
                      onOpen={() => {
                        const result = apply(ordersApi.openBook(captain.id))
                        if (!result.ok) setNotice({ tone: 'bad', text: result.error })
                        else setOpenLedger(captain.id)
                      }}
                    />
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      </section>
    </section>
  )
}

function WaitMark({ order, now }: { order: Order; now: number }) {
  if (order.status !== 'waiting') {
    return (
      <span className={`badge ${order.status}`}>
        <strong>{STATUS_LABEL[order.status]}</strong>
        <time className="num">{damascusClock(order.assignedAt ?? order.closedAt ?? order.registeredAt)}</time>
      </span>
    )
  }
  const tone = waitTone(elapsedSeconds(order, now))
  return (
    <span className={`badge ${tone.key}`}>
      <strong>
        {tone.label}
        {tone.key === 'late' ? ' ؟' : ''}
      </strong>
      <time className="num">{waitLabel(elapsedSeconds(order, now))}</time>
      <em>{tone.hint}</em>
    </span>
  )
}

function Composer({
  onSubmit,
  onCancel,
}: {
  onSubmit: (draft: { customerName: string; phone: string; pickup: string; dropoff: string; fee: string }) => Result
  onCancel: () => void
}) {
  const [draft, setDraft] = useState({ customerName: '', phone: '', pickup: '', dropoff: '', fee: '' })
  const [error, setError] = useState('')

  function update(key: keyof typeof draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault()
        const result = onSubmit(draft)
        setError(result.ok ? '' : result.error)
      }}
    >
      <header>
        <h2>إضافة طلب</h2>
        <p>يُسجَّل في الانتظار بلا كابتن، ويأخذ الرقم التالي بلا إعادة استخدام.</p>
      </header>
      <label>
        اسم العميل
        <input data-testid="field-name" value={draft.customerName} onChange={(event) => update('customerName', event.target.value)} />
      </label>
      <label>
        الهاتف
        <input data-testid="field-phone" inputMode="numeric" value={draft.phone} onChange={(event) => update('phone', event.target.value)} placeholder="09xxxxxxxx" />
      </label>
      <label>
        الاستلام
        <input data-testid="field-pickup" value={draft.pickup} onChange={(event) => update('pickup', event.target.value)} />
      </label>
      <label>
        التسليم
        <input data-testid="field-dropoff" value={draft.dropoff} onChange={(event) => update('dropoff', event.target.value)} />
      </label>
      <label>
        أجرة التوصيل (ل.س)
        <input data-testid="field-fee" inputMode="numeric" value={draft.fee} onChange={(event) => update('fee', event.target.value)} />
      </label>
      {error ? <p className="banner bad" data-testid="error">{error}</p> : null}
      <div className="row-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>تراجع</button>
        <button type="submit" className="btn primary" data-testid="create">حفظ في الانتظار</button>
      </div>
    </form>
  )
}

function OrderDetail({
  order,
  onAssign,
  onComplete,
  onCancel,
}: {
  order: Order
  onAssign: (captainId: string, reason: string) => Result
  onComplete: () => Result
  onCancel: (reason: string, consume: boolean) => Result
}) {
  const { state } = useOrders()
  const captain = findCaptain(state, order.captainId)
  const [captainId, setCaptainId] = useState('')
  const [override, setOverride] = useState('')
  const [reason, setReason] = useState('')
  const [consume, setConsume] = useState(false)
  const [confirm, setConfirm] = useState<'complete' | 'cancel' | null>(null)
  const [error, setError] = useState('')
  const chosen = findCaptain(state, captainId)
  const needsOverride = chosen ? isFull(state, chosen) : false
  const share = officeShare(order.fee)

  return (
    <article className="order-detail" data-testid="detail">
      <header>
        <p className="eyebrow">طلب</p>
        <h2 className="num">#{order.number}</h2>
        <p>{STATUS_LABEL[order.status]}</p>
      </header>
      <dl>
        <div><dt>العميل</dt><dd>{order.customerName}</dd></div>
        <div><dt>الهاتف</dt><dd className="num">{order.phone}</dd></div>
        <div><dt>الاستلام</dt><dd>{order.pickup}</dd></div>
        <div><dt>التسليم</dt><dd>{order.dropoff}</dd></div>
        <div><dt>أجرة التوصيل</dt><dd className="num">{money(order.fee)}</dd></div>
        <div><dt>التسجيل</dt><dd className="num">{damascusClock(order.registeredAt)}</dd></div>
        <div><dt>الإسناد</dt><dd className="num">{order.assignedAt ? damascusClock(order.assignedAt) : '—'}</dd></div>
        <div><dt>الإغلاق</dt><dd className="num">{order.closedAt ? damascusClock(order.closedAt) : '—'}</dd></div>
        <div><dt>الكابتن</dt><dd>{captain ? captain.name : 'لم يُسند'}</dd></div>
      </dl>
      <p className="fine">
        حصة المكتب المتوقعة {money(share)} من أجرة التوصيل. تُستحق عند إغلاق اليوم ولا تُحصَّل من هذه الشاشة.
      </p>
      {order.override ? <p className="banner mid">تجاوز دفتر: {order.override.reason}</p> : null}
      {order.cancelReason ? <p className="banner mid">سبب الإلغاء: {order.cancelReason}</p> : null}
      {order.status === 'cancelled' ? (
        <p className="fine">{order.consumeSheet ? 'استُهلكت ورقة من الدفتر.' : 'لم تُستهلك ورقة.'}</p>
      ) : null}
      {error ? <p className="banner bad" data-testid="error">{error}</p> : null}

      {order.status === 'waiting' ? (
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault()
            const result = onAssign(captainId, override)
            setError(result.ok ? '' : result.error)
          }}
        >
          <label>
            إسناد إلى كابتن نشط
            <select data-testid="captain-select" value={captainId} onChange={(event) => setCaptainId(event.target.value)}>
              <option value="">اختر كابتنًا</option>
              {state.captains.filter((item) => item.active).map((item) => {
                const used = consumedCount(state, item)
                const tag = isFull(state, item) ? 'دفتر ممتلئ' : `${item.bookLimit - used} متبقية`
                return (
                  <option key={item.id} value={item.id}>
                    {item.name} · {tag}
                  </option>
                )
              })}
            </select>
          </label>
          {needsOverride ? (
            <label>
              سبب تجاوز الدفتر الممتلئ
              <textarea data-testid="override" value={override} onChange={(event) => setOverride(event.target.value)} />
            </label>
          ) : null}
          <p className="fine">
            الموقوفون لا يظهرون للإسناد: {state.captains.filter((item) => !item.active).map((item) => item.name).join('، ') || 'لا أحد'}.
          </p>
          <button type="submit" className="btn primary" data-testid="assign">إسناد الطلب</button>
        </form>
      ) : null}

      {order.status === 'assigned' ? (
        <div className="composer">
          {confirm === 'complete' ? (
            <div className="confirm">
              <p>الإنهاء يستهلك ورقة ويجعل الأجرة داخلة في إغلاق اليوم. لا تراجع من هذه الشاشة.</p>
              <div className="row-actions">
                <button type="button" className="btn ghost" onClick={() => setConfirm(null)}>تراجع</button>
                <button type="button" className="btn primary" data-testid="confirm-complete" onClick={() => onComplete()}>
                  تأكيد الإنهاء
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn primary" data-testid="complete" onClick={() => setConfirm('complete')}>
              اكتملت الخدمة
            </button>
          )}
        </div>
      ) : null}

      {order.status === 'waiting' || order.status === 'assigned' ? (
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault()
            if (reason.trim().length < 3) {
              setError('اكتب سبب الإلغاء.')
              setConfirm(null)
              return
            }
            if (confirm !== 'cancel') {
              setError('')
              setConfirm('cancel')
              return
            }
            const result = onCancel(reason, consume)
            setError(result.ok ? '' : result.error)
          }}
        >
          <label>
            سبب الإلغاء
            <textarea data-testid="cancel-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          {order.status === 'assigned' ? (
            <label className="check">
              <input data-testid="consume-sheet" type="checkbox" checked={consume} onChange={(event) => setConsume(event.target.checked)} />
              استهلك ورقة من الدفتر
            </label>
          ) : (
            <p className="fine">طلب الانتظار يُلغى بلا ورقة، لأنه لم يُسند.</p>
          )}
          {confirm === 'cancel' ? (
            <div className="confirm">
              <p>الإلغاء بلا عمولة، ويبقى الطلب في السجل.</p>
              <div className="row-actions">
                <button type="button" className="btn ghost" onClick={() => setConfirm(null)}>تراجع</button>
                <button type="submit" className="btn danger" data-testid="confirm-cancel">تأكيد الإلغاء</button>
              </div>
            </div>
          ) : (
            <button type="submit" className="btn danger" data-testid="cancel">إلغاء الطلب</button>
          )}
        </form>
      ) : null}
    </article>
  )
}

function BookOpen({ captainId, empty, onOpen }: { captainId: string; empty: boolean; onOpen: () => void }) {
  const [confirm, setConfirm] = useState(false)
  if (empty) {
    return <p className="fine">الدفتر فارغ، ولا يُغلق قبل أن تُستهلك ورقة.</p>
  }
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
