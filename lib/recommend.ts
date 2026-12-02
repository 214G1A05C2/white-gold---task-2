import type { City, CityId } from "./cities";
import type {
  DailyWeather,
  DayForecast,
  ForecastResponse,
  HourlyWeather,
  Rating,
  SlotDetails,
  SlotRecommendation,
  WeatherDataset,
} from "./forecast-types";
import { ratingFromScore } from "./rating";
import {
  SHOWING_SLOTS,
  formatMinutesAsClock,
  getSlot,
  type SlotStartHour,
} from "./slots";
import {
  addDaysToDateKey,
  compareDateKeys,
  formatWeekday,
  getTorontoDateRange,
  isSlotUpcoming,
  isTodayOrTomorrow,
  parseLocalTimeToMinutes,
  torontoDateKey,
} from "./time";
import { describeWeatherCode } from "./weather-codes";

export interface ScoreInput {
  tempC: number;
  feelsLikeC: number;
  precipProbability: number;
  precipMm: number;
  windKmh: number;
  gustKmh: number;
  cloudCover: number;
  humidity: number;
  visibilityKm: number;
  weatherCode: number;
  startHour: number;
  endHour: number;
  sunsetMinutes: number;
}

export interface ScoreResult {
  score: number;
  rating: Rating;
  reason: string;
  penalties: {
    temperature: number;
    rain: number;
    precipitation: number;
    severeWeather: number;
    wind: number;
    darkness: number;
    visibility: number;
    humidity: number;
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Transparent, additive scoring. Every deduction is a deliberate judgment
 * call about what stops GTA buyers from attending a showing. The README
 * explains the reasoning; tests lock the thresholds down.
 */
export function scoreConditions(input: ScoreInput): ScoreResult {
  const feels = input.feelsLikeC;
  const precipitation = Math.max(0, input.precipMm);
  const precipProbability = clamp(input.precipProbability, 0, 100);
  const wind = Math.max(0, input.windKmh);
  const gust = Math.max(0, input.gustKmh);
  const severity = describeWeatherCode(input.weatherCode).severity;

  let temperature = 0;
  if (feels >= 40 || feels <= -18) temperature = -48;
  else if (feels >= 34 || feels <= -12) temperature = -35;
  else if (feels >= 30 || feels <= -6) temperature = -24;
  else if (feels >= 26 || feels <= 0) temperature = -14;
  else if (feels >= 23 || feels < 8) temperature = -5;

  let rain = 0;
  if (precipProbability >= 85) rain = -32;
  else if (precipProbability >= 65) rain = -24;
  else if (precipProbability >= 45) rain = -14;
  else if (precipProbability >= 30) rain = -7;
  else if (precipProbability >= 20) rain = -3;

  let precipitationPenalty = 0;
  if (precipitation >= 5) precipitationPenalty = -16;
  else if (precipitation >= 2) precipitationPenalty = -10;
  else if (precipitation >= 0.5) precipitationPenalty = -5;
  else if (precipitation > 0) precipitationPenalty = -1;

  let severeWeather = 0;
  if (severity >= 7) severeWeather = -35;
  else if (severity === 6) severeWeather = -25;
  else if (severity === 5) severeWeather = -20;
  else if (severity === 4) severeWeather = -12;
  else if (severity === 3) severeWeather = -6;
  else if (severity === 2) severeWeather = -2;

  let windPenalty = 0;
  if (wind >= 55) windPenalty = -32;
  else if (wind >= 45) windPenalty = -24;
  else if (wind >= 35) windPenalty = -18;
  else if (wind >= 25) windPenalty = -8;
  else if (wind >= 18) windPenalty = -3;
  if (gust >= 60) windPenalty -= 8;
  else if (gust >= 45) windPenalty -= 4;

  let darkness = 0;
  const slotEndMinutes = input.endHour * 60;
  const slotStartMinutes = input.startHour * 60;
  if (slotStartMinutes >= input.sunsetMinutes) {
    darkness = -28;
  } else if (slotEndMinutes > input.sunsetMinutes) {
    darkness = -20;
  }

  let visibility = 0;
  if (input.visibilityKm < 1) visibility = -12;
  else if (input.visibilityKm < 3) visibility = -6;
  else if (input.visibilityKm < 6) visibility = -3;

  const humidity = input.humidity >= 88 && input.tempC >= 22 ? -3 : 0;

  let score =
    100 +
    temperature +
    rain +
    precipitationPenalty +
    severeWeather +
    windPenalty +
    darkness +
    visibility +
    humidity;

  // Hard ceilings make sure a dangerous or soaking-wet slot can never be
  // labelled "Great" or "Good" just because the temperature is pleasant.
  if (severity >= 7) score = Math.min(score, 20);
  else if (severity === 6) score = Math.min(score, 25);
  else if (severity === 5) score = Math.min(score, 35);
  if (precipProbability >= 85) score = Math.min(score, 48);
  if (feels <= -18) score = Math.min(score, 42);
  if (wind >= 60) score = Math.min(score, 45);

  score = clamp(Math.round(score), 0, 100);
  const rating = ratingFromScore(score);

  return {
    score,
    rating,
    reason: buildReason(input, rating),
    penalties: {
      temperature,
      rain,
      precipitation: precipitationPenalty,
      severeWeather,
      wind: windPenalty,
      darkness,
      visibility,
      humidity,
    },
  };
}

function temperatureClause(tempC: number, feelsLikeC: number): string {
  const temp = Math.round(tempC);
  const feels = Math.round(feelsLikeC);
  if (Math.abs(temp - feels) >= 3) {
    return `${temp}°C (feels like ${feels}°C)`;
  }
  return `${temp}°C`;
}

function windClause(windKmh: number, gustKmh: number): string {
  const wind = Math.round(windKmh);
  const gust = Math.round(gustKmh);
  if (wind >= 45 || gust >= 55) {
    return `very windy, gusts to ${Math.max(wind, gust)} km/h`;
  }
  if (wind >= 32) {
    return `gusty winds up to ${wind} km/h`;
  }
  if (wind >= 22) {
    return "breezy";
  }
  if (wind >= 14) {
    return "a light breeze";
  }
  return "light wind";
}

/**
 * Writes the reason a realtor would say out loud. Safety and rain lead;
 * temperature, wind and daylight follow.
 */
export function buildReason(input: ScoreInput, rating: Rating): string {
  const code = describeWeatherCode(input.weatherCode);
  const probability = Math.round(input.precipProbability);
  const temp = temperatureClause(input.tempC, input.feelsLikeC);
  const wind = windClause(input.windKmh, input.gustKmh);
  const sunset = formatMinutesAsClock(input.sunsetMinutes);
  const endsAfterSunset =
    input.endHour * 60 > input.sunsetMinutes && input.startHour * 60 < input.sunsetMinutes;
  const startsAfterSunset = input.startHour * 60 >= input.sunsetMinutes;

  if (code.kind === "storm") {
    return "Thunderstorms forecast — reschedule if you can.";
  }
  if (code.kind === "freezing") {
    return "Freezing rain or ice — unsafe walkways and travel. Reschedule.";
  }
  if (code.kind === "snow") {
    return `Snow ${
      probability >= 30 || input.precipMm > 0.2 ? "likely" : "possible"
    } (${probability}%), ${temp} and ${wind}. Expect wet floors.`;
  }
  if (code.kind === "fog" || input.visibilityKm < 2) {
    return "Foggy with low visibility — photos and travel may suffer.";
  }

  let reason: string;
  const showerChance = probability >= 45 || input.precipMm >= 0.5;
  const possibleShowers = probability >= 20;

  if (showerChance) {
    reason = `Rain likely (${probability}%), ${temp} and ${wind}.`;
  } else if (possibleShowers) {
    reason = `${probability}% chance of showers, ${temp} and ${wind}.`;
  } else if (code.kind === "drizzle" || code.kind === "rain") {
    reason = `A little ${code.label.toLowerCase()} possible, ${temp} and ${wind}.`;
  } else if (code.kind === "clear") {
    reason = `Sunny and ${temp}, ${wind}.`;
  } else {
    reason = `Dry and ${temp}, ${wind}.`;
  }

  if (startsAfterSunset) {
    reason += ` Starts after sunset (${sunset}).`;
  } else if (endsAfterSunset) {
    reason += ` Ends after sunset (${sunset}).`;
  }

  if (rating === "poor" && reason.length > 90) {
    return reason.slice(0, 87).trimEnd() + "…";
  }
  return reason;
}

interface AggregateInput {
  hours: HourlyWeather[];
  day: DailyWeather;
  startHour: SlotStartHour;
  endHour: number;
}

function aggregateSlot(input: AggregateInput): ScoreInput | null {
  const valid = input.hours.filter(
    (hour) => hour.tempC !== null || hour.feelsLikeC !== null || hour.weatherCode !== null,
  );
  if (valid.length === 0) {
    return null;
  }

  const temps = valid.map((h) => h.tempC ?? h.feelsLikeC ?? 0);
  const feels = valid.map((h) => h.feelsLikeC ?? h.tempC ?? 0);
  const precipProbabilities = valid
    .map((h) => h.precipProbability)
    .filter((value): value is number => value !== null);
  const precipAmounts = valid
    .map((h) => h.precipMm)
    .filter((value): value is number => value !== null);
  const winds = valid
    .map((h) => h.windKmh)
    .filter((value): value is number => value !== null);
  const gusts = valid
    .map((h) => h.gustKmh)
    .filter((value): value is number => value !== null);
  const clouds = valid
    .map((h) => h.cloudCover)
    .filter((value): value is number => value !== null);
  const humidities = valid
    .map((h) => h.humidity)
    .filter((value): value is number => value !== null);
  const visibility = valid
    .map((h) => h.visibilityKm)
    .filter((value): value is number => value !== null);
  const codes = valid
    .map((h) => h.weatherCode)
    .filter((value): value is number => value !== null);

  let worstCode = 0;
  let worstSeverity = -1;
  for (const code of codes) {
    const severity = describeWeatherCode(code).severity;
    if (severity > worstSeverity || (severity === worstSeverity && code > worstCode)) {
      worstCode = code;
      worstSeverity = severity;
    }
  }

  return {
    tempC: average(temps),
    feelsLikeC: average(feels),
    precipProbability: precipProbabilities.length ? Math.max(...precipProbabilities) : 0,
    precipMm: precipAmounts.reduce((sum, value) => sum + value, 0),
    windKmh: winds.length ? Math.max(...winds) : 0,
    gustKmh: gusts.length ? Math.max(...gusts) : 0,
    cloudCover: clouds.length ? average(clouds) : 0,
    humidity: humidities.length ? average(humidities) : 0,
    visibilityKm: visibility.length ? Math.min(...visibility) : 24,
    weatherCode: worstCode,
    startHour: input.startHour,
    endHour: input.endHour,
    sunsetMinutes: parseLocalTimeToMinutes(input.day.sunset),
  };
}

function detailsFromScore(input: ScoreInput): SlotDetails {
  return {
    tempC: round1(input.tempC),
    feelsLikeC: round1(input.feelsLikeC),
    precipProbability: Math.round(input.precipProbability),
    precipMm: round1(input.precipMm),
    windKmh: Math.round(input.windKmh),
    gustKmh: Math.round(input.gustKmh),
    cloudCover: Math.round(input.cloudCover),
    humidity: Math.round(input.humidity),
    visibilityKm: round1(input.visibilityKm),
    weatherCode: input.weatherCode,
    weatherLabel: describeWeatherCode(input.weatherCode).label,
    sunset: formatMinutesAsClock(input.sunsetMinutes),
    meetsSunset: input.endHour * 60 > input.sunsetMinutes,
  };
}

export function buildSlotRecommendation(
  dataset: WeatherDataset,
  date: string,
  startHour: SlotStartHour,
  now: Date = new Date(),
): SlotRecommendation | null {
  const day = dataset.days.find((candidate) => candidate.date === date);
  const slot = getSlot(startHour);
  if (!day || !slot) {
    return null;
  }

  const hours = dataset.hours.filter(
    (hour) =>
      hour.date === date && hour.hour >= slot.startHour && hour.hour < slot.endHour,
  );
  if (hours.length === 0) {
    return null;
  }

  const conditions = aggregateSlot({
    hours,
    day,
    startHour: slot.startHour,
    endHour: slot.endHour,
  });
  if (!conditions) {
    return null;
  }

  const result = scoreConditions(conditions);

  return {
    cityId: dataset.cityId as CityId,
    date,
    startHour: slot.startHour,
    endHour: slot.endHour,
    label: slot.label,
    score: result.score,
    rating: result.rating,
    reason: result.reason,
    details: detailsFromScore(conditions),
    isPast: !isSlotUpcoming(date, slot.startHour, now),
  };
}

function buildDay(
  dataset: WeatherDataset,
  day: DailyWeather,
  now: Date,
): DayForecast {
  const slots = SHOWING_SLOTS.map((slot) =>
    buildSlotRecommendation(dataset, day.date, slot.startHour, now),
  )
    .filter((slot): slot is SlotRecommendation => slot !== null)
    .sort((a, b) => b.score - a.score || a.startHour - b.startHour);

  const upcoming = slots.filter((slot) => !slot.isPast);
  const bestSlot = upcoming[0] ?? null;
  const score =
    upcoming.length > 0
      ? Math.round(
          bestSlot!.score * 0.65 +
            (upcoming.reduce((sum, slot) => sum + slot.score, 0) / upcoming.length) * 0.35,
        )
      : null;

  return {
    date: day.date,
    daily: day,
    slots,
    score,
    rating: score === null ? null : ratingFromScore(score),
    rank: null,
    bestSlot,
  };
}

function rankDays(days: DayForecast[]): void {
  const ranked = [...days]
    .filter((day) => day.score !== null)
    .sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) || compareDateKeys(a.date, b.date),
    );
  ranked.forEach((day, index) => {
    day.rank = index + 1;
  });
}

