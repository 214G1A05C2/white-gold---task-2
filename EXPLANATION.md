# Showing Day — explanation notes

Talking points and a demo script for the White & Gold AI Solutions Task 2 submission.

---

## 1. One-sentence summary

Showing Day is a Next.js app for GTA realtors that turns a live Open-Meteo forecast into a
ranked list of the best two-hour showing windows in the next seven days, and keeps a shared
board of saved showings that warns the team when the forecast for a booked window turns bad.

---

## 2. What problem it solves

A realtor deciding when to hold an open house or showing has to juggle several things at once:
rain, temperature, wind, and — in a Toronto winter — whether it will still be light outside.
Weather apps show the forecast; they do not answer "which 10 AM–6 PM window should I book?"

Showing Day answers that directly:

- pick a city (Toronto, Mississauga, Brampton, Vaughan, Oakville, Milton)
- see the week ranked best to worst, with a plain-English reason for each window
- book a window and keep it on a team board
- come back later and see whether the forecast has improved or turned bad since booking

---

## 3. Pages and architecture

The app is split into three routes with a shared shell:

| Route | Purpose |
|---|---|
| `/` | Planner: city picker, weekly summary, top three windows, expandable 7-day outlook |
| `/saved` | Saved-showings board: add, list, delete, current forecast and bad-weather flags |
| `/how-it-works` | Scoring model, score bands, caching behaviour and storage notes |

Shared UI lives in `components/site-shell.tsx` (header, navigation with active state, footer).
`app/layout.tsx` wraps every route in that shell and sets metadata and the theme colour.

Data flow:

```
Browser
  │  GET /api/forecast/[city]
  ▼
Next.js route handler
  ├─ weather-service.ts   → cache check (Supabase weather_cache, 30 min TTL)
  │                          └─ miss/expired → open-meteo.ts → normalize → cache write
  ├─ recommend.ts         → score every 2-hour slot, build days and top windows
  └─ JSON response

Browser
  │  GET/POST /api/showings, DELETE /api/showings/[id]
  ▼
showings-service.ts
  ├─ Supabase (production)                 → showings table
  └─ local JSON fallback (development)     → .data/showings.json
```

Key decisions:

- **All Supabase access is server-only.** `lib/supabase.ts` reads `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY`; neither is prefixed with `NEXT_PUBLIC_`, so the service-role key
  is never shipped to the browser.
- **Open-Meteo needs no API key**, so the forecast works even before any environment variables
  are configured.
- **Types are shared end to end** through `lib/forecast-types.ts` and `lib/showings-types.ts`.
- **Zod validates every write** in `lib/validation.ts`, including the rule that a booking must be
  in the future and inside one of the four fixed showing windows.

---

## 4. The scoring model

Each two-hour window gets a score from 0 to 100. The model is deliberately additive and
readable: start at 100 and subtract penalties, then apply hard ceilings for dangerous weather.

`scoreConditions()` in `lib/recommend.ts`:

| Factor | What is measured | Shape of the penalty |
|---|---|---|
| Temperature | Feels-like temperature | Up to −48 outside comfortable range; 10–22 °C is the sweet spot |
| Rain probability | Chance of precipitation | −3 at 20 %, rising to −32 at 85 %+ |
| Precipitation amount | Millimetres in the window | −1 for any rain, up to −16 at 5 mm+ |
| Severe weather | Weather-code severity | −2 for light drizzle, up to −35 for thunderstorms |
| Wind and gusts | Sustained wind, plus gust bonus penalty | −3 at 18 km/h, up to −32 at 55 km/h, with extra for gusts |
| Daylight | Window start/end vs sunset | −20 if the window crosses sunset, −28 if it starts after |
| Visibility | Kilometres | −3 to −12 in fog or heavy snow |
| Humidity | Muggy combination | −3 when humid and warm |

Hard ceilings stop a pleasant-temperature day from being labelled "Great" when the weather is
actually dangerous:

- severe weather (thunderstorm-level) caps the score at 20–35
- 85 %+ rain probability caps it at 48
- feels-like −18 °C or colder caps it at 42
- 60 km/h+ wind caps it at 45

Rating bands: **85+ Great · 70–84 Good · 50–69 Fair · below 50 Poor** (`lib/rating.ts`).

Day scores are not simple averages. A day score uses **65 % of the best remaining window plus
35 % of the day average**, so one excellent afternoon is not buried by three mediocre windows.
The "top three windows" row prefers **one window per day**, so the weekly shortlist is actually
useful for planning rather than three versions of the same afternoon.

