import type { Metadata, Viewport } from "next";

import { SiteShell } from "@/components/site-shell";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Showing Day — GTA showing weather planner",
    template: "%s · Showing Day",
  },
  description:
    "Pick the best days and times to hold a property showing in the Greater Toronto Area, and keep your team's saved showings on track.",
  applicationName: "Showing Day",
  openGraph: {
    title: "Showing Day — GTA showing weather planner",
    description:
      "A weather-smart planner that ranks showing windows across the GTA.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f8fc",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-CA">
      <body>
        <a
          href="#main"
          className="sr-only rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
