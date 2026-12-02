import "server-only";

import { findCity, getCity, type CityId } from "./cities";
import type { Rating, SlotRecommendation } from "./forecast-types";
import { compareForecastToBooking } from "./forecast-trend";
import {
  deleteLocalShowing,
  insertLocalShowing,
  isLocalShowingsStoreEnabled,
  listLocalShowings,
  type LocalShowingRow,
} from "./local-showings-store";
import { buildSlotLookup } from "./recommend";
import { RATING_LABELS } from "./rating";
import type {
  BookedSnapshot,
  SavedShowing,
  ShowingsResponse,
  ShowingsStorage,
} from "./showings-types";
import { getSlot, isSlotStartHour } from "./slots";
import { getSupabaseAdmin } from "./supabase";
import {
  isShowingHappeningNow,
  isShowingUpcoming,
  torontoDateKey,
} from "./time";
import type { NewShowingInput } from "./validation";
import { getWeatherDataset } from "./weather-service";

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured.");
    this.name = "StorageNotConfiguredError";
  }
}

export class StorageError extends Error {
  constructor(message = "Storage request failed.") {
    super(message);
    this.name = "StorageError";
  }
}

interface ShowingRow {
  id: string;
  property_address: string;
  city_id: string;
  showing_date: string;
  slot_start_hour: number;
  agent_name: string;
  booked_score: number | null;
  booked_rating: string | null;
  booked_reason: string | null;
  booked_weather: unknown;
  created_at: string;
}

function toSnapshot(row: ShowingRow): BookedSnapshot | null {
  if (
    row.booked_score === null ||
    row.booked_rating === null ||
    !(row.booked_rating in RATING_LABELS)
  ) {
    return null;
  }
  return {
    score: row.booked_score,
    rating: row.booked_rating as Rating,
    reason: row.booked_reason ?? "",
  };
}

interface CityForecastContext {
  lookup: Map<string, SlotRecommendation>;
  stale: boolean;
  available: boolean;
}

async function loadCityContexts(
  cityIds: CityId[],
  now: Date,
): Promise<Map<CityId, CityForecastContext>> {
  const entries = await Promise.all(
    [...new Set(cityIds)].map(async (cityId): Promise<[CityId, CityForecastContext]> => {
      try {
        const city = getCity(cityId);
        const result = await getWeatherDataset(city, { now });
        return [
          cityId,
          {
            lookup: buildSlotLookup(result.dataset, now),
            stale: result.cache.stale,
            available: true,
          },
        ];
      } catch (error) {
        console.error(
          `[showings] forecast unavailable for ${cityId}:`,
          error instanceof Error ? error.message : error,
        );
        return [cityId, { lookup: new Map(), stale: false, available: false }];
      }
    }),
  );

  return new Map(entries);
}

export async function listUpcomingShowings(
  now: Date = new Date(),
): Promise<ShowingsResponse> {
  const supabase = getSupabaseAdmin();
  const useLocalStore = !supabase && isLocalShowingsStoreEnabled();
  if (!supabase && !useLocalStore) throw new StorageNotConfiguredError();

  const today = torontoDateKey(now);
  let rows: ShowingRow[];

  if (supabase) {
    const { data, error } = await supabase
      .from("showings")
      .select(
        "id, property_address, city_id, showing_date, slot_start_hour, agent_name, booked_score, booked_rating, booked_reason, booked_weather, created_at",
      )
      .gte("showing_date", today)
      .order("showing_date", { ascending: true })
      .order("slot_start_hour", { ascending: true })
      .limit(100);

    if (error) {
      console.error("[showings] list failed:", error.message);
      throw new StorageError();
    }
    rows = (data ?? []) as ShowingRow[];
  } else {
    try {
      const localRows: LocalShowingRow[] = await listLocalShowings(today);
      rows = localRows;
    } catch (error) {
      console.error(
        "[showings] local store read failed:",
        error instanceof Error ? error.message : error,
      );
      throw new StorageError("Local showing storage is unavailable.");
    }
  }

  const validRows = rows.filter(
    (row) =>
      findCity(row.city_id) !== undefined && isSlotStartHour(row.slot_start_hour),
  );

  const upcomingRows = validRows.filter((row) => {
    const slot = getSlot(row.slot_start_hour);
    return (
      slot !== undefined &&
      isShowingUpcoming(row.showing_date, slot.startHour, slot.endHour, now)
    );
  });

  const cityIds = upcomingRows.map((row) => row.city_id as CityId);
  const contexts = await loadCityContexts(cityIds, now);

  const showings: SavedShowing[] = upcomingRows.map((row) => {
    const cityId = row.city_id as CityId;
    const city = getCity(cityId);
    const slot = getSlot(row.slot_start_hour)!;
    const context = contexts.get(cityId);
    const current =
      context?.lookup.get(`${row.showing_date}:${row.slot_start_hour}`) ?? null;
    const booked = toSnapshot(row);
    const trend = compareForecastToBooking(booked, current);

    return {
      id: row.id,
      propertyAddress: row.property_address,
      cityId,
      cityName: city.name,
      showingDate: row.showing_date,
      startHour: slot.startHour,
      endHour: slot.endHour,
      slotLabel: slot.label,
      agentName: row.agent_name,
      createdAt: row.created_at,
      booked,
      current,
      trend: trend.trend,
      trendDelta: trend.delta,
      isHappeningNow: isShowingHappeningNow(
        row.showing_date,
        slot.startHour,
        slot.endHour,
        now,
      ),
      forecastStatus: current
        ? context?.stale
          ? "stale"
          : "available"
        : "unavailable",
    };
  });

  return {
    showings,
    generatedAt: now.toISOString(),
    storage: supabase ? "supabase" : "local",
  };
}

