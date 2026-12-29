import { useEffect, useRef, useState } from 'react'
import { formatYmd, isYmd, pad2, todayYmd } from './companies'

const WEEKDAYS = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة']
const MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول',
]

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  testId?: string
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 10h18M8 3v4M16 3v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function DateField({ label, value, onChange, error, testId }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const today = todayYmd()
  const base = isYmd(value) ? value : today
  const [viewYear, setViewYear] = useState(() => Number(base.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(() => Number(base.slice(5, 7)))

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  function toggle() {
    if (!open) {
      const current = isYmd(value) ? value : today
      setViewYear(Number(current.slice(0, 4)))
      setViewMonth(Number(current.slice(5, 7)))
    }
    setOpen(!open)
  }

  function stepMonth(delta: number) {
    const next = viewMonth + delta
    if (next < 1) {
      setViewMonth(12)
      setViewYear(viewYear - 1)
    } else if (next > 12) {
      setViewMonth(1)
      setViewYear(viewYear + 1)
    } else {
      setViewMonth(next)
    }
  }

  function pick(ymd: string) {
    onChange(ymd)
    setOpen(false)
  }

  const currentYear = Number(today.slice(0, 4))
  const years = Array.from(new Set([...Array.from({ length: 9 }, (_, index) => currentYear - 2 + index), viewYear])).sort(
    (a, b) => a - b,
  )
  const first = new Date(viewYear, viewMonth - 1, 1)
  const leading = (first.getDay() + 1) % 7
  const total = new Date(viewYear, viewMonth, 0).getDate()
  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: total }, (_, index) => index + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const selected = isYmd(value) ? value : ''

  return (
    <div className="adm-datefield" ref={wrapRef} onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <span className="adm-field-label">{label}</span>
      <div className="adm-date-control">
        <button
          type="button"
          className={open ? 'adm-date-trigger open' : 'adm-date-trigger'}
          data-testid={testId}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label}: ${formatYmd(value)}`}
          onClick={toggle}
        >
          <span className={isYmd(value) ? 'adm-date-value' : 'adm-date-value empty'} dir="ltr">
            {isYmd(value) ? formatYmd(value) : 'اختر التاريخ'}
          </span>
          <CalendarIcon />
        </button>
      </div>

      {open ? (
        <div className="adm-calendar" role="dialog" aria-label={`رزنامة ${label}`} data-testid={testId ? `${testId}-calendar` : undefined}>
          <div className="adm-cal-head">
            <button type="button" className="adm-cal-nav" data-testid={testId ? `${testId}-prev` : undefined} aria-label="الشهر السابق" onClick={() => stepMonth(-1)}>
              ›
            </button>
            <div className="adm-cal-selects">
              <select
                aria-label="الشهر"
                data-testid={testId ? `${testId}-month` : undefined}
                value={viewMonth}
                onChange={(event) => setViewMonth(Number(event.target.value))}
              >
                {MONTHS.map((month, index) => (
                  <option key={month} value={index + 1}>
                    {month}
                  </option>
                ))}
              </select>
              <select
                aria-label="السنة"
                data-testid={testId ? `${testId}-year` : undefined}
                value={viewYear}
                onChange={(event) => setViewYear(Number(event.target.value))}
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="adm-cal-nav" data-testid={testId ? `${testId}-next` : undefined} aria-label="الشهر التالي" onClick={() => stepMonth(1)}>
              ‹
            </button>
          </div>

          <div className="adm-cal-week">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="adm-cal-days">
            {cells.map((day, index) => {
              if (day === null) return <span key={`blank-${index}`} className="adm-cal-blank" aria-hidden="true" />
              const ymd = `${viewYear}-${pad2(viewMonth)}-${pad2(day)}`
              return (
                <button
                  key={ymd}
                  type="button"
                  className={`adm-cal-day${ymd === selected ? ' selected' : ''}${ymd === today ? ' today' : ''}`}
                  data-testid={testId ? `${testId}-day-${day}` : undefined}
                  aria-pressed={ymd === selected}
                  onClick={() => pick(ymd)}
                >
                  {day}
                </button>
              )
            })}
          </div>

          <div className="adm-cal-foot">
            <button type="button" className="adm-cal-today" data-testid={testId ? `${testId}-today` : undefined} onClick={() => pick(today)}>
              اليوم
            </button>
            <span>{value && isYmd(value) ? `المختار: ${formatYmd(value)}` : 'لم يُختر تاريخ'}</span>
          </div>
        </div>
      ) : null}

      {error ? <p className="adm-field-error" role="alert">{error}</p> : null}
    </div>
  )
}
