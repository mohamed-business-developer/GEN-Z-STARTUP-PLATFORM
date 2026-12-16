"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type {
  AdminUser,
  GovernorateGroup,
  GroupTaskItem,
  TaskAssigneeOption,
  TaskKind,
  TaskMetricType,
  TaskPriority,
  TaskStatus,
} from "@/lib/backend";
import { formatArabicDate, GOVERNORATE_FALLBACK_LIST } from "@/lib/constants";

const PRIORITY_META: Record<TaskPriority, { label: string; cls: string }> = {
  low: {
    label: "منخفضة",
    cls: "border-slate-500/35 bg-slate-500/15 text-slate-300",
  },
  medium: {
    label: "متوسطة",
    cls: "border-sky-400/35 bg-sky-400/12 text-sky-300",
  },
  high: {
    label: "عالية",
    cls: "border-amber-400/35 bg-amber-400/12 text-amber-300",
  },
  urgent: {
    label: "عاجلة",
    cls: "border-rose-400/40 bg-rose-500/15 text-rose-300",
  },
};

const STATUS_META: Record<TaskStatus, { label: string; cls: string }> = {
  todo: {
    label: "قيد الانتظار",
    cls: "border-slate-400/35 bg-slate-500/15 text-slate-200",
  },
  in_progress: {
    label: "جاري التنفيذ",
    cls: "border-sky-400/35 bg-sky-400/12 text-sky-300",
  },
  review: {
    label: "للمراجعة",
    cls: "border-amber-400/35 bg-amber-400/12 text-amber-300",
  },
  done: {
    label: "مكتملة ✓",
    cls: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300",
  },
};

const METRIC_LABELS: Record<TaskMetricType, string> = {
  manual: "تحديث يدوي بواسطة المشرف",
  members_total: "تلقائي: إجمالي أعضاء المحافظة",
  members_approved: "تلقائي: الأعضاء المقبولون بالمحافظة",
};

function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

