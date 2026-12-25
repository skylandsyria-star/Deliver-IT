import { useEffect, useState } from 'react'

export type WeatherKind = 'sun' | 'clouds' | 'rain' | 'thunder' | 'thunder-rain'

export type WeatherCity = { name: string; latitude: number; longitude: number }

export const WEATHER_CITIES: WeatherCity[] = [
  { name: 'طرطوس', latitude: 34.889, longitude: 35.886 },
  { name: 'دمشق', latitude: 33.513, longitude: 36.292 },
  { name: 'حلب', latitude: 36.202, longitude: 37.134 },
  { name: 'حمص', latitude: 34.732, longitude: 36.713 },
  { name: 'اللاذقية', latitude: 35.531, longitude: 35.791 },
  { name: 'حماة', latitude: 35.132, longitude: 36.75 },
  { name: 'درعا', latitude: 32.618, longitude: 36.102 },
  { name: 'السويداء', latitude: 32.709, longitude: 36.569 },
  { name: 'إدلب', latitude: 35.931, longitude: 36.633 },
  { name: 'دير الزور', latitude: 35.336, longitude: 40.14 },
  { name: 'الرقة', latitude: 35.959, longitude: 39.008 },
  { name: 'الحسكة', latitude: 36.502, longitude: 40.748 },
  { name: 'القامشلي', latitude: 37.052, longitude: 41.231 },
]

export const CUSTOM_LOCATION = 'موقع مخصص'

export type WeatherData = {
  temperature: number
  apparent: number
  code: number
  isDay: boolean
  wind: number
  maxTemp: number
  minTemp: number
  maxWind: number
  rainChance: number
  dayCode: number
  fetchedAt: number
}

const CACHE_KEY = 'deliverit.weather.v1'
const CACHE_TTL = 20 * 60 * 1000
const FETCH_TIMEOUT = 6000

function toNumber(value: unknown, fallback: number) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function cleanWeather(raw: Partial<WeatherData>, fetchedAt: number): WeatherData | null {
  const temperature = Number(raw.temperature)
  const code = Number(raw.code)
  if (!Number.isFinite(temperature) || !Number.isFinite(code)) return null
  return {
    temperature,
    apparent: toNumber(raw.apparent, temperature),
    code,
    isDay: raw.isDay !== false,
    wind: toNumber(raw.wind, 0),
    maxTemp: toNumber(raw.maxTemp, temperature),
    minTemp: toNumber(raw.minTemp, temperature),
    maxWind: toNumber(raw.maxWind, 0),
    rainChance: toNumber(raw.rainChance, 0),
    dayCode: toNumber(raw.dayCode, code),
    fetchedAt,
  }
}

function readCache(latitude: number, longitude: number, allowStale: boolean): WeatherData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { latitude?: unknown; longitude?: unknown; fetchedAt?: unknown; data?: unknown }
    const cacheLat = Number(parsed.latitude)
    const cacheLon = Number(parsed.longitude)
    const fetchedAt = Number(parsed.fetchedAt)
    if (!Number.isFinite(cacheLat) || !Number.isFinite(cacheLon) || !Number.isFinite(fetchedAt)) return null
    if (Math.abs(cacheLat - latitude) > 0.01 || Math.abs(cacheLon - longitude) > 0.01) return null
    if (!allowStale && Date.now() - fetchedAt > CACHE_TTL) return null
    if (!parsed.data || typeof parsed.data !== 'object') return null
    return cleanWeather(parsed.data as Partial<WeatherData>, fetchedAt)
  } catch {
    return null
  }
}

