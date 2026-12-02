export function ForecastSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading the forecast">
      <div className="flex items-center gap-3 text-sm font-medium text-muted">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-300 opacity-70" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-500" />
        </span>
        Checking the forecast…
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="surface-dark min-h-56 p-6 md:col-span-1">
          <div className="skeleton h-3 w-20 bg-white/10" />
          <div className="mt-8 skeleton h-8 w-32 bg-white/10" />
          <div className="mt-3 skeleton h-5 w-44 bg-white/10" />
          <div className="mt-10 skeleton h-10 w-full bg-white/10" />
        </div>
        <div className="surface p-6">
          <div className="skeleton h-3 w-20" />
          <div className="mt-8 skeleton h-7 w-28" />
          <div className="mt-3 skeleton h-5 w-40" />
          <div className="mt-10 skeleton h-10 w-full" />
        </div>
        <div className="surface p-6">
          <div className="skeleton h-3 w-20" />
          <div className="mt-8 skeleton h-7 w-28" />
          <div className="mt-3 skeleton h-5 w-40" />
          <div className="mt-10 skeleton h-10 w-full" />
        </div>
      </div>

      <div className="space-y-3">
        <div className="skeleton h-6 w-40" />
        {[0, 1, 2].map((index) => (
          <div key={index} className="surface p-5">
            <div className="flex items-center gap-4">
              <div className="skeleton h-12 w-12 rounded-2xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-5 w-40" />
                <div className="skeleton h-4 w-56" />
              </div>
              <div className="skeleton h-9 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
