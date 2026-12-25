import { useEffect, useRef, useState } from 'react'
import { commissionPolicyLabel, damascusClock, damascusDayLabel, damascusWeek, damascusYmd, money, type DeskFocus } from '../data'
import {
  STATUS_LABEL,
  captainBalance,
  captainCarried,
  allowedCustomerCategories,
  consumedCount,
  debtRemaining,
  debtStatus,
  INDIVIDUAL_CUSTOMER,
  isFull,
  currentCycleOrders,
  officeProfit,
  officeShare,
  textMatches,
  type ActivityDraft,
  type ActivityKind,
  type Customer,
  type CustomerDraft,
  type CustomerResult,
  type DebtDraft,
  type ExpenseDraft,
  type OfficeState,
  type Order,
  type OrderStatus,
} from '../orders/logic'
import { useOrders } from '../orders/store'
import type { OrdersFocus } from '../orders/OrdersPage'
import type { SectionId } from '../data'
import { useCompany } from '../company/store'
import { currentBookLimit, dailyClosePolicyLabel, inOperatingDay, inOperatingDayOn, operatingDayLabel, operatingDayYmd } from '../company/policy'
import { DayInventorySection } from './Inventory'
import { processLogo } from './logo'
import { ResetFilters, usePageState, useWindowScrollMemory } from '../ui/state'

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
  deskFocus,
  onDeskFocus,
}: {
  section: SectionId
  onOpenOrders: (focus: NonNullable<OrdersFocus>) => void
  deskFocus: DeskFocus
  onDeskFocus: (focus: DeskFocus) => void
}) {
  if (section === 'captains') return <CaptainsSection />
  if (section === 'customers') return <CustomersSection onOpenOrders={onOpenOrders} />
  if (section === 'collection') {
    return (
      <CollectionSection
        closeAccounts={deskFocus?.compose === 'closeCaptain'}
        onCloseAccountsDone={() => onDeskFocus(null)}
      />
    )
  }
  if (section === 'inventory') return <DayInventorySection now={Date.now()} canClose />
  if (section === 'debts') {
    return (
      <DebtsSection
        onOpenOrders={onOpenOrders}
        compose={deskFocus?.compose === 'debt'}
        onComposeDone={() => onDeskFocus(null)}
      />
    )
  }
  if (section === 'expenses') {
    return (
      <ExpensesSection compose={deskFocus?.compose === 'expense'} onComposeDone={() => onDeskFocus(null)} />
    )
  }
  if (section === 'activity') return <ActivitySection />
  if (section === 'reports') return <ReportsSection onOpenOrders={onOpenOrders} />
  return <SettingsSection />
}

type ShiftFilter = 'all' | 'morning' | 'evening' | 'custom'

