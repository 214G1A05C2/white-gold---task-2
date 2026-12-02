import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { isCityId, type CityId } from "./cities";
import type { Rating } from "./forecast-types";
import { isSlotStartHour, type SlotStartHour } from "./slots";

export interface LocalShowingRow {
  id: string;
  property_address: string;
  city_id: CityId;
  showing_date: string;
  slot_start_hour: SlotStartHour;
  agent_name: string;
  booked_score: number | null;
  booked_rating: Rating | null;
  booked_reason: string | null;
  booked_weather: unknown;
  created_at: string;
}

export type NewLocalShowing = Omit<LocalShowingRow, "id" | "created_at">;

const RATINGS = new Set<Rating>(["great", "good", "fair", "poor"]);

/**
 * Local development convenience only. The real app uses Supabase in
 * production; this file store lets the saved-showings UI work on a machine
 * where Supabase has not been configured yet.
 */
export function isLocalShowingsStoreEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.SHOWINGS_LOCAL_STORE === "1";
}

function storePath(): string {
  const override = process.env.SHOWINGS_LOCAL_FILE?.trim();
  return override || path.join(process.cwd(), ".data", "showings.json");
}

function isRating(value: unknown): value is Rating {
  return typeof value === "string" && RATINGS.has(value as Rating);
}

function isLocalShowingRow(value: unknown): value is LocalShowingRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<LocalShowingRow>;
  return (
    typeof row.id === "string" &&
    typeof row.property_address === "string" &&
    typeof row.city_id === "string" &&
    isCityId(row.city_id) &&
    typeof row.showing_date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.showing_date) &&
    typeof row.slot_start_hour === "number" &&
    isSlotStartHour(row.slot_start_hour) &&
    typeof row.agent_name === "string" &&
    (row.booked_score === null || typeof row.booked_score === "number") &&
    (row.booked_rating === null || isRating(row.booked_rating)) &&
    (row.booked_reason === null || typeof row.booked_reason === "string") &&
    typeof row.created_at === "string"
  );
}

async function readRows(): Promise<LocalShowingRow[]> {
  try {
    const raw = await readFile(/* turbopackIgnore: true */ storePath(), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLocalShowingRow);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeRows(rows: LocalShowingRow[]): Promise<void> {
  const file = storePath();
  await mkdir(/* turbopackIgnore: true */ path.dirname(file), { recursive: true });
  await writeFile(
    /* turbopackIgnore: true */ file,
    `${JSON.stringify(rows, null, 2)}\n`,
    "utf8",
  );
}

let storeQueue: Promise<void> = Promise.resolve();

function withStoreLock<T>(task: () => Promise<T>): Promise<T> {
  const result = storeQueue.then(task, task);
  storeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function listLocalShowings(today: string): Promise<LocalShowingRow[]> {
  return withStoreLock(async () => {
    const rows = await readRows();
    return rows
      .filter((row) => row.showing_date >= today)
      .sort(
        (a, b) =>
          a.showing_date.localeCompare(b.showing_date) ||
          a.slot_start_hour - b.slot_start_hour,
      );
  });
}

export function insertLocalShowing(input: NewLocalShowing): Promise<string> {
  return withStoreLock(async () => {
    const rows = await readRows();
    const id = randomUUID();
    rows.push({
      ...input,
      id,
      created_at: new Date().toISOString(),
    });
    await writeRows(rows);
    return id;
  });
}

export function deleteLocalShowing(id: string): Promise<boolean> {
  return withStoreLock(async () => {
    const rows = await readRows();
    const next = rows.filter((row) => row.id !== id);
    if (next.length === rows.length) return false;
    await writeRows(next);
    return true;
  });
}
