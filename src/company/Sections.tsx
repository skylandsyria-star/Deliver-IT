import { useState } from 'react'
import { commissionPolicyLabel, damascusWeek, damascusYmd, money } from '../data'
import {
  captainBalance,
  consumedCount,
  currentCycleOrders,
  isFull,
  officeProfit,
  officeShare,
  sheetEntries,
} from '../orders/logic'
import { useOrders } from '../orders/store'
import type { OrdersFocus } from '../orders/OrdersPage'
import { remainingDays, subscriptionLabel } from './model'
import {
  currencyLabel,
  currentBookLimit,
  dailyClosePolicyLabel,
  inOperatingDay,
  operatingDayLabel,
  operatingDayYmd,
  type CommissionMode,
  type CurrencyCode,
  type DailyClosePolicy,
} from './policy'
import { useCompany } from './store'
import type { ManagerSectionId } from './nav'
import { DayInventorySection } from '../desk/Inventory'
import {
  ActivitySection,
  CaptainDayOrders,
  CollectionSection,
  CustomersSection,
  DebtsSection,
  ExpensesSection,
} from '../desk/Sections'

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
  if (section === 'captains') return <CaptainsSection />
  if (section === 'customers') return <CustomersSection onOpenOrders={onOpenOrders} />
  if (section === 'collection') {
    return <CollectionSection onOpenOrders={onOpenOrders} closeAccounts={false} onCloseAccountsDone={() => undefined} readOnly />
  }
  if (section === 'inventory') return <DayInventorySection now={now} canClose={false} />
  if (section === 'debts') {
    return <DebtsSection onOpenOrders={onOpenOrders} compose={false} onComposeDone={() => undefined} readOnly />
  }
  if (section === 'expenses') return <ExpensesSection compose={false} onComposeDone={() => undefined} readOnly />
  if (section === 'activity') return <ActivitySection readOnly />
  if (section === 'reports') return <ReportsSection now={now} onOpen={onOpen} />
  if (section === 'subscription') return <SubscriptionSection now={now} />
  return <SettingsSection />
}

function SupervisorsSection() {
  const companyApi = useCompany()
  const { company } = companyApi
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)

  function report(result: { ok: true; message: string } | { ok: false; error: string }) {
    setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
  }

  return (
    <section className="desk" data-testid="manager-supervisors" aria-label="المشرفون">
      <p className="banner">المدير يضيف المشرف ويوقفه ويحذفه. المشرف يشغّل الطلبات والتحصيل فقط.</p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}

      <form
        className="composer glass panel"
        data-testid="add-supervisor-form"
        onSubmit={(event) => {
          event.preventDefault()
          const result = companyApi.addSupervisor({ name, phone })
          report(result)
          if (result.ok) {
            setName('')
            setPhone('')
          }
        }}
      >
        <header>
          <h2>إضافة مشرف</h2>
          <p>حساب تشغيل لهذا المكتب.</p>
        </header>
        <label>
          اسم المشرف
          <input data-testid="supervisor-name" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          الهاتف
          <input data-testid="supervisor-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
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
              </span>
              <em className={item.active ? 'tag ok' : 'tag stop'}>{item.active ? 'نشط' : 'موقوف'}</em>
            </div>
            <div className="row-actions">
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

function CaptainsSection() {
  const ordersApi = useOrders()
  const { state } = ordersApi
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [ordersCaptainId, setOrdersCaptainId] = useState<string | null>(null)
  const ordersCaptain = state.captains.find((captain) => captain.id === ordersCaptainId) ?? null

  if (ordersCaptain) {
    return <CaptainDayOrders captainId={ordersCaptain.id} captainName={ordersCaptain.name} onBack={() => setOrdersCaptainId(null)} />
  }

  function report(result: { ok: true; message: string } | { ok: false; error: string }) {
    setNotice(result.ok ? { tone: 'ok', text: result.message } : { tone: 'bad', text: result.error })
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

      <div className="ledger-grid">
        {state.captains.map((captain) => {
          const used = consumedCount(state, captain)
          const entries = sheetEntries(state, captain)
          const limit = currentBookLimit()
          const ratio = Math.min(100, Math.round((used / limit) * 100))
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
              <div className="meter" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit}>
                <span style={{ width: `${ratio}%` }} />
              </div>
              <p className="book-count num">
                {used}/{limit}
                <small>متبقي {Math.max(0, limit - used)}</small>
              </p>
              <p className="fine">دين للمكتب: {money(captainBalance(state, captain.id))}</p>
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
                data-testid={`manager-captain-orders-${captain.id}`}
                onClick={() => setOrdersCaptainId(captain.id)}
              >
                طلباته
              </button>
              <div className="row-actions">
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
            </article>
          )
        })}
      </div>
    </section>
  )
}

