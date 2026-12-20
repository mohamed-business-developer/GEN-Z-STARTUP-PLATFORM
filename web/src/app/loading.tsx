import { CommunityStatsSkeleton } from "@/components/CommunityStatsView";

export default function WebLoadingPage() {
  return (
    <div
      aria-busy="true"
      aria-label="جاري تحميل صفحة Gen Z Startup"
      className="relative flex min-h-screen flex-col"
    >
      {/* Background grid layer matching main layout */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="bg-grid-pattern absolute inset-0 opacity-65 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="bg-brand-ambient absolute -inset-6" />
      </div>

      {/* Navbar Skeleton */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#000B27]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-3.5 sm:h-18 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="skeleton-shimmer h-9 w-24 rounded-xl" />
            <div className="skeleton-shimmer hidden h-6 w-24 rounded-full lg:block" />
          </div>
          <div className="skeleton-shimmer hidden h-10 w-80 rounded-full md:block" />
          <div className="skeleton-shimmer h-9 w-28 rounded-full sm:w-32" />
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Skeleton */}
        <section className="pt-10 pb-12 sm:pt-20 sm:pb-20">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <div className="skeleton-shimmer mx-auto mb-6 h-8 w-56 rounded-full" />
            <div className="skeleton-shimmer mx-auto h-11 w-4/5 rounded-2xl sm:h-14" />
            <div className="skeleton-shimmer mx-auto mt-3 h-11 w-3/5 rounded-2xl sm:h-14" />
            <div className="skeleton-shimmer mx-auto mt-7 h-5 w-11/12 max-w-xl rounded-lg" />
            <div className="skeleton-shimmer mx-auto mt-2.5 h-5 w-3/4 max-w-md rounded-lg" />
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:mt-9 sm:flex-row">
              <div className="skeleton-shimmer h-12 w-full rounded-xl sm:w-48" />
              <div className="skeleton-shimmer h-12 w-full rounded-xl sm:w-44" />
            </div>
            <div className="skeleton-shimmer mx-auto mt-8 h-12 w-full max-w-xl rounded-2xl sm:mt-10" />
          </div>
        </section>

        {/* Value Cards Skeleton */}
        <section className="py-10 sm:py-14">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col items-center gap-3 sm:mb-10">
              <div className="skeleton-shimmer h-8 w-64 rounded-xl" />
              <div className="skeleton-shimmer h-4 w-72 rounded-md" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border border-white/10 bg-[#04143D]/75 p-5 sm:p-6 ${
                    idx === 2 ? "sm:col-span-2 lg:col-span-1" : ""
                  }`}
                >
                  <div className="mb-5 flex items-center justify-between">
                    <div className="skeleton-shimmer h-11 w-11 rounded-xl" />
                    <div className="skeleton-shimmer h-4 w-8 rounded-md" />
                  </div>
                  <div className="skeleton-shimmer h-5 w-44 rounded-lg" />
                  <div className="skeleton-shimmer mt-3 h-4 w-full rounded-md" />
                  <div className="skeleton-shimmer mt-2 h-4 w-4/5 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Community Stats Skeleton */}
        <CommunityStatsSkeleton />

        {/* Registration Form Skeleton */}
        <section className="py-8 sm:py-14 lg:py-16">
          <div className="mx-auto max-w-2xl px-3.5 sm:px-6">
            <div className="rounded-2xl border border-white/12 bg-[#04143D]/90 p-5 sm:rounded-3xl sm:p-8 lg:p-10">
              <div className="skeleton-shimmer mx-auto h-7 w-56 rounded-xl" />
              <div className="skeleton-shimmer mx-auto mt-3 h-4 w-72 rounded-md" />
              <div className="mt-7 space-y-5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2">
                    <div className="skeleton-shimmer h-4 w-28 rounded-md" />
                    <div className="skeleton-shimmer h-11 w-full rounded-xl" />
                  </div>
                ))}
                <div className="skeleton-shimmer mt-4 h-12 w-full rounded-xl" />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