async function fetchWeather(latitude: number, longitude: number, signal: AbortSignal): Promise<WeatherData | null> {
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}` +
      '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_probability_max' +
      '&timezone=auto&forecast_days=1'
    const response = await fetch(url, { signal })
    if (!response.ok) return null
    const body = (await response.json()) as {
      current?: Record<string, unknown>
      daily?: Record<string, unknown[] | undefined>
    }
    const current = body.current
    const daily = body.daily
    if (!current || !daily) return null
    const fetchedAt = Date.now()
    const data = cleanWeather(
      {
        temperature: Number(current.temperature_2m),
        apparent: Number(current.apparent_temperature),
        code: Number(current.weather_code),
        isDay: Number(current.is_day) !== 0,
        wind: Number(current.wind_speed_10m),
        maxTemp: Number(daily.temperature_2m_max?.[0]),
        minTemp: Number(daily.temperature_2m_min?.[0]),
        maxWind: Number(daily.wind_speed_10m_max?.[0]),
        rainChance: Number(daily.precipitation_probability_max?.[0]),
        dayCode: Number(daily.weather_code?.[0]),
      },
      fetchedAt,
    )
    if (!data) return null
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ latitude, longitude, fetchedAt, data }))
    } catch {
      // التخزين ممتلئ أو غير متاح. نكمل بالبيانات في الذاكرة.
    }
    return data
  } catch {
    // فشل الشبكة أو انتهاء المهلة. لا نعطّل الدخول للنظام.
    return null
  }
}

export function useWeather(latitude: number, longitude: number) {
  const [data, setData] = useState<WeatherData | null>(() => readCache(latitude, longitude, true))
  const [loading, setLoading] = useState(() => readCache(latitude, longitude, false) == null)

  useEffect(() => {
    const fresh = readCache(latitude, longitude, false)
    if (fresh) {
      setData(fresh)
      setLoading(false)
      return
    }
    const stale = readCache(latitude, longitude, true)
    setData(stale)
    setLoading(!stale)
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT)
    let alive = true
    fetchWeather(latitude, longitude, controller.signal).then((next) => {
      if (!alive) return
      window.clearTimeout(timer)
      if (next) setData(next)
      setLoading(false)
    })
    return () => {
      alive = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [latitude, longitude])

  return { data, loading }
}

export function weatherKind(code: number): WeatherKind {
  if (code === 0 || code === 1) return 'sun'
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'clouds'
  if (code === 95) return 'thunder'
  if (code === 96 || code === 99) return 'thunder-rain'
  return 'rain'
}

export function weatherLabel(code: number) {
  if (code === 0) return 'صافٍ'
  if (code === 1) return 'غالباً صافٍ'
  if (code === 2) return 'غائم جزئياً'
  if (code === 3) return 'غائم'
  if (code === 45 || code === 48) return 'ضباب'
  if (code === 51 || code === 53 || code === 55) return 'رذاذ'
  if (code === 56 || code === 57) return 'رذاذ متجمد'
  if (code === 61) return 'أمطار خفيفة'
  if (code === 63) return 'أمطار متوسطة'
  if (code === 65) return 'أمطار غزيرة'
  if (code === 66 || code === 67) return 'أمطار متجمدة'
  if (code === 71 || code === 73 || code === 75 || code === 77) return 'ثلوج'
  if (code === 80) return 'زخات مطر خفيفة'
  if (code === 81) return 'زخات مطر'
  if (code === 82) return 'زخات مطر غزيرة'
  if (code === 85 || code === 86) return 'زخات ثلج'
  if (code === 95) return 'عاصفة رعدية'
  if (code === 96 || code === 99) return 'عاصفة رعدية مع برد'
  return 'حالة جوية'
}

export function weatherGreeting(data: WeatherData | null) {
  if (!data) return 'أهلاً بك في نظام تشغيل مكتب التوصيل.'
  const kind = weatherKind(data.code)
  if (kind === 'thunder-rain') return 'رعد وأمطار اليوم، انتبه أثناء تنقلك.'
  if (kind === 'thunder') return 'عاصفة رعدية اليوم، ابقَ في مكان آمن.'
  if (kind === 'rain') return 'أمطار اليوم، خذ مظلتك معك.'
  if (kind === 'clouds') return 'السماء غائمة، يوم هادئ للعمل.'
  return data.isDay ? 'اليوم مشمس، استمتع بعملك.' : 'ليلة صافية، عمل موفق.'
}

export function weatherWarnings(data: WeatherData): string[] {
  const kind = weatherKind(data.code)
  const dayKind = weatherKind(data.dayCode)
  const rainy = kind === 'rain' || kind === 'thunder-rain' || dayKind === 'rain' || dayKind === 'thunder-rain'
  const stormy = kind === 'thunder' || kind === 'thunder-rain' || dayKind === 'thunder' || dayKind === 'thunder-rain'
  const warnings: string[] = []
  if (rainy) warnings.push('أمطار متوقعة اليوم، خذ احتياطك.')
  if (stormy) warnings.push('عاصفة رعدية محتملة، انتبه أثناء التنقل.')
  if (data.maxWind >= 35) warnings.push(`رياح نشطة قد تصل إلى ${Math.round(data.maxWind)} كم/س.`)
  if (data.minTemp <= 8) warnings.push(`انخفاض في الحرارة، الصغرى ${Math.round(data.minTemp)}°.`)
  return warnings
}

const CLOUD = 'M20 45h24a9.5 9.5 0 0 0 1.5-18.9A13.5 13.5 0 0 0 20.6 23 11 11 0 0 0 20 45z'

export function WeatherIcon({ kind, className }: { kind: WeatherKind; className?: string }) {
  return (
    <span className={`weather-icon kind-${kind}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg viewBox="0 0 64 64">
        {kind === 'sun' ? (
          <>
            <g className="wi-rays">
              <path d="M32 5v7M32 52v7M5 32h7M52 32h7M12.9 12.9l5 5M46.1 46.1l5 5M51.1 12.9l-5 5M17.9 46.1l-5 5" />
            </g>
            <circle className="wi-sun-core" cx="32" cy="32" r="11.5" />
          </>
        ) : (
          <>
            {kind === 'clouds' ? (
              <>
                <g className="wi-drift-b">
                  <path className="wi-cloud" d={CLOUD} transform="translate(22 0) scale(0.6)" />
                </g>
                <g className="wi-drift-a">
                  <path className="wi-cloud" d={CLOUD} transform="translate(-4 6)" />
                </g>
              </>
            ) : (
              <path className="wi-cloud" d={CLOUD} transform="translate(0 -7)" />
            )}
            {kind === 'rain' ? (
              <>
                <line className="wi-drop" x1="22" y1="45" x2="19" y2="52" />
                <line className="wi-drop wi-drop-2" x1="32" y1="45" x2="29" y2="52" />
                <line className="wi-drop wi-drop-3" x1="42" y1="45" x2="39" y2="52" />
              </>
            ) : null}
            {kind === 'thunder' || kind === 'thunder-rain' ? (
              <path className="wi-bolt" d="M34 36l-9 14h7l-3 11 12-17h-7l4-8z" />
            ) : null}
            {kind === 'thunder-rain' ? (
              <>
                <line className="wi-drop" x1="20" y1="44" x2="17" y2="51" />
                <line className="wi-drop wi-drop-2" x1="46" y1="44" x2="43" y2="51" />
              </>
            ) : null}
          </>
        )}
      </svg>
    </span>
  )
}
