import type { City } from "./cities";
import type {
  DailyWeather,
  HourlyWeather,
  WeatherDataset,
} from "./forecast-types";
import { TORONTO_TIME_ZONE } from "./time";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const FORECAST_DAYS = 14;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_ATTEMPTS = 2;

const HOURLY_VARIABLES = [
  "temperature_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "weather_code",
  "cloud_cover",
  "wind_speed_10m",
  "wind_gusts_10m",
  "relative_humidity_2m",
  "visibility",
  "uv_index",
] as const;

const DAILY_VARIABLES = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "sunrise",
  "sunset",
  "precipitation_probability_max",
  "wind_speed_10m_max",
  "uv_index_max",
] as const;

type NumericArray = (number | null)[];

interface OpenMeteoResponse {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  hourly?: {
    time?: string[];
    temperature_2m?: NumericArray;
    apparent_temperature?: NumericArray;
    precipitation_probability?: NumericArray;
    precipitation?: NumericArray;
    weather_code?: NumericArray;
    cloud_cover?: NumericArray;
    wind_speed_10m?: NumericArray;
    wind_gusts_10m?: NumericArray;
    relative_humidity_2m?: NumericArray;
    visibility?: NumericArray;
    uv_index?: NumericArray;
  };
  daily?: {
    time?: string[];
    weather_code?: NumericArray;
    temperature_2m_max?: NumericArray;
    temperature_2m_min?: NumericArray;
    sunrise?: string[];
    sunset?: string[];
    precipitation_probability_max?: NumericArray;
    wind_speed_10m_max?: NumericArray;
    uv_index_max?: NumericArray;
  };
  error?: boolean;
  reason?: string;
}

export class WeatherApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WeatherApiError";
  }
}

function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function requireArray<T>(value: T[] | undefined, name: string): T[] {
  if (!Array.isArray(value)) {
    throw new WeatherApiError(`Open-Meteo response is missing ${name}`);
  }
  return value;
}

