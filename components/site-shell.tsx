"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CalendarIcon, ClockIcon, HomeIcon, SparkleIcon } from "./icons";
import { WeatherIcon } from "./weather-icon";

const NAV_LINKS = [
  { href: "/", label: "Planner", icon: CalendarIcon },
  { href: "/saved", label: "Saved showings", icon: HomeIcon },
  { href: "/how-it-works", label: "How it works", icon: SparkleIcon },
] as const;

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-mist-200/80 bg-mist-50/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="group flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-brand-200 shadow-sm transition group-hover:bg-ink-soft">
                <WeatherIcon kind="partly" className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <span>
                <span className="block font-display text-xl font-semibold leading-none tracking-tight text-ink">
                  Showing Day
                </span>
                <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-brand-600">
                  GTA showing planner
                </span>
              </span>
            </Link>

            <span className="hidden items-center gap-1.5 rounded-full border border-mist-300 bg-white/70 px-3 py-1.5 text-xs font-semibold text-muted sm:inline-flex lg:hidden xl:inline-flex">
              <ClockIcon className="h-3.5 w-3.5 text-brand-600" />
              Toronto time (ET)
            </span>
          </div>

          <nav
            aria-label="Main navigation"
            className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-0.5 scrollbar-none"
          >
            {NAV_LINKS.map((link) => {
              const active =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              const Icon = link.icon;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition ${
                    active
                      ? "bg-ink text-white shadow-sm"
                      : "text-muted hover:bg-mist-100 hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="mt-16 border-t border-mist-200 bg-white/40">
        <div className="mx-auto max-w-6xl px-4 py-8 text-xs leading-relaxed text-muted sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p>
              Weather data by{" "}
              <a
                href="https://open-meteo.com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-600"
              >
                Open-Meteo
              </a>
              . Forecasts are cached for 30 minutes; times are Toronto (ET).
            </p>
            <p className="sm:text-right">
              Saved showings are shared with anyone who has the link. No login required.
            </p>
          </div>
          <p className="mt-3 text-[11px] text-muted/80">
            Showing Day · a White &amp; Gold AI Solutions assessment build ·{" "}
            {new Date().getFullYear()}
          </p>
        </div>
      </footer>
    </div>
  );
}
