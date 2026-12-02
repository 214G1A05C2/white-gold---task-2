"use client";

import { useEffect, useRef, useState } from "react";

import { CITIES, type CityId } from "@/lib/cities";
import type { ForecastResponse, SlotRecommendation } from "@/lib/forecast-types";
import { SLOT_START_HOURS, SHOWING_SLOTS, getSlot, type SlotStartHour } from "@/lib/slots";
import {
  addDaysToDateKey,
  formatMonthDay,
  formatWeekday,
  isSlotUpcoming,
  isTodayOrTomorrow,
  torontoDateKey,
} from "@/lib/time";
import { describeWeatherCode } from "@/lib/weather-codes";
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  MapPinIcon,
  SpinnerIcon,
} from "./icons";
import { RatingPill } from "./rating-pill";
import { ScoreRing } from "./score-meter";
import { WeatherIcon } from "./weather-icon";

interface ShowingDialogProps {
  defaultCityId: CityId;
  initialDate: string | null;
  initialStartHour: SlotStartHour | null;
  initialForecast: ForecastResponse | null;
  onClose: () => void;
  onSaved: (message: string, tone: "success" | "warning") => void;
}

interface FieldErrors {
  propertyAddress?: string;
  cityId?: string;
  showingDate?: string;
  startHour?: string;
  agentName?: string;
}

function firstBookableDate(forecast: ForecastResponse | null): string {
  const day = forecast?.days.find((candidate) =>
    candidate.slots.some((slot) => !slot.isPast),
  );
  return day?.date ?? torontoDateKey();
}

function firstBookableSlot(
  forecast: ForecastResponse | null,
  date: string,
): SlotStartHour {
  const day = forecast?.days.find((candidate) => candidate.date === date);
  const slot = day?.slots.find((candidate) => !candidate.isPast);
  if (slot && SLOT_START_HOURS.includes(slot.startHour)) {
    return slot.startHour;
  }
  return SLOT_START_HOURS[0];
}

function friendlyDate(date: string): string {
  const relative = isTodayOrTomorrow(date);
  return relative
    ? `${relative} · ${formatWeekday(date, "short")}, ${formatMonthDay(date)}`
    : `${formatWeekday(date, "long")}, ${formatMonthDay(date)}`;
}

