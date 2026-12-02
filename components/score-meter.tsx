import type { Rating } from "@/lib/forecast-types";

const barColors: Record<Rating, string> = {
  great: "bg-success",
  good: "bg-brand-400",
  fair: "bg-warning",
  poor: "bg-danger",
};

interface ScoreMeterProps {
  score: number;
  rating: Rating;
  className?: string;
}

export function ScoreMeter({ score, rating, className = "" }: ScoreMeterProps) {
  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full bg-mist-200/80 ${className}`}
      role="img"
      aria-label={`Weather score ${score} out of 100`}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${barColors[rating]}`}
        style={{ width: `${Math.max(4, score)}%` }}
      />
    </div>
  );
}

interface ScoreRingProps {
  score: number;
  rating: Rating;
  size?: number;
  className?: string;
  light?: boolean;
}

const ringColors: Record<Rating, string> = {
  great: "#0f766e",
  good: "#2f8cef",
  fair: "#b45309",
  poor: "#b42318",
};

export function ScoreRing({
  score,
  rating,
  size = 56,
  className = "",
  light = false,
}: ScoreRingProps) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={light ? "rgba(255,255,255,0.16)" : "rgba(11,31,51,0.08)"}
          strokeWidth="4"
        />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={ringColors[rating]}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className={`absolute text-sm font-bold tabular-nums ${
          light ? "text-brand-100" : "text-ink"
        }`}
      >
        {score}
      </span>
    </div>
  );
}
