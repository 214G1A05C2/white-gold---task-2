import type { DayForecast, SlotRecommendation } from "@/lib/forecast-types";
import { RATING_LABELS } from "@/lib/rating";
import {
  formatMonthDay,
  formatWeekday,
  isTodayOrTomorrow,
} from "@/lib/time";
import { describeWeatherCode } from "@/lib/weather-codes";
import { DropletIcon, WindIcon } from "./icons";
import { RatingPill } from "./rating-pill";
import { ScoreMeter, ScoreRing } from "./score-meter";
import { WeatherIcon } from "./weather-icon";

interface DayCardProps {
  day: DayForecast;
  isOpen: boolean;
  onToggle: () => void;
  onBook: (slot: SlotRecommendation) => void;
}

function SlotRow({
  slot,
  rank,
  onBook,
}: {
  slot: SlotRecommendation;
  rank: number;
  onBook: (slot: SlotRecommendation) => void;
}) {
  const code = describeWeatherCode(slot.details.weatherCode);
  const isBest = rank === 1;

  return (
    <div
      className={`rounded-2xl border px-4 py-4 transition ${
        isBest
          ? "border-gold-300/50 bg-gold-50/60"
          : "border-cream-200/80 bg-white/55 hover:border-cream-300"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <span
            className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
              isBest ? "bg-gold-500 text-white" : "bg-cream-100 text-muted"
            }`}
            aria-label={`Rank ${rank} for this day`}
          >
            {rank}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold tracking-tight text-ink">{slot.label}</p>
              {isBest && (
                <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  Best
                </span>
              )}
            </div>

            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{slot.reason}</p>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <WeatherIcon kind={code.kind} className="h-3.5 w-3.5 text-gold-600" />
                {slot.details.weatherLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DropletIcon className="h-3.5 w-3.5" />
                {slot.details.precipProbability}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <WindIcon className="h-3.5 w-3.5" />
                {slot.details.windKmh} km/h
              </span>
              <span>{Math.round(slot.details.tempC)}°C</span>
            </div>

            <div className="mt-3 flex max-w-xs items-center gap-3">
              <ScoreMeter score={slot.score} rating={slot.rating} />
              <span className="w-7 shrink-0 text-right text-xs font-bold tabular-nums text-ink">
                {slot.score}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pl-10 sm:flex-col sm:items-end sm:pl-0">
          <RatingPill rating={slot.rating} />
          <button
            type="button"
            onClick={() => onBook(slot)}
            className="min-h-9 rounded-full border border-cream-300 bg-white px-3.5 text-xs font-bold text-ink transition hover:border-gold-300 hover:bg-gold-50"
            aria-label={`Book ${slot.label} on ${formatWeekday(slot.date, "long")}, ${formatMonthDay(slot.date)}`}
          >
            Book
          </button>
        </div>
      </div>
    </div>
  );
}

export function DayCard({ day, isOpen, onToggle, onBook }: DayCardProps) {
  const dayCode = describeWeatherCode(day.daily.weatherCode);
  const relative = isTodayOrTomorrow(day.date);
  const upcoming = day.slots.filter((slot) => !slot.isPast);
  const pastCount = day.slots.length - upcoming.length;
  const panelId = `day-panel-${day.date}`;

  return (
    <article className="surface overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full items-center gap-4 p-4 text-left transition hover:bg-white/60 sm:p-5"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-50 text-gold-600">
          <WeatherIcon kind={dayCode.kind} className="h-7 w-7" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-display text-xl leading-tight tracking-tight text-ink">
              {relative ?? formatWeekday(day.date, "long")}
            </h3>
            <span className="text-sm text-muted">{formatMonthDay(day.date)}</span>
            {day.rank !== null && (
              <span className="rounded-full bg-cream-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                #{day.rank} day
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted sm:text-sm">
            <span>{dayCode.label}</span>
            <span className="text-cream-300" aria-hidden="true">
              |
            </span>
            <span>
              {Math.round(day.daily.tempMaxC ?? 0)}° / {Math.round(day.daily.tempMinC ?? 0)}°
            </span>
            <span className="inline-flex items-center gap-1">
              <DropletIcon className="h-3.5 w-3.5" />
              {Math.round(day.daily.precipProbabilityMax ?? 0)}%
            </span>
          </div>
        </div>

        <div className="hidden items-center gap-3 sm:flex">
          {day.score !== null && day.rating !== null ? (
            <>
              <ScoreRing score={day.score} rating={day.rating} size={46} />
              <RatingPill rating={day.rating} />
            </>
          ) : (
            <span className="text-xs font-medium text-muted">Done for today</span>
          )}
        </div>

        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cream-200 bg-white text-muted transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
            <path
              d="m6 9 6 6 6-6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>

      <div
        className={`grid border-t border-cream-200/80 transition-[grid-template-rows] duration-300 ${
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div id={panelId} className="space-y-2.5 p-3 sm:p-5">
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                Time slots · ranked best to worst
              </p>
              {day.score !== null && day.rating !== null && (
                <span className="text-xs font-semibold text-muted sm:hidden">
                  Day {day.score} · {RATING_LABELS[day.rating]}
                </span>
              )}
            </div>

            {upcoming.length === 0 && (
              <p className="rounded-2xl border border-dashed border-cream-300 bg-cream-50 px-4 py-6 text-center text-sm text-muted">
                All of today&apos;s showing windows have passed. Check tomorrow&apos;s
                forecast above.
              </p>
            )}

            {upcoming.map((slot, index) => (
              <SlotRow
                key={`${slot.date}-${slot.startHour}`}
                slot={slot}
                rank={index + 1}
                onBook={onBook}
              />
            ))}

            {pastCount > 0 && upcoming.length > 0 && (
              <p className="px-1 pt-1 text-xs text-muted">
                {pastCount} earlier {pastCount === 1 ? "window has" : "windows have"} passed
                today.
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