Every window also gets a plain-English reason built by `describeSlot()`, for example:

- "Dry and 12 °C (feels like 9 °C), a light breeze."
- "Rain likely (92 %), 8 °C and gusty winds up to 32 km/h."
- "Thunderstorms forecast — reschedule if you can."

Tests in `tests/recommend.test.ts` lock down the thresholds, the ranking order, the one-per-day
top row and the removal of windows that have already started.

---

## 5. Toronto-correct time handling

Everything is anchored to `America/Toronto`, not the server's local clock:

- `lib/time.ts` uses `Intl.DateTimeFormat` with `timeZone: "America/Toronto"` to derive today's
  date key and to compare wall-clock times.
- Slots are fixed wall-clock windows: 10–12, 12–2, 2–4, 4–6.
- A slot is "upcoming" by comparing the Toronto date key and the slot start hour, so a window
  disappears from the planner once it has begun — even if the cached weather payload is a few
  minutes old.
- DST transitions are covered by `tests/time.test.ts`.

This matters because a deployed server usually runs in UTC. Without this, "today" and "10 AM"
would drift for Toronto users.

---

## 6. Caching and graceful degradation

`lib/weather-service.ts` implements a 30-minute cache:

1. Read `weather_cache` for the city.
2. If the row is fresh (under 30 minutes), serve it.
3. If it is missing or expired, fetch Open-Meteo, normalize it in `lib/open-meteo.ts`, and write
   the new payload back to Supabase.
4. Concurrent requests for the same city share one in-flight fetch, so a burst of page loads does
   not hammer Open-Meteo.
5. A forced refresh (`?refresh=1`, the Refresh button) bypasses the TTL but still writes the new
   payload.
6. If Open-Meteo fails but a cached payload exists, serve the saved payload and mark the response
   `stale: true`. The planner shows a warning banner with a retry button and keeps the page
   usable instead of replacing it with an error.
7. If Open-Meteo fails and there is no cache, the API returns a clear error and the UI shows an
   error state with a retry action.

Scores are recomputed at request time from the cached raw weather, so cached data cannot make an
already-started window reappear.

---

## 7. Saved showings

A saved showing stores:

- property address, city, showing date, slot start hour, agent name
- the forecast snapshot at booking time: score, rating, reason, weather code/temperature/etc.

On each visit to `/saved`, `listUpcomingShowings()` recomputes the current forecast for every
upcoming booking and compares it with the snapshot (`lib/forecast-trend.ts`):

- **Worsened / "Forecast has turned bad"** when the current window is Poor, the score has dropped
  15+ points, or the rating has fallen two bands since booking.
- **Improved / "Better than booked"** when conditions have meaningfully improved.
- **Steady** otherwise.

The board also marks a showing as happening now when the current Toronto time is inside its
window, and shows totals for upcoming showings, weather alerts and showings in progress.

Storage:

- **Production:** Supabase `showings` table, accessed only from server routes with the
  service-role key. `supabase/schema.sql` defines the tables, constraints, indexes, RLS and
  grants. RLS is enabled and `anon`/`authenticated` are explicitly denied; only `service_role`
  is granted access.
- **Local development:** if Supabase is not configured and `NODE_ENV !== "production"` (or
  `SHOWINGS_LOCAL_STORE=1`), the app falls back to a validated JSON file at
  `.data/showings.json`. The API returns `storage: "local"` and the saved page shows a
  "Local demo storage is active" notice so it is never mistaken for shared cloud storage.
- The local fallback is intentionally **not** enabled on serverless production, because a
  serverless filesystem is not durable shared storage.
- The list is shared by link; there is no login. That matches the brief (one team board) and is
  stated in the UI footer.

---