function pickTopSlots(ranked: SlotRecommendation[], limit = 3): SlotRecommendation[] {
  const picked: SlotRecommendation[] = [];
  const days = new Set<string>();

  // One window per day first, so the top row helps with week planning rather
  // than showing three versions of the same afternoon.
  for (const slot of ranked) {
    if (!days.has(slot.date)) {
      picked.push(slot);
      days.add(slot.date);
    }
    if (picked.length === limit) return picked;
  }
  for (const slot of ranked) {
    if (picked.length === limit) break;
    if (!picked.includes(slot)) picked.push(slot);
  }
  return picked;
}

function buildWeekSummary(topSlots: SlotRecommendation[], now: Date): string {
  const best = topSlots[0];
  if (!best) {
    return "No showing windows are left today. Tomorrow's forecast is on the way.";
  }
  const dayLabel = isTodayOrTomorrow(best.date, now) ?? formatWeekday(best.date, "long");
  if (best.score < 50) {
    return `A tough weather week. The least risky window is ${dayLabel}, ${best.label}: ${best.reason}`;
  }
  return `Best window: ${dayLabel}, ${best.label} — ${best.reason}`;
}

export interface BuildForecastOptions {
  now?: Date;
  cache?: ForecastResponse["cache"];
}

/**
 * Builds the seven-day view plus the full 14-day slot lookup used by saved
 * showings. Recommendations are computed at request time from cached raw
 * weather, so a 30-minute-old forecast still hides windows that have passed.
 */
