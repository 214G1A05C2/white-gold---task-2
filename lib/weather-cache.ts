import "server-only";

import type { WeatherDataset } from "./forecast-types";
import { isWeatherDataset } from "./open-meteo";
import { getSupabaseAdmin } from "./supabase";

export const WEATHER_CACHE_TTL_MINUTES = 30;

export interface CachedWeather {
  dataset: WeatherDataset;
  fetchedAt: string;
  expiresAt: string;
}

interface WeatherCacheRow {
  city_id: string;
  payload: unknown;
  fetched_at: string;
  expires_at: string;
}

export async function readWeatherCache(cityId: string): Promise<CachedWeather | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("weather_cache")
    .select("city_id, payload, fetched_at, expires_at")
    .eq("city_id", cityId)
    .maybeSingle<WeatherCacheRow>();

  if (error) {
    console.error("[weather-cache] read failed:", error.message);
    return null;
  }
  if (!data || !isWeatherDataset(data.payload)) {
    return null;
  }
  if (data.payload.cityId !== cityId) {
    return null;
  }

  return {
    dataset: data.payload,
    fetchedAt: data.fetched_at,
    expiresAt: data.expires_at,
  };
}

export async function writeWeatherCache(
  dataset: WeatherDataset,
  now: Date = new Date(),
): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const expiresAt = new Date(
    now.getTime() + WEATHER_CACHE_TTL_MINUTES * 60 * 1000,
  ).toISOString();

  const { error } = await supabase.from("weather_cache").upsert(
    {
      city_id: dataset.cityId,
      payload: dataset,
      fetched_at: dataset.fetchedAt,
      expires_at: expiresAt,
    },
    { onConflict: "city_id" },
  );

  if (error) {
    // A cache write failure must not stop a realtor seeing the forecast.
    console.error("[weather-cache] write failed:", error.message);
    return null;
  }

  return expiresAt;
}
