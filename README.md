# Showing Day — GTA showing weather planner

A mobile-first Next.js app that tells GTA realtors **which days and two-hour windows are best for property showings**, using live Open-Meteo forecasts, a transparent scoring model, and a saved-showings board that flags bookings when the forecast turns bad.

Built for the White & Gold AI Solutions Task 2 brief.

## Links

| | |
|---|---|
| **Live app** | _Pending Vercel deployment — replace this line with the deployed URL_ |
| **GitHub** | https://github.com/214G1A05C2/white-gold---task-2 |
| **Video walkthrough** | _Add Loom / YouTube / Google Drive link here_ |
| **Explanation notes** | [EXPLANATION.md](EXPLANATION.md) — talking points, demo script and Q&A |
| **Author** | Yasaswini |
| **Email** | 214g1a05c2@srit.ac.in |

> Before submitting, replace the live app and video placeholders, and update the author line if a different full name is required on the submission.

## What it does

- **Three focused pages** with shared navigation: the weather planner, the saved-showings board, and a How it works reference.
- **City picker** for Toronto, Mississauga, Brampton, Vaughan, Oakville and Milton.
- **Seven-day outlook** with a ranked score for every day.
- **Four showing windows per day**: 10 AM–12 PM, 12–2 PM, 2–4 PM and 4–6 PM, all Toronto time.
- **Best-to-worst ranking** of every upcoming window with a plain-English reason:
  - “Dry and 12°C (feels like 9°C), a light breeze.”
  - “Rain likely (92%), 8°C and gusty winds up to 32 km/h.”
  - “Thunderstorms forecast — reschedule if you can.”
- **Top three windows** across the week. The first pass picks one window per day, so the top row is useful for planning the week rather than showing three versions of the same afternoon.
- **Saved showings** with address, city, date, slot and agent name.
- **Forecast change detection** on saved showings:
  - “Forecast has turned bad” when the current window is poor, has dropped 15+ points, or has fallen two rating bands since booking.
  - “Better than booked” when conditions have meaningfully improved.
- **Graceful states** for loading, empty, missing cloud storage, Open-Meteo failures, stale forecasts and retries.
- **Blue and slate visual system** with a mobile-first layout, high-contrast cards and clear weather status colours.
- **Mobile-first layout** with accessible dialogs, keyboard-focus handling and responsive cards.

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Supabase** for weather caching and saved showings
- **Zod** for request validation
- **Vitest** for unit tests
- **Open-Meteo** for weather data — free and **no API key required**

## Local setup

### 1. Prerequisites

- Node.js 20.9+ (developed on Node 24)
- npm 10+
- A Supabase project (free tier is fine)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example file:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Fill in the server-only credentials from **Supabase → Project Settings → API**:

