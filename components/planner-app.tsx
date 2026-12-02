"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { CityId } from "@/lib/cities";
import type { ForecastResponse, SlotRecommendation } from "@/lib/forecast-types";
import type { SavedShowing, ShowingsResponse } from "@/lib/showings-types";
import type { SlotStartHour } from "@/lib/slots";
import { formatFetchedAt } from "@/lib/time";
import { BestWindows } from "./best-windows";
import { CityPicker } from "./city-picker";
import { DayCard } from "./day-card";
import { ErrorState } from "./error-state";
import { ForecastSkeleton } from "./forecast-skeleton";
import {
  ClockIcon,
  DropletIcon,
  RefreshIcon,
  SparkleIcon,
  SunIcon,
  WindIcon,
} from "./icons";
import { SavedShowings } from "./saved-showings";
import { ShowingDialog } from "./showing-dialog";
import { StatusBanner } from "./status-banner";
import { Toast, type ToastMessage } from "./toast";
import { WeatherIcon } from "./weather-icon";

interface DialogState {
  date: string | null;
  startHour: SlotStartHour | null;
}

const RANKING_NOTES = [
  {
    icon: DropletIcon,
    title: "Rain & snow",
    body: "The biggest reason visitors stay home. Probability and amount both count.",
  },
  {
    icon: SunIcon,
    title: "Temperature",
    body: "Comfort matters more than sunshine. 10–22°C is the sweet spot.",
  },
  {
    icon: WindIcon,
    title: "Wind",
    body: "Gusts make signs, umbrellas and exterior photos difficult.",
  },
  {
    icon: ClockIcon,
    title: "Daylight",
    body: "Winter windows after sunset hurt photos and curb appeal.",
  },
];

function errorMessageFromBody(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "error" in body) {
    const message = (body as { error?: unknown }).error;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return fallback;
}

