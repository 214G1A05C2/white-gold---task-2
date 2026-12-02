/**
 * Showing windows are fixed two-hour blocks between 10 AM and 6 PM Toronto
 * time. Two hours gives an agent enough time for a walkthrough and questions
 * without making the day feel fragmented.
 */
export const SLOT_START_HOURS = [10, 12, 14, 16] as const;

export type SlotStartHour = (typeof SLOT_START_HOURS)[number];

export interface ShowingSlot {
  startHour: SlotStartHour;
  endHour: number;
  label: string;
  shortLabel: string;
}

export const SHOWING_SLOTS: readonly ShowingSlot[] = [
  { startHour: 10, endHour: 12, label: "10 AM – 12 PM", shortLabel: "10–12" },
  { startHour: 12, endHour: 14, label: "12 – 2 PM", shortLabel: "12–2" },
  { startHour: 14, endHour: 16, label: "2 – 4 PM", shortLabel: "2–4" },
  { startHour: 16, endHour: 18, label: "4 – 6 PM", shortLabel: "4–6" },
];

const slotByStartHour = new Map<number, ShowingSlot>(
  SHOWING_SLOTS.map((slot) => [slot.startHour, slot]),
);

export function isSlotStartHour(value: number): value is SlotStartHour {
  return slotByStartHour.has(value);
}

export function getSlot(startHour: number): ShowingSlot | undefined {
  return slotByStartHour.get(startHour);
}

/** 14 → "2 PM", 12 → "12 PM", 0 → "12 AM". */
export function formatHour(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  const suffix = normalized >= 12 ? "PM" : "AM";
  const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${hour12} ${suffix}`;
}

/** 16 * 60 + 41 → "4:41 PM". */
export function formatMinutesAsClock(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}
