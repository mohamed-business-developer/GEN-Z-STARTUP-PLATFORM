"use client";

import { useEffect, useState } from "react";
import { Activity, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { AuditListSkeleton } from "@/components/Skeletons";
import type { AuditLogEntry } from "@/lib/backend";
import { readClientCache, writeClientCache } from "@/lib/clientCache";
import { formatArabicDate } from "@/lib/constants";

interface AuditCacheEntry {
  logs: AuditLogEntry[];
  totalPages: number;
  total: number;
}

const ENTITY_LABELS: Record<string, string> = {
  member: "الأعضاء",
  governorate: "جروبات المحافظات (سابقاً)",
  task: "المهام والأهداف",
  admin: "حسابات الإدارة",
  settings: "الإعدادات العامة",
};

export function AuditLogsSection() {
  const initialCache = readClientCache<AuditCacheEntry>("audit:1:all:", 60_000);
  const [logs, setLogs] = useState<AuditLogEntry[]>(
    () => initialCache?.value.logs ?? [],
  );
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(
    () => initialCache?.value.totalPages ?? 1,
  );
  const [total, setTotal] = useState(() => initialCache?.value.total ?? 0);
  const [entityType, setEntityType] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const queryKey = `${page}:${entityType}:${debouncedSearch}`;
  const [resolvedKey, setResolvedKey] = useState(() =>
    initialCache?.isFresh ? "1:all:" : "",
  );
  const isLoading = resolvedKey !== queryKey;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;
    const t = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [debouncedSearch, searchInput]);

  useEffect(() => {
    if (resolvedKey === queryKey) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    const cacheKey = `audit:${queryKey}`;

    async function loadLogs() {
      const cached = readClientCache<AuditCacheEntry>(cacheKey, 15_000);
      if (cached?.isFresh) {
        await Promise.resolve();
        if (cancelled) return;
        setLogs(cached.value.logs);
        setTotalPages(cached.value.totalPages);
        setTotal(cached.value.total);
        setError(null);
        setResolvedKey(queryKey);
        return;
      }

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "30",
          entityType,
        });
        if (debouncedSearch) params.set("search", debouncedSearch);

        const response = await fetch(`/api/audit-logs?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          ok?: boolean;
          message?: string;
          logs?: AuditLogEntry[];
          pagination?: { totalPages: number; total: number };
        };

        if (cancelled) return;

        if (!response.ok || !data.ok || !Array.isArray(data.logs)) {
          setError(data.message ?? "تعذر تحميل سجل النشاط.");
        } else {
          const nextPages = data.pagination?.totalPages ?? 1;
          const nextTotal = data.pagination?.total ?? data.logs.length;
          setError(null);
          setLogs(data.logs);
          setTotalPages(nextPages);
          setTotal(nextTotal);
          writeClientCache(cacheKey, {
            logs: data.logs,
            totalPages: nextPages,
            total: nextTotal,
          });
        }
      } catch (err) {
        if (!cancelled && !(err instanceof DOMException && err.name === "AbortError")) {
          setError("تعذر الاتصال بالسيرفر لجلب سجل النشاط.");
        }
      } finally {
        if (!cancelled) {
          setResolvedKey(queryKey);
        }
      }
    }

    void loadLogs();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [debouncedSearch, entityType, page, queryKey, resolvedKey]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FDC903]/30 bg-[#FDC903]/15 text-[#FDC903]">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                سجل النشاط والمراجعة (Audit Log)
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                متابعة فورية لكل التعديلات والإجراءات التي ينفذها السوبر أدمن
                والمشرفون.
              </p>
            </div>
          </div>

          <span className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-1.5 text-xs text-slate-300">
            إجمالي السجلات: <strong className="text-[#FDC903]">{total}</strong>
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="ابحث باسم المشرف، البريد، أو تفاصيل الإجراء..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-2.5 pr-10 pl-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          <select
            aria-label="فلترة حسب القسم"
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
          >
            <option value="all">كل الأقسام</option>
            <option value="member">الأعضاء</option>
            <option value="task">المهام والأهداف</option>
            <option value="admin">حسابات الإدارة</option>
            <option value="settings">الإعدادات العامة</option>
          </select>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
          {error}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#04143D]/80">
        {isLoading && logs.length > 0 && (
          <div
            aria-hidden="true"
            className="h-0.5 w-full animate-pulse bg-gradient-to-l from-transparent via-[#FDC903] to-transparent"
          />
        )}
        {isLoading && logs.length === 0 ? (
          <AuditListSkeleton rows={6} />
        ) : logs.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            لا توجد أنشطة مسجلة مطابقة للبحث حتى الآن.
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/[0.06]">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        {log.actorName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          log.actorRole === "super_admin"
                            ? "bg-[#FDC903]/15 text-[#FFD93D]"
                            : "bg-sky-400/15 text-sky-300"
                        }`}
                      >
                        {log.actorRole === "super_admin"
                          ? "Super Admin"
                          : "Community Admin"}
                      </span>
                      <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
                        {ENTITY_LABELS[log.entityType] ?? log.entityType}
                      </span>
                    </div>
                    <p className="text-xs leading-6 text-slate-200">
                      {log.summary}
                    </p>
                  </div>

                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatArabicDate(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-slate-300">
                <span>
                  صفحة {page} من {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 hover:bg-white/5 disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>السابق</span>
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 hover:bg-white/5 disabled:opacity-40"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