type ReportPeriod = 'day' | 'week' | 'month'

function inReportPeriod(stamp: number, period: ReportPeriod, now: number) {
  if (period === 'day') return inOperatingDay(stamp, now)
  const today = operatingDayYmd(now)
  const day = damascusYmd(stamp)
  if (period === 'month') return day.startsWith(today.slice(0, 7))
  const week = damascusWeek(today)
  return day >= week.start && day <= week.end
}

function ReportsSection({ now, onOpen }: { now: number; onOpen: (section: ManagerSectionId) => void }) {
  const { state } = useOrders()
  const [period, setPeriod] = useState<ReportPeriod>('day')
  const todays = currentCycleOrders(state)
  const completed = state.orders.filter(
    (order) => order.status === 'completed' && order.closedAt != null && inReportPeriod(order.closedAt, period, now),
  )
  const fees = completed.reduce((sum, order) => sum + order.fee, 0)
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const collected = state.payments
    .filter((payment) => inReportPeriod(payment.at, period, now))
    .reduce((sum, payment) => sum + payment.amount, 0)
  const spent = state.expenses
    .filter((expense) => inReportPeriod(expense.at, period, now))
    .reduce((sum, expense) => sum + expense.amount, 0)
  const remaining = state.captains.reduce((sum, captain) => sum + captainBalance(state, captain.id), 0)
  const lastClose = state.closes?.[0]
  const periodLabel = period === 'day' ? 'اليوم' : period === 'week' ? 'الأسبوع' : 'الشهر'

  const rows = [
    ['طلبات الدورة الحالية', String(todays.length)],
    [`طلبات منتهية · ${periodLabel}`, String(completed.length)],
    [`أجور التوصيل · ${periodLabel}`, money(fees)],
    [`حصة المكتب · ${periodLabel}`, money(share)],
    [`المحصّل · ${periodLabel}`, money(collected)],
    ['باقي على الكباتن', money(remaining)],
    [`المصروفات · ${periodLabel}`, money(spent)],
    [`صافي المحصّل بعد المصروف · ${periodLabel}`, money(collected - spent)],
    ['إجمالي المحصّل المسجّل', money(officeProfit(state))],
    ['آخر إغلاق يومي', lastClose ? `${lastClose.operatingDay} · محصّل ${money(lastClose.totalPaid)} · مرحّل ${money(lastClose.totalRemaining)}` : 'لا إغلاق مسجّل بعد'],
  ]

  return (
    <section className="desk" data-testid="manager-reports" aria-label="تقارير الشركة">
      <p className="banner">تقارير هذا المكتب فقط. اليوم التشغيلي {operatingDayLabel()}.</p>
      <div className="report-periods" role="tablist" aria-label="فترة التقرير">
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
            data-testid={`manager-report-${id}`}
            onClick={() => setPeriod(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <article className="panel glass">
        <ul>
          {rows.map(([label, value]) => (
            <li key={label}>
              <b>{label}</b>
              <strong className="num">{value}</strong>
            </li>
          ))}
        </ul>
      </article>
      <article className="panel glass">
        <header>
          <h2>أرشيف الإغلاقات</h2>
          <button type="button" className="btn ghost" data-testid="manager-reports-inventory" onClick={() => onOpen('inventory')}>
            جرد الأيام
          </button>
        </header>
        {(state.closes ?? []).length === 0 ? (
          <p className="empty">لا يوجد يوم مغلق بعد.</p>
        ) : (
          <ul>
            {(state.closes ?? []).map((close) => (
              <li key={close.id}>
                <b>{close.operatingDay}</b>
                <span>
                  محصّل {money(close.totalPaid)} · مرحّل {money(close.totalRemaining)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  )
}

function SubscriptionSection({ now }: { now: number }) {
  const { company } = useCompany()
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
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)

  return (
    <section className="desk" data-testid="manager-settings" aria-label="إعدادات الشركة">
      <p className="banner">المدير يتحكم بإعدادات الشركة: الاسم، العملة، طريقة العمولة، سعر الصرف، حد الدفتر، اليوم التشغيلي، وسياسة الإغلاق اليومي.</p>
      {notice ? <p className={`banner ${notice.tone}`} role="status">{notice.text}</p> : null}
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
        </ul>
      </article>
    </section>
  )
}