```dotenv
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Important:

- Use the **service_role** key for server routes.
- **Never** prefix these variables with `NEXT_PUBLIC_`.
- Never commit `.env`, `.env.local` or any real credentials. They are git-ignored.
- The browser never imports Supabase; all Supabase access happens in server-only modules.

### 4. Create the database tables

Open **Supabase → SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run it.

The schema creates:

- `public.weather_cache` — one normalized Open-Meteo payload per city, with a 30-minute expiry.
- `public.showings` — saved showings plus the forecast snapshot captured at booking time.

It also enables row-level security, adds explicit deny policies for `anon` and `authenticated`, and grants access to `service_role`. The service-role key bypasses RLS, which is why it must stay on the server.

### 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

Without Supabase credentials the forecast still works (Open-Meteo needs no key). In development, saved showings automatically fall back to a local JSON file at `.data/showings.json`, so the full add/list/delete flow can be demonstrated before a Supabase project exists. The saved-showings page shows a “Local demo storage is active” notice so this is never mistaken for shared team storage.

The local fallback is deliberately disabled in production unless `SHOWINGS_LOCAL_STORE=1` is set. Use Supabase for the deployed app; a serverless filesystem is not durable shared storage.

### 6. Verify before submission

```bash
npm test
npm run typecheck
npm run build
```

Current test count: **31 passing tests** across recommendation, time, forecast-trend and validation logic.

## Environment variables

| Variable | Required | Exposure | Purpose |
|---|---|---|---|
| `SUPABASE_URL` | Yes for deployed saved showings / caching | Server only | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for deployed saved showings / caching | Server only | Bypasses RLS for server routes |
| `SHOWINGS_LOCAL_STORE` | No | Server only | Set to `1` to allow the local JSON fallback in production |
| `SHOWINGS_LOCAL_FILE` | No | Server only | Override the local fallback file path (default `.data/showings.json`) |

No other secrets are used. Open-Meteo is public and keyless. The `SHOWINGS_*` variables are for local development only; production should use Supabase.

## Scoring rules

Every two-hour window gets a score from **0 to 100**. The score starts at 100 and subtracts penalties. All thresholds are in [`lib/recommend.ts`](lib/recommend.ts); tests lock the important bands down.

### Inputs averaged per window

The forecast dataset keeps hourly data from 9 AM–6 PM. For each showing window:

- Temperature and feels-like temperature are **averaged** across the window.
- Precipitation probability uses the **maximum** hourly value.
- Precipitation amount uses the **sum** of the window.
- Wind and gusts use the **maximum**.
- Visibility uses the **minimum**.
- Cloud cover and humidity are **averaged**.
- Weather code uses the **worst** (highest severity) hourly code in the window.

### Penalties

| Factor | Rule | Penalty |
|---|---|---|
| **Temperature** | Feels ≥ 40°C or ≤ −18°C | −48 |
| | Feels ≥ 34°C or ≤ −12°C | −35 |
| | Feels ≥ 30°C or ≤ −6°C | −24 |
| | Feels ≥ 26°C or ≤ 0°C | −14 |
| | Feels ≥ 23°C or < 8°C | −5 |
| **Rain probability** | ≥ 85% | −32 |
| | ≥ 65% | −24 |
| | ≥ 45% | −14 |
| | ≥ 30% | −7 |
| | ≥ 20% | −3 |
| **Rain/snow amount** | ≥ 5 mm | −16 |
| | ≥ 2 mm | −10 |
| | ≥ 0.5 mm | −5 |
| | > 0 mm | −1 |
| **Severe weather** | WMO severity 7+ (thunderstorm) | −35 |
| | Severity 6 (heavy rain / freezing) | −25 |
| | Severity 5 (snow / freezing rain) | −20 |
| | Severity 4 | −12 |
| | Severity 3 | −6 |
| | Severity 2 | −2 |
| **Wind** | ≥ 55 km/h | −32 |
| | ≥ 45 km/h | −24 |
| | ≥ 35 km/h | −18 |
| | ≥ 25 km/h | −8 |
| | ≥ 18 km/h | −3 |
| **Gusts** | ≥ 60 km/h | additional −8 |
| | ≥ 45 km/h | additional −4 |
| **Darkness** | Window starts after sunset | −28 |
| | Window ends after sunset | −20 |
| **Visibility** | < 1 km | −12 |
| | < 3 km | −6 |
| | < 6 km | −3 |
| **Humidity** | ≥ 88% and temp ≥ 22°C | −3 |

### Hard ceilings

Penalties are additive, but some conditions cap the final score so dangerous or soaking-wet windows cannot be labelled “Great” or “Good” just because the temperature is pleasant:

- Thunderstorm (severity 7+): max 20.
- Severity 6: max 25.
- Severity 5: max 35.
- Rain probability ≥ 85%: max 48.
- Feels-like ≤ −18°C: max 42.
- Wind ≥ 60 km/h: max 45.

The final score is rounded and clamped to 0–100.

### Ratings

| Score | Rating |
|---|---|
| 85–100 | **Great** |
| 70–84 | **Good** |
| 50–69 | **Fair** |
| 0–49 | **Poor** |

### Day scoring and ranking

- A day’s score is **65% of its best upcoming window + 35% of the average of its upcoming windows**.
- Days with no upcoming windows get no score and are not ranked.
- Days are ranked from best to worst; ties break by date.
- The top row shows up to three windows, preferring **one per day** before adding a second window from the same day.

### Why these weights?

The weights are deliberately opinionated around what makes a realtor postpone a showing:

- Rain and snow matter most: wet floors, muddy shoes and cancelled visitors.
- Temperature is judged by **feels-like**, not the raw thermometer.
- Wind affects signage, umbrellas, exterior photos and the walk from the car.
- Winter daylight matters: a 4–6 PM window after sunset loses curb appeal and photo quality.
- Fog and low visibility make travel and photography harder.
- The scoring is a planning aid, not a safety guarantee. Realtors should still use judgment in severe weather.

## Forecast caching

Weather caching is implemented in [`lib/weather-service.ts`](lib/weather-service.ts) and [`lib/weather-cache.ts`](lib/weather-cache.ts).

- Open-Meteo is fetched with a **14-day** horizon.
- The normalized raw dataset is stored in Supabase `weather_cache`, one row per city.
- Cache TTL is **30 minutes** (`WEATHER_CACHE_TTL_MINUTES`).
- A fresh cache row is served immediately without calling Open-Meteo.
- Concurrent requests for the same city share a single in-flight fetch.
- `?refresh=1` on the forecast API bypasses the fresh-cache check and forces a live request.
- If the live request fails and a cache row exists, the app serves the last saved forecast and marks it stale.
- If a forced refresh fails while the cache is still fresh, the app keeps the fresh data and shows a non-blocking notice.
- A cache write failure never blocks the forecast response.
- Cached **raw weather** is rescored at request time, so windows that have already started disappear even when the weather payload is a few minutes old.
- API responses use `Cache-Control: no-store`; caching is application-level in Supabase, not browser/CDN caching.

This means the app keeps working through a short Open-Meteo outage, while saved showings still show the most recent forecast the team has.

## Saved showings

Implemented in [`lib/showings-service.ts`](lib/showings-service.ts) and the `/api/showings` routes.

- When a showing is saved, the app records the current window’s score, rating and reason as the **booked snapshot**.
- If Open-Meteo is unavailable at save time, the showing is still saved; `forecastSaved` is `false` and the UI says the forecast will appear later.
- The list shows showings from today onward and keeps an in-progress showing visible until its end time.
- The current forecast is recomputed from the cached 14-day dataset for each saved showing.
- A showing is flagged **worsened** when any of these is true:
  - current rating is **Poor** and the booked rating was not Poor;
  - current score is at least **15 points lower** than the booked score;
  - the rating has dropped **two bands** (for example Good → Poor).
- A showing is flagged **improved** when the score rises 15+ points or the rating rises two bands.
- Removing a showing uses a confirmation step and a `DELETE /api/showings/[id]` request.
- Saved showings are **shared by link**: there is no login, so anyone with access to the deployment sees the same team list. This matches the task brief and is documented again in the UI footer.
- The list response includes `storage: "supabase" | "local"`. The saved-showings page uses this to show a local-demo warning when Supabase is not configured.
- **Local development fallback:** when `NODE_ENV !== "production"` (or `SHOWINGS_LOCAL_STORE=1`) and Supabase is not configured, `createShowing`, `listUpcomingShowings` and `deleteShowing` use a validated JSON file at `.data/showings.json` instead of throwing a configuration error. Writes are serialized in-process and the file is git-ignored. This is a convenience for demoing the UI, not a replacement for Supabase.

## API routes

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/forecast/[city]` | Build the seven-day forecast and ranked windows |
| `GET` | `/api/forecast/[city]?refresh=1` | Force a live Open-Meteo refresh |
| `GET` | `/api/showings` | List upcoming saved showings with current forecast |
| `POST` | `/api/showings` | Save a showing and its forecast snapshot |
| `DELETE` | `/api/showings/[id]` | Remove a saved showing |

