import type { SlotRecommendation } from "@/lib/forecast-types";
import {
  formatMonthDay,
  formatWeekday,
  isTodayOrTomorrow,
} from "@/lib/time";
import { describeWeatherCode } from "@/lib/weather-codes";
import { DropletIcon, PlusIcon, WindIcon } from "./icons";
import { RatingPill } from "./rating-pill";
import { ScoreMeter, ScoreRing } from "./score-meter";
import { WeatherIcon } from "./weather-icon";

interface BestWindowsProps {
  slots: SlotRecommendation[];
  onBook: (slot: SlotRecommendation) => void;
}

function DateLine({ slot }: { slot: SlotRecommendation }) {
  const relative = isTodayOrTomorrow(slot.date);
  return (
    <p className="text-sm font-medium opacity-75">
      {relative ? `${relative} · ` : `${formatWeekday(slot.date, "long")} · `}
      {formatMonthDay(slot.date)}
    </p>
  );
}

function Details({ slot, light = false }: { slot: SlotRecommendation; light?: boolean }) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium ${
        light ? "text-brand-100/80" : "text-muted"
      }`}
    >
      <span className="inline-flex items-center gap-1.5">
        <DropletIcon className="h-3.5 w-3.5" />
        {slot.details.precipProbability}% rain
      </span>
      <span className="inline-flex items-center gap-1.5">
        <WindIcon className="h-3.5 w-3.5" />
        {slot.details.windKmh} km/h
      </span>
      <span>{Math.round(slot.details.tempC)}°C</span>
    </div>
  );
}

export function BestWindows({ slots, onBook }: BestWindowsProps) {
  if (slots.length === 0) {
    return (
      <div className="surface-flat p-6 text-sm text-muted">
        There are no bookable windows in the next seven days. Refresh the forecast in a
        few minutes.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {slots.map((slot, index) => {
        const code = describeWeatherCode(slot.details.weatherCode);
        const isTop = index === 0;

        if (isTop) {
          return (
            <article
              key={`${slot.date}-${slot.startHour}`}
              className="surface-dark relative overflow-hidden p-6 md:col-span-1"
            >
              <div
                className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full border border-brand-300/15"
                aria-hidden="true"
              />
              <div className="relative">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow !text-brand-300">Top pick</p>
                    <DateLine slot={slot} />
                  </div>
                  <ScoreRing score={slot.score} rating={slot.rating} light size={58} />
                </div>

                <div className="mt-7 flex items-start gap-4">
                  <WeatherIcon
                    kind={code.kind}
                    className="weather-glow-clear mt-1 h-10 w-10 shrink-0 text-brand-200"
                    strokeWidth={1.4}
                  />
                  <div>
                    <h3 className="font-display text-3xl leading-none tracking-tight">
                      {slot.label}
                    </h3>
                    <div className="mt-3">
                      <RatingPill rating={slot.rating} className="!border-white/15 !bg-white/10 !text-brand-100" />
                    </div>
                  </div>
                </div>

                <p className="mt-5 min-h-10 text-sm leading-relaxed text-brand-50/90">
                  {slot.reason}
                </p>

                <div className="mt-5">
                  <Details slot={slot} light />
                </div>

                <button
                  type="button"
                  onClick={() => onBook(slot)}
                  className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-200 px-4 text-sm font-bold text-ink transition hover:bg-brand-100"
                >
                  <PlusIcon className="h-4 w-4" />
                  Book this window
                </button>
              </div>
            </article>
          );
        }

        return (
          <article
            key={`${slot.date}-${slot.startHour}`}
            className="surface flex flex-col p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Also worth booking</p>
                <DateLine slot={slot} />
              </div>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-mist-100 text-sm font-bold text-brand-700">
                {index + 1}
              </span>
            </div>

            <div className="mt-6 flex items-start gap-3">
              <WeatherIcon kind={code.kind} className="mt-0.5 h-8 w-8 text-brand-500" />
              <div>
                <h3 className="font-display text-2xl leading-none tracking-tight text-ink">
                  {slot.label}
                </h3>
                <div className="mt-2.5">
                  <RatingPill rating={slot.rating} />
                </div>
              </div>
            </div>

            <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-soft">{slot.reason}</p>

            <div className="mt-4">
              <ScoreMeter score={slot.score} rating={slot.rating} />
              <div className="mt-2.5 flex items-center justify-between">
                <Details slot={slot} />
                <span className="text-xs font-bold tabular-nums text-ink">{slot.score}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onBook(slot)}
              className="mt-5 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-mist-300 bg-white px-4 text-sm font-semibold text-ink transition hover:border-brand-300 hover:bg-brand-50"
            >
              <PlusIcon className="h-4 w-4" />
              Book this window
            </button>
          </article>
        );
      })}
    </div>
  );
}