export function ShowingDialog({
  defaultCityId,
  initialDate,
  initialStartHour,
  initialForecast,
  onClose,
  onSaved,
}: ShowingDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);

  const startingDate = initialDate ?? firstBookableDate(initialForecast);
  const [propertyAddress, setPropertyAddress] = useState("");
  const [agentName, setAgentName] = useState("");
  const [cityId, setCityId] = useState<CityId>(defaultCityId);
  const [showingDate, setShowingDate] = useState(startingDate);
  const [startHour, setStartHour] = useState<SlotStartHour>(
    initialStartHour ??
      firstBookableSlot(initialForecast?.city.id === defaultCityId ? initialForecast : null, startingDate),
  );
  const [preview, setPreview] = useState<ForecastResponse | null>(
    initialForecast?.city.id === defaultCityId ? initialForecast : null,
  );
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "error">(
    initialForecast?.city.id === defaultCityId ? "idle" : "loading",
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const today = torontoDateKey();
  const lastDate = addDaysToDateKey(today, 13);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      window.setTimeout(() => addressRef.current?.focus(), 60);
    }
  }, []);

  useEffect(() => {
    if (preview?.city.id === cityId) {
      setPreviewState("idle");
      return;
    }

    const controller = new AbortController();
    setPreview(null);
    setPreviewState("loading");

    fetch(`/api/forecast/${cityId}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const body = (await response.json()) as ForecastResponse & { error?: string };
        if (!response.ok) throw new Error(body.error ?? "Forecast unavailable");
        return body;
      })
      .then((body) => {
        setPreview(body);
        setPreviewState("idle");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setPreviewState("error");
      });

    return () => controller.abort();
  }, [cityId, preview?.city.id]);

  useEffect(() => {
    if (!preview) return;
    setShowingDate((current) =>
      preview.days.some((day) => day.date === current)
        ? current
        : firstBookableDate(preview),
    );
  }, [preview]);

  useEffect(() => {
    if (!isSlotUpcoming(showingDate, startHour)) {
      setStartHour(firstBookableSlot(preview, showingDate));
    }
  }, [preview, showingDate, startHour]);

  const previewDay = preview?.days.find((day) => day.date === showingDate);
  const selectedSlot: SlotRecommendation | null =
    previewDay?.slots.find((slot) => slot.startHour === startHour) ?? null;
  const selectedCode = selectedSlot
    ? describeWeatherCode(selectedSlot.details.weatherCode)
    : null;
  const dateWithinForecast = Boolean(previewDay);

  function chooseDate(date: string) {
    setShowingDate(date);
    setFieldErrors((current) => ({ ...current, showingDate: undefined }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: FieldErrors = {};
    if (propertyAddress.trim().length < 3) {
      nextErrors.propertyAddress = "Enter the property address.";
    }
    if (agentName.trim().length < 1) {
      nextErrors.agentName = "Enter the agent's name.";
    }
    if (!showingDate) {
      nextErrors.showingDate = "Choose a date.";
    } else if (showingDate < today || showingDate > lastDate) {
      nextErrors.showingDate = "Choose a date within the next 14 days.";
    } else if (!isSlotUpcoming(showingDate, startHour)) {
      nextErrors.startHour = "That window has already started.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await fetch("/api/showings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyAddress: propertyAddress.trim(),
          cityId,
          showingDate,
          startHour,
          agentName: agentName.trim(),
        }),
      });
      const body = (await response.json()) as {
        error?: string;
        fields?: FieldErrors;
        message?: string;
        forecastSaved?: boolean;
      };

      if (!response.ok) {
        if (body.fields) setFieldErrors(body.fields);
        setFormError(body.error ?? "We couldn't save that showing. Please try again.");
        setSubmitting(false);
        return;
      }

      onSaved(
        body.message ?? "Showing saved.",
        body.forecastSaved === false ? "warning" : "success",
      );
    } catch {
      setFormError("We couldn't reach the server. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog-sheet w-full max-w-2xl overflow-hidden rounded-3xl border border-mist-200 bg-mist-50 p-0 text-ink shadow-2xl"
      aria-labelledby="showing-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !submitting) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-mist-200 px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">New showing</p>
            <h2
              id="showing-dialog-title"
              className="mt-1 font-display text-2xl tracking-tight text-ink"
            >
              Plan a showing
            </h2>
            <p className="mt-1 text-sm text-muted">
              We&apos;ll save the forecast with it so the team can see any changes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            disabled={submitting}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-mist-300 bg-white text-muted transition hover:bg-mist-100"
            aria-label="Close dialog"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
              <path
                d="m6 6 12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            <div>
              <label htmlFor="property-address" className="mb-1.5 block text-sm font-semibold">
                Property address
              </label>
              <input
                ref={addressRef}
                id="property-address"
                value={propertyAddress}
                onChange={(event) => {
                  setPropertyAddress(event.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    propertyAddress: undefined,
                  }));
                }}
                maxLength={200}
                autoComplete="street-address"
                placeholder="e.g. 42 Maple Crescent, Oakville"
                className={`h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ink placeholder:text-muted/60 focus:border-brand-400 ${
                  fieldErrors.propertyAddress ? "border-danger" : "border-mist-300"
                }`}
                aria-invalid={Boolean(fieldErrors.propertyAddress)}
                aria-describedby={
                  fieldErrors.propertyAddress ? "address-error" : undefined
                }
              />
              {fieldErrors.propertyAddress && (
                <p id="address-error" className="mt-1.5 text-xs font-medium text-danger">
                  {fieldErrors.propertyAddress}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="showing-city" className="mb-1.5 block text-sm font-semibold">
                  City
                </label>
                <div className="relative">
                  <MapPinIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-600" />
                  <select
                    id="showing-city"
                    value={cityId}
                    onChange={(event) => {
                      setCityId(event.target.value as CityId);
                      setFieldErrors((current) => ({ ...current, cityId: undefined }));
                    }}
                    className="h-12 w-full appearance-none rounded-xl border border-mist-300 bg-white pl-10 pr-9 text-base font-medium text-ink focus:border-brand-400"
                  >
                    {CITIES.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                </div>
              </div>

              <div>
                <label htmlFor="showing-date" className="mb-1.5 block text-sm font-semibold">
                  Date
                </label>
                <input
                  id="showing-date"
                  type="date"
                  value={showingDate}
                  min={today}
                  max={lastDate}
                  onChange={(event) => chooseDate(event.target.value)}
                  className={`h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ink focus:border-brand-400 ${
                    fieldErrors.showingDate ? "border-danger" : "border-mist-300"
                  }`}
                  aria-invalid={Boolean(fieldErrors.showingDate)}
                />
                {fieldErrors.showingDate && (
                  <p className="mt-1.5 text-xs font-medium text-danger">
                    {fieldErrors.showingDate}
                  </p>
                )}
              </div>
            </div>

            <fieldset>
              <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
                <span>Time slot</span>
                <span className="text-xs font-normal text-muted">Toronto time (ET)</span>
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {SHOWING_SLOTS.map((slot) => {
                  const recommendation = previewDay?.slots.find(
                    (candidate) => candidate.startHour === slot.startHour,
                  );
                  const past = !isSlotUpcoming(showingDate, slot.startHour);
                  const checked = startHour === slot.startHour;

                  return (
                    <label
                      key={slot.startHour}
                      className={`relative flex min-h-[4.5rem] cursor-pointer flex-col justify-between rounded-xl border p-3 transition ${
                        past
                          ? "cursor-not-allowed border-mist-200 bg-mist-100/60 opacity-55"
                          : checked
                            ? "border-brand-400 bg-brand-50 shadow-[0_0_0_1px_var(--color-brand-300)]"
                            : "border-mist-300 bg-white hover:border-brand-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="startHour"
                        value={slot.startHour}
                        checked={checked}
                        disabled={past}
                        onChange={() => {
                          setStartHour(slot.startHour);
                          setFieldErrors((current) => ({
                            ...current,
                            startHour: undefined,
                          }));
                        }}
                        className="sr-only"
                      />
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-ink">{slot.label}</span>
                        {checked && !past && (
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-500 text-white">
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                      </span>
                      <span className="mt-1.5 block text-[11px] font-medium text-muted">
                        {past
                          ? "Passed"
                          : recommendation
                            ? recommendation.reason.length > 42
                              ? `${recommendation.reason.slice(0, 40).trimEnd()}…`
                              : recommendation.reason
                            : "Forecast unavailable"}
                      </span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.startHour && (
                <p className="mt-1.5 text-xs font-medium text-danger">
                  {fieldErrors.startHour}
                </p>
              )}
            </fieldset>

            <div>
              <label htmlFor="agent-name" className="mb-1.5 block text-sm font-semibold">
                Agent name
              </label>
              <input
                id="agent-name"
                value={agentName}
                onChange={(event) => {
                  setAgentName(event.target.value);
                  setFieldErrors((current) => ({ ...current, agentName: undefined }));
                }}
                maxLength={80}
                autoComplete="name"
                placeholder="Who is hosting?"
                className={`h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ink placeholder:text-muted/60 focus:border-brand-400 ${
                  fieldErrors.agentName ? "border-danger" : "border-mist-300"
                }`}
                aria-invalid={Boolean(fieldErrors.agentName)}
              />
              {fieldErrors.agentName && (
                <p className="mt-1.5 text-xs font-medium text-danger">
                  {fieldErrors.agentName}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-mist-200 bg-white/70 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Forecast for this window
                </p>
                {selectedSlot && <RatingPill rating={selectedSlot.rating} />}
              </div>

              {previewState === "loading" && (
                <div className="mt-3 space-y-2" aria-busy="true">
                  <div className="skeleton h-4 w-3/4" />
                  <div className="skeleton h-4 w-1/2" />
                </div>
              )}

              {previewState === "error" && (
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Live weather is unavailable right now. You can still save the showing —
                  we&apos;ll show the forecast as soon as it&apos;s back.
                </p>
              )}

              {previewState === "idle" && selectedSlot && selectedCode && (
                <div className="mt-3 flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <WeatherIcon kind={selectedCode.kind} className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {friendlyDate(showingDate)} · {getSlot(startHour)?.label}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                      {selectedSlot.reason}
                    </p>
                  </div>
                  <ScoreRing
                    score={selectedSlot.score}
                    rating={selectedSlot.rating}
                    size={44}
                    className="hidden sm:inline-flex"
                  />
                </div>
              )}

              {previewState === "idle" && !selectedSlot && (
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {dateWithinForecast
                    ? "No forecast is available for this window yet."
                    : "This date is past the 7-day view. The forecast will appear closer to the day."}
                </p>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3 text-sm text-danger"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-mist-200 bg-mist-50/95 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={() => !submitting && onClose()}
              disabled={submitting}
              className="min-h-11 rounded-full px-4 text-sm font-semibold text-muted transition hover:bg-mist-100 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 min-w-36 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white transition hover:bg-ink-soft disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <SpinnerIcon className="h-4 w-4" /> Saving…
                </>
              ) : (
                "Save showing"
              )}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
