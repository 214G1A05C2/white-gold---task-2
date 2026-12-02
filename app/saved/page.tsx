import type { Metadata } from "next";

import { SavedShowingsPage } from "@/components/saved-showings-page";

export const metadata: Metadata = {
  title: "Saved showings",
  description:
    "The team's upcoming property showings, with current GTA forecasts and bad-weather flags.",
};

export default function SavedPage() {
  return <SavedShowingsPage />;
}
