import { AlertIcon, CheckIcon } from "./icons";

export interface ToastMessage {
  message: string;
  tone: "success" | "warning" | "error";
}

interface ToastProps {
  toast: ToastMessage;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const positive = toast.tone === "success";
  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-up fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-mist-300 bg-white px-4 py-3.5 shadow-[0_20px_60px_-20px_rgba(11,31,51,0.45)] sm:left-auto sm:right-6"
    >
      <span
        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${
          positive ? "bg-success-soft text-success" : "bg-brand-50 text-brand-700"
        }`}
      >
        {positive ? <CheckIcon className="h-4 w-4" /> : <AlertIcon className="h-4 w-4" />}
      </span>
      <p className="flex-1 text-sm font-medium leading-relaxed text-ink">{toast.message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition hover:bg-mist-100"
        aria-label="Dismiss notification"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
          <path
            d="m6 6 12 12M18 6 6 18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
