import { describe, expect, it } from "vitest";

import { compareForecastToBooking } from "@/lib/forecast-trend";

describe("compareForecastToBooking", () => {
  it("flags a booking that has turned poor", () => {
    const result = compareForecastToBooking(
      { score: 82, rating: "good" },
      { score: 44, rating: "poor" },
    );
    expect(result.trend).toBe("worsened");
    expect(result.delta).toBe(-38);
  });

  it("flags a large score drop even if the label only moves one band", () => {
    const result = compareForecastToBooking(
      { score: 90, rating: "great" },
      { score: 72, rating: "good" },
    );
    expect(result.trend).toBe("worsened");
    expect(result.delta).toBe(-18);
  });

  it("does not cry wolf when a poor booking stays poor", () => {
    const result = compareForecastToBooking(
      { score: 32, rating: "poor" },
      { score: 28, rating: "poor" },
    );
    expect(result.trend).toBe("steady");
  });

  it("notices a meaningful improvement", () => {
    const result = compareForecastToBooking(
      { score: 58, rating: "fair" },
      { score: 84, rating: "good" },
    );
    expect(result.trend).toBe("improved");
  });

  it("returns unknown when there is no snapshot or no live forecast", () => {
    expect(compareForecastToBooking(null, { score: 80, rating: "good" })).toEqual({
      trend: "unknown",
      delta: null,
    });
    expect(compareForecastToBooking({ score: 80, rating: "good" }, null)).toEqual({
      trend: "unknown",
      delta: null,
    });
  });
});