function buildUrl(city: City): string {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    hourly: HOURLY_VARIABLES.join(","),
    daily: DAILY_VARIABLES.join(","),
    timezone: TORONTO_TIME_ZONE,
    forecast_days: String(FORECAST_DAYS),
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
  });
  return `${OPEN_METEO_URL}?${params.toString()}`;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestOpenMeteo(city: City): Promise<OpenMeteoResponse> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(buildUrl(city), {
        signal: controller.signal,
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "User-Agent": "ShowingDayPlanner/1.0 (GTA showing assessment)",
        },
      });

      if (!response.ok) {
        // Retry server errors once, but fail fast on a bad request.
        if (response.status >= 500 && attempt < MAX_ATTEMPTS) {
          lastError = new WeatherApiError(`Open-Meteo returned ${response.status}`);
          await wait(350);
          continue;
        }
        throw new WeatherApiError(`Open-Meteo returned ${response.status}`);
      }

      const json = (await response.json()) as OpenMeteoResponse;
      if (json.error) {
        throw new WeatherApiError(json.reason ?? "Open-Meteo rejected the request");
      }
      return json;
    } catch (error) {
      lastError =
        error instanceof DOMException && error.name === "AbortError"
          ? new WeatherApiError("Open-Meteo request timed out")
          : error;
      if (attempt < MAX_ATTEMPTS) {
        await wait(350);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new WeatherApiError("Open-Meteo request failed");
}

/**
 * Normalizes Open-Meteo's column-oriented response into rows. Only the
 * showing-day hours (9 AM–6 PM) are kept: that cuts the cached payload
 * roughly in half without losing anything the planner uses.
 */
export function normalizeOpenMeteo(
  city: City,
  response: OpenMeteoResponse,
  fetchedAt: Date = new Date(),
): WeatherDataset {
  const hourly = response.hourly;
  if (!hourly) {
    throw new WeatherApiError("Open-Meteo response is missing hourly data");
  }
  const daily = response.daily;
  if (!daily) {
    throw new WeatherApiError("Open-Meteo response is missing daily data");
  }

  const times = requireArray(hourly.time, "hourly.time");
  const temps = requireArray(hourly.temperature_2m, "hourly.temperature_2m");
  const feels = requireArray(hourly.apparent_temperature, "hourly.apparent_temperature");
  const precipProb = requireArray(
    hourly.precipitation_probability,
    "hourly.precipitation_probability",
  );
  const precip = requireArray(hourly.precipitation, "hourly.precipitation");
  const codes = requireArray(hourly.weather_code, "hourly.weather_code");
  const clouds = requireArray(hourly.cloud_cover, "hourly.cloud_cover");
  const winds = requireArray(hourly.wind_speed_10m, "hourly.wind_speed_10m");
  const gusts = requireArray(hourly.wind_gusts_10m, "hourly.wind_gusts_10m");
  const humidity = requireArray(
    hourly.relative_humidity_2m,
    "hourly.relative_humidity_2m",
  );
  const visibility = requireArray(hourly.visibility, "hourly.visibility");
  const uv = requireArray(hourly.uv_index, "hourly.uv_index");

  if (times.length === 0) {
    throw new WeatherApiError("Open-Meteo returned no hourly times");
  }

  const hours: HourlyWeather[] = [];
  for (let index = 0; index < times.length; index += 1) {
    const time = times[index];
    if (typeof time !== "string" || time.length < 13) {
      continue;
    }
    const hour = Number(time.slice(11, 13));
    if (!Number.isFinite(hour) || hour < 9 || hour > 18) {
      continue;
    }

    hours.push({
      date: time.slice(0, 10),
      hour,
      tempC: numeric(temps[index]),
      feelsLikeC: numeric(feels[index]),
      precipProbability: numeric(precipProb[index]),
      precipMm: numeric(precip[index]),
      weatherCode: numeric(codes[index]),
      cloudCover: numeric(clouds[index]),
      windKmh: numeric(winds[index]),
      gustKmh: numeric(gusts[index]),
      humidity: numeric(humidity[index]),
      visibilityKm:
        numeric(visibility[index]) === null
          ? null
          : Math.round((numeric(visibility[index]) as number) / 100) / 10,
      uvIndex: numeric(uv[index]),
    });
  }

  if (hours.length === 0) {
    throw new WeatherApiError("Open-Meteo returned no daytime hourly data");
  }

  const dailyTimes = requireArray(daily.time, "daily.time");
  const dailyCodes = requireArray(daily.weather_code, "daily.weather_code");
  const dailyMax = requireArray(
    daily.temperature_2m_max,
    "daily.temperature_2m_max",
  );
  const dailyMin = requireArray(
    daily.temperature_2m_min,
    "daily.temperature_2m_min",
  );
  const sunrises = requireArray(daily.sunrise, "daily.sunrise");
  const sunsets = requireArray(daily.sunset, "daily.sunset");
  const dailyPrecip = requireArray(
    daily.precipitation_probability_max,
    "daily.precipitation_probability_max",
  );
  const dailyWind = requireArray(daily.wind_speed_10m_max, "daily.wind_speed_10m_max");
  const dailyUv = requireArray(daily.uv_index_max, "daily.uv_index_max");

  const days: DailyWeather[] = dailyTimes.map((date, index) => ({
    date,
    weatherCode: numeric(dailyCodes[index]),
    tempMaxC: numeric(dailyMax[index]),
    tempMinC: numeric(dailyMin[index]),
    sunrise: sunrises[index] ?? `${date}T07:00`,
    sunset: sunsets[index] ?? `${date}T17:00`,
    precipProbabilityMax: numeric(dailyPrecip[index]),
    windMaxKmh: numeric(dailyWind[index]),
    uvMax: numeric(dailyUv[index]),
  }));

  if (days.length === 0) {
    throw new WeatherApiError("Open-Meteo returned no daily forecast");
  }

  return {
    version: 1,
    source: "open-meteo",
    cityId: city.id,
    fetchedAt: fetchedAt.toISOString(),
    timezone: TORONTO_TIME_ZONE,
    hours,
    days,
  };
}

export async function fetchOpenMeteoDataset(
  city: City,
  fetchedAt: Date = new Date(),
): Promise<WeatherDataset> {
  const response = await requestOpenMeteo(city);
  return normalizeOpenMeteo(city, response, fetchedAt);
}

export function isWeatherDataset(value: unknown): value is WeatherDataset {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<WeatherDataset>;
  return (
    candidate.version === 1 &&
    candidate.source === "open-meteo" &&
    typeof candidate.cityId === "string" &&
    typeof candidate.fetchedAt === "string" &&
    candidate.timezone === TORONTO_TIME_ZONE &&
    Array.isArray(candidate.hours) &&
    candidate.hours.length > 0 &&
    Array.isArray(candidate.days) &&
    candidate.days.length > 0
  );
}
