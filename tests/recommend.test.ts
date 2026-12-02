import { describe, expect, it } from "vitest";

import { CITIES } from "@/lib/cities";
import type { DailyWeather, HourlyWeather, WeatherDataset } from "@/lib/forecast-types";
import {
  buildForecast,
  buildSlotLookup,
  scoreConditions,
  type ScoreInput,
} from "@/lib/recommend";
import { addDaysToDateKey } from "@/lib/time";

const ideal: ScoreInput = {
  tempC: 16,
  feelsLikeC: 16,
  precipProbability: 5,
  precipMm: 0,
  windKmh: 10,
  gustKmh: 18,
  cloudCover: 20,
  humidity: 50,
  visibilityKm: 24,
  weatherCode: 1,
  startHour: 12,
  endHour: 14,
  sunsetMinutes: 16 * 60 + 41,
};

describe("scoreConditions", () => {
  it("gives a perfect dry, mild, calm afternoon a top score", () => {
    const result = scoreConditions(ideal);
    expect(result.score).toBe(100);
    expect(result.rating).toBe("great");
    expect(result.reason).toBe("Sunny and 16°C, light wind.");
  });

  it("penalises soaking rain and never calls it good", () => {
    const result = scoreConditions({
      ...ideal,
      tempC: 8,
      feelsLikeC: 6,
      precipProbability: 92,
      precipMm: 7,
      windKmh: 30,
      gustKmh: 42,
      weatherCode: 65,
    });
    expect(result.score).toBeLessThan(50);
    expect(result.rating).toBe("poor");
    expect(result.reason).toContain("Rain likely (92%)");
  });

  it("puts thunderstorms in the poor band regardless of temperature", () => {
    const result = scoreConditions({
      ...ideal,
      tempC: 24,
      feelsLikeC: 24,
      precipProbability: 70,
      precipMm: 3,
      weatherCode: 95,
    });
    expect(result.score).toBeLessThanOrEqual(25);
    expect(result.rating).toBe("poor");
    expect(result.reason).toContain("Thunderstorms");
  });

  it("flags freezing rain as unsafe", () => {
    const result = scoreConditions({
      ...ideal,
      tempC: -1,
      feelsLikeC: -5,
      precipProbability: 80,
      precipMm: 2,
      weatherCode: 67,
    });
    expect(result.score).toBeLessThanOrEqual(28);
    expect(result.rating).toBe("poor");
    expect(result.reason).toContain("Freezing rain");
  });

  it("treats strong wind as a meaningful penalty", () => {
    const result = scoreConditions({
      ...ideal,
      windKmh: 40,
      gustKmh: 50,
    });
    expect(result.score).toBeLessThan(85);
    expect(result.rating).toBe("good");
    expect(result.reason).toContain("gusty winds up to 40 km/h");
  });

  it("drops a winter window that runs past sunset", () => {
    const result = scoreConditions({
      ...ideal,
      startHour: 16,
      endHour: 18,
    });
    expect(result.score).toBeLessThan(85);
    expect(result.reason).toContain("Ends after sunset (4:41 PM)");
  });

  it("calls out snow and wet floors", () => {
    const result = scoreConditions({
      ...ideal,
      tempC: -2,
      feelsLikeC: -6,
      precipProbability: 55,
      precipMm: 1,
      weatherCode: 73,
    });
    expect(result.reason).toContain("Snow likely");
    expect(result.reason).toContain("wet floors");
  });

  it("uses feels-like temperature in the explanation", () => {
    const result = scoreConditions({
      ...ideal,
      tempC: -8,
      feelsLikeC: -13,
    });
    expect(result.reason).toContain("-8°C (feels like -13°C)");
  });

  it("is deterministic for identical input", () => {
    const first = scoreConditions(ideal);
    const second = scoreConditions({ ...ideal });
    expect(second).toEqual(first);
  });
});

