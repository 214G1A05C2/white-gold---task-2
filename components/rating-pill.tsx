import type { Rating } from "@/lib/forecast-types";
import { RATING_LABELS } from "@/lib/rating";

const styles: Record<Rating, string> = {
  great: "border-moss/15 bg-moss-soft text-moss",
  good: "border-gold-300/40 bg-gold-50 text-gold-700",
  fair: "border-amber/15 bg-amber-soft text-amber",
  poor: "border-rust/15 bg-rust-soft text-rust",
};

const dots: Record<Rating, string> = {
  great: "bg-moss",
  good: "bg-gold-400",
  fair: "bg-amber",
  poor: "bg-rust",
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