function CaptainsSection() {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const { company } = useCompany()
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [ordersCaptainId, setOrdersCaptainId] = useState<string | null>(null)
  const { values: saved, set: save, reset: resetFilters } = usePageState(
    'captains',
    { query: '', filter: 'all', customId: '' },
    {
      url: { query: 'q', filter: 'shift', customId: 'custom' },
      allowed: { filter: ['all', 'morning', 'evening', 'custom'] },
    },
  )
  const query = saved.query
  const filter = saved.filter as ShiftFilter
  const customId = saved.customId
  const setQuery = (value: string) => save({ query: value })
  const setFilter = (value: ShiftFilter) => save({ filter: value })
  const setCustomId = (value: string) => save({ customId: value })
  const ordersCaptain = state.captains.find((captain) => captain.id === ordersCaptainId) ?? null
  const customShifts = company.shifts ?? []
  const activeShiftId = filter === 'all' ? null : filter === 'custom' ? customId : filter
  const visible = state.captains.filter(
    (captain) =>
      (!activeShiftId || captain.shiftId === activeShiftId) && textMatches([captain.name, captain.phone], query),
  )
  const filtersActive = query.trim() !== '' || filter !== 'all'
  useWindowScrollMemory(ordersCaptainId ? `captains:orders:${ordersCaptainId}` : 'captains')

  if (ordersCaptain) {
    return <CaptainDayOrders captainId={ordersCaptain.id} captainName={ordersCaptain.name} onBack={() => setOrdersCaptainId(null)} />
  }

  return (
    <section className="desk" data-testid="section-captains" aria-label="الكباتن">
      <p className="banner mid">لكل كابتن دفتر مستقل حتى {currentBookLimit()} ورقة. فتح دفتر جديد يؤرشف العداد ولا يحصّل الحصة.</p>
      <label className="search live-search">
        <span>بحث عن كابتن</span>
        <input
          data-testid="captains-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="اكتب اسم الكابتن"
          autoComplete="off"
        />
      </label>
      <div className="shift-filter">
        <div className="segments" role="tablist" aria-label="فلترة الكباتن حسب الدوام">
          {(
            [
              ['all', 'عرض كل الكباتن'],
              ['morning', 'صباحي'],
              ['evening', 'مسائي'],
              ['custom', 'محدد'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={filter === id ? 'chip active' : 'chip'}
              data-testid={`shift-filter-${id}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {filter === 'custom' ? (
          <label className="shift-select">
            <span>الفترة المحددة</span>
            <select
              data-testid="shift-custom-select"
              value={customId}
              onChange={(event) => setCustomId(event.target.value)}
            >
              <option value="">كل الفترات المحددة</option>
              {customShifts.map((slot) => (
                <option key={slot.id} value={slot.id}>{slot.label}</option>
              ))}
            </select>
          </label>
        ) : null}
        <ResetFilters show={filtersActive} onReset={resetFilters} testId="captains-reset-filters" />
      </div>
      {filter === 'custom' && customShifts.length === 0 ? (
        <p className="empty">لا فترات محددة بعد. يضيفها المدير من صفحة الكباتن.</p>
      ) : null}
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}
      <div className="captains-wrap glass">
        {visible.length === 0 ? (
          <p className="empty captains-empty">لا كباتن يطابقون البحث أو الفلترة.</p>
        ) : (
          <table className="captains-table" data-testid="captains-table">
            <thead>
              <tr>
                <th scope="col">الكابتن</th>
                <th scope="col">الحالة</th>
                <th scope="col">الدفتر</th>
                <th scope="col">الصرف</th>
                <th scope="col">الدين للمكتب</th>
                <th scope="col">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((captain) => {
                const used = consumedCount(state, captain)
                const limit = currentBookLimit()
                const ratio = Math.min(100, Math.round((used / limit) * 100))
                return (
                  <tr key={captain.id} data-testid={`captain-row-${captain.id}`}>
                    <td data-label="الكابتن">
                      <strong>{captain.name}</strong>
                      <small className="num">{captain.phone}</small>
                    </td>
                    <td data-label="الحالة">
                      <em className={captain.active ? 'tag ok' : 'tag stop'}>{captain.active ? 'نشط' : 'موقوف'}</em>
                    </td>
                    <td data-label="الدفتر">
                      <b className="num">{captain.bookNumber}</b>
                      {isFull(state, captain) ? <span className="tag stop">ممتلئ</span> : null}
                    </td>
                    <td data-label="الصرف">
                      <div className="captain-usage">
                        <div className="meter" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit} aria-label={`صرف دفتر ${captain.name}`}>
                          <span style={{ width: `${ratio}%` }} />
                        </div>
                        <span className="num">{used}/{limit}</span>
                      </div>
                    </td>
                    <td data-label="الدين للمكتب" className="num captain-debt" data-testid={`captain-debt-${captain.id}`}>
                      {money(captainBalance(state, captain.id))}
                    </td>
                    <td data-label="الإجراءات">
                      <div className="captain-actions">
                        <button
                          type="button"
                          className="btn ghost"
                          data-testid={`captain-orders-${captain.id}`}
                          onClick={() => setOrdersCaptainId(captain.id)}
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
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}

function captainOrdersToday(orders: Order[], captainId: string, now: number) {
  return orders
    .filter((order) => order.captainId === captainId && order.assignedAt != null && inOperatingDay(order.assignedAt, now))
    .sort((a, b) => (a.assignedAt ?? 0) - (b.assignedAt ?? 0))
}

export function CaptainDayOrders({
  captainId,
  captainName,
  onBack,
}: {
  captainId: string
  captainName: string
  onBack: () => void
}) {
  const { state } = useOrders()
  const now = Date.now()
  const today = operatingDayYmd(now)
  const rows = captainOrdersToday(state.orders, captainId, now)

  return (
    <section className="desk" data-testid="captain-day-orders" aria-label={`طلبات ${captainName} اليوم`}>
      <button type="button" className="btn ghost" data-testid="captain-orders-back" onClick={onBack}>
        العودة إلى الكباتن
      </button>
      <header className="collect-head">
        <h2>{captainName}</h2>
        <p>طلبات اليوم · {damascusDayLabel(today)}</p>
      </header>
      {rows.length === 0 ? (
        <p className="empty" data-testid="captain-orders-empty">لا طلبات أخذها هذا الكابتن اليوم.</p>
      ) : (
        <div className="orders-table-wrap glass">
          <table className="orders-table" data-testid="captain-orders-table">
            <thead>
              <tr>
                <th>الطلب</th>
                <th>الحالة</th>
                <th>العميل</th>
                <th>الهاتف</th>
                <th>الاستلام</th>
                <th>التسليم</th>
                <th>سعر الطلب</th>
                <th>تاريخ ووقت الأخذ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((order) => {
                const takenAt = order.assignedAt ?? order.registeredAt
                return (
                  <tr key={order.number} data-testid={`captain-order-${order.number}`}>
                    <td className="num">#{order.number}</td>
                    <td>{STATUS_LABEL[order.status]}</td>
                    <td>{order.customerName}</td>
                    <td className="num">{order.phone}</td>
                    <td>{order.pickup}</td>
                    <td>{order.dropoff}</td>
                    <td className="num">{money(order.fee)}</td>
                    <td className="num">
                      {damascusYmd(takenAt)} {damascusClock(takenAt)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function CustomersSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const { state, addCustomer, updateCustomer, addCustomerCategory } = useOrders()
  const customers = state.customers ?? []
  const categories = allowedCustomerCategories(state)
  const { values: saved, set: save, reset: resetFilters } = usePageState(
    'customers',
    { query: '', category: 'all' },
    { url: { query: 'q', category: 'cat' } },
  )
  const query = saved.query
  const activeCategory = saved.category
  const setQuery = (value: string) => save({ query: value })
  const setActiveCategory = (value: string) => save({ category: value })
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)
  const [addingCategory, setAddingCategory] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)

  const activeTab = activeCategory === 'all' || categories.includes(activeCategory) ? activeCategory : 'all'
  const filtersActive = query.trim() !== '' || activeTab !== 'all'
  useWindowScrollMemory('customers')
  const visible = customers.filter(
    (customer) =>
      (activeTab === 'all' || customer.category === activeTab) &&
      textMatches([customer.name, customer.phone, customer.address], query),
  )

  return (
    <section className="desk" data-testid="section-customers" aria-label="العملاء">
      <div className="customer-toolbar">
        <p className="banner">ملف الزبائن والعملاء: الاسم، الهاتف، العنوان، التصنيف والشعار. أي تعديل يظهر فوراً في حساب المشرف وحساب المدير.</p>
        <div className="customer-tools">
          <label className="search customer-search">
            <span>بحث عن عميل</span>
            <input
              data-testid="customer-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="اكتب اسم العميل"
              autoComplete="off"
            />
          </label>
          <div className="customer-buttons">
            <button type="button" className="btn ghost" data-testid="customer-new-category" onClick={() => setAddingCategory(true)}>
              تصنيف جديد
            </button>
            <button type="button" className="btn primary" data-testid="customer-new" onClick={() => setEditing('new')}>
              زبون جديد
            </button>
            <ResetFilters show={filtersActive} onReset={resetFilters} testId="customers-reset-filters" />
          </div>
        </div>
      </div>
      <div className="segments customer-tabs" role="tablist" aria-label="تصنيفات العملاء">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'all'}
          className={activeTab === 'all' ? 'chip active' : 'chip'}
          data-testid="customer-tab-all"
          onClick={() => setActiveCategory('all')}
        >
          الكل
        </button>
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={activeTab === category}
            className={activeTab === category ? 'chip active' : 'chip'}
            data-testid={`customer-tab-${category}`}
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}
      {customers.length === 0 ? (
        <p className="empty">لا زبائن مسجّلين بعد.</p>
      ) : visible.length === 0 ? (
        <p className="empty">لا عملاء يطابقون البحث أو التصنيف الحالي.</p>
      ) : (
        <div className="customers-grid">
          {visible.map((customer) => {
            const debt = state.debts.find((item) => item.phone === customer.phone && item.direction === 'للمكتب')
            const orders = state.orders.filter((order) => order.phone === customer.phone)
            const latest = latestFor(state, (order) => order.phone === customer.phone)
            const cardKey = customer.phone || customer.id
            return (
              <article key={customer.id} className="book glass customer-card" data-testid={`customer-card-${cardKey}`}>
                <div className="customer-head">
                  {customer.logo ? (
                    <img className="customer-logo" src={customer.logo} alt={`شعار ${customer.name}`} loading="lazy" />
                  ) : null}
                  <div className="customer-title">
                    <strong>{customer.name}</strong>
                    <span className="tag shift">{customer.category}</span>
                  </div>
                </div>
                <p className="num">{customer.phone}</p>
                <p className="customer-address">{customer.address}</p>
                {customer.notes ? <p className="fine customer-notes">ملاحظات: {customer.notes}</p> : null}
                <p className="fine">
                  {orders.length && latest ? `${orders.length} طلبات · آخرها ${STATUS_LABEL[latest.status]}` : 'لا طلبات مسجّلة'}
                </p>
                <p className="fine">{debt ? `دين للمكتب ${money(debtRemaining(debt))}` : 'لا دين مسجّل'}</p>
                <div className="customer-actions">
                  <button
                    type="button"
                    className="btn ghost"
                    data-testid={`customer-orders-${cardKey}`}
                    onClick={() => {
                      const query = customer.phone || customer.name
                      onOpenOrders(latest ? { orderNumber: latest.number, query } : { query, tab: 'waiting' })
                    }}
                  >
                    طلباته
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    data-testid={`customer-edit-${cardKey}`}
                    onClick={() => setEditing(customer)}
                  >
                    تعديل
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {editing ? (
        <CustomerDialog
          key={editing === 'new' ? 'new' : `${editing.id}-${editing.category}-${editing.logo ? 'logo' : 'none'}`}
          customer={editing === 'new' ? null : editing}
          categories={categories}
          initialCategory={editing === 'new' && activeTab !== 'all' ? activeTab : undefined}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setNotice({ tone: 'ok', text })
            setEditing(null)
          }}
          onAdd={addCustomer}
          onUpdate={updateCustomer}
        />
      ) : null}
      {addingCategory ? (
        <CategoryDialog
          onClose={() => setAddingCategory(false)}
          onAdd={addCustomerCategory}
          onSaved={(name, message) => {
            setActiveCategory(name)
            setNotice({ tone: 'ok', text: message })
            setAddingCategory(false)
          }}
        />
      ) : null}
    </section>
  )
}

function CategoryDialog({
  onClose,
  onAdd,
  onSaved,
}: {
  onClose: () => void
  onAdd: (name: string) => CustomerResult
  onSaved: (name: string, message: string) => void
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const first = useRef<HTMLInputElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    first.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="modal glass customer-modal category-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-title"
        data-testid="category-dialog"
      >
        <h2 id="category-title">تصنيف جديد</h2>
        <p className="fine">أضف نوع تصنيف جديد. يظهر فوراً في التبويبات وفي نموذج الزبون، ويُعمّم على كل الحسابات.</p>
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault()
            const result = onAdd(value)
            if (!result.ok) {
              setError(result.error)
              return
            }
            onSaved(value.trim(), result.message)
          }}
        >
          <label>
            اسم التصنيف
            <input
              ref={first}
              data-testid="category-name"
              value={value}
              maxLength={30}
              onChange={(event) => {
                setValue(event.target.value)
                if (error) setError('')
              }}
            />
          </label>
          {error ? <p className="banner bad" role="alert">{error}</p> : null}
          <div className="row-actions">
            <button type="button" className="btn ghost" data-testid="category-cancel" onClick={onClose}>
              تراجع
            </button>
            <button type="submit" className="btn primary" data-testid="category-save">
              حفظ التصنيف
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function CustomerDialog({
  customer,
  categories,
  initialCategory,
  onClose,
  onSaved,
  onAdd,
  onUpdate,
}: {
  customer: Customer | null
  categories: string[]
  initialCategory?: string
  onClose: () => void
  onSaved: (text: string) => void
  onAdd: (draft: CustomerDraft) => CustomerResult
  onUpdate: (id: string, draft: CustomerDraft) => CustomerResult
}) {
  const [name, setName] = useState(customer?.name ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [address, setAddress] = useState(customer?.address ?? '')
  const [notes, setNotes] = useState(customer?.notes ?? '')
  const [category, setCategory] = useState(customer?.category ?? initialCategory ?? INDIVIDUAL_CUSTOMER)
  const [logo, setLogo] = useState<string | null>(customer?.logo ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [logoError, setLogoError] = useState('')
  const first = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const isIndividual = category === INDIVIDUAL_CUSTOMER

  useEffect(() => {
    first.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  async function pickLogo(file: File | undefined) {
    if (!file) return
    setLogoError('')
    setBusy(true)
    try {
      const data = await processLogo(file)
      setLogo(data)
    } catch (cause) {
      setLogoError(cause instanceof Error && cause.message ? cause.message : 'تعذّر معالجة الصورة. جرّب صورة أخرى.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function save() {
    if (busy) {
      setError('انتظر انتهاء معالجة الصورة.')
      return
    }
    const draft: CustomerDraft = { name, phone, address, notes, category, logo: isIndividual ? null : logo }
    const result = customer ? onUpdate(customer.id, draft) : onAdd(draft)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onSaved(result.message)
  }

  return (
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="modal glass customer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-title"
        data-testid="customer-dialog"
      >
        <h2 id="customer-title">{customer ? 'تعديل الزبون' : 'زبون جديد'}</h2>
        <p className="fine">
          {customer ? 'عدّل أي بند ثم اضغط حفظ. تظهر التغييرات فوراً في حساب المشرف وحساب المدير.' : 'املأ بيانات الزبون ثم اضغط حفظ.'}
        </p>
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <label>
            التصنيف
            <select
              data-testid="customer-category"
              value={category}
              onChange={(event) => {
                const next = event.target.value
                setCategory(next)
                setLogoError('')
                if (next === INDIVIDUAL_CUSTOMER) setLogo(null)
              }}
            >
              {categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            الاسم
            <input
              ref={first}
              data-testid="customer-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError('')
              }}
            />
          </label>
          <label>
            رقم الهاتف
            <input
              data-testid="customer-phone"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          <label>
            العنوان
            <input data-testid="customer-address" value={address} onChange={(event) => setAddress(event.target.value)} />
          </label>
          <label>
            ملاحظات
            <textarea data-testid="customer-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          {!isIndividual ? (
            <div className="logo-field">
              <span>الشعار (اختياري)</span>
              <div className="logo-row">
                {logo ? (
                  <img className="logo-preview" data-testid="customer-logo-preview" src={logo} alt="معاينة الشعار" />
                ) : null}
                <input
                  ref={fileRef}
                  className="logo-input"
                  data-testid="customer-logo-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
                  onChange={(event) => {
                    void pickLogo(event.target.files?.[0])
                  }}
                />
                <span className="fine">PNG أو JPG أو WEBP. الحد 10 ميغابايت. يُقصّ ويُضغط تلقائياً إلى 256×256.</span>
                {logo ? (
                  <button
                    type="button"
                    className="btn ghost"
                    data-testid="customer-logo-remove"
                    onClick={() => {
                      setLogo(null)
                      setLogoError('')
                    }}
                  >
                    إزالة الشعار
                  </button>
                ) : null}
              </div>
              {busy ? <p className="fine" role="status">جاري معالجة الصورة…</p> : null}
              {logoError ? <p className="banner bad" role="alert" data-testid="customer-logo-error">{logoError}</p> : null}
            </div>
          ) : null}
          {error ? <p className="banner bad" role="alert">{error}</p> : null}
          <div className="row-actions">
            <button type="button" className="btn ghost" data-testid="customer-cancel" onClick={onClose}>
              تراجع
            </button>
            <button type="submit" className="btn primary" data-testid="customer-save" disabled={busy}>
              حفظ
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

type CollectPeriod = 'day' | 'week' | 'month'

function completedInPeriod(orders: OfficeState['orders'], captainId: string, period: CollectPeriod, anchor: string) {
  const week = damascusWeek(anchor)
  return orders
    .filter((order) => {
      if (order.status !== 'completed' || order.captainId !== captainId || order.closedAt == null) return false
      const day = damascusYmd(order.closedAt)
      if (period === 'day') return inOperatingDayOn(order.closedAt, anchor)
      if (period === 'month') return day.startsWith(anchor.slice(0, 7))
      return day >= week.start && day <= week.end
    })
    .sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
}

function periodLabel(period: CollectPeriod, anchor: string) {
  if (period === 'day') return damascusDayLabel(anchor)
  if (period === 'month') {
    return new Intl.DateTimeFormat('ar-SY', { month: 'long', year: 'numeric', timeZone: 'Asia/Damascus' }).format(
      new Date(`${anchor.slice(0, 7)}-15T12:00:00+03:00`),
    )
  }
  const week = damascusWeek(anchor)
  return `${damascusDayLabel(week.start)} — ${damascusDayLabel(week.end)}`
}

export function CollectionSection({
  closeAccounts,
  onCloseAccountsDone,
  readOnly = false,
}: {
  closeAccounts: boolean
  onCloseAccountsDone: () => void
  readOnly?: boolean
}) {
  const { state } = useOrders()
  const { values: saved, set: save, reset: resetFilters } = usePageState('collection', { query: '' }, { url: { query: 'q' } })
  const query = saved.query
  const setQuery = (value: string) => save({ query: value })
  const [captainId, setCaptainId] = useState<string | null>(null)
  const [payingId, setPayingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showClose, setShowClose] = useState(closeAccounts)

  useEffect(() => {
    setShowClose(closeAccounts)
  }, [closeAccounts])
  const completed = currentCycleOrders(state).filter((order) => order.status === 'completed' && order.closedAt != null)
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const captain = state.captains.find((item) => item.id === captainId) ?? null
  const visible = state.captains.filter((item) => item.name.includes(query.trim()))

  const paying = state.captains.find((item) => item.id === payingId) ?? null
  useWindowScrollMemory(captainId ? `collection:captain:${captainId}` : 'collection')

  if (captain) {
    return (
      <>
        <CaptainCollection
          captainId={captain.id}
          captainName={captain.name}
          readOnly={readOnly}
          onBack={() => setCaptainId(null)}
          onPay={() => setPayingId(captain.id)}
        />
        {!readOnly && paying ? (
          <PayDialog
            captainId={paying.id}
            captainName={paying.name}
            balance={captainBalance(state, paying.id)}
            onClose={() => setPayingId(null)}
            onPaid={(message) => {
              setPayingId(null)
              setNotice(message)
            }}
          />
        ) : null}
      </>
    )
  }

  const remaining = state.captains.reduce((sum, item) => sum + captainBalance(state, item.id), 0)

  return (
    <section className="desk" data-testid="section-collection" aria-label="التحصيل">
      {notice ? <p className="banner ok" role="status" data-testid="pay-message">{notice}</p> : null}
      {readOnly ? <p className="banner">المدير يطّلع على التحصيل. تسجيل الدفع من حساب المشرف.</p> : null}
      <article className="panel glass" data-testid="collection-remaining">
        <header>
          <h2>الباقي على الكباتن</h2>
          <span>{money(remaining)}</span>
        </header>
        <p className="fine">الجرد وإغلاق يوم المكتب من قسم جرد اليوم. أي باقي بيضل ظاهر هون لحتى يندفع.</p>
      </article>
      {!readOnly && showClose ? (
        <article className="panel glass" data-testid="close-accounts">
          <header>
            <h2>إغلاق حساب كابتن</h2>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setShowClose(false)
                onCloseAccountsDone()
              }}
            >
              إخفاء
            </button>
          </header>
          <p className="fine">الإغلاق يسجّل دفعة من الباقي على الكابتن. الحصة تُحصَّل هنا ولا تُنشأ مرتين.</p>
          <ul>
            {state.captains.filter((item) => captainBalance(state, item.id) > 0).length === 0 ? (
              <li className="empty">لا حسابات مفتوحة على الكباتن.</li>
            ) : (
              state.captains
                .filter((item) => captainBalance(state, item.id) > 0)
                .map((item) => (
                  <li key={item.id} className="collect-row">
                    <div>
                      <b>{item.name}</b>
                      <small>الباقي {money(captainBalance(state, item.id))}</small>
                    </div>
                    <button
                      type="button"
                      className="btn primary"
                      data-testid={`close-${item.id}`}
                      onClick={() => setPayingId(item.id)}
                    >
                      إغلاق الحساب
                    </button>
                  </li>
                ))
            )}
          </ul>
        </article>
      ) : null}
      <div className="stats">
        <article className="stat glass">
          <p>الدرج</p>
          <strong className="num" data-testid="collection-drawer">{money(share).replace(' ل.س', '')}</strong>
          <small>المجموعة النسب اليومية</small>
        </article>
        <article className="stat glass">
          <p>الباقي على الكباتن</p>
          <strong className="num" data-testid="office-remaining">{money(remaining).replace(' ل.س', '')}</strong>
          <small>هذا الباقي ظاهر تحت، حتى بعد إغلاق اليوم</small>
        </article>
      </div>
      <article className="panel glass">
        <header>
          <h2>حسب الكابتن</h2>
          <span>{commissionPolicyLabel()}</span>
        </header>
        <label className="search collect-search">
          <span>بحث عن كابتن</span>
          <input
            data-testid="collect-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="اسم الكابتن"
            autoComplete="off"
          />
        </label>
        <ResetFilters show={query.trim() !== ''} onReset={resetFilters} testId="collection-reset-filters" />
        {visible.length === 0 ? <p className="empty">لا كابتن بهذا الاسم.</p> : null}
        <ul>
          {visible.map((item) => {
            const rows = completed.filter((order) => order.captainId === item.id)
            const captainFees = rows.reduce((sum, order) => sum + order.fee, 0)
            const captainShare = rows.reduce((sum, order) => sum + officeShare(order.fee), 0)
            const balance = captainBalance(state, item.id)
            return (
              <li key={item.id} className="collect-row">
                <div>
                  <b>{item.name}</b>
                  <span>{rows.length} طلبات منتهية اليوم</span>
                  <small className="num">
                    حصة اليوم {money(captainShare)} من أجرة {money(captainFees)}
                  </small>
                  {captainCarried(state, item.id) > 0 ? (
                    <small>باقي من يوم سابق {money(captainCarried(state, item.id))}</small>
                  ) : null}
                </div>
                <div>
                  <strong className="num" data-testid={`balance-${item.id}`}>{money(balance)}</strong>
                  <small>الباقي يدفعه للمكتب</small>
                </div>
                <button
                  type="button"
                  className="btn ghost"
                  data-testid={`collect-${item.id}`}
                  onClick={() => setCaptainId(item.id)}
                >
                  طلباته
                </button>
                {readOnly ? null : (
                <div className="pay-stack">
                  <button
                    type="button"
                    className="btn primary"
                    data-testid={`pay-${item.id}`}
                    disabled={balance === 0}
                    onClick={() => setPayingId(item.id)}
                  >
                    دفع الآن
                  </button>
                  <small>اضغط لتسجيل دفعة للكابتن</small>
                </div>
                )}
              </li>
            )
          })}
        </ul>
      </article>
      <article className="panel glass" data-testid="captain-balances">
        <header>
          <h2>وين الباقي؟</h2>
          <span>كل مبلغ باقي ظاهر هون، حتى بعد إغلاق اليوم</span>
        </header>
        <ul>
          {state.captains.map((item) => (
            <li key={item.id}>
              <b>{item.name}</b>
              <strong className="num">{money(captainBalance(state, item.id))}</strong>
            </li>
          ))}
        </ul>
      </article>
      {!readOnly && paying ? (
        <PayDialog
          captainId={paying.id}
          captainName={paying.name}
          balance={captainBalance(state, paying.id)}
          onClose={() => setPayingId(null)}
          onPaid={(message) => {
            setPayingId(null)
            setNotice(message)
          }}
        />
      ) : null}
    </section>
  )
}

function CaptainCollection({
  captainId,
  captainName,
  readOnly = false,
  onBack,
  onPay,
}: {
  captainId: string
  captainName: string
  readOnly?: boolean
  onBack: () => void
  onPay: () => void
}) {
  const { state } = useOrders()
  const today = operatingDayYmd(Date.now())
  const { values: saved, set: save, reset: resetFilters } = usePageState(
    'collection-captain',
    { period: 'day', anchor: today },
    {
      url: { period: 'period', anchor: 'anchor' },
      allowed: { period: ['day', 'week', 'month'] },
      pattern: { anchor: /^\d{4}-\d{2}-\d{2}$/ },
    },
  )
  const period = saved.period as CollectPeriod
  const anchor = saved.anchor
  const setPeriod = (value: CollectPeriod) => save({ period: value })
  const setAnchor = (value: string) => save({ anchor: value })
  const [open, setOpen] = useState(false)
  const rows = completedInPeriod(state.orders, captainId, period, anchor)
  useWindowScrollMemory(`collection-captain:${captainId}`)
  const work = rows.reduce((sum, order) => sum + order.fee, 0)
  const share = rows.reduce((sum, order) => sum + officeShare(order.fee), 0)

  return (
    <section className="desk captain-collect" data-testid="captain-collection" aria-label={`طلبات ${captainName}`}>
      <button type="button" className="btn ghost" data-testid="collect-back" onClick={onBack}>
        العودة إلى التحصيل
      </button>
      <header className="collect-head">
        <h2>{captainName}</h2>
        <p>{periodLabel(period, anchor)}</p>
        <p className="fine" data-testid="captain-collect-balance">باقي على الكابتن: {money(captainBalance(state, captainId))}</p>
        {captainCarried(state, captainId) > 0 ? (
          <p className="fine">منه باقي من يوم سابق: {money(captainCarried(state, captainId))}</p>
        ) : null}
        {readOnly ? null : (
        <div className="pay-stack">
          <button
            type="button"
            className="btn primary"
            data-testid={`pay-${captainId}`}
            disabled={captainBalance(state, captainId) === 0}
            onClick={onPay}
          >
            دفع الآن
          </button>
          <small>اضغط لتسجيل دفعة للكابتن</small>
        </div>
        )}
      </header>
      <div className="period-bar" role="tablist" aria-label="فترة التحصيل">
        {(
          [
            ['day', 'يومي'],
            ['week', 'أسبوعي'],
            ['month', 'شهري'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={period === id}
            className={period === id ? 'chip active' : 'chip'}
            data-testid={`period-${id}`}
            onClick={() => {
              setPeriod(id)
              setOpen(false)
            }}
          >
            {label}
          </button>
        ))}
        {period === 'month' ? (
          <label className="search">
            <span>الشهر</span>
            <input
              type="month"
              data-testid="collect-month"
              value={anchor.slice(0, 7)}
              onChange={(event) => {
                if (event.target.value) setAnchor(`${event.target.value}-01`)
              }}
            />
          </label>
        ) : (
          <label className="search">
            <span>{period === 'week' ? 'يوم داخل الأسبوع' : 'اليوم'}</span>
            <input
              type="date"
              data-testid="collect-date"
              value={anchor}
              onChange={(event) => {
                if (event.target.value) setAnchor(event.target.value)
              }}
            />
          </label>
        )}
        <ResetFilters
          show={period !== 'day' || anchor !== today}
          onReset={resetFilters}
          testId="collection-captain-reset-filters"
        />
      </div>
      <div className="stats collect-stats">
        <article className="stat glass">
          <p>عدد الطلبات</p>
          <strong className="num" data-testid="collect-count">{rows.length}</strong>
          <small>طلبات منتهية في هذه الفترة</small>
        </article>
        <article className="stat glass">
          <p>إجمالي العمل</p>
          <strong className="num" data-testid="collect-work">{money(work).replace(' ل.س', '')}</strong>
          <small>مجموع أجور التوصيل</small>
        </article>
      </div>
      <p className="share-banner" data-testid="collect-share">
        <span>حصة المكتب</span>
        <strong className="num">{money(share)}</strong>
        <small>{commissionPolicyLabel()} · مستحقة عند الإغلاق، وليست تحصيلاً</small>
      </p>
      <div className="expand-block">
        <button
          type="button"
          className="btn ghost expand-btn"
          data-testid="collect-expand"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span aria-hidden="true">{open ? '▾' : '◂'}</span>
          {open ? 'إخفاء الطلبات' : 'عرض كل الطلبات'}
        </button>
        <p className="fine">{open ? 'القائمة تعرض طلبات هذه الفترة. اضغط مرة ثانية لإغلاقها.' : 'عرض كل الطلبات'}</p>
        {open ? (
          rows.length === 0 ? (
            <p className="empty">لا طلبات منتهية في هذه الفترة.</p>
          ) : (
            <ul className="order-brief" data-testid="collect-orders">
              {rows.map((order) => (
                <li key={order.number}>
                  <div>
                    <b className="num">#{order.number}</b>
                    <span>
                      {order.pickup} ← {order.dropoff}
                    </span>
                  </div>
                  <div>
                    <strong className="num">{money(order.fee)}</strong>
                    <small className="num">حصة المكتب {money(officeShare(order.fee))}</small>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </section>
  )
}

export function DebtsSection({
  onOpenOrders,
  compose,
  onComposeDone,
  readOnly = false,
}: {
  onOpenOrders: (focus: NonNullable<OrdersFocus>) => void
  compose: boolean
  onComposeDone: () => void
  readOnly?: boolean
}) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  useWindowScrollMemory('debts')
  const [open, setOpen] = useState(compose)
  const [settlingId, setSettlingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (compose) setOpen(true)
  }, [compose])

  return (
    <section className="desk" data-testid="section-debts" aria-label="الديون">
      <p className="banner mid">{readOnly ? 'المدير يطّلع على الديون. التسجيل والتسديد من حساب المشرف.' : 'تسديد الدين يسوي رصيداً قائماً ولا يُنشئ إيراداً جديداً.'}</p>
      {notice ? <p className="banner ok" role="status">{notice}</p> : null}
      {readOnly ? null : (
      <div className="row-actions">
        <button
          type="button"
          className="btn primary"
          data-testid="compose-debt"
          onClick={() => setOpen(true)}
        >
          تسجيل دين
        </button>
      </div>
      )}
      {!readOnly && open ? (
        <DebtForm
          onCancel={() => {
            setOpen(false)
            onComposeDone()
          }}
          onSubmit={(draft) => {
            const result = ordersApi.addDebt(draft)
            if (result.ok) {
              setOpen(false)
              onComposeDone()
              setNotice(result.message)
            }
            return result.ok ? '' : result.error
          }}
        />
      ) : null}
      <article className="panel glass">
        <ul>
          {state.debts.map((debt) => (
            <li key={debt.id}>
              <div>
                <b>{debt.party}</b>
                <span>{debt.direction} · {debt.place}</span>
                <small className="num">{debt.phone}</small>
              </div>
              <div>
                <strong className="num">{money(debtRemaining(debt))}</strong>
                <small>{debtStatus(debt)} · الأصل {money(debt.amount)}</small>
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
              {!readOnly && debtRemaining(debt) > 0 ? (
                <button
                  type="button"
                  className="btn ghost"
                  data-testid={`settle-${debt.id}`}
                  onClick={() => setSettlingId(debt.id)}
                >
                  تسديد
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </article>
      {!readOnly && settlingId ? (
        <SettleDialog
          debtId={settlingId}
          onClose={() => setSettlingId(null)}
          onDone={(message) => {
            setSettlingId(null)
            setNotice(message)
          }}
        />
      ) : null}
    </section>
  )
}

function DebtForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (draft: DebtDraft) => string
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<DebtDraft>({
    party: '',
    phone: '',
    place: '',
    direction: 'للمكتب',
    amount: '',
  })
  const [error, setError] = useState('')

  return (
    <form
      className="composer glass panel"
      data-testid="debt-form"
      onSubmit={(event) => {
        event.preventDefault()
        setError(onSubmit(draft))
      }}
    >
      <header>
        <h2>تسجيل دين</h2>
        <p>التسديد لاحقاً يسوي الرصيد ولا يدخل أرباح المكتب.</p>
      </header>
      <label>
        الطرف
        <input data-testid="debt-party" value={draft.party} onChange={(event) => setDraft({ ...draft, party: event.target.value })} />
      </label>
      <label>
        الهاتف
        <input data-testid="debt-phone" inputMode="numeric" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
      </label>
      <label>
        المكان
        <input data-testid="debt-place" value={draft.place} onChange={(event) => setDraft({ ...draft, place: event.target.value })} />
      </label>
      <label>
        الاتجاه
        <select
          data-testid="debt-direction"
          value={draft.direction}
          onChange={(event) => setDraft({ ...draft, direction: event.target.value as DebtDraft['direction'] })}
        >
          <option value="للمكتب">للمكتب</option>
          <option value="على المكتب">على المكتب</option>
        </select>
      </label>
      <label>
        المبلغ (ل.س)
        <input
          data-testid="debt-amount"
          inputMode="numeric"
          value={draft.amount}
          onChange={(event) => setDraft({ ...draft, amount: digitsOnly(event.target.value) })}
        />
      </label>
      {error ? <p className="banner bad">{error}</p> : null}
      <div className="row-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>تراجع</button>
        <button type="submit" className="btn primary" data-testid="save-debt">حفظ الدين</button>
      </div>
    </form>
  )
}

function SettleDialog({
  debtId,
  onClose,
  onDone,
}: {
  debtId: string
  onClose: () => void
  onDone: (message: string) => void
}) {
  const ordersApi = useOrders()
  const debt = ordersApi.state.debts.find((item) => item.id === debtId)
  const remaining = debt ? debtRemaining(debt) : 0
  const [amount, setAmount] = useState(String(remaining))
  const [error, setError] = useState('')
  if (!debt) return null

  return (
    <div className="scrim">
      <section className="modal glass pay-modal" role="dialog" aria-modal="true" data-testid="settle-dialog">
        <h2>تسديد دين {debt.party}</h2>
        <p className="num">الباقي: {money(remaining)}</p>
        <label className="search">
          <span>مبلغ التسديد</span>
          <input
            data-testid="settle-amount"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(digitsOnly(event.target.value))}
          />
        </label>
        {error ? <p className="banner bad">{error}</p> : null}
        <div className="row-actions">
          <button type="button" className="btn ghost" onClick={onClose}>تراجع</button>
          <button
            type="button"
            className="btn primary"
            data-testid="confirm-settle"
            onClick={() => {
              const result = ordersApi.settleDebt(debtId, amount)
              if (!result.ok) {
                setError(result.error)
                return
              }
              onDone(result.message)
            }}
          >
            تأكيد التسديد
          </button>
        </div>
      </section>
    </div>
  )
}

export function ExpensesSection({
  compose,
  onComposeDone,
  readOnly = false,
}: {
  compose: boolean
  onComposeDone: () => void
  readOnly?: boolean
}) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  useWindowScrollMemory('expenses')
  const [open, setOpen] = useState(compose)
  const [notice, setNotice] = useState<string | null>(null)
  const collected = officeProfit(state)
  const remaining = state.captains.reduce((sum, captain) => sum + captainBalance(state, captain.id), 0)
  const spent = state.expenses.reduce((sum, item) => sum + item.amount, 0)

  useEffect(() => {
    if (compose) setOpen(true)
  }, [compose])

  return (
    <section className="desk" data-testid="section-expenses" aria-label="المصروفات">
      {notice ? <p className="banner ok" role="status">{notice}</p> : null}
      {readOnly ? <p className="banner">المدير يطّلع على المصروفات. التسجيل من حساب المشرف.</p> : null}
      <div className="stats">
        <article className="stat glass">
          <p>مصروفات اليوم</p>
          <strong className="num">{money(spent).replace(' ل.س', '')}</strong>
          <small>ل.س داخل {state.settings.branch}</small>
        </article>
        <article className="stat glass">
          <p>بعد المصروف من المحصّل</p>
          <strong className="num">{money(collected - spent).replace(' ل.س', '')}</strong>
          <small>المحصّل {money(collected)} · الباقي على الكباتن {money(remaining)}</small>
        </article>
      </div>
      {readOnly ? null : (
      <div className="row-actions">
        <button type="button" className="btn primary" data-testid="compose-expense" onClick={() => setOpen(true)}>
          إضافة مصروف
        </button>
      </div>
      )}
      {!readOnly && open ? (
        <ExpenseForm
          onCancel={() => {
            setOpen(false)
            onComposeDone()
          }}
          onSubmit={(draft) => {
            const result = ordersApi.addExpense(draft)
            if (result.ok) {
              setOpen(false)
              onComposeDone()
              setNotice(result.message)
            }
            return result.ok ? '' : result.error
          }}
        />
      ) : null}
      <article className="panel glass">
        <ul>
          {state.expenses.map((item) => (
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

function ExpenseForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (draft: ExpenseDraft) => string
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<ExpenseDraft>({ category: 'وقود', place: '', amount: '', note: '' })
  const [error, setError] = useState('')

  return (
    <form
      className="composer glass panel"
      data-testid="expense-form"
      onSubmit={(event) => {
        event.preventDefault()
        setError(onSubmit(draft))
      }}
    >
      <header>
        <h2>إضافة مصروف</h2>
        <p>المصروف يُخصم من المحصّل في هذه الشاشة، وليس من حصة اليوم غير المحصّلة.</p>
      </header>
      <label>
        التصنيف
        <select
          data-testid="expense-category"
          value={draft.category}
          onChange={(event) => setDraft({ ...draft, category: event.target.value })}
        >
          <option>وقود</option>
          <option>اتصالات</option>
          <option>صيانة</option>
          <option>أخرى</option>
        </select>
      </label>
      <label>
        المكان
        <input data-testid="expense-place" value={draft.place} onChange={(event) => setDraft({ ...draft, place: event.target.value })} />
      </label>
      <label>
        المبلغ (ل.س)
        <input
          data-testid="expense-amount"
          inputMode="numeric"
          value={draft.amount}
          onChange={(event) => setDraft({ ...draft, amount: digitsOnly(event.target.value) })}
        />
      </label>
      <label>
        ملاحظة
        <input data-testid="expense-note" value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
      </label>
      {error ? <p className="banner bad">{error}</p> : null}
      <div className="row-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>تراجع</button>
        <button type="submit" className="btn primary" data-testid="save-expense">حفظ المصروف</button>
      </div>
    </form>
  )
}

export function ActivitySection({ readOnly = false }: { readOnly?: boolean }) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  useWindowScrollMemory('activity')
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  return (
    <section className="desk" data-testid="section-activity" aria-label="النشاطات">
      <p className="banner">{readOnly ? 'المدير يطّلع على النشاطات. التسجيل من حساب المشرف.' : 'شام كاش وتصريف الدولار تفاعلات تشغيلية. لا تُحتسب إيراداً ولا مصروفاً.'}</p>
      {notice ? <p className="banner ok" role="status">{notice}</p> : null}
      {readOnly ? null : (
      <div className="row-actions">
        <button type="button" className="btn primary" data-testid="compose-activity" onClick={() => setOpen(true)}>
          إضافة نشاط
        </button>
      </div>
      )}
      {!readOnly && open ? (
        <ActivityForm
          onCancel={() => setOpen(false)}
          onSubmit={(draft) => {
            const result = ordersApi.addActivity(draft)
            if (result.ok) {
              setOpen(false)
              setNotice(result.message)
            }
            return result.ok ? '' : result.error
          }}
        />
      ) : null}
      <div className="ledger-grid">
        {state.activity.map((item) => (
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

function ActivityForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (draft: ActivityDraft) => string
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<ActivityDraft>({ kind: 'شام كاش', party: '', place: '', detail: '' })
  const [error, setError] = useState('')

  return (
    <form
      className="composer glass panel"
      data-testid="activity-form"
      onSubmit={(event) => {
        event.preventDefault()
        setError(onSubmit(draft))
      }}
    >
      <header>
        <h2>إضافة نشاط</h2>
        <p>يُحفظ في السجل التشغيلي فقط.</p>
      </header>
      <label>
        النوع
        <select
          data-testid="activity-kind"
          value={draft.kind}
          onChange={(event) => setDraft({ ...draft, kind: event.target.value as ActivityKind })}
        >
          <option value="شام كاش">شام كاش</option>
          <option value="تصريف دولار">تصريف دولار</option>
        </select>
      </label>
      <label>
        الطرف
        <input data-testid="activity-party" value={draft.party} onChange={(event) => setDraft({ ...draft, party: event.target.value })} />
      </label>
      <label>
        المكان
        <input data-testid="activity-place" value={draft.place} onChange={(event) => setDraft({ ...draft, place: event.target.value })} />
      </label>
      <label>
        التفاصيل
        <input data-testid="activity-detail" value={draft.detail} onChange={(event) => setDraft({ ...draft, detail: event.target.value })} />
      </label>
      {error ? <p className="banner bad">{error}</p> : null}
      <div className="row-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>تراجع</button>
        <button type="submit" className="btn primary" data-testid="save-activity">حفظ النشاط</button>
      </div>
    </form>
  )
}

function ReportsSection({ onOpenOrders }: { onOpenOrders: (focus: NonNullable<OrdersFocus>) => void }) {
  const { state } = useOrders()
  useWindowScrollMemory('reports')
  const counts = (['waiting', 'assigned', 'completed', 'cancelled'] as OrderStatus[]).map((status) => ({
    status,
    count: currentCycleOrders(state).filter((order) => order.status === status).length,
  }))
  return (
    <section className="desk" data-testid="section-reports" aria-label="التقارير والجرد">
      <p className="banner">اليوم التشغيلي {operatingDayLabel()}، لـ {state.settings.branch}.</p>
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
                  data-testid={`report-place-${place}`}
                  onClick={() => onOpenOrders({ query: place })}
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
  const { company } = useCompany()
  useWindowScrollMemory('settings')
  const rows = [
    ['الشركة', company.name],
    ['المكتب', company.office],
    ['العملة', company.settings.currency === 'USD' ? 'دولار أمريكي' : 'ليرة سورية'],
    ['حصة المكتب', commissionPolicyLabel()],
    ['سعر صرف الدولار', `${company.settings.dollarRate} ل.س`],
    ['حد الدفتر', `${company.settings.bookLimit} ورقة لكل كابتن`],
    ['اليوم التشغيلي', operatingDayLabel()],
    ['الإغلاق اليومي', dailyClosePolicyLabel(company.settings.dailyClosePolicy)],
  ]
  return (
    <section className="desk" data-testid="section-settings" aria-label="الإعدادات">
      <p className="banner">إعدادات الشركة يعدّلها المدير. المشرف يطّلع عليها فقط.</p>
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

function digitsOnly(value: string) {
  return value.replace(/[^\d]/g, '')
}

function PayDialog({
  captainId,
  captainName,
  balance,
  onClose,
  onPaid,
}: {
  captainId: string
  captainName: string
  balance: number
  onClose: () => void
  onPaid: (message: string) => void
}) {
  const ordersApi = useOrders()
  const [amount, setAmount] = useState(String(balance))
  const [error, setError] = useState('')

  return (
    <div className="scrim">
      <section className="modal glass pay-modal" role="dialog" aria-modal="true" aria-labelledby="pay-title" data-testid="pay-dialog">
        <h2 id="pay-title">هل تريد تأكيد عملية الدفع للكابتن؟</h2>
        <p data-testid="pay-captain">{captainName}</p>
        <p className="num">المستحق الآن: {money(balance)}</p>
        {captainCarried(ordersApi.state, captainId) > 0 ? (
          <p className="fine">الدفع يسدّد دين الدورة السابقة أولاً: {money(captainCarried(ordersApi.state, captainId))}</p>
        ) : null}
        <label className="search">
          <span>مبلغ الدفعة</span>
          <input
            data-testid="pay-amount"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(digitsOnly(event.target.value))}
            autoComplete="off"
          />
        </label>
        {error ? <p className="banner bad" data-testid="pay-error">{error}</p> : null}
        <div className="row-actions">
          <button type="button" className="btn ghost" data-testid="pay-cancel" onClick={onClose}>
            تراجع
          </button>
          <button
            type="button"
            className="btn primary"
            data-testid="pay-confirm"
            onClick={() => {
              const result = ordersApi.payCaptain(captainId, Number(amount))
              if (!result.ok) {
                setError(result.error)
                return
              }
              onPaid(result.message)
            }}
          >
            موافق
          </button>
        </div>
      </section>
    </div>
  )
}

export function BookOpen({ captainId, empty, onOpen }: { captainId: string; empty: boolean; onOpen: () => void }) {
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

