import { NextResponse, type NextRequest } from "next/server";

import { isCityId } from "@/lib/cities";
import { getCityForecast } from "@/lib/forecast-service";
import { WeatherApiError } from "@/lib/open-meteo";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ city: string }> },
) {
  const { city } = await context.params;

  if (!isCityId(city)) {
    return NextResponse.json(
      { error: "That city isn't part of the planner yet.", code: "UNKNOWN_CITY" },
      { status: 404 },
    );
  }

  const force = request.nextUrl.searchParams.get("refresh") === "1";

  try {
    const forecast = await getCityForecast(city, { force });
    return NextResponse.json(forecast, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    console.error(`[api/forecast] ${city} failed:`, detail);

    const message =
      error instanceof WeatherApiError
        ? "The weather service didn't answer. Please try again in a moment."
        : "We couldn't build the forecast just now. Please try again.";

    return NextResponse.json(
      { error: message, code: "WEATHER_UNAVAILABLE" },
      { status: 502 },
    );
  }
}
