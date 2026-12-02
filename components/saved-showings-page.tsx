"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import type { SavedShowing, ShowingsResponse, ShowingsStorage } from "@/lib/showings-types";
import type { SlotStartHour } from "@/lib/slots";
import { AlertIcon, CalendarIcon, PlusIcon } from "./icons";
import { SavedShowings } from "./saved-showings";
import { ShowingDialog } from "./showing-dialog";
import { Toast, type ToastMessage } from "./toast";

interface DialogState {
  date: string | null;
  startHour: SlotStartHour | null;
}

function errorMessageFromBody(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "error" in body) {
    const message = (body as { error?: unknown }).error;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return fallback;
}

export function SavedShowingsPage() {
  const [showings, setShowings] = useState<SavedShowing[]>([]);
  const [storage, setStorage] = useState<ShowingsStorage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const requestRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastMessage["tone"] = "success") => {
      setToast({ message, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 5000);
    },
    [],
  );

  const loadShowings = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestRef.current;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/showings", {
        signal: controller.signal,
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as
        | (ShowingsResponse & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(
          errorMessageFromBody(body, "We couldn't load saved showings just now."),
        );
      }
      if (!body) throw new Error("We couldn't load saved showings just now.");
      if (requestId !== requestRef.current) return;
      setShowings(body.showings);
      setStorage(body.storage ?? null);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (requestId !== requestRef.current) return;
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn't load saved showings just now.",
      );
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadShowings();
    return () => abortRef.current?.abort();
  }, [loadShowings]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const notice = params.get("notice");
    if (!notice) return;
    const tone = params.get("tone") === "warning" ? "warning" : "success";
    showToast(notice, tone);
    window.history.replaceState(null, "", "/saved");
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function openDialog() {
    setDialog({ date: null, startHour: null });
  }

  function handleSaved(message: string, tone: "success" | "warning") {
    setDialog(null);
    showToast(message, tone);
    void loadShowings();
  }

  async function handleDelete(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    try {
      const response = await fetch(`/api/showings/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
          errorMessageFromBody(body, "We couldn't remove that showing."),
        );
      }
      setShowings((current) => current.filter((showing) => showing.id !== id));
      showToast("Showing removed.");
    } catch (caught) {
      showToast(
        caught instanceof Error
          ? caught.message
          : "We couldn't remove that showing.",
        "error",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const alerts = showings.filter((showing) => showing.trend === "worsened").length;
  const happeningNow = showings.filter((showing) => showing.isHappeningNow).length;

  return (
    <main id="main" className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14">
      <section className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
        <div>
          <p className="eyebrow">Your team board</p>
          <h1 className="mt-3 font-display text-4xl leading-tight tracking-tight text-ink sm:text-5xl">
            Saved showings
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
            Every booking in one place. We keep watching the forecast and flag a window
            when conditions turn against you.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openDialog}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft"
            >
              <PlusIcon className="h-4 w-4" />
              Plan a showing
            </button>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-mist-300 bg-white px-5 text-sm font-semibold text-ink transition hover:border-brand-300 hover:bg-brand-50"
            >
              <CalendarIcon className="h-4 w-4 text-brand-600" />
              Back to the planner
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="surface-flat p-3 text-center sm:p-4">
            <p className="font-display text-2xl text-ink sm:text-3xl">{showings.length}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Upcoming
            </p>
          </div>
          <div className="surface-flat p-3 text-center sm:p-4">
            <p className="font-display text-2xl text-ink sm:text-3xl">{alerts}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Weather alerts
            </p>
          </div>
          <div className="surface-flat p-3 text-center sm:p-4">
            <p className="font-display text-2xl text-ink sm:text-3xl">{happeningNow}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Happening now
            </p>
          </div>
        </div>
      </section>

      {storage === "local" && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-warning/20 bg-warning-soft px-4 py-3.5 text-sm text-warning">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            <span className="font-bold">Local demo storage is active.</span> Showings are
            saved on this machine only. Add the Supabase environment variables for shared
            team storage.
          </p>
        </div>
      )}

      <div className="mt-8">
        <SavedShowings
          showings={showings}
          loading={loading}
          error={error}
          deletingId={deletingId}
          onRetry={() => void loadShowings()}
          onAdd={openDialog}
          onDelete={handleDelete}
        />
      </div>

      {dialog && (
        <ShowingDialog
          defaultCityId="toronto"
          initialDate={dialog.date}
          initialStartHour={dialog.startHour}
          initialForecast={null}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {toast && <Toast toast={toast} onDismiss={() => setToast(null)} />}
    </main>
  );
}
