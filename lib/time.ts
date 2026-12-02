import type { SlotStartHour } from "./slots";

export const TORONTO_TIME_ZONE = "America/Toronto";

interface TorontoParts {
  dateKey: string;
  hour: number;
  minute: number;
}

const torontoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Returns the Toronto wall-clock date and time for an instant. Using
 * Intl.DateTimeFormat (instead of the host machine's timezone) keeps results
 * correct on Vercel, which runs in UTC.
 */
export function getTorontoParts(date: Date = new Date()): TorontoParts {
  const parts = torontoFormatter.formatToParts(date);
  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  return {
    dateKey: `${values.year}-${values.month}-${values.day}`,
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

export function torontoDateKey(date: Date = new Date()): string {
  return getTorontoParts(date).dateKey;
}

export function torontoMinutesOfDay(date: Date = new Date()): number {
  const { hour, minute } = getTorontoParts(date);
  return hour * 60 + minute;
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/** Date-only arithmetic performed in UTC so DST never shifts the day. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function compareDateKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function dateKeyToUtcNoon(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function formatDateKey(
  dateKey: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat("en-CA", {
    ...options,
    timeZone: "UTC",
  }).format(dateKeyToUtcNoon(dateKey));
}

export function formatWeekday(dateKey: string, style: "long" | "short" = "long"): string {
  return formatDateKey(dateKey, { weekday: style });
}

export function formatMonthDay(dateKey: string): string {
  return formatDateKey(dateKey, { month: "short", day: "numeric" });
}

/** "2026-12-02T16:41" → 1001 minutes after midnight. */
export function parseLocalTimeToMinutes(localDateTime: string): number {
  const timePart = localDateTime.includes("T")
    ? localDateTime.split("T")[1]
    : localDateTime;
  const [hour, minute] = timePart.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return 0;
  }
  return hour * 60 + minute;
}

/** "2026-12-02T14:00" → { dateKey: "2026-12-02", hour: 14 }. */
export function parseLocalDateTime(localDateTime: string): {
  dateKey: string;
  hour: number;
} {
  return {
    dateKey: localDateTime.slice(0, 10),
    hour: Number(localDateTime.slice(11, 13)),
  };
}

export function isSlotUpcoming(
  dateKey: string,
  startHour: number,
  now: Date = new Date(),
): boolean {
  const today = torontoDateKey(now);
  if (dateKey > today) {
    return true;
  }
  if (dateKey < today) {
    return false;
  }
  return startHour * 60 > torontoMinutesOfDay(now);
}

export function isShowingUpcoming(
  dateKey: string,
  startHour: number,
  endHour: number,
  now: Date = new Date(),
): boolean {
  const today = torontoDateKey(now);
  if (dateKey > today) {
    return true;
  }
  if (dateKey < today) {
    return false;
  }
  return endHour * 60 > torontoMinutesOfDay(now);
}

export function isShowingHappeningNow(
  dateKey: string,
  startHour: number,
  endHour: number,
  now: Date = new Date(),
): boolean {
  if (dateKey !== torontoDateKey(now)) {
    return false;
  }
  const minutes = torontoMinutesOfDay(now);
  return startHour * 60 <= minutes && minutes < endHour * 60;
}

export function isTodayOrTomorrow(
  dateKey: string,
  now: Date = new Date(),
): "Today" | "Tomorrow" | null {
  const today = torontoDateKey(now);
  if (dateKey === today) return "Today";
  if (dateKey === addDaysToDateKey(today, 1)) return "Tomorrow";
  return null;
}

export function formatFetchedAt(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatIsoDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function getTorontoDateRange(days: number, now: Date = new Date()): string[] {
  const today = torontoDateKey(now);
  return Array.from({ length: days }, (_, index) => addDaysToDateKey(today, index));
}

export type { SlotStartHour };
