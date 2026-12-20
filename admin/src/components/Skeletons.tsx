function Bar({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer ${className}`} />;
}

export function LoginPageSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="جاري تحميل بوابة الإدارة"
      className="relative flex min-h-screen items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-md rounded-3xl border border-white/12 bg-[#04143D]/90 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.55)] sm:p-8">
        <div className="mb-7 flex flex-col items-center space-y-3">
          <Bar className="h-10 w-36 rounded-xl" />
          <Bar className="h-6 w-48 rounded-lg" />
          <Bar className="h-4 w-56 rounded-md" />
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <Bar className="h-3.5 w-24 rounded-md" />
            <Bar className="h-11 w-full rounded-xl" />
          </div>
          <div className="space-y-2">
            <Bar className="h-3.5 w-20 rounded-md" />
            <Bar className="h-11 w-full rounded-xl" />
          </div>
          <Bar className="mt-2 h-11 w-full rounded-xl" />
        </div>
      </div>
    </main>
  );
}

export function OverviewSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4"
          >
            <div className="flex items-center justify-between">
              <Bar className="h-3.5 w-20 rounded-md" />
              <Bar className="h-4 w-4 rounded-md" />
            </div>
            <Bar className="mt-3 h-7 w-14 rounded-lg" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Bar className="h-4 w-44 rounded-md" />
            <Bar className="h-3 w-36 rounded-md" />
          </div>
          <Bar className="h-6 w-28 rounded-full" />
        </div>
        <div className="mt-6 grid grid-cols-14 items-end gap-2">
          {[32, 54, 40, 72, 48, 86, 62, 44, 68, 92, 56, 78, 64, 96].map(
            (heightPct, idx) => (
              <div
                key={idx}
                className="flex h-28 items-end rounded-lg bg-[#020D2B]/70 p-0.5"
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className="skeleton-shimmer w-full rounded-md"
                />
              </div>
            ),
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5 lg:col-span-2">
          <Bar className="h-5 w-40 rounded-lg" />
          <div className="mt-5 space-y-4">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="space-y-2">
                <div className="flex justify-between">
                  <Bar className="h-3.5 w-28 rounded-md" />
                  <Bar className="h-3.5 w-14 rounded-md" />
                </div>
                <Bar className="h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5 lg:col-span-3">
          <Bar className="h-5 w-44 rounded-lg" />
          <div className="mt-4 divide-y divide-white/[0.06]">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="space-y-2">
                  <Bar className="h-4 w-36 rounded-md" />
                  <Bar className="h-3 w-48 rounded-md" />
                </div>
                <Bar className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="جاري تحميل لوحة التحكم"
      className="flex min-h-screen bg-[#000B27] text-white"
    >
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden w-64 shrink-0 border-l border-white/[0.08] bg-[#04143D]/75 p-4 lg:flex lg:flex-col lg:justify-between">
        <div>
          <Bar className="h-9 w-32 rounded-xl" />
          <Bar className="mt-2 h-3 w-24 rounded-md" />
          <div className="mt-7 space-y-2">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <Bar key={idx} className="h-10 w-full rounded-xl" />
            ))}
          </div>
        </div>
        <div className="space-y-2 border-t border-white/[0.08] pt-4">
          <Bar className="h-14 w-full rounded-xl" />
          <Bar className="h-9 w-full rounded-xl" />
          <Bar className="h-9 w-full rounded-xl" />
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#000B27]/85 px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <Bar className="h-5 w-44 rounded-lg" />
              <Bar className="hidden h-3.5 w-64 rounded-md sm:block" />
            </div>
            <div className="flex items-center gap-2">
              <Bar className="hidden h-8 w-28 rounded-full sm:block" />
              <Bar className="h-9 w-24 rounded-xl" />
              <Bar className="h-9 w-20 rounded-xl" />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <OverviewSkeleton />
        </main>
      </div>
    </div>
  );
}

export function MembersRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="جاري تحميل الأعضاء">
      {/* Desktop Table Skeleton */}
      <div className="hidden divide-y divide-white/[0.06] md:block">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="grid grid-cols-12 items-center gap-3 px-4 py-4"
          >
            <Bar className="col-span-1 h-4 w-4 rounded" />
            <div className="col-span-4 space-y-2">
              <div className="flex items-center gap-2">
                <Bar className="h-4 w-32 rounded-md" />
                <Bar className="h-4 w-16 rounded-md" />
              </div>
              <Bar className="h-3 w-52 rounded-md" />
            </div>
            <div className="col-span-3 space-y-2">
              <Bar className="h-3.5 w-36 rounded-md" />
              <Bar className="h-3.5 w-28 rounded-md" />
            </div>
            <Bar className="col-span-1 h-7 w-16 rounded-lg" />
            <Bar className="col-span-1 h-7 w-20 rounded-lg" />
            <div className="col-span-2 flex justify-end gap-1.5">
              <Bar className="h-8 w-20 rounded-lg" />
              <Bar className="h-8 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>

      {/* Mobile Cards Skeleton */}
      <div className="divide-y divide-white/[0.06] md:hidden">
        {Array.from({ length: Math.min(4, rows) }).map((_, idx) => (
          <div key={idx} className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-2">
                <Bar className="h-4 w-36 rounded-md" />
                <Bar className="h-3 w-24 rounded-md" />
              </div>
              <Bar className="h-7 w-16 rounded-lg" />
            </div>
            <Bar className="h-3.5 w-full rounded-md" />
            <div className="flex gap-2">
              <Bar className="h-8 flex-1 rounded-lg" />
              <Bar className="h-8 w-20 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MembersSectionSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Bar className="h-10 w-32 rounded-xl" />
          <Bar className="h-10 flex-1 rounded-xl" />
          <div className="flex flex-wrap gap-2">
            <Bar className="h-10 w-28 rounded-xl" />
            <Bar className="h-10 w-28 rounded-xl" />
            <Bar className="h-10 w-32 rounded-xl" />
          </div>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#04143D]/80">
        <MembersRowsSkeleton rows={6} />
      </div>
    </div>
  );
}

export function TasksGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" className="grid gap-4 lg:grid-cols-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#04143D]/80 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-2">
              <Bar className="h-5 w-20 rounded-full" />
              <Bar className="h-5 w-16 rounded-full" />
            </div>
            <Bar className="h-5 w-20 rounded-full" />
          </div>
          <Bar className="h-5 w-52 rounded-lg" />
          <Bar className="h-3.5 w-full rounded-md" />
          <Bar className="h-2.5 w-full rounded-full" />
          <div className="flex items-center justify-between pt-2">
            <Bar className="h-7 w-28 rounded-lg" />
            <Bar className="h-7 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TasksSectionSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4"
          >
            <Bar className="h-3.5 w-24 rounded-md" />
            <Bar className="mt-3 h-7 w-12 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <Bar className="h-10 flex-1 rounded-xl" />
          <Bar className="h-10 w-32 rounded-xl" />
          <Bar className="h-10 w-32 rounded-xl" />
        </div>
      </div>
      <TasksGridSkeleton count={4} />
    </div>
  );
}

export function AdminCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" className="grid gap-3.5 md:grid-cols-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#04143D]/75 p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-2">
              <Bar className="h-4 w-32 rounded-md" />
              <Bar className="h-3.5 w-44 rounded-md" />
            </div>
            <Bar className="h-6 w-20 rounded-full" />
          </div>
          <div className="flex gap-2">
            <Bar className="h-7 w-24 rounded-lg" />
            <Bar className="h-7 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminAccountsSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Bar className="h-5 w-48 rounded-lg" />
            <Bar className="h-3.5 w-72 rounded-md" />
          </div>
          <Bar className="h-10 w-36 rounded-xl" />
        </div>
      </div>
      <AdminCardsSkeleton count={4} />
    </div>
  );
}

export function AuditListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="divide-y divide-white/[0.06]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Bar className="h-4 w-24 rounded-md" />
              <Bar className="h-4 w-20 rounded-full" />
              <Bar className="h-4 w-16 rounded-md" />
            </div>
            <Bar className="h-3.5 w-72 rounded-md" />
          </div>
          <Bar className="h-3.5 w-24 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function AuditLogsSkeleton() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
        <div className="flex items-center justify-between gap-3">
          <Bar className="h-6 w-48 rounded-lg" />
          <Bar className="h-7 w-28 rounded-xl" />
        </div>
        <div className="mt-4 flex gap-3">
          <Bar className="h-10 flex-1 rounded-xl" />
          <Bar className="h-10 w-32 rounded-xl" />
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#04143D]/80">
        <AuditListSkeleton rows={6} />
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div
      aria-busy="true"
      className="max-w-3xl space-y-6 rounded-2xl border border-white/10 bg-[#04143D]/80 p-5 sm:p-7"
    >
      <div className="space-y-2 border-b border-white/10 pb-5">
        <Bar className="h-5 w-48 rounded-lg" />
        <Bar className="h-3.5 w-72 rounded-md" />
      </div>
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="space-y-2">
          <Bar className="h-4 w-36 rounded-md" />
          <Bar className="h-11 w-full rounded-xl" />
        </div>
      ))}
      <Bar className="h-11 w-40 rounded-xl" />
    </div>
  );
}

export function ActivityDrawerSkeleton() {
  return (
    <div
      aria-busy="true"
      className="divide-y divide-white/[0.07] rounded-2xl border border-white/10 bg-[#020D2B]/80"
    >
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="space-y-2 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <Bar className="h-3.5 w-24 rounded-md" />
            <Bar className="h-3 w-20 rounded-md" />
          </div>
          <Bar className="h-3.5 w-5/6 rounded-md" />
        </div>
      ))}
    </div>
  );
}
