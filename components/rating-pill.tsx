import type { Rating } from "@/lib/forecast-types";
import { RATING_LABELS } from "@/lib/rating";

const styles: Record<Rating, string> = {
  great: "border-success/15 bg-success-soft text-success",
  good: "border-brand-300/40 bg-brand-50 text-brand-700",
  fair: "border-warning/15 bg-warning-soft text-warning",
  poor: "border-danger/15 bg-danger-soft text-danger",
};

const dots: Record<Rating, string> = {
  great: "bg-success",
  good: "bg-brand-400",
  fair: "bg-warning",
  poor: "bg-danger",
};

interface RatingPillProps {
  rating: Rating;
  size?: "sm" | "md";
  className?: string;
}

export function RatingPill({ rating, size = "sm", className = "" }: RatingPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs"
      } ${styles[rating]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[rating]}`} aria-hidden="true" />
      {RATING_LABELS[rating]}
    </span>
  );
}
