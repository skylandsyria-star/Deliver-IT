import type { ReactNode } from 'react'
import { BrandLogo } from '../ui/BrandLogo'

export function ShieldMark() {
  return (
    <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
      <path
        d="M24 4 41 10v13c0 10.6-7 18.3-17 21C14 41.3 7 33.6 7 23V10L24 4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="m17 24 5 5 9-10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="adm-stage">
      <div className="adm-glow adm-glow-a" aria-hidden="true" />
      <div className="adm-glow adm-glow-b" aria-hidden="true" />
      <div className="adm-grid" aria-hidden="true" />

      <main className="adm-card">
        <aside className="adm-brand">
          <div className="adm-brand-top">
            <BrandLogo className="adm-brand-logo" />
            <small>إدارة المنصة</small>
          </div>
          <div className="adm-brand-copy">
            <p className="adm-kicker">صلاحية المالك</p>
            <h2>تحكم كامل<br />من مكان واحد</h2>
            <p>من هذه اللوحة يُدار الاشتراكات، وتُراقَب الشركات، وتُتابَع حالة كل مكتب.</p>
          </div>
          <ul className="adm-features">
            <li>إنشاء الشركات وقواعد بياناتها</li>
            <li>متابعة الاشتراكات والمدفوعات</li>
            <li>تعليق الحسابات أو إيقافها أو حذفها</li>
          </ul>
          <small className="adm-brand-foot">DeliverIT Platform Console</small>
        </aside>

        <section className="adm-panel">{children}</section>
      </main>
    </div>
  )
}
