import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type ThemeChoice = 'auto' | 'dark' | 'light'
export type ResolvedTheme = 'dark' | 'light'

const THEME_KEY = 'deliverit.theme.v1'

type ThemeApi = {
  choice: ThemeChoice
  resolved: ResolvedTheme
  setChoice: (choice: ThemeChoice) => void
}

const ThemeContext = createContext<ThemeApi | null>(null)

function readChoice(): ThemeChoice {
  try {
    const raw = localStorage.getItem(THEME_KEY)
    return raw === 'dark' || raw === 'light' || raw === 'auto' ? raw : 'auto'
  } catch {
    return 'auto'
  }
}

function systemTheme(): ResolvedTheme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'dark'
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(readChoice)
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme)
  const resolved: ResolvedTheme = choice === 'auto' ? system : choice

  useEffect(() => {
    let query: MediaQueryList
    try {
      query = window.matchMedia('(prefers-color-scheme: dark)')
    } catch {
      return
    }
    const onChange = (event: MediaQueryListEvent) => setSystem(event.matches ? 'dark' : 'light')
    setSystem(query.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.style.colorScheme = resolved
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#070b12' : '#e8eef7')
    try {
      localStorage.setItem(THEME_KEY, choice)
    } catch {
      // التخزين غير متاح. نكمل بالسمة في الذاكرة.
    }
  }, [choice, resolved])

  const api: ThemeApi = {
    choice,
    resolved,
    setChoice: (next) => setChoiceState(next === 'dark' || next === 'light' ? next : 'auto'),
  }

  return <ThemeContext.Provider value={api}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}

const THEME_OPTIONS: { id: ThemeChoice; label: string }[] = [
  { id: 'auto', label: 'تلقائي' },
  { id: 'dark', label: 'ليلي' },
  { id: 'light', label: 'نهاري' },
]

export function ThemeSwitcher() {
  const { choice, setChoice } = useTheme()
  return (
    <div className="theme-switch" role="group" aria-label="سمة الواجهة">
      {THEME_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className={choice === option.id ? 'theme-option active' : 'theme-option'}
          aria-pressed={choice === option.id}
          data-testid={`theme-${option.id}`}
          onClick={() => setChoice(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
