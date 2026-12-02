"use client";

import { useState } from "react";

import { RATING_LABELS } from "@/lib/rating";
import type { SavedShowing } from "@/lib/showings-types";
import { formatMonthDay, formatWeekday, isTodayOrTomorrow } from "@/lib/time";
import { describeWeatherCode } from "@/lib/weather-codes";
import { ErrorState } from "./error-state";
import {
  AlertIcon,
  CheckIcon,
  HomeIcon,
  PlusIcon,
  SpinnerIcon,
  TrashIcon,
} from "./icons";
import { RatingPill } from "./rating-pill";
import { ScoreRing } from "./score-meter";
import { WeatherIcon } from "./weather-icon";

interface SavedShowingsProps {
  showings: SavedShowing[];
  loading: boolean;
  error: string | null;
  deletingId: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
}

function ShowingCard({
  showing,
  deleting,
  onDelete,
}: {
  showing: SavedShowing;
  deleting: boolean;
  onDelete: (id: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const relative = isTodayOrTomorrow(showing.showingDate);
  const code = showing.current
    ? describeWeatherCode(showing.current.details.weatherCode)
    : null;

  return (
    <article
      className={`surface p-4 sm:p-5 ${
        showing.trend === "worsened" ? "!border-danger/30" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist-100 text-brand-700">
            <HomeIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-semibold tracking-tight text-ink">
              {showing.propertyAddress}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {showing.cityName} · {showing.agentName}
            </p>
          </div>
        </div>

        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger"
            aria-label={`Remove showing at ${showing.propertyAddress}`}
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDelete(showing.id)}
              disabled={deleting}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-danger px-2.5 text-xs font-bold text-white disabled:opacity-60"
            >
              {deleting && <SpinnerIcon className="h-3 w-3" />}
              Remove
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-8 rounded-full px-2 text-xs font-semibold text-muted hover:bg-mist-100"
            >
              Keep
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-mist-100 px-2.5 py-1 text-xs font-semibold text-ink">
          {relative ?? formatWeekday(showing.showingDate, "short")}
          <span className="text-muted">·</span>
          {formatMonthDay(showing.showingDate)}
        </span>
        <span className="rounded-full bg-mist-100 px-2.5 py-1 text-xs font-semibold text-ink">
          {showing.slotLabel}
        </span>
        {showing.isHappeningNow && (
          <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
            Happening now
          </span>
        )}
      </div>

      {showing.trend === "worsened" && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-danger/20 bg-danger-soft px-3.5 py-3"
        >
          <p className="flex items-center gap-2 text-sm font-bold text-danger">
            <AlertIcon className="h-4 w-4 shrink-0" />
            Forecast has turned bad
          </p>
          <p className="mt-1 text-xs leading-relaxed text-danger/90">
            {showing.booked && showing.current
              ? `Booked when it looked ${RATING_LABELS[showing.booked.rating]} (${showing.booked.score}). Now ${RATING_LABELS[showing.current.rating]} (${showing.current.score}). ${showing.current.reason}`
              : showing.current?.reason}
          </p>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-mist-200/80 bg-white/60 p-3.5">
        {showing.current ? (
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <WeatherIcon kind={code!.kind} className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Current forecast
                </p>
                <RatingPill rating={showing.current.rating} />
                {showing.forecastStatus === "stale" && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                    Last saved
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                {showing.current.reason}
              </p>
              <div className="mt-2 flex items-center gap-3 text-xs text-muted">
                <span className="font-semibold text-ink">
                  Now: {RATING_LABELS[showing.current.rating]}
                </span>
                {showing.booked && (
                  <span>
                    Booked at {RATING_LABELS[showing.booked.rating]} ·{" "}
                    {showing.booked.score}
                  </span>
                )}
                {showing.trend === "improved" && (
                  <span className="inline-flex items-center gap-1 font-semibold text-success">
                    <CheckIcon className="h-3.5 w-3.5" /> Better than booked
                  </span>
                )}
              </div>
            </div>
            <ScoreRing
              score={showing.current.score}
              rating={showing.current.rating}
              size={44}
              className="hidden sm:inline-flex"
            />
          </div>
        ) : (
          <p className="text-sm text-muted">
            The live forecast isn&apos;t available for this window yet. Your booking is
            saved — check back before the showing.
          </p>
        )}
      </div>
    </article>
  );
}

export function SavedShowings({
  showings,
  loading,
  error,
  deletingId,
  onRetry,
  onAdd,
  onDelete,
}: SavedShowingsProps) {
  return (
    <section id="saved-showings" className="scroll-mt-24" aria-labelledby="saved-title">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Next up</p>
          <h2
            id="saved-title"
            className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl"
          >
            Upcoming showings
          </h2>
          <p className="mt-1 text-sm text-muted">
            {showings.length > 0
              ? `${showings.length} upcoming · every saved showing is visible to the team.`
              : "Book a window and it will appear here for the whole team."}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft"
        >
          <PlusIcon className="h-4 w-4" />
          Plan a showing
        </button>
      </div>

      {loading && showings.length === 0 && (
        <div className="grid gap-3 lg:grid-cols-2" aria-busy="true">
          {[0, 1].map((index) => (
            <div key={index} className="surface space-y-4 p-5">
              <div className="flex gap-3">
                <div className="skeleton h-10 w-10" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-3/4" />
                  <div className="skeleton h-3 w-1/2" />
                </div>
              </div>
              <div className="skeleton h-8 w-56 rounded-full" />
              <div className="skeleton h-24 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      )}

      {error && !loading && (
        <ErrorState
          compact
          title="Saved showings are unavailable"
          message={error}
          onRetry={onRetry}
        />
      )}

      {!loading && !error && showings.length === 0 && (
        <div className="surface flex flex-col items-center px-6 py-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600">
            <HomeIcon className="h-7 w-7" />
          </span>
          <h3 className="mt-4 font-display text-2xl text-ink">No showings booked yet</h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Use Plan a showing to add a property you&apos;re already planning to show, or
            head back to the planner to pick a ranked window.
          </p>
          <button
            type="button"
            onClick={onAdd}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-mist-300 bg-white px-5 text-sm font-semibold text-ink transition hover:border-brand-300 hover:bg-brand-50"
          >
            <PlusIcon className="h-4 w-4" />
            Plan your first showing
          </button>
        </div>
      )}

      {showings.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {showings.map((showing) => (
            <ShowingCard
              key={showing.id}
              showing={showing}
              deleting={deletingId === showing.id}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
