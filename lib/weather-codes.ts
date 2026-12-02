export type WeatherKind =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "freezing"
  | "snow"
  | "storm";

export interface WeatherCodeInfo {
  label: string;
  kind: WeatherKind;
  /** 0 = pleasant, 7 = dangerous. Used for scoring and icon selection. */
  severity: number;
}

const WEATHER_CODES: Record<number, WeatherCodeInfo> = {
  0: { label: "Clear sky", kind: "clear", severity: 0 },
  1: { label: "Mainly clear", kind: "clear", severity: 0 },
  2: { label: "Partly cloudy", kind: "partly", severity: 0 },
  3: { label: "Overcast", kind: "cloudy", severity: 1 },
  45: { label: "Fog", kind: "fog", severity: 3 },
  48: { label: "Freezing fog", kind: "fog", severity: 4 },
  51: { label: "Light drizzle", kind: "drizzle", severity: 2 },
  53: { label: "Drizzle", kind: "drizzle", severity: 2 },
  55: { label: "Heavy drizzle", kind: "drizzle", severity: 3 },
  56: { label: "Freezing drizzle", kind: "freezing", severity: 4 },
  57: { label: "Heavy freezing drizzle", kind: "freezing", severity: 5 },
  61: { label: "Light rain", kind: "rain", severity: 2 },
  63: { label: "Rain", kind: "rain", severity: 3 },
  65: { label: "Heavy rain", kind: "rain", severity: 4 },
  66: { label: "Freezing rain", kind: "freezing", severity: 5 },
  67: { label: "Heavy freezing rain", kind: "freezing", severity: 6 },
  71: { label: "Light snow", kind: "snow", severity: 3 },
  73: { label: "Snow", kind: "snow", severity: 4 },
  75: { label: "Heavy snow", kind: "snow", severity: 5 },
  77: { label: "Snow grains", kind: "snow", severity: 4 },
  80: { label: "Light showers", kind: "rain", severity: 2 },
  81: { label: "Showers", kind: "rain", severity: 3 },
  82: { label: "Heavy showers", kind: "rain", severity: 4 },
  85: { label: "Snow showers", kind: "snow", severity: 4 },
  86: { label: "Heavy snow showers", kind: "snow", severity: 5 },
  95: { label: "Thunderstorm", kind: "storm", severity: 6 },
  96: { label: "Thunderstorm with hail", kind: "storm", severity: 7 },
  99: { label: "Severe thunderstorm with hail", kind: "storm", severity: 7 },
};

export function describeWeatherCode(code: number | null | undefined): WeatherCodeInfo {
  if (code === null || code === undefined) {
    return { label: "No forecast", kind: "cloudy", severity: 0 };
  }
  return WEATHER_CODES[code] ?? { label: "Mixed weather", kind: "cloudy", severity: 1 };
}

export function isPrecipitationCode(code: number): boolean {
  const kind = describeWeatherCode(code).kind;
  return kind === "drizzle" || kind === "rain" || kind === "freezing" || kind === "snow";
}
