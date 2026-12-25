import { useEffect, useRef, useState } from 'react'
import { commissionPolicyLabel, damascusClock, money, waitLabel, waitTone } from '../data'
import {
  STATUS_LABEL,
  elapsedSeconds,
  findCaptain,
  findOrder,
  isFull,
  matchingOrders,
  officeShare,
  ordersByStatus,
  type Order,
  type OrderStatus,
  type Result,
} from './logic'
import { useOrders } from './store'
import { ResetFilters, useElementScrollMemory, usePageState, useWindowScrollMemory } from '../ui/state'

const TABS: OrderStatus[] = ['waiting', 'assigned', 'completed', 'cancelled']

export type OrdersFocus = {
  orderNumber?: number
  compose?: boolean
  tab?: OrderStatus
  query?: string
  captainId?: string
} | null

export function OrdersPage({ now, focus, readOnly = false }: { now: number; focus: OrdersFocus; readOnly?: boolean }) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const { values: saved, set: save, reset: resetFilters } = usePageState(
    'orders',
    { tab: 'waiting', query: '', browseAll: '0' },
    {
      url: { query: 'q', tab: 'tab', browseAll: 'all' },
      allowed: { tab: TABS, browseAll: ['0', '1'] },
    },
  )
  const tab = saved.tab as OrderStatus
  const query = saved.query
  const browseAll = saved.browseAll === '1'
  const setTab = (next: OrderStatus) => save({ tab: next })
  const setQuery = (next: string) => save({ query: next })
  const setBrowseAll = (next: boolean) => save({ browseAll: next ? '1' : '0' })
  const [selected, setSelected] = useState<number | null>(null)
  const [compose, setCompose] = useState(false)
  const [resetConfirm, setResetConfirm] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [seenFocus, setSeenFocus] = useState<OrdersFocus>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const searching = query.trim().length > 0
  const filtersActive = searching || tab !== 'waiting' || browseAll
  useWindowScrollMemory('orders')
  useElementScrollMemory('orders-list', listRef, true)

  if (focus !== seenFocus) {
    setSeenFocus(focus)
    if (focus) {
      if (focus.query != null) setQuery(focus.query)
      else setQuery('')
      if (focus.compose && !readOnly) {
        setCompose(true)
        setTab('waiting')
        setBrowseAll(false)
        setNotice(null)
      } else if (focus.orderNumber) {
        const order = findOrder(state, focus.orderNumber)
        if (order) {
          setCompose(false)
          setSelected(order.number)
          setNotice(null)
          if (focus.query) {
            setBrowseAll(true)
          } else {
            setTab(order.status)
            setBrowseAll(false)
          }
        }
      } else if (focus.query) {
        setCompose(false)
        setBrowseAll(true)
        setSelected(null)
        setNotice(null)
      } else if (focus.tab) {
        setCompose(false)
        setTab(focus.tab)
        setBrowseAll(false)
        setSelected(null)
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
      }
    }
    return result
  }

  const rows = searching
    ? matchingOrders(state, query, browseAll ? undefined : tab)
    : ordersByStatus(state, tab)
  const active = compose ? null : rows.find((order) => order.number === selected) ?? rows[0] ?? null

  return (
    <section className="orders" aria-label="الطلبات">
      <div className="orders-toolbar">
        <label className="search">
          <span>بحث</span>
          <input
            data-testid="search"
            value={query}
            onChange={(event) => {
              const value = event.target.value
              setQuery(value)
              setBrowseAll(value.trim().length > 0)
              setSelected(null)
            }}
            placeholder="رقم أو اسم أو هاتف أو عنوان"
            autoComplete="off"
          />
        </label>
        <div className="segments" role="tablist" aria-label="حالات الطلب">
          {searching ? (
            <button
              type="button"
              role="tab"
              aria-selected={browseAll}
              className={browseAll ? 'chip active' : 'chip'}
              data-testid="tab-all"
              onClick={() => {
                setBrowseAll(true)
                setCompose(false)
                setSelected(null)
              }}
            >
              الكل <b className="num">{matchingOrders(state, query).length}</b>
            </button>
          ) : null}
          {TABS.map((status) => {
            const count = searching
              ? matchingOrders(state, query, status).length
              : ordersByStatus(state, status).length
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={!browseAll && tab === status}
                className={!browseAll && tab === status ? 'chip active' : 'chip'}
                data-testid={`tab-${status}`}
                onClick={() => {
                  setTab(status)
                  setBrowseAll(false)
                  setCompose(false)
                  setSelected(null)
                }}
              >
                {STATUS_LABEL[status]} <b className="num">{count}</b>
              </button>
            )
          })}
        </div>
        <ResetFilters
          show={filtersActive}
          testId="orders-reset-filters"
          onReset={() => {
            resetFilters()
            setSelected(null)
            setCompose(false)
          }}
        />
        {readOnly ? null : (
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
        )}
        {readOnly ? null : resetConfirm ? (
          <div className="confirm reset-confirm" data-testid="reset-confirm">
            <p>ستُمسح الطلبات والدفعات والديون المسجّلة هنا وتعود بيانات النموذج.</p>
            <div className="row-actions">
              <button type="button" className="btn ghost" onClick={() => setResetConfirm(false)}>تراجع</button>
              <button
                type="button"
                className="btn danger"
                data-testid="confirm-reset"
                onClick={() => {
                  ordersApi.resetDemo()
                  setSelected(null)
                  setCompose(false)
                  setTab('waiting')
                  setQuery('')
                  setBrowseAll(false)
                  setResetConfirm(false)
                  setNotice({ tone: 'ok', text: 'عادت بيانات النموذج كما كانت.' })
                }}
              >
                تأكيد الاستعادة
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="chip" data-testid="reset" onClick={() => setResetConfirm(true)}>
            استعادة بيانات النموذج
          </button>
        )}
      </div>

      {readOnly ? <p className="banner">المدير يطّلع على الطلبات. التسجيل والإسناد والإنهاء من حساب المشرف.</p> : null}
      {notice ? (
        <p className={`banner ${notice.tone}`} role="status" data-testid="message">
          {notice.text}
        </p>
      ) : null}

      <div className="orders-layout">
        <div className="panel glass order-list" ref={listRef}>
          <header>
            <h2>{searching && browseAll ? 'نتائج البحث' : STATUS_LABEL[tab]}</h2>
            <span>
              {searching && browseAll
                ? 'كل الحالات المطابقة'
                : tab === 'waiting' || tab === 'assigned'
                  ? 'الأقدم أولاً'
                  : 'الأحدث إغلاقاً'}
            </span>
          </header>
          {rows.length === 0 ? (
            <p className="empty" data-testid="empty-list">
              {query.trim() ? 'لا نتائج لهذا البحث.' : 'لا طلبات في هذا التبويب.'}
            </p>
          ) : (
            <ul>
              {rows.map((order) => (
                <li key={order.number} className={order.status === 'cancelled' && !readOnly ? 'order-item with-action' : 'order-item'}>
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
                  {order.status === 'cancelled' && !readOnly ? (
                    <button
                      type="button"
                      className="btn ghost restore-btn"
                      data-testid={`restore-${order.number}`}
                      onClick={() => {
                        const result = ordersApi.restoreOrder(order.number)
                        apply(result)
                      }}
                    >
                      استعادة
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="detail glass">
          {compose && !readOnly ? (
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
              readOnly={readOnly}
              onAssign={(captainId, reason) => {
                const result = ordersApi.assignOrder(active.number, captainId, reason)
                apply(result)
                return result
              }}
              onUpdateFee={(fee) => {
                const result = ordersApi.updateFee(active.number, fee)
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
              onRestore={() => {
                const result = ordersApi.restoreOrder(active.number)
                apply(result)
                return result
              }}
            />
          ) : (
            <p className="empty">{readOnly ? 'اختر طلباً من القائمة.' : 'اختر طلباً من القائمة، أو أضف طلباً جديداً.'}</p>
          )}
        </div>
      </div>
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
      <p className="fine">حصة المكتب حسب سياسة المدير: {commissionPolicyLabel()}.</p>
      {error ? <p className="banner bad" data-testid="error">{error}</p> : null}
      <div className="row-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>تراجع</button>
        <button type="submit" className="btn primary" data-testid="create">حفظ في الانتظار</button>
      </div>
    </form>
  )
}

function CaptainPicker({
  captains,
  value,
  onChange,
}: {
  captains: { id: string; name: string; full: boolean }[]
  value: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const chosen = captains.find((item) => item.id === value)
  const needle = query.trim()
  const visible = needle ? captains.filter((item) => item.name.includes(needle)) : captains

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    search.current?.focus()
    function close(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="captain-picker" ref={root}>
      <span className="captain-picker-label">إسناد إلى كابتن</span>
      <button
        type="button"
        className="captain-picker-btn"
        data-testid="captain-select"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{chosen ? chosen.name : 'اختر كابتنًا'}</span>
      </button>
      {open ? (
        <div className="captain-picker-list">
          <div className="captain-search">
            <input
              ref={search}
              data-testid="captain-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
              placeholder="ابحث باسم الكابتن"
              autoComplete="off"
              aria-label="بحث عن كابتن"
            />
            {query ? (
              <button
                type="button"
                className="captain-search-clear"
                data-testid="captain-search-clear"
                aria-label="إلغاء البحث"
                onClick={() => {
                  setQuery('')
                  search.current?.focus()
                }}
              >
                ×
              </button>
            ) : null}
          </div>
          <ul role="listbox" aria-label="الكباتن المتاحون">
            {visible.length === 0 ? (
              <li className="captain-search-empty">لا كابتن متاح بهذا الاسم.</li>
            ) : (
              visible.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={item.id === value}
                    className={item.id === value ? 'captain-option current' : 'captain-option'}
                    onClick={() => {
                      onChange(item.id)
                      setOpen(false)
                    }}
                  >
                    <strong>{item.name}</strong>
                    {item.full ? <em className="full">دفتر ممتلئ</em> : null}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

function OrderDetail({
  order,
  readOnly = false,
  onAssign,
  onUpdateFee,
  onComplete,
  onCancel,
  onRestore,
}: {
  order: Order
  readOnly?: boolean
  onAssign: (captainId: string, reason: string) => Result
  onUpdateFee: (fee: string) => Result
  onComplete: () => Result
  onCancel: (reason: string, consume: boolean) => Result
  onRestore: () => Result
}) {
  const { state } = useOrders()
  const captain = findCaptain(state, order.captainId)
  const [captainId, setCaptainId] = useState('')
  const [override, setOverride] = useState('')
  const [reason, setReason] = useState('')
  const [feeDraft, setFeeDraft] = useState(String(order.fee))
  const [consume, setConsume] = useState(false)
  const [confirm, setConfirm] = useState<'complete' | 'cancel' | null>(null)
  const [error, setError] = useState('')
  const chosen = findCaptain(state, captainId)
  const needsOverride = chosen ? isFull(state, chosen) : false
  const share = officeShare(order.fee)
  const activeCaptains = state.captains.filter((item) => item.active)
  const canEditFee = !readOnly && (order.status === 'waiting' || order.status === 'assigned')

  return (
    <article className="order-detail" data-testid="detail">
      <header className="order-head">
        <div>
          <p className="eyebrow">طلب</p>
          <h2 className="num">#{order.number}</h2>
        </div>
        <p className="order-status">{STATUS_LABEL[order.status]}</p>
      </header>

      {error ? <p className="banner bad" data-testid="error">{error}</p> : null}

      {!readOnly && order.status === 'waiting' ? (
        <form
          className="composer assign-box"
          onSubmit={(event) => {
            event.preventDefault()
            const result = onAssign(captainId, override)
            setError(result.ok ? '' : result.error)
          }}
        >
          <div className="assign-row">
            <CaptainPicker
              captains={activeCaptains.map((item) => ({
                id: item.id,
                name: item.name,
                full: isFull(state, item),
              }))}
              value={captainId}
              onChange={setCaptainId}
            />
            <button type="submit" className="btn primary" data-testid="assign">إسناد الطلب</button>
          </div>
          {needsOverride ? (
            <label>
              سبب تجاوز الدفتر الممتلئ
              <textarea data-testid="override" value={override} onChange={(event) => setOverride(event.target.value)} />
            </label>
          ) : null}
          <p className="fine">
            الموقوفون لا يظهرون: {state.captains.filter((item) => !item.active).map((item) => item.name).join('، ') || 'لا أحد'}.
          </p>
        </form>
      ) : null}

      {!readOnly && order.status === 'assigned' ? (
        <div className="composer assign-box">
          {confirm === 'complete' ? (
            <div className="confirm">
              <p>
                الإنهاء يستهلك ورقة ويجعل حصة المكتب {money(share)} داخلة في إغلاق اليوم حسب {commissionPolicyLabel()}.
                لا تراجع من هذه الشاشة.
              </p>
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

      <dl className="order-facts">
        <div><dt>العميل</dt><dd>{order.customerName}</dd></div>
        <div><dt>الهاتف</dt><dd className="num">{order.phone}</dd></div>
        <div><dt>الاستلام</dt><dd>{order.pickup}</dd></div>
        <div><dt>التسليم</dt><dd>{order.dropoff}</dd></div>
        <div><dt>الأجرة</dt><dd className="num">{money(order.fee)}</dd></div>
        <div><dt>التسجيل</dt><dd className="num">{damascusClock(order.registeredAt)}</dd></div>
        <div><dt>الكابتن</dt><dd>{captain ? captain.name : 'لم يُسند'}</dd></div>
        <div>
          <dt>حصة المكتب</dt>
          <dd className="num">{order.status === 'completed' ? money(share) : `تُستحق عند الإنهاء · ${money(share)}`}</dd>
        </div>
      </dl>
      {canEditFee ? (
        <form
          className="composer"
          data-testid="fee-form"
          onSubmit={(event) => {
            event.preventDefault()
            const result = onUpdateFee(feeDraft)
            setError(result.ok ? '' : result.error)
          }}
        >
          <label>
            تعديل أجرة التوصيل قبل الإنهاء (ل.س)
            <input data-testid="edit-fee" inputMode="numeric" value={feeDraft} onChange={(event) => setFeeDraft(event.target.value)} />
          </label>
          <p className="fine">{commissionPolicyLabel()}.</p>
          <div className="row-actions">
            <button type="submit" className="btn ghost" data-testid="save-fee">حفظ الأجرة</button>
          </div>
        </form>
      ) : null}
      {order.assignedAt || order.closedAt ? (
        <p className="fine">
          {order.assignedAt ? `الإسناد ${damascusClock(order.assignedAt)}` : null}
          {order.assignedAt && order.closedAt ? ' · ' : null}
          {order.closedAt ? `الإغلاق ${damascusClock(order.closedAt)}` : null}
        </p>
      ) : null}
      {order.override ? <p className="banner mid">تجاوز دفتر: {order.override.reason}</p> : null}
      {order.cancelReason ? <p className="banner mid">سبب الإلغاء: {order.cancelReason}</p> : null}
      {order.status === 'cancelled' ? (
        <p className="fine">{order.consumeSheet ? 'استُهلكت ورقة من الدفتر.' : 'لم تُستهلك ورقة.'}</p>
      ) : null}

      {!readOnly && order.status === 'cancelled' ? (
        <div className="composer restore-box">
          <p className="fine">الاستعادة تعيد الطلب إلى قائمة الانتظار بلا كابتن، ويصبح جاهزاً للإسناد فوراً.</p>
          <button
            type="button"
            className="btn primary"
            data-testid={`restore-detail-${order.number}`}
            onClick={() => {
              const result = onRestore()
              setError(result.ok ? '' : result.error)
            }}
          >
            استعادة الطلب
          </button>
        </div>
      ) : null}

      {!readOnly && (order.status === 'waiting' || order.status === 'assigned') ? (
        <form
          className="composer cancel-box"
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
          <div className="cancel-reason-head">
            <label htmlFor="cancel-reason">سبب الإلغاء</label>
            {order.status === 'assigned' ? (
              <label className="consume-box">
                <input data-testid="consume-sheet" type="checkbox" checked={consume} onChange={(event) => setConsume(event.target.checked)} />
                استهلك ورقة من الدفتر
              </label>
            ) : null}
          </div>
          <input
            id="cancel-reason"
            data-testid="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          {order.status === 'waiting' ? (
            <p className="fine">طلب الانتظار يُلغى بلا ورقة، لأنه لم يُسند.</p>
          ) : null}
        </form>
      ) : null}
    </article>
  )
}

