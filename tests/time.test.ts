import { describe, expect, it } from "vitest";

import { formatMinutesAsClock } from "@/lib/slots";
import {
  addDaysToDateKey,
  formatWeekday,
  getTorontoParts,
  isShowingHappeningNow,
  isShowingUpcoming,
  isSlotUpcoming,
  isValidDateKey,
  torontoDateKey,
} from "@/lib/time";

describe("Toronto time handling", () => {
  it("uses the Toronto date even when UTC has rolled over", () => {
    const instant = new Date("2026-12-02T04:30:00Z"); // 11:30 PM on Dec 1 in Toronto
    expect(torontoDateKey(instant)).toBe("2026-12-01");
    expect(getTorontoParts(instant)).toEqual({
      dateKey: "2026-12-01",
      hour: 23,
      minute: 30,
    });
  });

  it("handles daylight saving time in summer", () => {
    expect(torontoDateKey(new Date("2026-07-01T03:30:00Z"))).toBe("2026-06-30");
  });

  it("does calendar maths without DST or month-end drift", () => {
    expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateKey("2026-03-08", 1)).toBe("2026-03-09");
    expect(addDaysToDateKey("2026-12-02", 13)).toBe("2026-12-15");
  });

  it("validates real calendar dates", () => {
    expect(isValidDateKey("2026-12-02")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidDateKey("2026-13-01")).toBe(false);
  });

  it("formats dates and clock times for humans", () => {
    expect(formatWeekday("2026-12-02", "long")).toBe("Wednesday");
    expect(formatMinutesAsClock(16 * 60 + 41)).toBe("4:41 PM");
    expect(formatMinutesAsClock(12 * 60)).toBe("12:00 PM");
    expect(formatMinutesAsClock(0)).toBe("12:00 AM");
  });

  it("only calls a slot upcoming before its start time", () => {
    const atThree = new Date("2026-12-02T20:00:00Z"); // 3:00 PM Toronto
    expect(isSlotUpcoming("2026-12-02", 16, atThree)).toBe(true);
    expect(isSlotUpcoming("2026-12-02", 14, atThree)).toBe(false);
    expect(isSlotUpcoming("2026-12-03", 10, atThree)).toBe(true);
  });

  it("keeps an in-progress showing in the upcoming list", () => {
    const atHalfPastTwo = new Date("2026-12-02T19:30:00Z"); // 2:30 PM Toronto
    expect(isShowingUpcoming("2026-12-02", 14, 16, atHalfPastTwo)).toBe(true);
    expect(isShowingHappeningNow("2026-12-02", 14, 16, atHalfPastTwo)).toBe(true);
    expect(isShowingHappeningNow("2026-12-02", 16, 18, atHalfPastTwo)).toBe(false);
  });
});
