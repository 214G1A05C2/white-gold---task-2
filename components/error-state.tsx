import { AlertIcon, RefreshIcon } from "./icons";

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retrying = false,
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`surface flex flex-col items-center text-center ${
        compact ? "px-5 py-8" : "px-6 py-12 sm:px-10"
      }`}
    >
      <span className="grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
        <AlertIcon className="h-7 w-7" />
      </span>
      <h3 className={`${compact ? "mt-4 text-lg" : "mt-5 text-xl"} font-semibold text-ink`}>
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft disabled:opacity-60"
        >
          <RefreshIcon className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`} />
          {retrying ? "Trying again…" : "Try again"}
        </button>
      )}
    </div>
  );
}
