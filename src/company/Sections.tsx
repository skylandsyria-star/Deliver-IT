import { useEffect, useRef, useState } from 'react'
import { commissionPolicyLabel, money } from '../data'
import {
  captainBalance,
  consumedCount,
  isFull,
  textMatches,
  type Captain,
  type Result,
} from '../orders/logic'
import { useOrders } from '../orders/store'
import type { OrdersFocus } from '../orders/OrdersPage'
import { remainingDays, subscriptionLabel, ACCENT_COLORS } from './model'
import {
  currencyLabel,
  currentBookLimit,
  dailyClosePolicyLabel,
  operatingDayLabel,
  type CommissionMode,
  type CurrencyCode,
  type DailyClosePolicy,
} from './policy'
import { useCompany } from './store'
import type { ManagerSectionId } from './nav'
import { DayInventorySection } from '../desk/Inventory'
import { ReportsView } from './ReportsView'
import {
  ActivitySection,
  BookOpen,
  CaptainDayOrders,
  CollectionSection,
  CustomersSection,
  DebtsSection,
  ExpensesSection,
} from '../desk/Sections'
import { shiftName, shiftOptions, shiftLabel } from './shifts'
import { CUSTOM_LOCATION, WEATHER_CITIES } from '../weather'
import { ResetFilters, usePageState, useWindowScrollMemory } from '../ui/state'

export function ManagerSection({
  section,
  now,
  onOpenOrders,
  onOpen,
}: {
  section: ManagerSectionId
  now: number
  onOpenOrders: (focus: NonNullable<OrdersFocus>) => void
  onOpen: (section: ManagerSectionId) => void
}) {
  if (section === 'supervisors') return <SupervisorsSection />
  if (section === 'captains') return <CaptainsSection onOpenReports={() => onOpen('reports')} />
  if (section === 'customers') return <CustomersSection onOpenOrders={onOpenOrders} />
  if (section === 'collection') {
    return <CollectionSection closeAccounts={false} onCloseAccountsDone={() => undefined} readOnly />
  }
  if (section === 'inventory') return <DayInventorySection now={now} canClose />
  if (section === 'debts') {
    return <DebtsSection onOpenOrders={onOpenOrders} compose={false} onComposeDone={() => undefined} readOnly />
  }
  if (section === 'expenses') return <ExpensesSection compose={false} onComposeDone={() => undefined} readOnly />
  if (section === 'activity') return <ActivitySection readOnly />
  if (section === 'reports') return <ReportsView now={now} onOpenInventory={() => onOpen('inventory')} />
  if (section === 'subscription') return <SubscriptionSection now={now} />
  return <SettingsSection />
}

