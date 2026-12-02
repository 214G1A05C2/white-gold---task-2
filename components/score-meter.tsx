import type { Rating } from "@/lib/forecast-types";

const barColors: Record<Rating, string> = {
  great: "bg-moss",
  good: "bg-gold-400",
  fair: "bg-amber",
  poor: "bg-rust",
};

interface ScoreMeterProps {
  score: number;
  rating: Rating;
  className?: string;
}

export function ScoreMeter({ score, rating, className = "" }: ScoreMeterProps) {
  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full bg-cream-200/80 ${className}`}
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
  great: "#5f9b78",
  good: "#d9b96f",
  fair: "#c08a3c",
  poor: "#c47a62",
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
          stroke={light ? "rgba(255,255,255,0.16)" : "rgba(23,33,29,0.08)"}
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
          light ? "text-gold-100" : "text-ink"
        }`}
      >
        {score}
      </span>
    </div>
  );
}