Request bodies are validated with Zod. Errors return a JSON `{ error, code }` shape and appropriate 4xx/5xx status codes. Showing responses include `storage: "supabase" | "local"` so the client can be explicit about where the data is stored.

## Project structure

```text
app/
  page.tsx                       Planner page (forecast and ranked windows)
  saved/page.tsx                 Saved-showings board
  how-it-works/page.tsx          Scoring, caching and storage reference
  api/forecast/[city]/route.ts   Forecast endpoint (+ forced refresh)
  api/showings/route.ts          List and create saved showings
  api/showings/[id]/route.ts     Delete a saved showing
  globals.css                    Design tokens, base styles, skeletons
  layout.tsx                     Metadata, shared shell and root layout
components/
  site-shell.tsx                 Shared header, page navigation and footer
  planner-app.tsx                Planner client state and forecast wiring
  saved-showings-page.tsx        Saved-showings page state and actions
  best-windows.tsx               Top-three window cards
  day-card.tsx                   Expandable seven-day card with ranked slots
  saved-showings.tsx             Saved-showing board and bad-weather flags
  showing-dialog.tsx             Add-showing form with forecast preview
  ...                            Picker, icons, ratings, scores, states
lib/
  recommend.ts                   Scoring, ranking, day/week forecast building
  open-meteo.ts                  Open-Meteo request and normalization
  weather-service.ts             30-minute cache and stale fallback
  weather-cache.ts               Supabase cache read/write
  showings-service.ts            Saved-showing CRUD and forecast comparison
  local-showings-store.ts        Development-only JSON fallback storage
  forecast-trend.ts              Worsened/improved/steady logic
  time.ts                        Toronto date and DST-safe time helpers
  slots.ts                       Fixed two-hour showing windows
  validation.ts                  Zod schemas and window validation
  supabase.ts                    Server-only Supabase admin client
supabase/
  schema.sql                     Tables, constraints, RLS and grants
tests/
  recommend.test.ts              Scoring, ranking, past-window filtering
  time.test.ts                   Toronto/DST/date-key behaviour
  forecast-trend.test.ts         Forecast-change thresholds
  validation.test.ts             Request and booking-window validation
```

## Toronto-correct times

All dates and times are handled in `America/Toronto`:

