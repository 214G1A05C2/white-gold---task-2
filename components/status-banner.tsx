import { AlertIcon, RefreshIcon, WifiOffIcon } from "./icons";

interface StatusBannerProps {
  tone: "warning" | "info";
  title: string;
  children?: React.ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
}

export function StatusBanner({
  tone,
  title,
  children,
  onRetry,
  retrying = false,
}: StatusBannerProps) {
  const isWarning = tone === "warning";
  return (
    <div
      role="status"
      className={`flex flex-col gap-3 rounded-2xl border px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between ${
        isWarning
          ? "border-brand-300/50 bg-brand-50 text-brand-700"
          : "border-mist-300 bg-white/70 text-ink-soft"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${
            isWarning ? "bg-brand-100 text-brand-700" : "bg-mist-100 text-muted"
          }`}
        >
          {isWarning ? (
            <WifiOffIcon className="h-4 w-4" />
          ) : (
            <AlertIcon className="h-4 w-4" />
          )}
        </span>
        <div>
          <p className="font-semibold">{title}</p>
          {children && <div className="mt-0.5 leading-relaxed opacity-90">{children}</div>}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-current/20 bg-white/60 px-4 py-2 text-sm font-semibold transition hover:bg-white disabled:opacity-60"
        >
          <RefreshIcon className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`} />
          {retrying ? "Trying…" : "Try again"}
        </button>
      )}
    </div>
  );
}