export function buildForecast(
  city: City,
  dataset: WeatherDataset,
  options: BuildForecastOptions = {},
): ForecastResponse {
  const now = options.now ?? new Date();
  const today = torontoDateKey(now);
  const displayDates = getTorontoDateRange(7, now);

  const days: DayForecast[] = [];
  for (const date of displayDates) {
    const day = dataset.days.find((candidate) => candidate.date === date);
    if (day) {
      days.push(buildDay(dataset, day, now));
    }
  }

  // If the API somehow starts tomorrow, fill the gap with later data.
  if (days.length < 7) {
    for (const day of dataset.days) {
      if (days.length >= 7) break;
      if (day.date >= today && !days.some((candidate) => candidate.date === day.date)) {
        days.push(buildDay(dataset, day, now));
      }
    }
  }

  days.sort((a, b) => compareDateKeys(a.date, b.date));
  rankDays(days);

  const rankedSlots = days
    .flatMap((day) => day.slots)
    .filter((slot) => !slot.isPast)
    .sort(
      (a, b) =>
        b.score - a.score ||
        compareDateKeys(a.date, b.date) ||
        a.startHour - b.startHour,
    );

  const topSlots = pickTopSlots(rankedSlots, 3);

  return {
    city: {
      id: city.id,
      name: city.name,
      area: city.area,
    },
    timezone: "America/Toronto",
    generatedAt: now.toISOString(),
    days,
    rankedSlots,
    topSlots,
    weekSummary: buildWeekSummary(topSlots, now),
    cache: options.cache ?? {
      status: "uncached",
      stale: false,
      fetchedAt: dataset.fetchedAt,
      expiresAt: null,
      notice: null,
    },
  };
}

/**
 * Every slot in the cached 14-day dataset, keyed by date + start hour. Used
 * to attach the current forecast to a saved showing.
 */
export function buildSlotLookup(
  dataset: WeatherDataset,
  now: Date = new Date(),
): Map<string, SlotRecommendation> {
  const lookup = new Map<string, SlotRecommendation>();
  for (const day of dataset.days) {
    for (const slot of SHOWING_SLOTS) {
      const recommendation = buildSlotRecommendation(dataset, day.date, slot.startHour, now);
      if (recommendation) {
        lookup.set(`${day.date}:${slot.startHour}`, recommendation);
      }
    }
  }
  return lookup;
}

export function forecastHorizonEnd(now: Date = new Date()): string {
  return addDaysToDateKey(torontoDateKey(now), 13);
}
