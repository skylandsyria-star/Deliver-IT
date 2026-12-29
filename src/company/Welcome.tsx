import { useState } from 'react'
import { Icon } from '../icons'
import type { IconName } from '../data'
import { useCompany } from './store'
import { WeatherIcon, useWeather, weatherGreeting, weatherKind, weatherLabel, weatherWarnings } from '../weather'
import { BrandLogo } from '../ui/BrandLogo'

const WELCOME_FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'orders', label: 'قائمة انتظار حيّة' },
  { icon: 'captains', label: 'دفتر لكل كابتن' },
  { icon: 'collection', label: 'حصة المكتب والديون' },
]

export function WelcomePopup({ clock, onEnter }: { clock: string; onEnter: () => void }) {
  const { company } = useCompany()
  const { city, latitude, longitude } = company.settings
  const { data, loading } = useWeather(latitude, longitude)
  const [flipped, setFlipped] = useState<number | null>(null)
  const kind = data ? weatherKind(data.code) : null
  const warnings = data ? weatherWarnings(data) : []

  return (
    <div className="scrim">
      <section
        className="modal glass welcome"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        data-testid="welcome-popup"
      >
        <time className="welcome-clock num" dateTime={clock}>{clock}</time>

        <BrandLogo className="welcome-brand" />
        <h2 id="welcome-title">مرحباً</h2>
        <p className="welcome-lead" data-testid="welcome-greeting">{weatherGreeting(data)}</p>

        {data && kind ? (
          <div className="weather-panel glass-soft" data-testid="welcome-weather" data-kind={kind}>
            <WeatherIcon kind={kind} className="weather-icon-main" />
            <div className="weather-copy">
              <div className="weather-top">
                <strong className="num">{Math.round(data.temperature)}°</strong>
                <span>{weatherLabel(data.code)}</span>
              </div>
              <p className="weather-meta">
                {city} · اليوم {weatherLabel(data.dayCode)} · العظمى {Math.round(data.maxTemp)}° والصغرى {Math.round(data.minTemp)}°
              </p>
              <p className="weather-meta num">
                احتمال المطر {Math.round(data.rainChance)}% · الرياح {Math.round(data.wind)} كم/س
              </p>
            </div>
          </div>
        ) : loading ? (
          <p className="weather-loading" data-testid="welcome-weather-loading">جاري جلب حالة الطقس…</p>
        ) : null}

        {warnings.length ? (
          <ul className="weather-warnings" data-testid="welcome-weather-warnings" role="status">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}

        <ul className="welcome-features">
          {WELCOME_FEATURES.map((feature, index) => (
            <li key={feature.label}>
              <button
                type="button"
                className={flipped === index ? 'welcome-icon flipping' : 'welcome-icon'}
                onClick={() => setFlipped(index)}
                onAnimationEnd={() => setFlipped((current) => (current === index ? null : current))}
                aria-label={feature.label}
              >
                <Icon name={feature.icon} />
              </button>
              <span>{feature.label}</span>
            </li>
          ))}
        </ul>

        <button type="button" className="btn primary welcome-enter" data-testid="welcome-enter" onClick={onEnter}>
          دخول
        </button>
      </section>
    </div>
  )
}