- `Intl.DateTimeFormat` converts instants to Toronto date/hour/minute parts.
- Date keys are `YYYY-MM-DD` strings, handled without local-time `Date` parsing drift.
- DST transitions and month/year boundaries are covered by tests.
- “Today” and “tomorrow” labels reflect Toronto time, even when UTC has already rolled over.
- A window counts as **upcoming** only before its start time; a saved showing remains listed until its end time.

## Assumptions and design decisions

1. **City-centre weather, not address-level weather.** The six city coordinates are stored in [`lib/cities.ts`](lib/cities.ts), so the app avoids a second geocoding call and gives consistent results for each city. A future version could geocode the property address.
2. **Fixed two-hour windows.** The brief asks for 10 AM–6 PM in two-hour blocks, so the app does not optimize arbitrary start times.
3. **Fourteen-day fetch, seven-day display.** Saved showings can be booked up to 14 days ahead, while the planner shows the next seven days. This keeps the current forecast available for every saved booking without a second API call.
4. **Raw weather is cached; scores are recomputed.** A cached forecast remains correct for the current clock because past windows are filtered at request time.
5. **No authentication.** The task allows a shared team list; saved showings are visible to anyone with the deployment link. There is no per-user ownership or login.
6. **Server-only Supabase.** The service-role key bypasses RLS by design and is never sent to the browser. `server-only` imports make accidental client imports fail the build.
7. **Open-Meteo is keyless.** No weather API key is stored. The app uses its public forecast endpoint and normalizes the response before caching.
8. **Heuristic scoring.** The weights are transparent and testable, but they are not trained on historical showing attendance. They are a practical starting point for a realtor workflow.
9. **Forecast change detection is conservative.** A poor day booked knowingly is not flagged as “turned bad” unless it gets worse; the comparison is against the snapshot taken at booking time.
10. **Graceful degradation.** In development, missing Supabase falls back to a local JSON store so the saved-showings flow remains usable; production without Supabase shows a clear unavailable state. The forecast still works either way. A weather outage falls back to stale cache, and a missing forecast snapshot does not block a booking.

## Testing

```bash
npm test
```

Coverage includes:

- Ideal, rainy, stormy, freezing and snowy scoring paths.
- Score caps for dangerous weather.
- Sunset penalties and wind penalties.
- Day ranking, top-window selection and past-window filtering.
- 14-day slot lookup size and keys.
- Toronto timezone handling, DST and date-key arithmetic.
- Upcoming vs. in-progress showing semantics.
- Forecast worsened/improved/steady thresholds.
- Zod field validation and the 14-day booking window.

Additional checks:

```bash
npm run typecheck
npm run build
```

The app was also smoke-tested locally against the live Open-Meteo API and rendered in a browser. No automated end-to-end browser suite is included.

## AI notes

This project was built with an AI coding assistant (OpenCode) as part of the assessment workflow. AI assistance was used for:

- Scaffolding the Next.js/TypeScript project.
- Drafting the scoring engine, reason text, forecast ranking and forecast-change logic.
- Building the responsive UI components, loading/empty/error states and add-showing dialog.
- Drafting the Supabase schema, server routes and README.
- Drafting unit tests for scoring, time handling, trends and validation.

The implementation was reviewed and verified by running:

- `npm install`
- `npm test` — 31 passing tests
- `npm run typecheck`
- `npm run build`
- Local browser and API smoke checks against live Open-Meteo data

No credentials, tokens or personal data were supplied to the AI assistant, and no secrets are committed. The AI did not fabricate weather data: all forecasts come from the live Open-Meteo API and are cached in Supabase when configured. The scoring model and product trade-offs are documented above so the reasoning is inspectable rather than hidden in generated code.

## Deployment checklist (Vercel + Supabase)

1. Create a Supabase project.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
3. Copy the project URL and **service_role** key.
4. Push this repository to GitHub.
5. Import the repository into Vercel.
6. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as Vercel environment variables for Production, Preview and Development.
7. Deploy and open the live URL.
8. Confirm:
   - the forecast loads for all six cities;
   - the city picker updates the week;
   - “Refresh” works;
   - a showing can be saved, listed and removed;
   - a bad-weather flag appears when the forecast changes.
9. Add the live URL and video link to the table at the top of this README.
10. Email the submission to **yash@wngsolutions.tech** with the subject `Task 2 — [Your Full Name]`, including the live URL, GitHub link and video link.

## Known limitations / next steps

- The live deployment and video still need to be created before submission.
- The local JSON fallback is single-machine, in-process only and not durable on serverless hosts. It exists for local demos; production should use Supabase.
- No authentication or per-agent ownership; the task intentionally uses one shared team list.
- Weather is city-level, not property-level.
- No email/SMS/push alerts when a forecast turns bad; the flag is visible when the board is opened.
- No automated E2E browser tests yet.
- No API rate limiting, analytics or error-tracking integration yet.
- A production version would add per-user auth, property geocoding, notification delivery, pagination and observability.
