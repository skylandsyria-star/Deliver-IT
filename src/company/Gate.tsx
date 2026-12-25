import { Icon } from '../icons'
import { useCompany } from './store'
import { ThemeSwitcher } from '../theme'

export function Gate() {
  const { company, enter } = useCompany()

  return (
    <div className="stage">
      <div className="bike" aria-hidden="true">
        <img src="/motorbike.png" alt="" />
        <div className="bike-glow" />
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="wash" />
      </div>

      <div className="gate">
        <section className="gate-card glass">
          <div className="gate-theme">
            <ThemeSwitcher />
          </div>
          <p className="pill">
            <i />
            DeliverIT · دخول تجريبي
          </p>
          <h1>اختر الحساب</h1>
          <p className="lead">{company.name} · {company.office}</p>
          <p>
            كل اشتراك يخص شركة واحدة ومكتباً واحداً. مدير الشركة يدير الحساب، والمشرف يشغّل المكتب.
          </p>

          <div className="gate-roles">
            <button type="button" className="gate-role glass-soft" data-testid="enter-manager" onClick={() => enter('manager')}>
              <span className="mark" aria-hidden="true">
                <Icon name="reports" />
              </span>
              <strong>مدير الشركة</strong>
              <small>صاحب الاشتراك. يتابع الشركة والمشرفين والكباتن والتقارير.</small>
            </button>
            <button type="button" className="gate-role glass-soft" data-testid="enter-supervisor" onClick={() => enter('supervisor')}>
              <span className="mark" aria-hidden="true">
                <Icon name="orders" />
              </span>
              <strong>المشرف</strong>
              <small>موظف المكتب. يسجّل الطلبات ويسند الكباتن ويحصّل حصة المكتب.</small>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
