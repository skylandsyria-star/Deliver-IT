import { useMemo, useState } from 'react'
import { InventoryArchiveCard } from '../desk/Inventory'
import { useOrders } from '../orders/store'
import { ResetFilters, useWindowScrollMemory } from '../ui/state'
import { textMatches } from '../orders/logic'
import { operatingDayYmd } from './policy'
import { REPORT_KINDS, buildReport, reportPeriodFor, type ReportKind } from './reports'
import { useCompany } from './store'
import { BrandLogo } from '../ui/BrandLogo'

function issuedLabel(now: number) {
  const day = new Intl.DateTimeFormat('ar-SY', {
    timeZone: 'Asia/Damascus',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now)
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Damascus',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now)
  return `${day} · ${clock}`
}

export function ReportsView({
  now,
  onOpenInventory,
  testId = 'manager-reports',
}: {
  now: number
  onOpenInventory?: () => void
  testId?: string
}) {
  const { state } = useOrders()
  const { company, role } = useCompany()
  const today = operatingDayYmd(now)
  const [kind, setKind] = useState<ReportKind>('daily')
  // المشرف يشوف فقط تقارير الجرد: يومي، شهري، سنوي. لا أرباح ولا مصروفات ولا أفضل عملاء.
  const kinds = useMemo(
    () =>
      role === 'supervisor'
        ? REPORT_KINDS.filter((item) => item.id === 'daily' || item.id === 'monthly' || item.id === 'yearly')
        : REPORT_KINDS,
    [role],
  )
  const activeKind: ReportKind = kinds.some((item) => item.id === kind) ? kind : 'daily'
  const [day, setDay] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const [query, setQuery] = useState('')
  useWindowScrollMemory('reports')

  const period = reportPeriodFor(activeKind, today, day, month, year)
  const report = useMemo(() => buildReport(state, activeKind, period, now), [state, activeKind, period, now])
  const currentYear = Number(today.slice(0, 4))
  const years = [0, 1, 2, 3, 4].map((offset) => String(currentYear - offset))
  const issued = issuedLabel(now)

  return (
    <section className="desk report-page" data-testid={testId} aria-label="تقارير الشركة">
      <div className="no-print report-controls">
        <p className="banner">تقارير هذا المكتب فقط. اليوم التشغيلي {today}. اختر التقرير ثم صدّره PDF منسقاً.</p>
        <div className="report-tabs" role="tablist" aria-label="نوع التقرير">
          {kinds.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeKind === item.id}
              className={activeKind === item.id ? 'chip active' : 'chip'}
              data-testid={`report-kind-${item.id}`}
              onClick={() => setKind(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="report-toolbar">
          {activeKind === 'daily' ? (
            <label className="report-filter">
              يوم الجرد
              <input
                type="date"
                value={day}
                max={today}
                data-testid="report-day"
                onChange={(event) => setDay(event.target.value || today)}
              />
            </label>
          ) : activeKind === 'yearly' ? (
            <label className="report-filter">
              السنة
              <select value={year} data-testid="report-year" onChange={(event) => setYear(event.target.value)}>
                {years.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="report-filter">
              الشهر
              <input
                type="month"
                value={month}
                data-testid="report-month"
                onChange={(event) => setMonth(event.target.value || today.slice(0, 7))}
              />
            </label>
          )}
          <button type="button" className="btn primary" data-testid="report-export" onClick={() => window.print()}>
            تصدير PDF
          </button>
        </div>
        <div className="report-search-row">
          <label className="search report-search">
            <span>بحث في التقرير</span>
            <input
              data-testid="report-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث في صفوف التقرير"
              autoComplete="off"
            />
          </label>
          <input
            type="text"
            className="sr-only"
            data-testid="reports-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-hidden="true"
            tabIndex={-1}
          />
          <ResetFilters show={query.trim() !== ''} onReset={() => setQuery('')} testId="report-reset-filters" />
        </div>
      </div>

      <article className="report-sheet glass" data-testid="report-sheet" dir="rtl">
        <header className="report-head">
          <div className="report-brand">
            <BrandLogo className="report-logo" />
            <div>
              <p className="report-eyebrow">DeliverIT · {company.name}</p>
              <h2>{report.title}</h2>
              <p className="report-meta">{report.periodLabel}</p>
              <p className="report-meta">
                المكتب: {company.office} · معرّف الشركة: {company.companyId}
              </p>
            </div>
          </div>
          <div className="report-stamp">
            <span>تاريخ الإصدار</span>
            <strong>{issued}</strong>
          </div>
        </header>

        <ul className="report-summary">
          {report.summary.map((item) => (
            <li key={item.label}>
              <b>{item.label}</b>
              <strong className="num">{item.value}</strong>
            </li>
          ))}
        </ul>

        {report.sections.map((section) => {
          const visibleRows = query.trim() ? section.rows.filter((row) => textMatches(row, query)) : section.rows
          return (
          <section className="report-block" key={section.title}>
            <header>
              <h3>{section.title}</h3>
              {section.note ? <span>{section.note}</span> : null}
            </header>
            {visibleRows.length === 0 ? (
              <p className="empty">{query.trim() ? 'لا نتائج للبحث.' : (section.empty ?? 'لا بيانات في هذه الفترة.')}</p>
            ) : section.columns ? (
              <div className="orders-table-wrap">
                <table className="orders-table report-table">
                  <thead>
                    <tr>
                      {section.columns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className={cellIndex > 0 && /^\d/.test(cell) ? 'num' : undefined}>
                            {cell || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {section.totals ? (
                    <tfoot>
                      <tr>
                        {section.totals.map((cell, cellIndex) => (
                          <td key={cellIndex}>{cell}</td>
                        ))}
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
            ) : (
              <ul className="report-rows">
                {visibleRows.map((row, rowIndex) => (
                  <li key={rowIndex}>
                    <b>{row[0]}</b>
                    <strong className="num">{row.slice(1).filter(Boolean).join(' · ')}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
        })}

        <footer className="report-foot">
          <span>صدر هذا التقرير من DeliverIT — {company.name}</span>
          <span>المبالغ بعملة المكتب · الأوقات بتوقيت دمشق</span>
        </footer>
      </article>

      <div className="no-print report-extra">
        {onOpenInventory ? (
          <div className="row-actions">
            <button type="button" className="btn ghost" data-testid="manager-reports-inventory" onClick={onOpenInventory}>
              جرد الأيام
            </button>
          </div>
        ) : null}
        <InventoryArchiveCard state={state} testId={testId === 'manager-reports' ? 'manager-reports-archive' : 'reports-archive'} />
      </div>
    </section>
  )
}