## 8. API surface

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/forecast/[city]` | Ranked forecast for one city; `?refresh=1` forces a refetch |
| `GET` | `/api/showings` | Upcoming showings with current forecast comparison and `storage` metadata |
| `POST` | `/api/showings` | Validate and save a showing |
| `DELETE` | `/api/showings/[id]` | Remove a showing (204 on success, 404 when missing) |

Errors use a JSON `{ error, code }` shape with appropriate 4xx/5xx status codes. Request bodies
are validated with Zod, and the booking window must be upcoming and aligned to a real slot.

---

## 9. UI and accessibility

- Mobile-first layout, single-column on phones and multi-column on desktop.
- Cool blue/slate design tokens in `app/globals.css`; weather status colours (teal success, amber
  warning, red danger) are separate from the brand blue so meaning stays clear.
- Native `<dialog>` for the add-showing form with focus handling and Escape support.
- Loading skeletons, empty states, error states with retry, stale-forecast banner, and toasts.
- Skip-to-content link, labelled controls, `aria-current` on the active nav item, and
  `aria-live` toasts.
- Scores are exposed with `aria-label` text such as "Weather score 93 out of 100".

---

## 10. Testing and verification

- `npm test` — **31 unit tests** across:
  - `recommend.test.ts` — scoring thresholds, rankings, day aggregation, past-window filtering
  - `time.test.ts` — Toronto date keys, DST behaviour, slot comparisons
  - `forecast-trend.test.ts` — worsened/improved/steady thresholds
  - `validation.test.ts` — request schemas and booking-window rules
- `npm run typecheck` — strict TypeScript, no errors.
- `npm run build` — production build succeeds; routes: `/`, `/saved`, `/how-it-works`, plus the
  three API routes.
- Manual smoke tests: planner loads for each city, refresh, open/close day cards, add a showing
  from a ranked window, add from the saved page, delete with confirmation, local-storage banner,
  navigation between all three pages.

---

## 11. Trade-offs and limitations (say these honestly)

- **No auth.** The brief asks for a shared team board, so there is no per-agent ownership. Anyone
  with the link can add or delete showings. A production version would add auth and per-agent
  scoping.
- **One weather provider.** Open-Meteo is free and keyless, which keeps setup simple, but a paid
  provider would offer better hyperlocal accuracy.
- **Scoring is a judgment call.** The weights are documented and tested, not scientifically
  calibrated against showing attendance. They are easy to tune in one function.
- **Forecast horizon.** The planner shows seven days; bookings can be up to 14 days ahead so a
  saved showing still has a forecast available without a second API call.
- **Local fallback is for demos.** It is single-machine and in-process only; production uses
  Supabase.
- **No automated browser tests.** The scoring and validation logic are unit-tested; the UI was
  verified manually.

---

## 12. Suggested demo script (3–4 minutes)

1. **Open `/`.** Point out the city picker and the "How we rank" panel.
2. **Change city to Oakville.** The forecast reloads and the weekly summary updates.
3. **Point at "This week's best windows".** Explain that these are the top three windows, one per
   day, each with a score and a plain-English reason.
4. **Expand a day.** Show the four windows ranked best to worst; note that past windows disappear.
5. **Click "Refresh".** Explain the 30-minute cache and that a forced refresh still respects the
   stale-fallback behaviour.
6. **Book a window.** In the dialog, point out the prefilled date/slot and the live forecast
   preview, then save.
7. **You land on `/saved`.** Show the stats row, the saved card, the booked snapshot and the
   current forecast comparison.
8. **Add another showing from the saved page**, then **delete one** and confirm the toast.
9. **Open `/how-it-works`.** Walk through the four factors, the score bands, the caching steps and
   the storage explanation.
10. **Close with the engineering notes:** server-only service-role key, Toronto time handling,
    31 tests, typecheck, production build.

---

## 13. Likely questions and short answers

**Why Next.js?**
Server routes keep the Supabase service-role key off the client, and the App Router gives clean
page-level routes for the planner, saved board and explanation page.

**Why Supabase?**
It provides both a small cache table and a relational showings table with constraints and RLS,
without running a separate database. The service-role key stays server-side.

**Why cache weather at all?**
Open-Meteo is rate-limited and the same city is requested repeatedly. A 30-minute cache cuts
external calls while keeping the ranking fresh; scores are still recomputed per request.

**What happens if Open-Meteo is down?**
The last cached forecast is served and clearly marked stale, with a retry button. If there is no
cache at all, the page shows an error state instead of invented data.

**How do you stop a dangerous day scoring well?**
Penalties are additive, then hard ceilings cap severe weather, heavy rain, extreme cold and high
wind. A thunderstorm cannot score "Great" just because it is 20 °C.

**How is "bad weather" detected for a saved showing?**
The booked snapshot is compared with the current forecast: 15+ point drop, two-band rating fall,
or a turn to Poor raises the warning.

**What about time zones?**
All date keys and slot comparisons use `America/Toronto`, with DST cases covered by tests.

**Is the service-role key exposed?**
No. It is only read in server-only modules and never prefixed with `NEXT_PUBLIC_`; the browser
only talks to the app's own API routes.

**What would you do with more time?**
Auth and per-agent ownership, a second weather provider for cross-checking, automated browser
tests, and notification emails when a saved showing's forecast turns bad.