export function PlannerApp() {
  const [cityId, setCityId] = useState<CityId>("toronto");
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [forecastRefreshing, setForecastRefreshing] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<"chronological" | "best">("chronological");

  const [showings, setShowings] = useState<SavedShowing[]>([]);
  const [showingsLoading, setShowingsLoading] = useState(true);
  const [showingsError, setShowingsError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const forecastRef = useRef<ForecastResponse | null>(null);
  const forecastAbortRef = useRef<AbortController | null>(null);
  const forecastRequestRef = useRef(0);
  const showingsAbortRef = useRef<AbortController | null>(null);
  const showingsRequestRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastMessage["tone"] = "success") => {
      setToast({ message, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 5000);
    },
    [],
  );

  const loadShowings = useCallback(async () => {
    showingsAbortRef.current?.abort();
    const controller = new AbortController();
    showingsAbortRef.current = controller;
    const requestId = ++showingsRequestRef.current;

    setShowingsLoading(true);
    setShowingsError(null);

    try {
      const response = await fetch("/api/showings", {
        signal: controller.signal,
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as
        | (ShowingsResponse & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(
          errorMessageFromBody(body, "We couldn't load saved showings just now."),
        );
      }
      if (!body) throw new Error("We couldn't load saved showings just now.");
      if (requestId !== showingsRequestRef.current) return;
      setShowings(body.showings);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (requestId !== showingsRequestRef.current) return;
      setShowingsError(
        error instanceof Error
          ? error.message
          : "We couldn't load saved showings just now.",
      );
    } finally {
      if (requestId === showingsRequestRef.current) {
        setShowingsLoading(false);
      }
    }
  }, []);

  const loadForecast = useCallback(
    async (nextCity: CityId, options: { force?: boolean } = {}) => {
      forecastAbortRef.current?.abort();
      const controller = new AbortController();
      forecastAbortRef.current = controller;
      const requestId = ++forecastRequestRef.current;
      const force = options.force ?? false;

      setForecastLoading(true);
      setForecastRefreshing(force);

      try {
        const response = await fetch(
          `/api/forecast/${nextCity}${force ? "?refresh=1" : ""}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const body = (await response.json().catch(() => null)) as
          | (ForecastResponse & { error?: string })
          | null;

        if (!response.ok) {
          throw new Error(
            errorMessageFromBody(body, "We couldn't load the forecast just now."),
          );
        }
        if (!body) throw new Error("We couldn't load the forecast just now.");
        if (requestId !== forecastRequestRef.current) return;

        setForecast(body);
        forecastRef.current = body;
        setForecastError(null);
        setOpenDate((current) => {
          if (current && body.days.some((day) => day.date === current)) {
            return current;
          }
          return body.topSlots[0]?.date ?? body.days[0]?.date ?? null;
        });

        if (force) {
          if (body.cache.stale) {
            showToast(
              "Live weather is unavailable. Showing the last forecast we saved.",
              "warning",
            );
          } else if (body.cache.notice) {
            showToast(body.cache.notice, "warning");
          } else {
            showToast("Forecast refreshed.");
          }
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (requestId !== forecastRequestRef.current) return;

        const message =
          error instanceof Error
            ? error.message
            : "We couldn't load the forecast just now.";
        const hasSameCityData = forecastRef.current?.city.id === nextCity;
        if (hasSameCityData) {
          showToast(
            "We couldn't refresh the forecast. The version on screen is still here.",
            "warning",
          );
        } else {
          setForecastError(message);
        }
      } finally {
        if (requestId === forecastRequestRef.current) {
          setForecastLoading(false);
          setForecastRefreshing(false);
        }
      }
    },
    [showToast],
  );

  useEffect(() => {
    void loadForecast(cityId);
    return () => forecastAbortRef.current?.abort();
  }, [cityId, loadForecast]);

  useEffect(() => {
    void loadShowings();
    return () => showingsAbortRef.current?.abort();
  }, [loadShowings]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function handleCityChange(nextCity: CityId) {
    if (nextCity === cityId) return;
    setCityId(nextCity);
    setForecast(null);
    forecastRef.current = null;
    setForecastError(null);
    setOpenDate(null);
    setSortMode("chronological");
  }

  function openDialog(prefill?: DialogState) {
    setDialog(prefill ?? { date: null, startHour: null });
  }

  function handleBook(slot: SlotRecommendation) {
    openDialog({ date: slot.date, startHour: slot.startHour });
  }

  function handleSaved(message: string, tone: "success" | "warning") {
    setDialog(null);
    showToast(message, tone);
    void loadShowings();
    window.setTimeout(() => {
      document
        .getElementById("saved-showings")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 220);
  }

  async function handleDelete(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    try {
      const response = await fetch(`/api/showings/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
          errorMessageFromBody(body, "We couldn't remove that showing."),
        );
      }
      setShowings((current) => current.filter((showing) => showing.id !== id));
      showToast("Showing removed.");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "We couldn't remove that showing.",
        "error",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleRefresh() {
    await loadForecast(cityId, { force: true });
    void loadShowings();
  }

  const orderedDays = forecast
    ? [...forecast.days].sort((a, b) =>
        sortMode === "best"
          ? (a.rank ?? 99) - (b.rank ?? 99)
          : a.date.localeCompare(b.date),
      )
    : [];

  const cityName = forecast?.city.name ?? "";

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-cream-200/80 bg-cream-50/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="/" className="group flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-gold-200 shadow-sm transition group-hover:bg-ink-soft">
              <WeatherIcon kind="partly" className="h-5 w-5" strokeWidth={1.5} />
            </span>
            <span>
              <span className="block font-display text-xl font-semibold leading-none tracking-tight text-ink">
                Showing Day
              </span>
              <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-gold-600">
                GTA showing planner
              </span>
            </span>
          </a>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-cream-300 bg-white/60 px-3 py-1.5 text-xs font-semibold text-muted sm:inline-flex">
              <ClockIcon className="h-3.5 w-3.5 text-gold-600" />
              Toronto time (ET)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-50 px-3 py-1.5 text-xs font-semibold text-gold-700">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" aria-hidden="true" />
              Live forecast
            </span>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-16">
        <section className="grid gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-14">
          <div>
            <p className="eyebrow flex items-center gap-3">
              <span className="gold-rule" aria-hidden="true" />
              For GTA realtors
            </p>
            <h1 className="mt-5 max-w-2xl font-display text-[2.9rem] leading-[0.98] tracking-[-0.025em] text-ink sm:text-6xl lg:text-7xl">
              Find the best <em className="font-normal text-gold-600">window</em> to
              show.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
              Weather-ranked showing times for the week ahead. Pick a city, see which
              two-hour windows are worth booking, and keep your team&apos;s showings on
              track.
            </p>

            <div className="mt-7 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <CityPicker value={cityId} onChange={handleCityChange} />
              </div>
              <button
                type="button"
                onClick={() => openDialog()}
                className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-ink px-6 text-sm font-bold text-white shadow-[0_14px_30px_-18px_rgba(23,33,29,0.9)] transition hover:bg-ink-soft"
              >
                <SparkleIcon className="h-4 w-4 text-gold-200" />
                Plan a showing
              </button>
            </div>

            <p className="mt-3.5 flex items-start gap-2 text-xs leading-relaxed text-muted">
              <ClockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" />
              All times are Toronto time (ET). Forecasts refresh at most every 30
              minutes.
            </p>
          </div>

          <aside className="surface-dark relative overflow-hidden p-6 sm:p-8">
            <div
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-gold-300/15"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-gold-400/10 blur-2xl"
              aria-hidden="true"
            />
            <div className="relative">
              <p className="eyebrow !text-gold-300">How we rank</p>
              <h2 className="mt-1.5 font-display text-2xl tracking-tight sm:text-3xl">
                Every window gets a score.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gold-50/70">
                Four practical factors, weighted for the people who actually show up.
              </p>

              <ul className="mt-6 space-y-4">
                {RANKING_NOTES.map((note) => {
                  const Icon = note.icon;
                  return (
                    <li key={note.title} className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold-300/20 bg-white/5 text-gold-200">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-gold-50">{note.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-gold-50/60">
                          {note.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 border-t border-gold-300/15 pt-4 text-xs font-medium text-gold-100/70">
                85+ great · 70–84 good · 50–69 fair · below 50 poor
              </div>
            </div>
          </aside>
        </section>

        <section className="mt-14 sm:mt-20" aria-labelledby="best-windows-title">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Next 7 days</p>
              <h2
                id="best-windows-title"
                className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl"
              >
                This week&apos;s best windows
              </h2>
            </div>

            {forecast && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      forecast.cache.stale ? "bg-gold-400" : "bg-moss"
                    }`}
                    aria-hidden="true"
                  />
                  {forecast.cache.stale ? "Saved forecast" : "Updated"}{" "}
                  {formatFetchedAt(forecast.cache.fetchedAt)}
                </span>
                <span className="hidden text-cream-300 sm:inline" aria-hidden="true">
                  |
                </span>
                <span>{cityName}</span>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={forecastRefreshing || forecastLoading}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white/70 px-2.5 py-1 font-semibold text-ink-soft transition hover:border-gold-300 hover:bg-gold-50 disabled:opacity-60"
                >
                  <RefreshIcon
                    className={`h-3.5 w-3.5 ${forecastRefreshing ? "animate-spin" : ""}`}
                  />
                  {forecastRefreshing ? "Refreshing" : "Refresh"}
                </button>
              </div>
            )}
          </div>

          {forecast?.cache.stale && (
            <div className="mt-5">
              <StatusBanner
                tone="warning"
                title="Live weather is unavailable"
                onRetry={handleRefresh}
                retrying={forecastRefreshing}
              >
                Showing the last forecast we saved at{" "}
                {formatFetchedAt(forecast.cache.fetchedAt)}. Your saved showings are still
                safe.
              </StatusBanner>
            </div>
          )}

          {forecast?.cache.notice && !forecast.cache.stale && (
            <div className="mt-5">
              <StatusBanner
                tone="info"
                title="Couldn't refresh just now"
                onRetry={handleRefresh}
                retrying={forecastRefreshing}
              >
                {forecast.cache.notice} Live weather should return shortly.
              </StatusBanner>
            </div>
          )}

          <div className="mt-6">
            {!forecast && forecastLoading && <ForecastSkeleton />}

            {!forecast && !forecastLoading && forecastError && (
              <ErrorState
                title="We couldn't load the forecast"
                message={`${forecastError} Nothing is lost — try again, or check back in a few minutes.`}
                onRetry={() => void loadForecast(cityId)}
                retrying={forecastLoading}
              />
            )}

            {forecast && (
              <>
                <p className="mb-5 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
                  {forecast.weekSummary}
                </p>

                <BestWindows slots={forecast.topSlots} onBook={handleBook} />

                <div className="mt-12">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="eyebrow">7-day outlook</p>
                      <h2 className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl">
                        The week ahead
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        Tap a day to see its windows, ranked best to worst.
                      </p>
                    </div>

                    <div
                      className="inline-flex w-fit rounded-full border border-cream-300 bg-white/70 p-1"
                      role="group"
                      aria-label="Sort days"
                    >
                      <button
                        type="button"
                        onClick={() => setSortMode("chronological")}
                        aria-pressed={sortMode === "chronological"}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          sortMode === "chronological"
                            ? "bg-ink text-white"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        Chronological
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortMode("best")}
                        aria-pressed={sortMode === "best"}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          sortMode === "best"
                            ? "bg-ink text-white"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        Best first
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    {orderedDays.map((day) => (
                      <DayCard
                        key={day.date}
                        day={day}
                        isOpen={openDate === day.date}
                        onToggle={() =>
                          setOpenDate((current) =>
                            current === day.date ? null : day.date,
                          )
                        }
                        onBook={handleBook}
                      />
                    ))}
                  </div>

                  <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                    <span className="font-semibold text-ink-soft">Score guide:</span>
                    <span>85+ great</span>
                    <span aria-hidden="true">·</span>
                    <span>70–84 good</span>
                    <span aria-hidden="true">·</span>
                    <span>50–69 fair</span>
                    <span aria-hidden="true">·</span>
                    <span>below 50 poor</span>
                  </p>
                </div>
              </>
            )}
          </div>
        </section>

        <div className="mt-16 sm:mt-20">
          <SavedShowings
            showings={showings}
            loading={showingsLoading}
            error={showingsError}
            deletingId={deletingId}
            onRetry={() => void loadShowings()}
            onAdd={() => openDialog()}
            onDelete={handleDelete}
          />
        </div>

        <footer className="mt-16 border-t border-cream-200 pt-6 text-xs leading-relaxed text-muted">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <p>
              Weather data by{" "}
              <a
                href="https://open-meteo.com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-gold-700 underline decoration-gold-300 underline-offset-2 hover:text-gold-600"
              >
                Open-Meteo
              </a>
              . Forecasts are cached for 30 minutes; times are Toronto (ET).
            </p>
            <p className="sm:text-right">
              Saved showings are shared with anyone who has the link. No login required.
            </p>
          </div>
          <p className="mt-3 text-[11px] text-muted/80">
            Showing Day · a White &amp; Gold AI Solutions assessment build ·{" "}
            {new Date().getFullYear()}
          </p>
        </footer>
      </main>

      {dialog && (
        <ShowingDialog
          defaultCityId={cityId}
          initialDate={dialog.date}
          initialStartHour={dialog.startHour}
          initialForecast={forecast?.city.id === cityId ? forecast : null}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {toast && <Toast toast={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}
