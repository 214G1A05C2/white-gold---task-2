import "server-only";

import { getCity, type CityId } from "./cities";
import type { ForecastResponse } from "./forecast-types";
import { buildForecast } from "./recommend";
import { getWeatherDataset } from "./weather-service";

export async function getCityForecast(
  cityId: CityId,
  options: { force?: boolean; now?: Date } = {},
): Promise<ForecastResponse> {
  const city = getCity(cityId);
  const result = await getWeatherDataset(city, options);
  return buildForecast(city, result.dataset, {
    now: options.now,
    cache: result.cache,
  });
}
