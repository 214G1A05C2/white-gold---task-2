import { describe, expect, it } from "vitest";

import { newShowingSchema, validateShowingWindow } from "@/lib/validation";

const valid = {
  propertyAddress: "42 Maple Crescent, Oakville",
  cityId: "oakville",
  showingDate: "2026-12-04",
  startHour: 12,
  agentName: "Alex Morgan",
};

describe("showing validation", () => {
  it("accepts a complete showing", () => {
    const parsed = newShowingSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.startHour).toBe(12);
    }
  });

  it("trims text fields", () => {
    const parsed = newShowingSchema.safeParse({
      ...valid,
      propertyAddress: "  42 Maple Crescent  ",
      agentName: "  Alex Morgan  ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.propertyAddress).toBe("42 Maple Crescent");
      expect(parsed.data.agentName).toBe("Alex Morgan");
    }
  });

  it("rejects unknown cities and slots", () => {
    expect(newShowingSchema.safeParse({ ...valid, cityId: "calgary" }).success).toBe(
      false,
    );
    expect(newShowingSchema.safeParse({ ...valid, startHour: 11 }).success).toBe(false);
    expect(newShowingSchema.safeParse({ ...valid, startHour: 18 }).success).toBe(false);
  });

  it("rejects empty addresses and agent names", () => {
    expect(newShowingSchema.safeParse({ ...valid, propertyAddress: "  " }).success).toBe(
      false,
    );
    expect(newShowingSchema.safeParse({ ...valid, agentName: "" }).success).toBe(false);
  });

  it("enforces the 14-day booking window and past slots", () => {
    const now = new Date("2026-12-02T14:00:00Z"); // 9:00 AM Toronto
    expect(
      validateShowingWindow({ showingDate: "2026-12-02", startHour: 10 }, now),
    ).toBeNull();
    expect(
      validateShowingWindow({ showingDate: "2026-12-16", startHour: 10 }, now),
    ).toContain("14 days");
    expect(
      validateShowingWindow({ showingDate: "2026-12-01", startHour: 10 }, now),
    ).toContain("passed");

    const afternoon = new Date("2026-12-02T20:30:00Z"); // 3:30 PM Toronto
    expect(
      validateShowingWindow({ showingDate: "2026-12-02", startHour: 10 }, afternoon),
    ).toContain("already started");
  });
});
