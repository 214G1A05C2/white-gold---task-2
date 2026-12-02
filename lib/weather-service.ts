import "server-only";

import type { City } from "./cities";
import type { ForecastCacheMeta } from "./forecast-types";
import { fetchOpenMeteoDataset } from "./open-meteo";
import {
  WEATHER_CACHE_TTL_MINUTES,
  readWeatherCache,
  writeWeatherCache,
} from "./weather-cache";

export interface WeatherResult {
  dataset: Awaited<ReturnType<typeof fetchOpenMeteoDataset>>;
  cache: ForecastCacheMeta;
}

const inFlight = new Map<string, Promise<WeatherResult>>();

/**
 * The only place that calls Open-Meteo. A fresh Supabase row is served
 * immediately; a stale row is kept as a fallback if the live request fails.
 * Concurrent requests for the same city share one in-flight fetch.
 */
export async function getWeatherDataset(
  city: City,
  options: { force?: boolean; now?: Date } = {},
): Promise<WeatherResult> {
  const force = options.force ?? false;
  const now = options.now ?? new Date();
  const key = `${city.id}:${force ? "force" : "normal"}`;

  const existing = inFlight.get(key);
  if (existing) return existing;

  const promise = loadWeather(city, force, now).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}

async function loadWeather(
  city: City,
  force: boolean,
  now: Date,
): Promise<WeatherResult> {
  const cached = await readWeatherCache(city.id);
  const isFresh = cached ? new Date(cached.expiresAt).getTime() > now.getTime() : false;

  if (cached && isFresh && !force) {
    return {
      dataset: cached.dataset,
      cache: {
        status: "fresh",
        stale: false,
        fetchedAt: cached.fetchedAt,
        expiresAt: cached.expiresAt,
        notice: null,
      },
    };
  }

  try {
    const dataset = await fetchOpenMeteoDataset(city, now);
    const expiresAt = await writeWeatherCache(dataset, now);

    return {
      dataset,
      cache: {
        status: cached ? "refreshed" : "uncached",
        stale: false,
        fetchedAt: dataset.fetchedAt,
        expiresAt:
          expiresAt ??
          new Date(now.getTime() + WEATHER_CACHE_TTL_MINUTES * 60_000).toISOString(),
        notice: null,
      },
    };
  } catch (error) {
    if (cached) {
      const stale = !isFresh;
      return {
        dataset: cached.dataset,
        cache: {
          status: "stale",
          stale,
          fetchedAt: cached.fetchedAt,
          expiresAt: cached.expiresAt,
          notice: stale
            ? null
            : "We couldn't refresh just now. This is the last forecast we saved.",
        },
      };
    }

    const message = error instanceof Error ? error.message : "Unknown weather error";
    console.error(`[weather] Open-Meteo failed for ${city.id}:`, message);
    throw error;
  }
}