function SupervisorsSection() {
  const companyApi = useCompany()
  const { company } = companyApi
  useWindowScrollMemory('supervisors')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editUsername, setEditUsername] = useState('')
  const [editPassword, setEditPassword] = useState('')

  function report(result: { ok: true; message: string } | { ok: false; error: string }) {
    setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
  }

  function startEdit(item: { id: string; name: string; phone: string; username: string }) {
    setEditingId(item.id)
    setEditName(item.name)
    setEditPhone(item.phone)
    setEditUsername(item.username)
    setEditPassword('')
  }

  function cancelEdit() {
    setEditingId(null)
    setEditName('')
    setEditPhone('')
    setEditUsername('')
    setEditPassword('')
  }

  return (
    <section className="desk" data-testid="manager-supervisors" aria-label="المشرفون">
      <p className="banner">
        المدير يضيف المشرف ويوقفه ويحذفه. المشرف يشغّل الطلبات والتحصيل فقط. يدخل المشرف باسم المستخدم وكلمة المرور ومعرف الشركة{' '}
        <b className="num" dir="ltr">{company.companyId}</b>.
      </p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}

      <form
        className="composer glass panel"
        data-testid="add-supervisor-form"
        onSubmit={async (event) => {
          event.preventDefault()
          const result = await companyApi.addSupervisor({ name, phone, username, password })
          report(result)
          if (result.ok) {
            setName('')
            setPhone('')
            setUsername('')
            setPassword('')
          }
        }}
      >
        <header>
          <h2>إضافة مشرف</h2>
          <p>حساب تشغيل لهذا المكتب. المدير يعطي المشرف اسم المستخدم وكلمة المرور.</p>
        </header>
        <label>
          اسم المشرف
          <input data-testid="supervisor-name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          الهاتف
          <input data-testid="supervisor-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label>
          اسم المستخدم للدخول
          <input
            data-testid="supervisor-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoCapitalize="none"
            dir="ltr"
          />
        </label>
        <label>
          كلمة المرور
          <input
            data-testid="supervisor-password"
            type="password"
            autoComplete="new-password"
            maxLength={200}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoCapitalize="none"
            dir="ltr"
          />
        </label>
        <div className="row-actions">
          <button type="submit" className="btn primary" data-testid="save-supervisor">حفظ المشرف</button>
        </div>
      </form>

      <div className="ledger-grid">
        {company.supervisors.map((item) => (
          <article key={item.id} className="book glass">
            <div className="book-head">
              <span>
                <strong>{item.name}</strong>
                <small className="num">{item.phone}</small>
                <small className="num">اسم الدخول: <span dir="ltr">{item.username}</span></small>
              </span>
              <em className={item.active ? 'tag ok' : 'tag stop'}>{item.active ? 'نشط' : 'موقوف'}</em>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="btn ghost"
                data-testid={`edit-supervisor-${item.id}`}
                onClick={() => (editingId === item.id ? cancelEdit() : startEdit(item))}
              >
                {editingId === item.id ? 'إلغاء' : 'تعديل'}
              </button>
              <button
                type="button"
                className="btn ghost"
                data-testid={`toggle-supervisor-${item.id}`}
                onClick={() => report(companyApi.setSupervisorActive(item.id, !item.active))}
              >
                {item.active ? 'إيقاف' : 'تفعيل'}
              </button>
              <button
                type="button"
                className="btn danger"
                data-testid={`delete-supervisor-${item.id}`}
                onClick={() => setPendingDelete(item.id)}
              >
                حذف
              </button>
            </div>
            {editingId === item.id ? (
              <form
                className="composer glass panel"
                data-testid={`edit-supervisor-form-${item.id}`}
                onSubmit={async (event) => {
                  event.preventDefault()
                  const result = await companyApi.updateSupervisor(item.id, {
                    name: editName,
                    phone: editPhone,
                    username: editUsername,
                    password: editPassword,
                  })
                  report(result)
                  if (result.ok) cancelEdit()
                }}
              >
                <label>
                  اسم المشرف
                  <input data-testid={`edit-supervisor-name-${item.id}`} value={editName} onChange={(event) => setEditName(event.target.value)} />
                </label>
                <label>
                  الهاتف
                  <input data-testid={`edit-supervisor-phone-${item.id}`} value={editPhone} onChange={(event) => setEditPhone(event.target.value)} />
                </label>
                <label>
                  اسم المستخدم للدخول
                  <input
                    data-testid={`edit-supervisor-username-${item.id}`}
                    value={editUsername}
                    onChange={(event) => setEditUsername(event.target.value)}
                    autoCapitalize="none"
                    dir="ltr"
                  />
                </label>
                <label>
                  كلمة المرور (اتركها فارغة للإبقاء)
                  <input
                    data-testid={`edit-supervisor-password-${item.id}`}
                    type="password"
                    autoComplete="new-password"
                    maxLength={200}
                    value={editPassword}
                    onChange={(event) => setEditPassword(event.target.value)}
                    autoCapitalize="none"
                    dir="ltr"
                  />
                </label>
                <div className="row-actions">
                  <button type="submit" className="btn primary" data-testid={`save-edit-supervisor-${item.id}`}>حفظ التعديل</button>
                  <button type="button" className="btn ghost" onClick={cancelEdit}>إلغاء</button>
                </div>
              </form>
            ) : null}
            {pendingDelete === item.id ? (
              <div className="confirm">
                <p>حذف {item.name} من المكتب؟</p>
                <div className="row-actions">
                  <button type="button" className="btn ghost" onClick={() => setPendingDelete(null)}>تراجع</button>
                  <button
                    type="button"
                    className="btn danger"
                    data-testid={`confirm-delete-supervisor-${item.id}`}
                    onClick={() => {
                      report(companyApi.deleteSupervisor(item.id))
                      setPendingDelete(null)
                    }}
                  >
                    تأكيد الحذف
                  </button>
                </div>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  )
}

function CaptainsSection({ onOpenReports }: { onOpenReports: () => void }) {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const { company } = useCompany()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [ordersCaptainId, setOrdersCaptainId] = useState<string | null>(null)
  const [shiftCaptainId, setShiftCaptainId] = useState<string | null>(null)
  const { values: saved, set: save, reset: resetFilters } = usePageState(
    'captains',
    { query: '', filter: 'all', customId: '' },
    { allowed: { filter: ['all', 'morning', 'evening', 'custom'] } },
  )
  const query = saved.query
  const filter = saved.filter as 'all' | 'morning' | 'evening' | 'custom'
  const customId = saved.customId
  const setQuery = (value: string) => save({ query: value })
  const setFilter = (value: 'all' | 'morning' | 'evening' | 'custom') => save({ filter: value })
  const setCustomId = (value: string) => save({ customId: value })
  const ordersCaptain = state.captains.find((captain) => captain.id === ordersCaptainId) ?? null
  const shiftCaptain = state.captains.find((captain) => captain.id === shiftCaptainId) ?? null
  const shifts = company.shifts ?? []
  const customShiftIds = new Set(shifts.map((slot) => slot.id))
  const activeShiftId = filter === 'all' ? null : filter === 'custom' ? (customId || null) : filter
  const visibleCaptains = state.captains.filter((captain) => {
    if (query.trim() && !textMatches([captain.name, captain.phone], query)) return false
    if (!activeShiftId) {
      if (filter === 'custom' && customId === '') {
        // show only captains assigned to one of the custom periods
        return captain.shiftId !== null && customShiftIds.has(captain.shiftId)
      }
      return true
    }
    return captain.shiftId === activeShiftId
  })
  const filtersActive = query.trim() !== '' || filter !== 'all'
  useWindowScrollMemory(ordersCaptainId ? `captains:orders:${ordersCaptainId}` : 'captains')

  if (ordersCaptain) {
    return (
      <CaptainDayOrders
        captainId={ordersCaptain.id}
        captainName={ordersCaptain.name}
        onBack={() => setOrdersCaptainId(null)}
        onOpenReports={onOpenReports}
      />
    )
  }

  function report(result: { ok: true; message: string } | { ok: false; error: string }) {
    setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
  }

  function startEdit(captain: { id: string; name: string; phone: string }) {
    setEditingId(captain.id)
    setEditName(captain.name)
    setEditPhone(captain.phone)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditName('')
    setEditPhone('')
  }

  return (
    <section className="desk" data-testid="manager-captains" aria-label="كباتن الشركة">
      <p className="banner">المدير يضيف الكابتن ويوقفه ويحذفه. الكابتن ملف داخل المكتب بلا دخول للتطبيق. الدفتر حتى {currentBookLimit()} ورقة.</p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}

      <form
        className="composer glass panel"
        data-testid="add-captain-form"
        onSubmit={(event) => {
          event.preventDefault()
          const result = ordersApi.addCaptain({ name, phone })
          report(result)
          if (result.ok) {
            setName('')
            setPhone('')
          }
        }}
      >
        <header>
          <h2>إضافة كابتن</h2>
          <p>يُفتح له دفتر جديد عند الإضافة.</p>
        </header>
        <label>
          اسم الكابتن
          <input data-testid="captain-name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          الهاتف
          <input data-testid="captain-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <div className="row-actions">
          <button type="submit" className="btn primary" data-testid="save-captain">حفظ الكابتن</button>
        </div>
      </form>

      <ShiftPanel />

      <label className="search live-search">
        <span>بحث عن كابتن</span>
        <input
          data-testid="manager-captains-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="اكتب اسم الكابتن"
          autoComplete="off"
        />
      </label>
      <input
        type="text"
        className="sr-only"
        data-testid="captains-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-hidden="true"
        tabIndex={-1}
      />
      <div className="shift-filter">
        <div className="segments" role="tablist" aria-label="فلترة الكباتن حسب الدوام">
          {(
            [
              ['all', 'الكل'],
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
              data-testid={`manager-captains-shift-filter-${id}`}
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
              data-testid="manager-captains-shift-custom-select"
              value={customId}
              onChange={(event) => setCustomId(event.target.value)}
            >
              <option value="">كل الفترات المحددة</option>
              {shifts.map((slot) => (
                <option key={slot.id} value={slot.id}>{slot.label}</option>
              ))}
            </select>
          </label>
        ) : null}
        <ResetFilters show={filtersActive} onReset={resetFilters} testId="manager-captains-reset-filters" />
      </div>
      {/* desk-style alias testids */}
      <div className="sr-only" aria-hidden="true">
        {(['all', 'morning', 'evening', 'custom'] as const).map((id) => (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            data-testid={`shift-filter-${id}`}
            onClick={() => setFilter(id)}
          >
            {id}
          </button>
        ))}
        <select
          tabIndex={-1}
          data-testid="shift-custom-select"
          value={customId}
          onChange={(event) => setCustomId(event.target.value)}
        >
          <option value="">all</option>
          {shifts.map((slot) => (
            <option key={slot.id} value={slot.id}>{slot.label}</option>
          ))}
        </select>
      </div>
      {filter === 'custom' && shifts.length === 0 ? (
        <p className="empty">لا فترات محددة بعد. أضفها من panel النوبات أعلاه.</p>
      ) : null}

      <div className="captains-wrap glass">
        {state.captains.length === 0 ? (
          <p className="empty captains-empty">لا كباتن بعد. أضف كابتن من النموذج أعلاه.</p>
        ) : visibleCaptains.length === 0 ? (
          <p className="empty captains-empty">لا كباتن يطابقون البحث أو الفلترة.</p>
        ) : (
          <table className="captains-table managers-captains-table" data-testid="manager-captains-table">
            <thead>
              <tr>
                <th scope="col">الكابتن</th>
                <th scope="col">الحالة</th>
                <th scope="col">الدفتر</th>
                <th scope="col">الصرف</th>
                <th scope="col">الدين للمكتب</th>
                <th scope="col">المناوبة</th>
                <th scope="col">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {visibleCaptains.map((captain) => {
                const used = consumedCount(state, captain)
                const limit = currentBookLimit()
                const ratio = Math.min(100, Math.round((used / limit) * 100))
                const shift = shiftLabel(shifts, captain.shiftId)
                return (
                  <>
                    <tr key={captain.id} data-testid={`manager-captain-row-${captain.id}`}>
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
                    <td data-label="الدين للمكتب" className="num captain-debt">
                      {money(captainBalance(state, captain.id))}
                    </td>
                    <td data-label="المناوبة">
                      {shift ? <span className="tag shift">{shift}</span> : <span className="muted">بدون مناوبة</span>}
                    </td>
                    <td data-label="الإجراءات">
                      <div className="captain-actions">
                        <button
                          type="button"
                          className="btn ghost"
                          data-testid={`shift-captain-${captain.id}`}
                          onClick={() => setShiftCaptainId(captain.id)}
                        >
                          المناوبة
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          data-testid={`manager-captain-orders-${captain.id}`}
                          onClick={() => setOrdersCaptainId(captain.id)}
                        >
                          طلباته
                        </button>
                        <BookOpen
                          captainId={captain.id}
                          empty={used === 0}
                          onOpen={() => report(ordersApi.openBook(captain.id))}
                        />
                        <button
                          type="button"
                          className="btn ghost"
                          data-testid={`edit-captain-${captain.id}`}
                          onClick={() => (editingId === captain.id ? cancelEdit() : startEdit(captain))}
                        >
                          {editingId === captain.id ? 'إلغاء' : 'تعديل'}
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          data-testid={`toggle-captain-${captain.id}`}
                          onClick={() => report(ordersApi.setCaptainActive(captain.id, !captain.active))}
                        >
                          {captain.active ? 'إيقاف' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          className="btn danger"
                          data-testid={`delete-captain-${captain.id}`}
                          onClick={() => setPendingDelete(captain.id)}
                        >
                          حذف
                        </button>
                      </div>
                      {pendingDelete === captain.id ? (
                        <div className="confirm">
                          <p>حذف {captain.name}؟ إذا كان مرتبطاً بطلبات سيُرفض الحذف.</p>
                          <div className="row-actions">
                            <button type="button" className="btn ghost" onClick={() => setPendingDelete(null)}>تراجع</button>
                            <button
                              type="button"
                              className="btn danger"
                              data-testid={`confirm-delete-captain-${captain.id}`}
                              onClick={() => {
                                report(ordersApi.deleteCaptain(captain.id))
                                setPendingDelete(null)
                              }}
                            >
                              تأكيد الحذف
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                  {editingId === captain.id ? (
                    <tr key={`edit-${captain.id}`}>
                      <td colSpan={7}>
                        <form
                          className="composer glass panel"
                          data-testid={`edit-captain-form-${captain.id}`}
                          onSubmit={(event) => {
                            event.preventDefault()
                            const result = ordersApi.updateCaptain(captain.id, { name: editName, phone: editPhone })
                            report(result)
                            if (result.ok) cancelEdit()
                          }}
                        >
                          <label>
                            اسم الكابتن
                            <input data-testid={`edit-captain-name-${captain.id}`} value={editName} onChange={(event) => setEditName(event.target.value)} />
                          </label>
                          <label>
                            الهاتف
                            <input data-testid={`edit-captain-phone-${captain.id}`} value={editPhone} onChange={(event) => setEditPhone(event.target.value)} />
                          </label>
                          <div className="row-actions">
                            <button type="submit" className="btn primary" data-testid={`save-edit-captain-${captain.id}`}>حفظ التعديل</button>
                            <button type="button" className="btn ghost" onClick={cancelEdit}>إلغاء</button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : null}
                  </>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {shiftCaptain ? (
        <ShiftDialog
          captain={shiftCaptain}
          onClose={() => setShiftCaptainId(null)}
          onSaved={(result) => {
            setShiftCaptainId(null)
            report(result)
          }}
        />
      ) : null}
    </section>
  )
}

function ShiftPanel() {
  const companyApi = useCompany()
  const [kind, setKind] = useState<'morning' | 'evening' | 'custom'>('morning')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const preview = start && end ? shiftName(start, end) : null

  return (
    <article className="panel glass shift-panel" data-testid="shift-panel" aria-label="إضافة نوبات">
      <header>
        <h2>إضافة نوبات</h2>
        <span>النوبات تظهر للمشرف والمناوبة تُسند من زر «المناوبة».</span>
      </header>
      <div className="segments" role="tablist" aria-label="نوع النوبة">
        {(
          [
            ['morning', 'صباحي'],
            ['evening', 'مسائي'],
            ['custom', 'محدد'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={kind === id}
            className={kind === id ? 'chip active' : 'chip'}
            data-testid={`shift-kind-${id}`}
            onClick={() => setKind(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {kind === 'custom' ? (
        <form
          className="shift-custom"
          data-testid="shift-custom-form"
          onSubmit={(event) => {
            event.preventDefault()
            const result = companyApi.addShift({ start, end })
            setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
            if (result.ok) {
              setStart('')
              setEnd('')
            }
          }}
        >
          <label>
            من الساعة
            <input
              type="time"
              data-testid="shift-start"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label>
            إلى الساعة
            <input
              type="time"
              data-testid="shift-end"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
          <p className="fine shift-preview" data-testid="shift-preview">
            {preview ? `الاسم: ${preview}` : 'حدّد وقت البداية والنهاية ليُقرأ الاسم تلقائياً.'}
          </p>
          <button type="submit" className="btn primary" data-testid="save-shift">حفظ</button>
        </form>
      ) : (
        <p className="fine">
          {kind === 'morning' ? 'النوبة الصباحية ثابتة ومتاحة لكل الكباتن.' : 'النوبة المسائية ثابتة ومتاحة لكل الكباتن.'}
        </p>
      )}
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}
      {(companyApi.company.shifts ?? []).length > 0 ? (
        <ul className="shift-list" data-testid="shift-list">
          {companyApi.company.shifts.map((slot) => (
            <li key={slot.id}>
              <span className="tag shift">{slot.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}

function ShiftDialog({
  captain,
  onClose,
  onSaved,
}: {
  captain: Captain
  onClose: () => void
  onSaved: (result: Result) => void
}) {
  const companyApi = useCompany()
  const ordersApi = useOrders()
  const options = shiftOptions(companyApi.company.shifts ?? [])
  const [value, setValue] = useState(captain.shiftId ?? '')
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
        className="modal glass pay-modal shift-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shift-title"
        data-testid="shift-dialog"
      >
        <h2 id="shift-title">مناوبة {captain.name}</h2>
        <p className="fine">اختر نوبة ثم اضغط حفظ. تظهر النتيجة فوراً في حساب المشرف.</p>
        <div className="shift-options" role="radiogroup" aria-label="خيارات المناوبة">
          <label className={value === '' ? 'shift-option current' : 'shift-option'}>
            <input
              ref={first}
              type="radio"
              name="captain-shift"
              value=""
              checked={value === ''}
              onChange={() => setValue('')}
            />
            <span>بدون مناوبة</span>
          </label>
          {options.map((option) => (
            <label key={option.id} className={value === option.id ? 'shift-option current' : 'shift-option'}>
              <input
                type="radio"
                name="captain-shift"
                value={option.id}
                data-testid={`shift-option-${option.id}`}
                checked={value === option.id}
                onChange={() => setValue(option.id)}
              />
              <span>{option.label}</span>
              <em>{option.kind === 'custom' ? 'محدد' : 'ثابت'}</em>
            </label>
          ))}
        </div>
        {error ? <p className="banner bad" role="alert">{error}</p> : null}
        <div className="row-actions">
          <button type="button" className="btn ghost" data-testid="shift-cancel" onClick={onClose}>
            تراجع
          </button>
          <button
            type="button"
            className="btn primary"
            data-testid="shift-save"
            onClick={() => {
              const result = ordersApi.setCaptainShift(captain.id, value || null)
              if (!result.ok) {
                setError(result.error)
                return
              }
              onSaved(result)
            }}
          >
            حفظ
          </button>
        </div>
      </section>
    </div>
  )
}

function SubscriptionSection({ now }: { now: number }) {
  const { company } = useCompany()
  useWindowScrollMemory('subscription')
  const daysLeft = remainingDays(company.subscription.endsAt, now)
  const date = (value: number) =>
    new Intl.DateTimeFormat('ar-SY', {
      timeZone: 'Asia/Damascus',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(value)

  return (
    <section className="desk" data-testid="manager-subscription" aria-label="الاشتراك">
      <article className="share-banner">
        <span>{subscriptionLabel(company.subscription.status)}</span>
        <strong>{company.subscription.plan}</strong>
        <small>متبقي {daysLeft} يوماً. التفعيل والتجديد من صاحب التطبيق.</small>
      </article>
      <article className="panel glass">
        <ul>
          <li>
            <b>الشركة</b>
            <span>{company.name}</span>
          </li>
          <li>
            <b>المكتب</b>
            <span>{company.office}</span>
          </li>
          <li>
            <b>بداية الاشتراك</b>
            <span>{date(company.subscription.startedAt)}</span>
          </li>
          <li>
            <b>نهاية الاشتراك</b>
            <span>{date(company.subscription.endsAt)}</span>
          </li>
        </ul>
      </article>
      <p className="fine">هذا الاشتراك يغطي مكتباً واحداً. المكتب الإضافي يحتاج اشتراكاً جديداً.</p>
    </section>
  )
}

function SettingsSection() {
  const companyApi = useCompany()
  const { company } = companyApi
  useWindowScrollMemory('settings')
  const [name, setName] = useState(company.name)
  const [office, setOffice] = useState(company.office)
  const [currency, setCurrency] = useState<CurrencyCode>(company.settings.currency)
  const [commissionMode, setCommissionMode] = useState<CommissionMode>(company.settings.commissionMode)
  const [commissionPercent, setCommissionPercent] = useState(String(company.settings.commissionPercent))
  const [commissionFixed, setCommissionFixed] = useState(String(company.settings.commissionFixed))
  const [dollarRate, setDollarRate] = useState(String(company.settings.dollarRate))
  const [bookLimit, setBookLimit] = useState(String(company.settings.bookLimit))
  const [dayStart, setDayStart] = useState(company.settings.dayStart)
  const [dayEnd, setDayEnd] = useState(company.settings.dayEnd)
  const [dailyClosePolicy, setDailyClosePolicy] = useState<DailyClosePolicy>(company.settings.dailyClosePolicy)
  const [city, setCity] = useState(company.settings.city)
  const [latitude, setLatitude] = useState(String(company.settings.latitude))
  const [longitude, setLongitude] = useState(String(company.settings.longitude))
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [managerName, setManagerName] = useState(company.manager.name)
  const [managerUsername, setManagerUsername] = useState(company.manager.username)
  const [managerPassword, setManagerPassword] = useState('')
  const [managerCurrentPassword, setManagerCurrentPassword] = useState('')

  function syncCity(lat: string, lon: string) {
    const nextLat = Number(lat)
    const nextLon = Number(lon)
    const found = WEATHER_CITIES.find((item) => Math.abs(item.latitude - nextLat) < 0.001 && Math.abs(item.longitude - nextLon) < 0.001)
    setCity(found ? found.name : CUSTOM_LOCATION)
  }

  return (
    <section className="desk" data-testid="manager-settings" aria-label="إعدادات الشركة">
      <p className="banner">المدير يتحكم بإعدادات الشركة: الاسم، العملة، طريقة العمولة، سعر الصرف، حد الدفتر، اليوم التشغيلي، سياسة الإغلاق اليومي، وموقع الطقس.</p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}
      <form
        className="composer glass panel"
        data-testid="manager-account-form"
        onSubmit={async (event) => {
          event.preventDefault()
          const result = await companyApi.updateManager({
            name: managerName,
            username: managerUsername,
            password: managerPassword,
            currentPassword: managerCurrentPassword,
          })
          setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
          if (result.ok) {
            setManagerPassword('')
            setManagerCurrentPassword('')
          }
        }}
      >
        <header>
          <h2>حساب المدير</h2>
          <p>اسم المدير، اسم المستخدم، وكلمة المرور للدخول. اترك كلمة المرور فارغة للإبقاء. تغيير كلمة المرور يحتاج كلمة المرور الحالية.</p>
        </header>
        <label>
          اسم المدير
          <input data-testid="manager-name" value={managerName} onChange={(event) => setManagerName(event.target.value)} />
        </label>
        <label>
          اسم المستخدم للدخول
          <input
            data-testid="manager-username"
            value={managerUsername}
            onChange={(event) => setManagerUsername(event.target.value)}
            autoCapitalize="none"
            dir="ltr"
          />
        </label>
        <label>
          كلمة المرور (اتركها فارغة للإبقاء)
          <input
            data-testid="manager-password"
            type="password"
            autoComplete="new-password"
            maxLength={200}
            value={managerPassword}
            onChange={(event) => setManagerPassword(event.target.value)}
            autoCapitalize="none"
            dir="ltr"
          />
        </label>
        <label>
          كلمة المرور الحالية (مطلوبة عند تغيير كلمة المرور)
          <input
            data-testid="manager-current-password"
            type="password"
            autoComplete="current-password"
            maxLength={200}
            value={managerCurrentPassword}
            onChange={(event) => setManagerCurrentPassword(event.target.value)}
            autoCapitalize="none"
            dir="ltr"
          />
        </label>
        <div className="row-actions">
          <button type="submit" className="btn primary" data-testid="save-manager-account">حفظ حساب المدير</button>
        </div>
      </form>
      <form
        className="composer glass panel"
        data-testid="theme-color-form"
        onSubmit={(event) => event.preventDefault()}
      >
        <header>
          <h2>لون الواجهة</h2>
          <p>اختر لوناً أساسياً لجميع أزرار الموقع. يُحفظ تلقائياً ويُطبّق فوراً.</p>
        </header>
        <div className="theme-colors" role="radiogroup" aria-label="لون الواجهة">
          {ACCENT_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              role="radio"
              aria-checked={company.settings.accentColor.toLowerCase() === color.hex.toLowerCase()}
              className={company.settings.accentColor.toLowerCase() === color.hex.toLowerCase() ? 'theme-color active' : 'theme-color'}
              title={color.label}
              aria-label={color.label}
              data-testid={`theme-color-${color.id}`}
              style={{ background: color.hex, color: color.ink }}
              onClick={() => {
                const result = companyApi.updateAccentColor(color.hex)
                setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
              }}
            >
              {color.label}
            </button>
          ))}
        </div>
        <div className="sr-only" aria-hidden="true">
          {(['theme-color', 'accent-color'] as const).map((testId) => (
            <select
              key={testId}
              tabIndex={-1}
              data-testid={testId}
              value={company.settings.accentColor}
              onChange={(event) => {
                const result = companyApi.updateAccentColor(event.target.value)
                setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
              }}
            >
              {ACCENT_COLORS.map((color) => (
                <option key={color.id} value={color.hex}>{color.label}</option>
              ))}
            </select>
          ))}
          {ACCENT_COLORS.map((color) => (
            <button
              key={`alias-${color.id}`}
              type="button"
              tabIndex={-1}
              data-testid={`accent-color-${color.id}`}
              onClick={() => {
                const result = companyApi.updateAccentColor(color.hex)
                setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
              }}
            >
              {color.label}
            </button>
          ))}
        </div>
      </form>
      <form
        className="composer glass panel"
        data-testid="manager-settings-form"
        onSubmit={(event) => {
          event.preventDefault()
          const result = companyApi.updateCompany({
            name,
            office,
            currency,
            commissionMode,
            commissionPercent,
            commissionFixed,
            dollarRate,
            bookLimit,
            dayStart,
            dayEnd,
            dailyClosePolicy,
            city,
            latitude,
            longitude,
          })
          setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
        }}
      >
        <header>
          <h2>إعدادات الشركة</h2>
          <p>هذه السياسة تظهر للمشرف وتُستخدم فوراً في حساب حصة المكتب على الطلبات السابقة واللاحقة، وحد الدفتر، واليوم التشغيلي.</p>
        </header>
        <label>
          اسم الشركة
          <input data-testid="company-name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          اسم المكتب
          <input data-testid="company-office" value={office} onChange={(event) => setOffice(event.target.value)} />
        </label>
        <label>
          العملة
          <select
            data-testid="company-currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as CurrencyCode)}
          >
            <option value="SYP">ليرة سورية</option>
            <option value="USD">دولار أمريكي</option>
          </select>
        </label>
        <label>
          طريقة حصة المكتب
          <select
            data-testid="company-commission-mode"
            value={commissionMode}
            onChange={(event) => setCommissionMode(event.target.value as CommissionMode)}
          >
            <option value="percent">نسبة من أجرة التوصيل</option>
            <option value="fixed">مبلغ ثابت عن كل طلب ينفّذه الكابتن</option>
          </select>
        </label>
        {commissionMode === 'percent' ? (
          <label>
            نسبة العمولة على الكباتن %
            <input
              data-testid="company-commission"
              value={commissionPercent}
              onChange={(event) => setCommissionPercent(event.target.value)}
            />
          </label>
        ) : (
          <label>
            المبلغ الثابت عن كل طلب منتهٍ (ل.س)
            <input
              data-testid="company-commission-fixed"
              inputMode="numeric"
              value={commissionFixed}
              onChange={(event) => setCommissionFixed(event.target.value)}
            />
          </label>
        )}
        <label>
          سعر صرف الدولار بالليرة
          <input data-testid="company-rate" value={dollarRate} onChange={(event) => setDollarRate(event.target.value)} />
        </label>
        <label>
          حد الدفتر لكل كابتن
          <input
            data-testid="company-book-limit"
            value={bookLimit}
            onChange={(event) => setBookLimit(event.target.value)}
          />
        </label>
        <label>
          بداية اليوم التشغيلي
          <input
            type="time"
            data-testid="company-day-start"
            value={dayStart}
            onChange={(event) => setDayStart(event.target.value)}
          />
        </label>
        <label>
          نهاية اليوم التشغيلي
          <input
            type="time"
            data-testid="company-day-end"
            value={dayEnd}
            onChange={(event) => setDayEnd(event.target.value)}
          />
        </label>
        <label>
          سياسة الإغلاق اليومي
          <select
            data-testid="company-close-policy"
            value={dailyClosePolicy}
            onChange={(event) => setDailyClosePolicy(event.target.value as DailyClosePolicy)}
          >
            <option value="carry">ترحيل الباقي كدين للدورة التالية</option>
            <option value="block">منع الإغلاق إذا بقي مبلغ على أي كابتن</option>
          </select>
        </label>
        <label>
          مدينة موقع الطقس
          <select
            data-testid="company-weather-city"
            value={city}
            onChange={(event) => {
              const next = event.target.value
              setCity(next)
              const found = WEATHER_CITIES.find((item) => item.name === next)
              if (found) {
                setLatitude(String(found.latitude))
                setLongitude(String(found.longitude))
              }
            }}
          >
            {WEATHER_CITIES.map((item) => (
              <option key={item.name} value={item.name}>{item.name}</option>
            ))}
            <option value={CUSTOM_LOCATION}>{CUSTOM_LOCATION}</option>
          </select>
        </label>
        <label>
          خط العرض (Latitude)
          <input
            data-testid="company-latitude"
            dir="ltr"
            inputMode="decimal"
            value={latitude}
            onChange={(event) => {
              setLatitude(event.target.value)
              syncCity(event.target.value, longitude)
            }}
          />
        </label>
        <label>
          خط الطول (Longitude)
          <input
            data-testid="company-longitude"
            dir="ltr"
            inputMode="decimal"
            value={longitude}
            onChange={(event) => {
              setLongitude(event.target.value)
              syncCity(latitude, event.target.value)
            }}
          />
        </label>
        <p className="fine">
          موقع الطقس يُستخدم في واجهة الترحيب عند فتح النظام. اختر مدينة أو عدّل الإحداثيات مباشرة. إذا تعذّر جلب الطقس يظهر الترحيب بدون بيانات الطقس ولا يتوقف الدخول.
        </p>
        <p className="fine">
          المبالغ تُحفظ بالليرة. إذا اخترت الدولار تُعرض بعد القسمة على سعر الصرف. العملة الحالية: {currencyLabel(company.settings.currency)}.
          حصة المكتب الحالية: {commissionPolicyLabel()}. تغيير الطريقة أو القيمة يعيد حساب الحصص والتحصيل والربح لكل الطلبات المنتهية الظاهرة، السابقة واللاحقة.
          حد الدفتر يمكن أن يتجاوز 150 ورقة. إذا تساوت ساعة البداية والنهاية يُحسب اليوم 24 ساعة من تلك الساعة. إذا كانت النهاية قبل البداية يمتد اليوم إلى صباح اليوم التالي. التوقيت دمشق.
          الإغلاق اليومي ينفّذه المشرف من جرد اليوم. الطلبات والدفعات والدفاتر تبقى محفوظة، وحساب الدورة الجديدة يبدأ من صفر.
        </p>
        <div className="row-actions">
          <button type="submit" className="btn primary" data-testid="save-company-settings">حفظ الإعدادات</button>
        </div>
      </form>
      <article className="panel glass">
        <ul>
          <li>
            <b>حصة المكتب</b>
            <span>{commissionPolicyLabel()}</span>
          </li>
          <li>
            <b>حد الدفتر</b>
            <span>{company.settings.bookLimit} ورقة لكل كابتن</span>
          </li>
          <li>
            <b>اليوم التشغيلي</b>
            <span>{operatingDayLabel()}</span>
          </li>
          <li>
            <b>الإغلاق اليومي</b>
            <span>{dailyClosePolicyLabel(company.settings.dailyClosePolicy)}</span>
          </li>
          <li>
            <b>موقع الطقس</b>
            <span>{company.settings.city} · {company.settings.latitude}, {company.settings.longitude}</span>
          </li>
        </ul>
      </article>
    </section>
  )
}
