import { commissionPolicyLabel, money } from '../data'
import { captainBalance, currentCycleOrders, elapsedSeconds, isFull, officeProfit, officeShare, ordersByStatus } from '../orders/logic'
import { useOrders } from '../orders/store'
import type { OrdersFocus } from '../orders/OrdersPage'
import { remainingDays, subscriptionLabel } from './model'
import { useCompany } from './store'
import type { ManagerSectionId } from './nav'

export function ManagerDashboard({
  now,
  onOpen,
  onOpenOrders,
}: {
  now: number
  onOpen: (section: ManagerSectionId) => void
  onOpenOrders: (focus: NonNullable<OrdersFocus>) => void
}) {
  const { company } = useCompany()
  const { state } = useOrders()
  const todays = currentCycleOrders(state)
  const waiting = ordersByStatus(state, 'waiting')
  const assigned = todays.filter((order) => order.status === 'assigned')
  const completed = todays.filter((order) => order.status === 'completed' && order.closedAt != null)
  const share = completed.reduce((sum, order) => sum + officeShare(order.fee), 0)
  const remaining = state.captains.reduce((sum, captain) => sum + captainBalance(state, captain.id), 0)
  const collected = officeProfit(state)
  const spent = state.expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const activeCaptains = state.captains.filter((captain) => captain.active)
  const stoppedCaptains = state.captains.filter((captain) => !captain.active)
  const fullBooks = state.captains.filter((captain) => captain.active && isFull(state, captain))
  const activeSupervisors = company.supervisors.filter((item) => item.active)
  const daysLeft = remainingDays(company.subscription.endsAt, now)
  const late = waiting.filter((order) => elapsedSeconds(order, now) > 15 * 60)
  const preview = waiting.slice(0, 4)

  const stats = [
    {
      id: 'subscription',
      label: 'الاشتراك',
      value: subscriptionLabel(company.subscription.status),
      detail: `${company.subscription.plan} · متبقي ${daysLeft} يوماً`,
      go: () => onOpen('subscription'),
    },
    {
      id: 'supervisors',
      label: 'المشرفون',
      value: String(activeSupervisors.length),
      detail: `${company.supervisors.length} حساب على هذا المكتب`,
      go: () => onOpen('supervisors'),
    },
    {
      id: 'captains',
      label: 'الكباتن',
      value: String(activeCaptains.length),
      detail: stoppedCaptains.length ? `${stoppedCaptains.length} موقوف` : 'كل الكباتن نشطون',
      go: () => onOpen('captains'),
    },
    {
      id: 'orders',
      label: 'طلبات اليوم',
      value: String(todays.length),
      detail: `${waiting.length} انتظار · ${assigned.length} انطلاق · ${completed.length} منتهية`,
      go: () => onOpenOrders({ tab: 'waiting' }),
    },
    {
      id: 'late',
      label: 'طلبات متأخرة',
      value: String(late.length),
      detail: late.length ? 'تجاوزت 15 دقيقة في الانتظار' : 'لا طلب متأخر الآن',
      go: () => onOpenOrders({ tab: 'waiting' }),
    },
    {
      id: 'share',
      label: 'حصة المكتب اليوم',
      value: money(share).replace(' ل.س', ''),
      detail: commissionPolicyLabel(),
      go: () => onOpen('reports'),
    },
    {
      id: 'collected',
      label: 'المحصّل',
      value: money(collected).replace(' ل.س', ''),
      detail: 'ل.س من دفعات الكباتن',
      go: () => onOpen('collection'),
    },
    {
      id: 'due',
      label: 'باقي على الكباتن',
      value: money(remaining).replace(' ل.س', ''),
      detail: remaining === 0 ? 'لا ذمم مفتوحة' : 'حصة لم تُحصَّل بعد',
      go: () => onOpen('inventory'),
    },
    {
      id: 'expenses',
      label: 'المصروفات',
      value: money(spent).replace(' ل.س', ''),
      detail: `صافي المحصّل ${money(collected - spent)}`,
      go: () => onOpen('expenses'),
    },
  ]

  const alerts = [
    {
      title: 'اشتراك المكتب',
      body:
        company.subscription.status === 'active'
          ? `الاشتراك نشط حتى ${new Intl.DateTimeFormat('ar-SY', { timeZone: 'Asia/Damascus', day: 'numeric', month: 'long', year: 'numeric' }).format(company.subscription.endsAt)}.`
          : 'الاشتراك غير نشط. التجديد يتم من صاحب التطبيق.',
      go: () => onOpen('subscription'),
    },
    ...fullBooks.map((captain) => ({
      title: 'دفتر ممتلئ',
      body: `${captain.name} وصل حد الدفتر في هذا المكتب.`,
      go: () => onOpen('captains'),
    })),
    ...late.map((order) => ({
      title: 'طلب متأخر',
      body: `الطلب #${order.number} تجاوز 15 دقيقة وما زال بالانتظار.`,
      go: () => onOpenOrders({ orderNumber: order.number, tab: 'waiting' }),
    })),
    ...(remaining > 0
      ? [
          {
            title: 'تحصيل معلّق',
            body: `باقي على الكباتن ${money(remaining)}. التحصيل اليومي يتم من مكتب المشرف.`,
            go: () => onOpen('inventory'),
          },
        ]
      : []),
  ]

  return (
    <section className="desk" data-testid="manager-dashboard" aria-label="لوحة الشركة">
      <p className="banner mid">
        هذا الحساب لمكتب واحد فقط. لا يمكن فتح مكتب آخر إلا باشتراك جديد من صاحب التطبيق.
      </p>

      <section className="shortcuts" aria-label="تحكم المدير">
        <button type="button" className="chip action" data-testid="manager-add-supervisor" onClick={() => onOpen('supervisors')}>
          إضافة مشرف
        </button>
        <button type="button" className="chip action" data-testid="manager-add-captain" onClick={() => onOpen('captains')}>
          إضافة كابتن
        </button>
        <button type="button" className="chip action" data-testid="manager-open-settings" onClick={() => onOpen('settings')}>
          إعدادات الشركة
        </button>
        <button type="button" className="chip action" data-testid="manager-open-inventory" onClick={() => onOpen('inventory')}>
          جرد الأيام
        </button>
        <button type="button" className="chip action" data-testid="manager-open-orders" onClick={() => onOpenOrders({ tab: 'waiting' })}>
          الطلبات
        </button>
      </section>

      <section className="stats manager-stats" aria-label="مؤشرات الشركة">
        {stats.map((stat) => (
          <button key={stat.id} type="button" className="stat glass" data-testid={`manager-stat-${stat.id}`} onClick={stat.go}>
            <p>{stat.label}</p>
            <strong className={stat.id === 'subscription' ? '' : 'num'}>{stat.value}</strong>
            <small>{stat.detail}</small>
          </button>
        ))}
      </section>

      <section className="split">
        <article className="panel glass">
          <header>
            <h2>قائمة الانتظار</h2>
            <button type="button" className="btn ghost" onClick={() => onOpenOrders({ tab: 'waiting' })}>
              كل الطلبات
            </button>
          </header>
          {preview.length === 0 ? (
            <p className="empty">لا طلبات في الانتظار.</p>
          ) : (
            <ul>
              {preview.map((order) => (
                <li key={order.number}>
                  <button
                    type="button"
                    className="row-link"
                    data-testid={`manager-wait-${order.number}`}
                    onClick={() => onOpenOrders({ orderNumber: order.number, tab: 'waiting' })}
                  >
                    <span>
                      <b className="num">#{order.number}</b>
                      <small>
                        من {order.pickup} إلى {order.dropoff}
                      </small>
                    </span>
                    <strong className="num">{money(order.fee)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="panel glass">
          <header>
            <h2>المشرفون</h2>
            <button type="button" className="btn ghost" onClick={() => onOpen('supervisors')}>
              إدارة المشرفين
            </button>
          </header>
          <ul>
            {company.supervisors.map((item) => (
              <li key={item.id}>
                <button type="button" className="row-link" onClick={() => onOpen('supervisors')}>
                  <span>
                    <b>{item.name}</b>
                    <small className="num">{item.phone}</small>
                  </span>
                  <em className={item.active ? 'tag ok' : 'tag stop'}>{item.active ? 'نشط' : 'موقوف'}</em>
                </button>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <article className="panel glass alerts">
        <header>
          <h2>تنبيهات الشركة</h2>
        </header>
        <ul>
          {alerts.map((alert) => (
            <li key={alert.body}>
              <button type="button" className="row-link" onClick={alert.go}>
                <span>
                  <strong>{alert.title}</strong>
                  <p>{alert.body}</p>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </article>
    </section>
  )
}
