import { NextResponse } from "next/server";

import {
  deleteShowing,
  StorageError,
  StorageNotConfiguredError,
} from "@/lib/showings-service";
import { showingIdSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsed = showingIdSchema.safeParse(id);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "That showing could not be found.", code: "INVALID_ID" },
      { status: 400 },
    );
  }

  try {
    const deleted = await deleteShowing(parsed.data);
    if (!deleted) {
      return NextResponse.json(
        { error: "That showing was already removed.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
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
          error: "We couldn't remove that showing just now. Please try again.",
          code: "STORAGE_UNAVAILABLE",
        },
        { status: 503 },
      );
    }
    console.error("[api/showings] delete error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again.", code: "UNKNOWN" },
      { status: 500 },
    );
  }
}
