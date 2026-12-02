import type { CityId } from "./cities";
import type { Rating, SlotRecommendation } from "./forecast-types";
import type { SlotStartHour } from "./slots";

export type ForecastTrend = "worsened" | "improved" | "steady" | "unknown";

export interface BookedSnapshot {
  score: number;
  rating: Rating;
  reason: string;
}

export interface SavedShowing {
  id: string;
  propertyAddress: string;
  cityId: CityId;
  cityName: string;
  showingDate: string;
  startHour: SlotStartHour;
  endHour: number;
  slotLabel: string;
  agentName: string;
  createdAt: string;
  booked: BookedSnapshot | null;
  current: SlotRecommendation | null;
  trend: ForecastTrend;
  trendDelta: number | null;
  isHappeningNow: boolean;
  forecastStatus: "available" | "stale" | "unavailable";
}

export type ShowingsStorage = "supabase" | "local";

export interface ShowingsResponse {
  showings: SavedShowing[];
  generatedAt: string;
  storage: ShowingsStorage;
}

export interface ApiError {
  error: string;
  code?: string;
  fields?: Record<string, string>;
}
