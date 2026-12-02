import type { Rating } from "./forecast-types";

export const RATING_LABELS: Record<Rating, string> = {
  great: "Great",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
};

export const RATING_ORDER: Record<Rating, number> = {
  poor: 0,
  fair: 1,
  good: 2,
  great: 3,
};

export function ratingFromScore(score: number): Rating {
  if (score >= 85) return "great";
  if (score >= 70) return "good";
  if (score >= 50) return "fair";
  return "poor";
}