function makeDataset(): WeatherDataset {
  const start = "2026-12-02";
  const dates = Array.from({ length: 14 }, (_, index) => addDaysToDateKey(start, index));

  const hours: HourlyWeather[] = dates.flatMap((date, dayIndex) =>
    Array.from({ length: 10 }, (_, offset) => {
      const hour = offset + 9;
      const rainy = dayIndex === 2;
      return {
        date,
        hour,
        tempC: rainy ? 7 : 14,
        feelsLikeC: rainy ? 5 : 14,
        precipProbability: rainy ? 92 : 5,
        precipMm: rainy ? 2.5 : 0,
        weatherCode: rainy ? 65 : 1,
        cloudCover: rainy ? 95 : 15,
        windKmh: rainy ? 32 : 10,
        gustKmh: rainy ? 44 : 18,
        humidity: rainy ? 90 : 50,
        visibilityKm: rainy ? 8 : 24,
        uvIndex: 1,
      } satisfies HourlyWeather;
    }),
  );

  const days: DailyWeather[] = dates.map((date, index) => ({
    date,
    weatherCode: index === 2 ? 65 : 1,
    tempMaxC: index === 2 ? 8 : 16,
    tempMinC: index === 2 ? 4 : 9,
    sunrise: `${date}T07:32`,
    sunset: `${date}T16:41`,
    precipProbabilityMax: index === 2 ? 92 : 5,
    windMaxKmh: index === 2 ? 32 : 10,
    uvMax: 1,
  }));

  return {
    version: 1,
    source: "open-meteo",
    cityId: "toronto",
    fetchedAt: "2026-12-02T14:00:00.000Z",
    timezone: "America/Toronto",
    hours,
    days,
  };
}

describe("buildForecast", () => {
  const dataset = makeDataset();
  const city = CITIES[0];
  const morning = new Date("2026-12-02T14:00:00Z"); // 9:00 AM in Toronto

  it("returns seven days and ranks every upcoming window", () => {
    const forecast = buildForecast(city, dataset, { now: morning });
    expect(forecast.days).toHaveLength(7);
    expect(forecast.days[0].date).toBe("2026-12-02");
    expect(forecast.rankedSlots).toHaveLength(28);

    const scores = forecast.rankedSlots.map((slot) => slot.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));

    const ranks = forecast.days
      .map((day) => day.rank)
      .filter((rank): rank is number => rank !== null);
    expect(ranks.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("picks the top windows from different days", () => {
    const forecast = buildForecast(city, dataset, { now: morning });
    expect(forecast.topSlots).toHaveLength(3);
    const dates = new Set(forecast.topSlots.map((slot) => slot.date));
    expect(dates.size).toBe(3);
    expect(forecast.weekSummary).toContain("Best window:");
  });

  it("marks the rainy day as poor", () => {
    const forecast = buildForecast(city, dataset, { now: morning });
    const rainy = forecast.days.find((day) => day.date === "2026-12-04");
    expect(rainy?.rating).toBe("poor");
  });

  it("hides windows that have already started today", () => {
    const afternoon = new Date("2026-12-02T20:30:00Z"); // 3:30 PM in Toronto
    const forecast = buildForecast(city, dataset, { now: afternoon });
    const today = forecast.days.find((day) => day.date === "2026-12-02");
    const upcomingToday = forecast.rankedSlots.filter(
      (slot) => slot.date === "2026-12-02",
    );

    expect(upcomingToday.map((slot) => slot.startHour)).toEqual([16]);
    expect(today?.slots.filter((slot) => !slot.isPast)).toHaveLength(1);
    expect(today?.score).not.toBeNull();
  });

  it("exposes all 14 days for saved-showing lookups", () => {
    const lookup = buildSlotLookup(dataset, morning);
    expect(lookup.size).toBe(56);
    expect(lookup.has("2026-12-02:10")).toBe(true);
    expect(lookup.has("2026-12-15:16")).toBe(true);
  });
});
