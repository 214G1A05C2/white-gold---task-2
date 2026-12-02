import type { Metadata } from "next";
import Link from "next/link";

import {
  AlertIcon,
  CalendarIcon,
  ClockIcon,
  DropletIcon,
  HomeIcon,
  RefreshIcon,
  SunIcon,
  WindIcon,
} from "@/components/icons";
import { WeatherIcon } from "@/components/weather-icon";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Showing Day scores GTA showing windows, caches forecasts, and keeps saved showings useful when the weather changes.",
};

const FACTORS = [
  {
    icon: DropletIcon,
    title: "Rain & snow",
    body: "Probability and amount carry the heaviest penalty. Wet floors, muddy shoes and cancelled visitors are the fastest way to lose a showing.",
  },
  {
    icon: SunIcon,
    title: "Temperature",
    body: "Feels-like temperature matters more than the raw thermometer. 10–22°C is the comfort sweet spot; extreme cold and heat both lose points.",
  },
  {
    icon: WindIcon,
    title: "Wind",
    body: "Gusts make signs, umbrellas and exterior photos difficult, so the score reacts to sustained wind and gust ceilings.",
  },
  {
    icon: ClockIcon,
    title: "Daylight",
    body: "In winter, a 4–6 PM window after sunset loses curb appeal and photo quality, so the score drops once the sun is down.",
  },
];

const SCORE_BANDS = [
  { label: "Great", range: "85–100", detail: "Book it with confidence.", tone: "bg-success" },
  { label: "Good", range: "70–84", detail: "Comfortable for most showings.", tone: "bg-brand-400" },
  { label: "Fair", range: "50–69", detail: "Workable, but check the details.", tone: "bg-warning" },
  { label: "Poor", range: "0–49", detail: "Reschedule if you can.", tone: "bg-danger" },
];

const CACHE_STEPS = [
  "Open-Meteo is fetched with a 14-day horizon and normalized into one weather dataset per city.",
  "The raw dataset is cached in Supabase for 30 minutes. Scores are recomputed at request time so past windows disappear even if the weather payload is a few minutes old.",
  "Concurrent requests for the same city share one in-flight fetch, and a forced refresh can be triggered from the planner.",
  "If Open-Meteo fails, the last saved forecast is served and clearly marked as stale instead of replacing the page with an error.",
];

export default function HowItWorksPage() {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14">
      <section className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <p className="eyebrow">Behind the planner</p>
          <h1 className="mt-4 max-w-2xl font-display text-4xl leading-[1.04] tracking-tight text-ink sm:text-5xl">
            Transparent scores, not a black box.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
            Showing Day turns a live forecast into a practical ranking for each two-hour
            showing window. Every rule below is visible in the code and covered by tests.
          </p>
        </div>

        <div className="surface-dark relative overflow-hidden p-6">
          <div
            className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full border border-brand-300/15"
            aria-hidden="true"
          />
          <div className="relative flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-brand-200">
              <WeatherIcon kind="partly" className="h-7 w-7" strokeWidth={1.4} />
            </span>
            <div>
              <p className="text-sm font-bold text-brand-100">Live Open-Meteo forecast</p>
              <p className="mt-1.5 text-sm leading-relaxed text-brand-50/70">
                City-centre weather for Toronto, Mississauga, Brampton, Vaughan, Oakville
                and Milton. No API key, no fabricated weather.
              </p>
            </div>
          </div>
          <div className="relative mt-5 border-t border-brand-300/15 pt-4 text-xs font-semibold text-brand-100/70">
            Forecasts cached 30 minutes · times shown in Toronto (ET)
          </div>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="factors-title">
        <p className="eyebrow">Scoring model</p>
        <h2
          id="factors-title"
          className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl"
        >
          Four factors that decide a window
        </h2>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {FACTORS.map((factor) => {
            const Icon = factor.icon;
            return (
              <article key={factor.title} className="surface p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-base font-semibold text-ink">{factor.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{factor.body}</p>
              </article>
            );
          })}
        </div>

        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
          The score starts at 100 and subtracts penalties. Dangerous conditions also cap
          the final score — a thunderstorm cannot be labelled “Great” just because the
          temperature is pleasant. Day scores use 65% of the best remaining window plus
          35% of the day&apos;s average, and the top row prefers one window per day.
        </p>
      </section>

      <section className="mt-12" aria-labelledby="bands-title">
        <p className="eyebrow">Reading the score</p>
        <h2
          id="bands-title"
          className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl"
        >
          What the numbers mean
        </h2>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SCORE_BANDS.map((band) => (
            <div key={band.label} className="surface-flat p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-ink">{band.label}</span>
                <span className={`h-2.5 w-2.5 rounded-full ${band.tone}`} aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl text-ink">{band.range}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{band.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-4 lg:grid-cols-2" aria-labelledby="cache-title">
        <div>
          <p className="eyebrow">Reliability</p>
          <h2
            id="cache-title"
            className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl"
          >
            Cached so a bad connection doesn&apos;t ruin the day
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The forecast endpoint is designed to stay useful through short outages.
          </p>
        </div>

        <ol className="space-y-3">
          {CACHE_STEPS.map((step, index) => (
            <li key={step} className="flex items-start gap-3 rounded-2xl border border-mist-200 bg-white/60 p-4">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                {index + 1}
              </span>
              <p className="text-sm leading-relaxed text-ink-soft">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12" aria-labelledby="saved-title">
        <p className="eyebrow">Saved showings</p>
        <h2
          id="saved-title"
          className="mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl"
        >
          Bookings that keep watching the weather
        </h2>

        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          <article className="surface p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <HomeIcon className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-base font-semibold text-ink">Booked snapshot</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              When a showing is saved, we record the score, rating and plain-English reason
              at that moment.
            </p>
          </article>
          <article className="surface p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <RefreshIcon className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-base font-semibold text-ink">Change detection</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Each visit recomputes the current forecast. A 15-point drop, a two-band
              rating fall or a turn to Poor raises a warning.
            </p>
          </article>
          <article className="surface p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <AlertIcon className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-base font-semibold text-ink">Graceful storage</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Supabase powers production storage. On a machine without credentials, a
              local JSON fallback keeps the saved-showings flow usable for development.
            </p>
          </article>
        </div>
      </section>

      <section className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-mist-200 bg-white/60 p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-ink">Ready to plan the week?</p>
          <p className="mt-1 text-sm text-muted">
            The planner ranks every 10 AM–6 PM window across the next seven days.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft"
          >
            <CalendarIcon className="h-4 w-4" />
            Open the planner
          </Link>
          <Link
            href="/saved"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-mist-300 bg-white px-5 text-sm font-semibold text-ink transition hover:border-brand-300 hover:bg-brand-50"
          >
            Saved showings
          </Link>
        </div>
      </section>
    </main>
  );
}
