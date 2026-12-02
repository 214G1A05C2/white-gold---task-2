import type { ForecastTrend } from "./showings-types";
import type { Rating } from "./forecast-types";
import { RATING_ORDER } from "./rating";

export interface TrendResult {
  trend: ForecastTrend;
  delta: number | null;
}

/**
 * A booking is "worsened" when it now looks bad, or when it has dropped by
 * 15+ points. Comparing against the score saved at booking time means an
 * agent who knowingly booked a fair-weather day isn't falsely alarmed.
 */
export function compareForecastToBooking(
  booked: { score: number; rating: Rating } | null,
  current: { score: number; rating: Rating } | null,
): TrendResult {
  if (!booked || !current) {
    return { trend: "unknown", delta: null };
  }

  const delta = current.score - booked.score;
  const ratingDelta = RATING_ORDER[current.rating] - RATING_ORDER[booked.rating];

  if (
    (current.rating === "poor" && booked.rating !== "poor") ||
    delta <= -15 ||
    ratingDelta <= -2
  ) {
    return { trend: "worsened", delta };
  }

  if (delta >= 15 || ratingDelta >= 2) {
    return { trend: "improved", delta };
  }

  return { trend: "steady", delta };
}