export interface CreateShowingResult {
  id: string;
  forecastSaved: boolean;
  storage: ShowingsStorage;
}

export async function createShowing(
  input: NewShowingInput,
  now: Date = new Date(),
): Promise<CreateShowingResult> {
  const supabase = getSupabaseAdmin();
  const useLocalStore = !supabase && isLocalShowingsStoreEnabled();
  if (!supabase && !useLocalStore) throw new StorageNotConfiguredError();

  const city = getCity(input.cityId);
  const slot = getSlot(input.startHour);
  if (!slot) throw new StorageError("Invalid showing slot.");

  // A forecast failure must not lose the realtor's booking. Save the intent
  // and show "forecast unavailable" until the API recovers.
  let current: SlotRecommendation | null = null;
  let bookedWeather: Record<string, unknown> | null = null;
  try {
    const result = await getWeatherDataset(city, { now });
    const lookup = buildSlotLookup(result.dataset, now);
    current = lookup.get(`${input.showingDate}:${input.startHour}`) ?? null;
    if (current) {
      bookedWeather = {
        tempC: current.details.tempC,
        precipProbability: current.details.precipProbability,
        windKmh: current.details.windKmh,
        weatherCode: current.details.weatherCode,
        weatherLabel: current.details.weatherLabel,
      };
    }
  } catch (error) {
    console.warn(
      "[showings] saving without a forecast snapshot:",
      error instanceof Error ? error.message : error,
    );
  }

  if (supabase) {
    const { data, error } = await supabase
      .from("showings")
      .insert({
        property_address: input.propertyAddress,
        city_id: input.cityId,
        showing_date: input.showingDate,
        slot_start_hour: input.startHour,
        agent_name: input.agentName,
        booked_score: current?.score ?? null,
        booked_rating: current?.rating ?? null,
        booked_reason: current?.reason ?? null,
        booked_weather: bookedWeather,
      })
      .select("id")
      .single<{ id: string }>();

    if (error || !data) {
      console.error("[showings] insert failed:", error?.message);
      throw new StorageError();
    }

    return {
      id: data.id,
      forecastSaved: current !== null,
      storage: "supabase",
    };
  }

  try {
    const id = await insertLocalShowing({
      property_address: input.propertyAddress,
      city_id: input.cityId,
      showing_date: input.showingDate,
      slot_start_hour: input.startHour,
      agent_name: input.agentName,
      booked_score: current?.score ?? null,
      booked_rating: current?.rating ?? null,
      booked_reason: current?.reason ?? null,
      booked_weather: bookedWeather,
    });

    return {
      id,
      forecastSaved: current !== null,
      storage: "local",
    };
  } catch (error) {
    console.error(
      "[showings] local store write failed:",
      error instanceof Error ? error.message : error,
    );
    throw new StorageError("Local showing storage is unavailable.");
  }
}

export async function deleteShowing(id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const useLocalStore = !supabase && isLocalShowingsStoreEnabled();
  if (!supabase && !useLocalStore) throw new StorageNotConfiguredError();

  if (!supabase) {
    try {
      return await deleteLocalShowing(id);
    } catch (error) {
      console.error(
        "[showings] local store delete failed:",
        error instanceof Error ? error.message : error,
      );
      throw new StorageError("Local showing storage is unavailable.");
    }
  }

  const { data, error } = await supabase
    .from("showings")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (error) {
    console.error("[showings] delete failed:", error.message);
    throw new StorageError();
  }
  return data !== null;
}
