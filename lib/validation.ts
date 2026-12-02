import { z } from "zod";

import { CITY_IDS } from "./cities";
import { SLOT_START_HOURS } from "./slots";
import {
  addDaysToDateKey,
  isSlotUpcoming,
  isValidDateKey,
  torontoDateKey,
} from "./time";

const slotSchema = z.union([
  z.literal(SLOT_START_HOURS[0]),
  z.literal(SLOT_START_HOURS[1]),
  z.literal(SLOT_START_HOURS[2]),
  z.literal(SLOT_START_HOURS[3]),
]);

export const newShowingSchema = z
  .object({
    propertyAddress: z
      .string()
      .trim()
      .min(3, "Enter the property address.")
      .max(200, "Address must be 200 characters or fewer."),
    cityId: z.enum(CITY_IDS),
    showingDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
      .refine(isValidDateKey, "Choose a valid calendar date."),
    startHour: slotSchema,
    agentName: z
      .string()
      .trim()
      .min(1, "Enter the agent's name.")
      .max(80, "Agent name must be 80 characters or fewer."),
  })
  .strict();

export type NewShowingInput = z.infer<typeof newShowingSchema>;

export function validateShowingWindow(
  input: Pick<NewShowingInput, "showingDate" | "startHour">,
  now: Date = new Date(),
): string | null {
  const today = torontoDateKey(now);
  const lastBookableDay = addDaysToDateKey(today, 13);

  if (input.showingDate < today) {
    return "That date has already passed.";
  }
  if (input.showingDate > lastBookableDay) {
    return "Showings can be saved up to 14 days ahead.";
  }
  if (!isSlotUpcoming(input.showingDate, input.startHour, now)) {
    return "That showing window has already started.";
  }
  return null;
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export const showingIdSchema = z.uuid("That showing could not be found.");