export function TasksTargetsSection({
  admin,
  governorates,
}: {
  admin: AdminUser;
  governorates: GovernorateGroup[];
}) {
  const isSuper = admin.role === "super_admin";
  const [tasks, setTasks] = useState<GroupTaskItem[]>([]);
  const [assignees, setAssignees] = useState<TaskAssigneeOption[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [kindFilter, setKindFilter] = useState<"all" | TaskKind>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all",
  );
  const [govFilter, setGovFilter] = useState<string>("all");
  const [assignedToFilter, setAssignedToFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const queryKey = `${kindFilter}:${statusFilter}:${priorityFilter}:${govFilter}:${assignedToFilter}:${reloadNonce}`;
  const [resolvedKey, setResolvedKey] = useState("");
  const [nowMs, setNowMs] = useState(0);
  const isLoading = resolvedKey !== queryKey;

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesTaskId, setNotesTaskId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create/Edit Modal (Super Admin only)
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<GroupTaskItem | null>(null);
  const [itemKind, setItemKind] = useState<TaskKind>("task");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [governorateCode, setGovernorateCode] = useState<string>("all");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [metricType, setMetricType] = useState<TaskMetricType>("members_total");
  const [targetValue, setTargetValue] = useState("25");
  const [currentValue, setCurrentValue] = useState("0");
  const [targetUnit, setTargetUnit] = useState("عضو");
  const [dueDate, setDueDate] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const govOptions = useMemo(
    () =>
      governorates.length > 0
        ? governorates.map((g) => ({ code: g.code, nameAr: g.nameAr }))
        : isSuper
          ? GOVERNORATE_FALLBACK_LIST
          : [],
    [governorates, isSuper],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadTasks() {
      try {
        const params = new URLSearchParams();
        if (kindFilter !== "all") params.set("itemKind", kindFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (priorityFilter !== "all") params.set("priority", priorityFilter);
        if (govFilter !== "all") params.set("governorate", govFilter);
        if (isSuper && assignedToFilter !== "all") {
          params.set("assignedTo", assignedToFilter);
        }

        const qs = params.toString();
        const response = await fetch(
          qs ? `/api/tasks?${qs}` : "/api/tasks",
          { cache: "no-store" },
        );
        const data = (await response.json()) as {
          ok?: boolean;
          message?: string;
          tasks?: GroupTaskItem[];
          assignees?: TaskAssigneeOption[];
        };

        if (cancelled) return;

        if (!response.ok || !data.ok || !Array.isArray(data.tasks)) {
          setError(data.message ?? "تعذر تحميل المهام والأهداف.");
        } else {
          setError(null);
          setTasks(data.tasks);
          if (Array.isArray(data.assignees)) {
            setAssignees(data.assignees);
          }
        }
      } catch {
        if (!cancelled) {
          setError("تعذر الاتصال بالسيرفر لجلب المهام والأهداف.");
        }
      } finally {
        if (!cancelled) {
          setNowMs(Date.now());
          setResolvedKey(queryKey);
        }
      }
    }

    void loadTasks();
    return () => {
      cancelled = true;
    };
  }, [
    assignedToFilter,
    govFilter,
    isSuper,
    kindFilter,
    priorityFilter,
    queryKey,
    statusFilter,
  ]);

  function triggerReload() {
    setReloadNonce((n) => n + 1);
  }

  function openCreateModal(defaultKind: TaskKind) {
    const firstGroupAdmin = assignees.find((a) => a.role === "group_admin");
    const suggestedGov = firstGroupAdmin?.managedGovernorates[0] ?? "all";
    setEditingTask(null);
    setItemKind(defaultKind);
    setTitle("");
    setDescription("");
    setAssignedTo(firstGroupAdmin?.id ?? "");
    setGovernorateCode(suggestedGov);
    setPriority("medium");
    setStatus("todo");
    setMetricType(defaultKind === "target" ? "members_total" : "manual");
    setTargetValue(defaultKind === "target" ? "50" : "1");
    setCurrentValue("0");
    setTargetUnit(defaultKind === "target" ? "عضو" : "");
    setDueDate("");
    setFormError(null);
    setShowModal(true);
  }

  function openEditModal(task: GroupTaskItem) {
    setEditingTask(task);
    setItemKind(task.itemKind);
    setTitle(task.title);
    setDescription(task.description);
    setAssignedTo(task.assignedTo ?? "");
    setGovernorateCode(task.governorateCode);
    setPriority(task.priority);
    setStatus(task.status);
    setMetricType(task.metricType);
    setTargetValue(String(task.targetValue));
    setCurrentValue(String(task.rawCurrentValue));
    setTargetUnit(task.targetUnit);
    setDueDate(toDateTimeLocalValue(task.dueDate));
    setFormError(null);
    setShowModal(true);
  }

  function handleModalAssigneeChange(nextAssigneeId: string) {
    setAssignedTo(nextAssigneeId);
    const matched = assignees.find((a) => a.id === nextAssigneeId);
    if (matched && matched.managedGovernorates.length > 0) {
      if (
        governorateCode === "all" ||
        !matched.managedGovernorates.includes(governorateCode)
      ) {
        setGovernorateCode(matched.managedGovernorates[0]);
      }
    }
  }

  async function handleSaveModal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsedTarget = Math.max(1, Number.parseInt(targetValue || "1", 10) || 1);
    const parsedCurrent = Math.max(
      0,
      Number.parseInt(currentValue || "0", 10) || 0,
    );

    setIsSaving(true);
    try {
      const payload = {
        itemKind,
        title: title.trim(),
        description: description.trim(),
        governorateCode,
        assignedTo: assignedTo || null,
        priority,
        status,
        metricType: itemKind === "task" ? "manual" : metricType,
        targetValue: itemKind === "task" ? 1 : parsedTarget,
        currentValue:
          itemKind === "target" && metricType === "manual" ? parsedCurrent : 0,
        targetUnit: itemKind === "target" ? targetUnit.trim() : "",
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      };

      const url = editingTask
        ? `/api/tasks/${editingTask.id}`
        : "/api/tasks";
      const method = editingTask ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };

      if (!response.ok || !data.ok) {
        setFormError(data.message ?? "تعذر حفظ المهمة أو التارجت.");
        return;
      }

      setShowModal(false);
      triggerReload();
    } catch {
      setFormError("تعذر الاتصال بالسيرفر أثناء الحفظ.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePatchTask(
    taskId: string,
    patch: Partial<{
      status: TaskStatus;
      currentValue: number;
      completionNotes: string;
    }>,
  ) {
    setBusyId(taskId);
    setError(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.message ?? "تعذر تحديث المهمة.");
      } else {
        if (patch.completionNotes !== undefined) {
          setNotesTaskId(null);
        }
        triggerReload();
      }
    } catch {
      setError("تعذر الاتصال بالسيرفر لتحديث المهمة.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteTask(taskId: string) {
    setBusyId(taskId);
    setError(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.message ?? "تعذر حذف المهمة.");
      } else {
        setConfirmDeleteId(null);
        triggerReload();
      }
    } catch {
      setError("تعذر الاتصال بالسيرفر للحذف.");
    } finally {
      setBusyId(null);
    }
  }

  const visibleTasks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.assignedToName.toLowerCase().includes(q) ||
        t.governorateName.toLowerCase().includes(q) ||
        t.completionNotes.toLowerCase().includes(q),
    );
  }, [searchTerm, tasks]);

  const stats = useMemo(() => {
    const onlyTasks = tasks.filter((t) => t.itemKind === "task");
    const onlyTargets = tasks.filter((t) => t.itemKind === "target");
    const completedTasks = onlyTasks.filter((t) => t.status === "done").length;
    const achievedTargets = onlyTargets.filter(
      (t) => t.progressPct >= 100 || t.status === "done",
    ).length;
    const urgentOrOverdue = tasks.filter(
      (t) =>
        t.status !== "done" &&
        (t.priority === "urgent" ||
          (nowMs > 0 &&
            t.dueDate !== null &&
            new Date(t.dueDate).getTime() < nowMs)),
    ).length;

    return {
      totalTasks: onlyTasks.length,
      completedTasks,
      taskPct:
        onlyTasks.length > 0
          ? Math.round((completedTasks / onlyTasks.length) * 100)
          : 0,
      totalTargets: onlyTargets.length,
      achievedTargets,
      urgentOrOverdue,
    };
  }, [tasks, nowMs]);

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs">إجمالي المهام (Tasks)</span>
            <ClipboardList className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-white">
            {stats.totalTasks}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs">إنجاز المهام</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-emerald-300">
            {stats.completedTasks}{" "}
            <span className="text-xs font-normal text-slate-400">
              ({stats.taskPct}%)
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#FDC903]/25 bg-[#04143D]/80 p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs">الأهداف (Targets)</span>
            <Target className="h-4 w-4 text-[#FDC903]" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-[#FDC903]">
            {stats.achievedTargets} / {stats.totalTargets}{" "}
            <span className="text-xs font-normal text-slate-300">محقق</span>
          </p>
        </div>

        <div className="rounded-2xl border border-rose-500/25 bg-[#04143D]/80 p-4">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs">عاجلة / متأخرة</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 font-latin text-2xl font-bold text-rose-300">
            {stats.urgentOrOverdue}
          </p>
        </div>
      </div>

      {/* Filters & Creation Toolbar */}
      <section className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "الكل" },
                { id: "task", label: "المهام (Tasks)" },
                { id: "target", label: "الأهداف (Targets)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  kindFilter === tab.id
                    ? "border-[#FDC903] bg-[#FDC903] text-[#000B27]"
                    : "border-white/10 bg-[#020D2B] text-slate-300 hover:border-white/25"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isSuper && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openCreateModal("task")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-400/15 px-3.5 py-2 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-400/25"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>إضافة Task</span>
              </button>

              <button
                type="button"
                onClick={() => openCreateModal("target")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FDC903] px-4 py-2 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)] hover:bg-[#FFD93D]"
              >
                <Target className="h-4 w-4" aria-hidden="true" />
                <span>إضافة Target</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          <div className="relative flex-1 lg:min-w-[220px]">
            <Search
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="ابحث بالعنوان، الوصف، أو اسم المشرف..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-[#020D2B] py-2.5 pr-10 pl-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
            />
          </div>

          {isSuper && (
            <select
              aria-label="فلترة حسب المشرف"
              value={assignedToFilter}
              onChange={(e) => setAssignedToFilter(e.target.value)}
              className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
            >
              <option value="all">كل المشرفين</option>
              <option value="unassigned">غير مسند لمشرف محدد</option>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.role === "super_admin" ? "Super" : "Group Admin"})
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="فلترة حسب المحافظة"
            value={govFilter}
            onChange={(e) => setGovFilter(e.target.value)}
            className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
          >
            <option value="all">{isSuper ? "كل المحافظات" : "كل جروباتي"}</option>
            {govOptions.map((gov) => (
              <option key={gov.code} value={gov.code}>
                {gov.nameAr}
              </option>
            ))}
          </select>

          <select
            aria-label="فلترة حسب الحالة"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | TaskStatus)
            }
            className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
          >
            <option value="all">كل الحالات</option>
            <option value="todo">قيد الانتظار</option>
            <option value="in_progress">جاري التنفيذ</option>
            <option value="review">للمراجعة</option>
            <option value="done">مكتملة</option>
          </select>

          <select
            aria-label="فلترة حسب الأولوية"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "all" | TaskPriority)
            }
            className="rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-slate-200 focus:border-[#FDC903] focus:outline-none sm:text-sm"
          >
            <option value="all">كل الأولويات</option>
            <option value="urgent">عاجلة</option>
            <option value="high">عالية</option>
            <option value="medium">متوسطة</option>
            <option value="low">منخفضة</option>
          </select>
        </div>
      </section>

      {error && (
        <p className="rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Tasks & Targets List */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#04143D]/70 py-14 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#FDC903]" />
          <span>جاري تحميل المهام والأهداف...</span>
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#04143D]/70 p-10 text-center">
          <p className="text-sm font-semibold text-white">
            {isSuper
              ? "لا توجد مهام أو أهداف مطابقة للفلترة حالياً"
              : "لا توجد مهام أو أهداف مسندة إليك حالياً"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {isSuper
              ? "اضغط «إضافة Task» أو «إضافة Target» لإسناد تكليف جديد لأي Group Admin."
              : "سيظهر هنا كل Task أو Target يكلفك به السوبر أدمن."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleTasks.map((task) => {
            const isTarget = task.itemKind === "target";
            const priInfo = PRIORITY_META[task.priority];
            const statInfo = STATUS_META[task.status];
            const isBusy = busyId === task.id;
            const isOverdue =
              nowMs > 0 &&
              task.status !== "done" &&
              task.dueDate !== null &&
              new Date(task.dueDate).getTime() < nowMs;
            const isEditingNotes = notesTaskId === task.id;

            return (
              <article
                key={task.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  task.status === "done"
                    ? "border-emerald-500/25 bg-[#04143D]/60"
                    : isOverdue
                      ? "border-rose-500/40 bg-[#04143D]/90"
                      : isTarget
                        ? "border-[#FDC903]/30 bg-[#04143D]/85"
                        : "border-white/10 bg-[#04143D]/80"
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          isTarget
                            ? "border-[#FDC903]/40 bg-[#FDC903]/15 text-[#FFD93D]"
                            : "border-sky-400/35 bg-sky-400/12 text-sky-300"
                        }`}
                      >
                        {isTarget ? (
                          <Target className="h-3 w-3" />
                        ) : (
                          <ClipboardList className="h-3 w-3" />
                        )}
                        {isTarget ? "Target / هدف" : "Task / مهمة"}
                      </span>

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priInfo.cls}`}
                      >
                        {priInfo.label}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2 py-0.5 text-[10px] text-slate-200">
                        <MapPin className="h-2.5 w-2.5 text-[#FDC903]" />
                        {task.governorateName}
                      </span>
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statInfo.cls}`}
                    >
                      {statInfo.label}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="mt-1 whitespace-pre-line text-xs leading-6 text-slate-300">
                        {task.description}
                      </p>
                    )}
                  </div>

                  {/* Target Progress Section */}
                  {isTarget && (
                    <div className="space-y-2 rounded-xl border border-[#FDC903]/20 bg-[#020D2B]/80 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white">
                          التقدم:{" "}
                          <span className="font-latin text-[#FDC903]">
                            {task.currentValue} / {task.targetValue}
                          </span>{" "}
                          {task.targetUnit}
                        </span>
                        <span className="font-latin font-bold text-[#FFD93D]">
                          {task.progressPct}%
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${task.progressPct}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${
                            task.progressPct >= 100
                              ? "bg-emerald-400"
                              : "bg-gradient-to-l from-[#FDC903] to-sky-400"
                          }`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] text-slate-400">
                          {METRIC_LABELS[task.metricType]}
                        </span>

                        {task.metricType === "manual" && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy || task.currentValue <= 0}
                              onClick={() =>
                                void handlePatchTask(task.id, {
                                  currentValue: Math.max(
                                    0,
                                    task.currentValue - 1,
                                  ),
                                })
                              }
                              className="cursor-pointer rounded-md border border-white/15 bg-[#04143D] px-2 py-0.5 font-latin text-xs font-bold text-slate-200 hover:border-[#FDC903] disabled:opacity-40"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handlePatchTask(task.id, {
                                  currentValue: task.currentValue + 1,
                                })
                              }
                              className="cursor-pointer rounded-md border border-[#FDC903]/40 bg-[#FDC903]/15 px-2 py-0.5 font-latin text-xs font-bold text-[#FFD93D] hover:bg-[#FDC903]/25 disabled:opacity-40"
                            >
                              +1
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Assignee & Due Date Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <UserCheck className="h-3.5 w-3.5 text-[#FDC903]" />
                      {task.assignedToName
                        ? `المسؤول: ${task.assignedToName}`
                        : "عام لكل مسؤولي المحافظة"}
                    </span>

                    {task.dueDate && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isOverdue
                            ? "font-bold text-rose-300"
                            : "text-amber-300"
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        {isOverdue ? "متأخر: " : "الموعد: "}
                        {formatArabicDate(task.dueDate)}
                      </span>
                    )}
                  </div>

                  {/* Completion Notes Display / Inline Editor */}
                  {task.completionNotes && !isEditingNotes && (
                    <div className="rounded-xl border border-white/[0.08] bg-[#020D2B]/65 p-2.5 text-xs text-slate-300">
                      <span className="block text-[10px] font-semibold text-sky-300">
                        ملاحظات / تقرير التنفيذ:
                      </span>
                      <p className="mt-1 whitespace-pre-line leading-5">
                        {task.completionNotes}
                      </p>
                    </div>
                  )}

                  {isEditingNotes && (
                    <div className="space-y-2 rounded-xl border border-[#FDC903]/35 bg-[#020D2B]/90 p-3">
                      <textarea
                        rows={2}
                        maxLength={2000}
                        placeholder="اكتب تقريرك أو ملاحظات التنفيذ للسوبر أدمن..."
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        className="w-full resize-none rounded-lg border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setNotesTaskId(null)}
                          className="cursor-pointer rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-slate-300"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handlePatchTask(task.id, {
                              completionNotes: notesDraft,
                            })
                          }
                          className="cursor-pointer rounded-lg bg-[#FDC903] px-3 py-1 text-[11px] font-bold text-[#000B27]"
                        >
                          حفظ التقرير
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label={`تغيير حالة ${task.title}`}
                      value={task.status}
                      disabled={isBusy}
                      onChange={(e) =>
                        void handlePatchTask(task.id, {
                          status: e.target.value as TaskStatus,
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold focus:outline-none ${statInfo.cls}`}
                    >
                      <option value="todo" className="bg-[#04143D] text-white">
                        قيد الانتظار
                      </option>
                      <option
                        value="in_progress"
                        className="bg-[#04143D] text-white"
                      >
                        جاري التنفيذ
                      </option>
                      <option
                        value="review"
                        className="bg-[#04143D] text-white"
                      >
                        للمراجعة
                      </option>
                      <option value="done" className="bg-[#04143D] text-white">
                        مكتملة
                      </option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setNotesTaskId(isEditingNotes ? null : task.id);
                        setNotesDraft(task.completionNotes);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-[#020D2B] px-2.5 py-1 text-[11px] text-slate-200 hover:border-[#FDC903]/45 hover:text-[#FDC903]"
                    >
                      <MessageSquareText className="h-3 w-3" />
                      <span>تقرير التنفيذ</span>
                    </button>
                  </div>

                  {isSuper && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        aria-label={`تعديل ${task.title}`}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#020D2B] text-slate-300 hover:border-[#FDC903]/45 hover:text-[#FDC903]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {confirmDeleteId === task.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteTask(task.id)}
                            className="cursor-pointer rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="cursor-pointer rounded-lg border border-white/15 px-2 py-1 text-[10px] text-slate-300"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(task.id)}
                          aria-label={`حذف ${task.title}`}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-rose-500/25 bg-[#020D2B] text-rose-300 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Super Admin Create / Edit Modal */}
      {isSuper && showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editingTask ? "تعديل المهمة" : "إضافة مهمة أو تارجت"}
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#04143D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-base font-bold text-white">
                {editingTask
                  ? "تعديل المهمة / التارجت"
                  : "إضافة مهمة (Task) أو هدف (Target)"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="إغلاق"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4 p-5">
              {/* Kind Selector */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setItemKind("task")}
                  className={`cursor-pointer rounded-xl border p-3 text-right transition-colors ${
                    itemKind === "task"
                      ? "border-sky-400 bg-sky-400/12"
                      : "border-white/10 bg-[#020D2B]"
                  }`}
                >
                  <p className="text-xs font-bold text-sky-300">
                    Task (مهمة تنفيذية)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    تاسك بمطلوب واضح وأولوية وموعد تسليم
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setItemKind("target");
                    if (targetValue === "1") setTargetValue("50");
                    if (!targetUnit) setTargetUnit("عضو");
                  }}
                  className={`cursor-pointer rounded-xl border p-3 text-right transition-colors ${
                    itemKind === "target"
                      ? "border-[#FDC903] bg-[#FDC903]/12"
                      : "border-white/10 bg-[#020D2B]"
                  }`}
                >
                  <p className="text-xs font-bold text-[#FDC903]">
                    Target (هدف رقمي)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    هدف برقم ومقياس تقدم تلقائي أو يدوي
                  </p>
                </button>
              </div>

              <div>
                <label
                  htmlFor="task-title"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  {itemKind === "target" ? "عنوان التارجت *" : "عنوان المهمة *"}
                </label>
                <input
                  id="task-title"
                  type="text"
                  required
                  placeholder={
                    itemKind === "target"
                      ? "مثال: الوصول لـ 50 عضو في جروب القاهرة"
                      : "مثال: تنشيط النقاش الأسبوعي ومراجعة الطلبات الجديدة"
                  }
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="task-desc"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  التفاصيل والتعليمات (اختياري)
                </label>
                <textarea
                  id="task-desc"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2 text-xs leading-6 text-white focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="task-assignee"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    إسناد إلى المشرف (Group Admin)
                  </label>
                  <select
                    id="task-assignee"
                    value={assignedTo}
                    onChange={(e) => handleModalAssigneeChange(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="">عام لكل مسؤولي المحافظة المحددة</option>
                    {assignees.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (
                        {a.role === "super_admin"
                          ? "Super Admin"
                          : `${a.managedGovernorates.length} محافظة`}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-gov"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    المحافظة / الجروب المستهدف
                  </label>
                  <select
                    id="task-gov"
                    value={governorateCode}
                    onChange={(e) => setGovernorateCode(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="all">عام / كل نطاق المشرف</option>
                    {govOptions.map((gov) => (
                      <option key={gov.code} value={gov.code}>
                        {gov.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Target Configuration */}
              {itemKind === "target" && (
                <div className="space-y-3 rounded-xl border border-[#FDC903]/25 bg-[#020D2B]/70 p-3.5">
                  <div>
                    <label
                      htmlFor="task-metric"
                      className="mb-1 block text-xs font-medium text-[#FDC903]"
                    >
                      طريقة احتساب التارجت
                    </label>
                    <select
                      id="task-metric"
                      value={metricType}
                      onChange={(e) =>
                        setMetricType(e.target.value as TaskMetricType)
                      }
                      className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                    >
                      <option value="members_total">
                        تلقائي: إجمالي أعضاء المحافظة المسجلين
                      </option>
                      <option value="members_approved">
                        تلقائي: الأعضاء المقبولين بالمحافظة فقط
                      </option>
                      <option value="manual">
                        تارجت يدوي (مثل عدد اللقاءات أو البوستات)
                      </option>
                    </select>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="task-target-val"
                        className="mb-1 block text-xs text-slate-300"
                      >
                        الرقم المستهدف *
                      </label>
                      <input
                        id="task-target-val"
                        type="number"
                        min={1}
                        required
                        dir="ltr"
                        value={targetValue}
                        onChange={(e) => setTargetValue(e.target.value)}
                        className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                      />
                    </div>

                    {metricType === "manual" && (
                      <div>
                        <label
                          htmlFor="task-current-val"
                          className="mb-1 block text-xs text-slate-300"
                        >
                          البداية الحالية
                        </label>
                        <input
                          id="task-current-val"
                          type="number"
                          min={0}
                          dir="ltr"
                          value={currentValue}
                          onChange={(e) => setCurrentValue(e.target.value)}
                          className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="task-unit"
                        className="mb-1 block text-xs text-slate-300"
                      >
                        وحدة القياس
                      </label>
                      <input
                        id="task-unit"
                        type="text"
                        placeholder="عضو / لقاء / رسالة"
                        value={targetUnit}
                        onChange={(e) => setTargetUnit(e.target.value)}
                        className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="task-priority"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    الأولوية
                  </label>
                  <select
                    id="task-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TaskPriority)
                    }
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="low">منخفضة</option>
                    <option value="medium">متوسطة</option>
                    <option value="high">عالية</option>
                    <option value="urgent">عاجلة</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-status"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    الحالة
                  </label>
                  <select
                    id="task-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="todo">قيد الانتظار</option>
                    <option value="in_progress">جاري التنفيذ</option>
                    <option value="review">للمراجعة</option>
                    <option value="done">مكتملة</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-due"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    الموعد النهائي
                  </label>
                  <input
                    id="task-due"
                    type="datetime-local"
                    dir="ltr"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-2.5 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FDC903] px-5 py-2 text-xs font-bold text-[#000B27] hover:bg-[#FFD93D] disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {editingTask
                      ? "حفظ التعديلات"
                      : itemKind === "target"
                        ? "إسناد التارجت"
                        : "إسناد المهمة"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
