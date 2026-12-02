import type { WeatherKind } from "@/lib/weather-codes";

interface WeatherIconProps {
  kind: WeatherKind;
  className?: string;
  strokeWidth?: number;
}

const clouds = "M6.4 17.8h10.2a3.7 3.7 0 0 0 .35-7.38A5.2 5.2 0 0 0 7.1 9.55 4.15 4.15 0 0 0 6.4 17.8Z";

export function WeatherIcon({
  kind,
  className = "h-6 w-6",
  strokeWidth = 1.7,
}: WeatherIconProps) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...common}
    >
      {kind === "clear" && (
        <>
          <circle cx="12" cy="12" r="4.1" />
          <path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.35 5.35l1.42 1.42M17.23 17.23l1.42 1.42M18.65 5.35l-1.42 1.42M6.77 17.23l-1.42 1.42" />
        </>
      )}

      {kind === "partly" && (
        <>
          <circle cx="8.5" cy="8.5" r="3" />
          <path d="M8.5 2.8v1.6M2.8 8.5h1.6M4.46 4.46l1.13 1.13M12.54 4.46l-1.13 1.13" />
          <path d={clouds} />
        </>
      )}

      {kind === "cloudy" && (
        <>
          <path d="M4.2 14.1h8.4a3.1 3.1 0 0 0 .2-6.18 4.5 4.5 0 0 0-8.45 1.14A3.02 3.02 0 0 0 4.2 14.1Z" />
          <path d="M9.4 19.2h9.1a3.2 3.2 0 0 0 .3-6.38 4.8 4.8 0 0 0-9.1-.66 3.5 3.5 0 0 0-.3 7.04Z" />
        </>
      )}

      {kind === "fog" && (
        <>
          <path d={clouds} />
          <path d="M5 20.3h8M16.4 20.3h2.6M8 22h5" />
        </>
      )}

      {(kind === "rain" || kind === "drizzle") && (
        <>
          <path d={clouds} />
          <path d="M8.2 20v1.5M12.2 20v2M16.2 20v1.5" />
          {kind === "drizzle" && <path d="M10.2 18.6h.01M14.2 18.6h.01" />}
        </>
      )}

      {kind === "snow" && (
        <>
          <path d={clouds} />
          <path d="M8.1 20.2v2M7.2 20.7l1.8 1M9 20.7l-1.8 1M15.9 20.2v2M15 20.7l1.8 1M16.8 20.7l-1.8 1" />
        </>
      )}

      {kind === "freezing" && (
        <>
          <path d={clouds} />
          <path d="M8.2 19.8v2.4M7.2 20.4l2 1.2M9.2 20.4l-2 1.2M15.9 19.8v2.4M14.9 20.4l2 1.2M16.9 20.4l-2 1.2" />
        </>
      )}

      {kind === "storm" && (
        <>
          <path d={clouds} />
          <path d="m12.6 19-2.4 3.3h2.3L11.3 25" transform="translate(0 -1.5)" />
          <path d="m13.1 17.6-2.8 4h2.5l-1.1 2.9" />
        </>
      )}
    </svg>
  );
}
