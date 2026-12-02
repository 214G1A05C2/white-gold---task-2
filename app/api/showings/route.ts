import { NextResponse, type NextRequest } from "next/server";

import {
  createShowing,
  listUpcomingShowings,
  StorageError,
  StorageNotConfiguredError,
} from "@/lib/showings-service";
import {
  fieldErrors,
  newShowingSchema,
  validateShowingWindow,
} from "@/lib/validation";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function storageErrorResponse(error: unknown) {
  if (error instanceof StorageNotConfiguredError) {
    return NextResponse.json(
      {
        error: "Saved showings aren't available right now. Please try again later.",
        code: "STORAGE_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  if (error instanceof StorageError) {
    return NextResponse.json(
      {
        error: "We couldn't reach saved showings just now. Please try again.",
        code: "STORAGE_UNAVAILABLE",
      },
      { status: 503 },
    );
  }

  console.error("[api/showings] unexpected error:", error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again.", code: "UNKNOWN" },
    { status: 500 },
  );
}

export async function GET() {
  try {
    const response = await listUpcomingShowings();
    return NextResponse.json(response, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    return storageErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "We couldn't read that request.", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const parsed = newShowingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check the highlighted fields.",
        code: "VALIDATION_ERROR",
        fields: fieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }

  const windowError = validateShowingWindow(parsed.data);
  if (windowError) {
    return NextResponse.json(
      {
        error: windowError,
        code: "INVALID_WINDOW",
        fields: { showingDate: windowError },
      },
      { status: 400 },
    );
  }

  try {
    const result = await createShowing(parsed.data);
    return NextResponse.json(
      {
        id: result.id,
        forecastSaved: result.forecastSaved,
        storage: result.storage,
        message: result.forecastSaved
          ? "Showing saved."
          : "Showing saved, but we couldn't attach a forecast snapshot yet.",
      },
      { status: 201 },
    );
  } catch (error) {
    return storageErrorResponse(error);
  }
}
