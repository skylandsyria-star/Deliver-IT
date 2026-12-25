import type { ShiftSlot } from './model'

export type ShiftOption = {
  id: string
  label: string
  kind: 'morning' | 'evening' | 'custom'
}

export const BUILTIN_SHIFTS: ShiftOption[] = [
  { id: 'morning', label: 'صباحي', kind: 'morning' },
  { id: 'evening', label: 'مسائي', kind: 'evening' },
]

export function shiftOptions(shifts: ShiftSlot[]): ShiftOption[] {
  return [...BUILTIN_SHIFTS, ...shifts.map((slot) => ({ id: slot.id, label: slot.label, kind: 'custom' as const }))]
}

export function shiftLabel(shifts: ShiftSlot[], id: string | null | undefined): string | null {
  if (!id) return null
  return shiftOptions(shifts).find((option) => option.id === id)?.label ?? null
}

function clockParts(value: string): { hour: number; minute: number } | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (!Number.isInteger(hour) || hour > 23 || minute > 59) return null
  return { hour, minute }
}

export function clockOk(value: string) {
  return clockParts(value) !== null
}

function periodOf(hour: number) {
  if (hour < 12) return 'صباحاً'
  if (hour === 12) return 'ظهراً'
  return 'مساءً'
}

function timeText(part: { hour: number; minute: number }) {
  const hour12 = part.hour % 12 === 0 ? 12 : part.hour % 12
  return `${hour12}${minuteText(part)} ${periodOf(part.hour)}`
}

function minuteText(part: { hour: number; minute: number }) {
  return part.minute ? `:${String(part.minute).padStart(2, '0')}` : ''
}

/** Builds the shift label automatically from the start and end time. */
export function shiftName(start: string, end: string): string | null {
  const from = clockParts(start)
  const to = clockParts(end)
  if (!from || !to) return null
  const fromHour = from.hour % 12 === 0 ? 12 : from.hour % 12
  const toHour = to.hour % 12 === 0 ? 12 : to.hour % 12
  if (periodOf(from.hour) === periodOf(to.hour)) {
    return `من الساعة ${fromHour}${minuteText(from)} إلى الساعة ${toHour}${minuteText(to)} ${periodOf(to.hour)}`
  }
  return `من الساعة ${timeText(from)} حتى الساعة ${timeText(to)}`
}
