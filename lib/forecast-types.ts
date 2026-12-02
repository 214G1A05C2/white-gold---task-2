import type { City } from "./cities";
import type { SlotStartHour } from "./slots";

export type Rating = "great" | "good" | "fair" | "poor";

export interface HourlyWeather {
  /** Toronto-local date, YYYY-MM-DD. */
  date: string;
  hour: number;
  tempC: number | null;
  feelsLikeC: number | null;
  precipProbability: number | null;
  precipMm: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  windKmh: number | null;
  gustKmh: number | null;
  humidity: number | null;
  visibilityKm: number | null;
  uvIndex: number | null;
}

export interface DailyWeather {
  date: string;
  weatherCode: number | null;
  tempMaxC: number | null;
  tempMinC: number | null;
  sunrise: string;
  sunset: string;
  precipProbabilityMax: number | null;
  windMaxKmh: number | null;
  uvMax: number | null;
}

export interface WeatherDataset {
  version: 1;
  source: "open-meteo";
  cityId: string;
  fetchedAt: string;
  timezone: "America/Toronto";
  hours: HourlyWeather[];
  days: DailyWeather[];
}

export interface SlotDetails {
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
  weatherLabel: string;
  sunset: string;
  meetsSunset: boolean;
}

export interface SlotRecommendation {
  cityId: City["id"];
  date: string;
  startHour: SlotStartHour;
  endHour: number;
  label: string;
  score: number;
  rating: Rating;
  reason: string;
  details: SlotDetails;
  isPast: boolean;
}

export interface DayForecast {
  date: string;
  daily: DailyWeather;
  slots: SlotRecommendation[];
  /** Score across the day's still-bookable windows; null once all have passed. */
  score: number | null;
  rating: Rating | null;
  rank: number | null;
  bestSlot: SlotRecommendation | null;
}

export interface ForecastCacheMeta {
  status: "fresh" | "refreshed" | "stale" | "uncached";
  stale: boolean;
  fetchedAt: string;
  expiresAt: string | null;
  notice: string | null;
}

export interface ForecastResponse {
  city: Pick<City, "id" | "name" | "area">;
  timezone: "America/Toronto";
  generatedAt: string;
  days: DayForecast[];
  rankedSlots: SlotRecommendation[];
  topSlots: SlotRecommendation[];
  weekSummary: string;
  cache: ForecastCacheMeta;
}
