"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Send,
  Tag,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  buildWhatsAppUrl,
  composeMemberWhatsAppTemplate,
  type CommunityMember,
  type CommunitySettings,
  type FollowUpStatus,
  type MemberActivityEntry,
  type MemberEmailPreset,
  type MemberStatus,
  type ModeratorOption,
  type ProjectStage,
  type WhatsAppTemplateKey,
} from "@/lib/backend";
import { ActivityDrawerSkeleton } from "@/components/Skeletons";
import {
  invalidateClientCache,
  readClientCache,
  writeClientCache,
} from "@/lib/clientCache";
import {
  DEFAULT_MEMBER_TAGS,
  FOLLOW_UP_OPTIONS,
  formatArabicDate,
  STAGE_LABELS,
  STAGE_OPTIONS,
  STATUS_OPTIONS,
  WHATSAPP_TEMPLATE_OPTIONS,
} from "@/lib/constants";

function getEmailDraft(
  preset: MemberEmailPreset,
  member: Pick<CommunityMember, "fullName">,
  settings: CommunitySettings | null,
): { subject: string; body: string } {
  const firstName = member.fullName.split(" ")[0] || member.fullName;
  const platformLabel =
    settings?.communityPlatform === "discord" ? "Discord" : "WhatsApp";

  switch (preset) {
    case "welcome":
      return {
        subject: "أهلاً بيك في مجتمع Gen Z Startup — رابط الدخول للـ Community 🎉",
        body: `يسعدنا جداً انضمامك معانا في مجتمع Gen Z Startup لرواد الأعمال وصنّاع المشاريع.\n\nتقدر تدخل الـ Community بتاعنا على ${platformLabel} مباشرة من الرابط المرفق وتتفاعل مع المؤسسين والشباب اللي شغالين على مشاريع حقيقية.`,
      };
    case "follow_up":
      return {
        subject: `متابعة سريعة لطلبك في Gen Z Startup — يا ${firstName}`,
        body: `بنطمن عليك ونتابع حالة انضمامك لمجتمع Gen Z Startup. لو لسه ما دخلتش الـ Community على ${platformLabel} أو حابب تشاركنا آخر تطورات مشروعك، يسعدنا نسمع منك أو تنضم مباشرة.`,
      };
    case "rejection":
      return {
        subject: "تحديث بخصوص طلب انضمامك لمجتمع Gen Z Startup",
        body: "شكراً على وقتك ومشاركتك بيانات مشروعك معانا. في الدفعة الحالية الأولوية كانت لمشاريع مطابقة لمعايير هذه المرحلة، لكن تقدر تكمل بناء مشروعك وتتابعنا وتقدم في الدفعات الجاية.",
      };
    case "custom":
    default:
      return {
        subject: `رسالة من فريق Gen Z Startup — ${firstName}`,
        body: `مرحباً يا ${firstName}،\n`,
      };
  }
}

export function MemberDetailDrawer({
  member,
  initialTab = "overview",
  moderators,
  settings,
  canManage = true,
  canOutreach = true,
  canDelete = true,
  onClose,
  onUpdated,
  onDelete,
}: {
  member: CommunityMember;
  initialTab?: "overview" | "outreach" | "activity";
  moderators: ModeratorOption[];
  settings: CommunitySettings | null;
  canManage?: boolean;
  canOutreach?: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onUpdated: (member: CommunityMember) => void;
  onDelete: (memberId: string) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "outreach" | "activity"
  >(initialTab === "outreach" && !canOutreach ? "overview" : initialTab);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const [fullName, setFullName] = useState(member.fullName);
  const [email, setEmail] = useState(member.email);
  const [whatsapp, setWhatsapp] = useState(member.whatsapp);
  const [stage, setStage] = useState<ProjectStage>(member.stage);
  const [projectBrief, setProjectBrief] = useState(member.projectBrief);

  const [status, setStatus] = useState<MemberStatus>(member.status);
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>(
    member.followUpStatus ?? "pending",
  );
  const [assignedTo, setAssignedTo] = useState<string>(member.assignedTo ?? "");
  const [tags, setTags] = useState<string[]>(member.tags ?? []);
  const [customTagInput, setCustomTagInput] = useState("");
  const [notes, setNotes] = useState(member.adminNotes);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"email" | "wa" | "msg" | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  // WhatsApp Outreach state
  const [waTemplate, setWaTemplate] = useState<WhatsAppTemplateKey>("welcome");
  const [waMessageText, setWaMessageText] = useState(() =>
    composeMemberWhatsAppTemplate(member, settings, "welcome"),
  );

  // Direct Email Outreach state
  const [emailPreset, setEmailPreset] = useState<MemberEmailPreset>("welcome");
  const [emailSubject, setEmailSubject] = useState(
    () => getEmailDraft("welcome", member, settings).subject,
  );
  const [emailBody, setEmailBody] = useState(
    () => getEmailDraft("welcome", member, settings).body,
  );
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Activity Log state (React 19 safe async load + client cache)
  const initialActivityCache = readClientCache<MemberActivityEntry[]>(
    `activity:${member.id}:0`,
    30_000,
  );
  const [activityLogs, setActivityLogs] = useState<MemberActivityEntry[]>(
    () => initialActivityCache?.value ?? [],
  );
  const [loadedActivityKey, setLoadedActivityKey] = useState(() =>
    initialActivityCache?.isFresh ? `${member.id}:0` : "",
  );
  const [activityNonce, setActivityNonce] = useState(0);
  const currentActivityKey = `${member.id}:${activityNonce}`;
  const isLoadingActivity =
    activeTab === "activity" && loadedActivityKey !== currentActivityKey;

  useEffect(() => {
    if (activeTab !== "activity" || loadedActivityKey === currentActivityKey) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    const cacheKey = `activity:${currentActivityKey}`;

    async function loadActivity() {
      const cached = readClientCache<MemberActivityEntry[]>(cacheKey, 15_000);
      if (cached?.isFresh) {
        await Promise.resolve();
        if (cancelled) return;
        setActivityLogs(cached.value);
        setLoadedActivityKey(currentActivityKey);
        return;
      }

      try {
        const res = await fetch(`/api/members/${member.id}/activity`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          ok?: boolean;
          logs?: MemberActivityEntry[];
        };
        if (!cancelled && res.ok && data.ok && Array.isArray(data.logs)) {
          setActivityLogs(data.logs);
          writeClientCache(cacheKey, data.logs);
        }
      } catch {
        // Silent fallback or abort
      } finally {
        if (!cancelled) {
          setLoadedActivityKey(currentActivityKey);
        }
      }
    }

    void loadActivity();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeTab, currentActivityKey, loadedActivityKey, member.id]);

  function applyUpdatedMember(updated: CommunityMember) {
    setFullName(updated.fullName);
    setEmail(updated.email);
    setWhatsapp(updated.whatsapp);
    setStage(updated.stage);
    setProjectBrief(updated.projectBrief);
    setStatus(updated.status);
    setFollowUpStatus(updated.followUpStatus ?? "pending");
    setAssignedTo(updated.assignedTo ?? "");
    setTags(updated.tags ?? []);
    setNotes(updated.adminNotes);
    invalidateClientCache(`activity:${member.id}`);
    onUpdated(updated);
    setActivityNonce((n) => n + 1);
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        status,
        followUpStatus,
        assignedTo: assignedTo || null,
        tags,
        adminNotes: notes,
      };

      if (isEditingProfile) {
        payload.fullName = fullName.trim();
        payload.email = email.trim();
        payload.whatsapp = whatsapp.trim();
        payload.stage = stage;
        payload.projectBrief = projectBrief.trim();
      }

      const response = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        member?: CommunityMember;
      };

      if (!response.ok || !data.ok || !data.member) {
        setError(data.message ?? "تعذر حفظ التعديلات.");
        return;
      }

      setIsEditingProfile(false);
      applyUpdatedMember(data.member);
      setSaveMessage("تم حفظ التعديلات بنجاح.");
    } catch {
      setError("حدث خطأ أثناء الاتصال بالسيرفر.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleSelectWaTemplate(nextKey: WhatsAppTemplateKey) {
    setWaTemplate(nextKey);
    setWaMessageText(
      composeMemberWhatsAppTemplate({ fullName }, settings, nextKey),
    );
  }

  async function handleRecordWaSend() {
    try {
      const res = await fetch(`/api/members/${member.id}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "whatsapp",
          templateKey: waTemplate,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        member?: CommunityMember;
      };
      if (res.ok && data.ok && data.member) {
        applyUpdatedMember(data.member);
      }
    } catch {
      // Ignore background telemetry failure
    }
  }

  function handleSelectEmailPreset(nextPreset: MemberEmailPreset) {
    setEmailPreset(nextPreset);
    const draft = getEmailDraft(nextPreset, { fullName }, settings);
    setEmailSubject(draft.subject);
    setEmailBody(draft.body);
    setEmailFeedback(null);
  }

  async function handleSendEmail() {
    setIsSendingEmail(true);
    setEmailFeedback(null);
    try {
      const res = await fetch(`/api/members/${member.id}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preset: emailPreset,
          subject: emailSubject.trim(),
          body: emailBody.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        member?: CommunityMember;
      };
      if (!res.ok || !data.ok || !data.member) {
        setEmailFeedback({
          ok: false,
          message: data.message ?? "تعذر إرسال الإيميل للعضو.",
        });
        return;
      }

      applyUpdatedMember(data.member);
      setEmailFeedback({
        ok: true,
        message: data.message ?? "تم إرسال الإيميل بنجاح.",
      });
    } catch {
      setEmailFeedback({
        ok: false,
        message: "تعذر الاتصال بالسيرفر لإرسال الإيميل.",
      });
    } finally {
      setIsSendingEmail(false);
    }
  }

  async function handleCopyText(
    field: "email" | "wa" | "msg",
    value: string,
  ) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unsupported
    }
  }

  function toggleTag(tag: string) {
    const clean = tag.trim();
    if (!clean) return;
    setTags((prev) =>
      prev.includes(clean)
        ? prev.filter((item) => item !== clean)
        : prev.length < 10
          ? [...prev, clean]
          : prev,
    );
  }

  function handleAddCustomTag() {
    const clean = customTagInput.trim();
    if (!clean) return;
    if (!tags.includes(clean) && tags.length < 10) {
      setTags((prev) => [...prev, clean]);
    }
    setCustomTagInput("");
  }

  const waUrl = buildWhatsAppUrl(whatsapp, waMessageText);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل وإجراءات ${member.fullName}`}
    >
      <div className="flex h-full w-full max-w-xl flex-col border-r border-white/12 bg-[#04143D] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-white">
              {member.fullName}
            </h2>
            <p className="text-xs text-slate-400">
              {STAGE_LABELS[member.stage]}
              {member.assignedToName
                ? ` • المسؤول: ${member.assignedToName}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {activeTab === "overview" && canManage && (
              <button
                type="button"
                onClick={() => setIsEditingProfile((prev) => !prev)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isEditingProfile
                    ? "border-[#FDC903] bg-[#FDC903]/15 text-[#FFD93D]"
                    : "border-white/12 bg-[#020D2B] text-slate-200 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
                }`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditingProfile ? "عرض الملخص" : "تعديل البيانات"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق النافذة"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#020D2B] text-slate-300 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Action Sub-Tabs */}
        <div
          className={`grid gap-1.5 border-b border-white/10 bg-[#020D2B]/70 px-5 py-2.5 ${
            canOutreach ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              activeTab === "overview"
                ? "bg-[#FDC903] text-[#000B27]"
                : "text-slate-300 hover:bg-white/[0.06]"
            }`}
          >
            البيانات والمتابعة
          </button>
          {canOutreach && (
            <button
              type="button"
              onClick={() => setActiveTab("outreach")}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                activeTab === "outreach"
                  ? "bg-[#FDC903] text-[#000B27]"
                  : "text-slate-300 hover:bg-white/[0.06]"
              }`}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>واتساب وإيميل</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              activeTab === "activity"
                ? "bg-[#FDC903] text-[#000B27]"
                : "text-slate-300 hover:bg-white/[0.06]"
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>سجل الإجراءات</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {activeTab === "overview" && (
            <>
              {isEditingProfile ? (
                <div className="space-y-3.5 rounded-2xl border border-[#FDC903]/30 bg-[#020D2B]/90 p-4">
                  <p className="text-xs font-bold text-[#FDC903]">
                    تعديل بيانات العضو
                  </p>

                  <div>
                    <label
                      htmlFor="edit-fullName"
                      className="mb-1 block text-xs text-slate-300"
                    >
                      الاسم بالكامل
                    </label>
                    <input
                      id="edit-fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-sm text-white focus:border-[#FDC903] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="edit-email"
                        className="mb-1 block text-xs text-slate-300"
                      >
                        البريد الإلكتروني
                      </label>
                      <input
                        id="edit-email"
                        type="email"
                        dir="ltr"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-whatsapp"
                        className="mb-1 block text-xs text-slate-300"
                      >
                        رقم الواتساب
                      </label>
                      <input
                        id="edit-whatsapp"
                        type="tel"
                        dir="ltr"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-stage"
                      className="mb-1 block text-xs text-slate-300"
                    >
                      مرحلة المشروع
                    </label>
                    <select
                      id="edit-stage"
                      value={stage}
                      onChange={(e) => setStage(e.target.value as ProjectStage)}
                      className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                    >
                      {STAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-brief"
                      className="mb-1 block text-xs text-slate-300"
                    >
                      نبذة المشروع
                    </label>
                    <textarea
                      id="edit-brief"
                      rows={3}
                      maxLength={240}
                      value={projectBrief}
                      onChange={(e) => setProjectBrief(e.target.value)}
                      className="w-full resize-none rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs leading-6 text-white focus:border-[#FDC903] focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400">
                        البريد الإلكتروني
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          dir="ltr"
                          className="font-latin text-xs text-slate-100"
                        >
                          {member.email}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyText("email", email)}
                          aria-label="نسخ البريد الإلكتروني"
                          className="cursor-pointer rounded-lg border border-white/10 p-1 text-slate-400 hover:text-[#FDC903]"
                        >
                          {copiedField === "email" ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400">
                        رقم الواتساب
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          dir="ltr"
                          className="font-latin text-xs text-slate-100"
                        >
                          {member.whatsapp}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyText("wa", whatsapp)}
                          aria-label="نسخ رقم الواتساب"
                          className="cursor-pointer rounded-lg border border-white/10 p-1 text-slate-400 hover:text-[#FDC903]"
                        >
                          {copiedField === "wa" ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#020D2B]/90 p-4">
                    <p className="mb-1.5 text-xs font-medium text-slate-400">
                      مجال المشروع ونبذة العضو
                    </p>
                    <p className="text-sm leading-7 text-slate-200">
                      {member.projectBrief || "لم يضف العضو نبذة عن المشروع."}
                    </p>
                  </div>
                </>
              )}

              {/* Status Decision */}
              <div>
                <p className="mb-2 text-xs font-medium text-slate-300">
                  قرار الإدارة (حالة العضو)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!canManage}
                        onClick={() => canManage && setStatus(opt.value)}
                        className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-65 ${
                          active
                            ? "border-[#FDC903] bg-[#FDC903]/15 text-[#FFD93D]"
                            : "border-white/10 bg-[#020D2B] text-slate-300 hover:border-white/25"
                        } ${canManage ? "cursor-pointer" : ""}`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Follow-up & Moderator Assignment */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="drawer-follow-up"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    حالة المتابعة والانضمام
                  </label>
                  <select
                    id="drawer-follow-up"
                    value={followUpStatus}
                    disabled={!canManage}
                    onChange={(e) =>
                      setFollowUpStatus(e.target.value as FollowUpStatus)
                    }
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {FOLLOW_UP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-assigned"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-[#FDC903]" />
                      إسناد المتابعة لمشرف
                    </span>
                  </label>
                  <select
                    id="drawer-assigned"
                    value={assignedTo}
                    disabled={!canManage}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3 py-2.5 text-xs text-white focus:border-[#FDC903] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">غير مسند</option>
                    {moderators.map((mod) => (
                      <option key={mod.id} value={mod.id}>
                        {mod.name} (
                        {mod.role === "super_admin"
                          ? "Super Admin"
                          : "Community Admin"}
                        )
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Tags Manager */}
              <div className="space-y-2 rounded-2xl border border-white/10 bg-[#020D2B]/80 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Tag className="h-3.5 w-3.5 text-[#FDC903]" />
                  <span>التصنيفات (Tags)</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DEFAULT_MEMBER_TAGS.map((tag) => {
                    const selected = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={!canManage}
                        onClick={() => canManage && toggleTag(tag)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-65 ${
                          selected
                            ? "border-[#FDC903] bg-[#FDC903]/18 text-[#FFD93D]"
                            : "border-white/12 bg-[#04143D] text-slate-300 hover:border-white/25"
                        } ${canManage ? "cursor-pointer" : ""}`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                  {tags
                    .filter((t) => !DEFAULT_MEMBER_TAGS.includes(t))
                    .map((customTag) => (
                      <button
                        key={customTag}
                        type="button"
                        disabled={!canManage}
                        onClick={() => canManage && toggleTag(customTag)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-400/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 disabled:cursor-not-allowed disabled:opacity-65"
                      >
                        <span>#{customTag}</span>
                        {canManage && <X className="h-2.5 w-2.5" />}
                      </button>
                    ))}
                </div>

                {canManage && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={32}
                      placeholder="إضافة تاج مخصص..."
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCustomTag();
                        }
                      }}
                      className="flex-1 rounded-xl border border-white/12 bg-[#04143D] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-[#04143D] px-3 py-1.5 text-xs text-slate-200 hover:border-[#FDC903]/45 hover:text-[#FDC903]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Admin Notes */}
              <div>
                <label
                  htmlFor="adminNotes"
                  className="mb-2 block text-xs font-medium text-slate-300"
                >
                  ملاحظات الإدارة (داخلية — لا يراها العضو)
                </label>
                <textarea
                  id="adminNotes"
                  rows={3}
                  maxLength={1000}
                  disabled={!canManage}
                  placeholder="اكتب تقييم المشروع، سبب القبول/الرفض، أو ملاحظات المتابعة..."
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="w-full resize-none rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm leading-6 text-white placeholder:text-slate-500 focus:border-[#FDC903] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </p>
              )}
              {saveMessage && (
                <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200">
                  {saveMessage}
                </p>
              )}

              <div className="space-y-1 text-[11px] text-slate-400">
                <p>تاريخ التسجيل: {formatArabicDate(member.createdAt)}</p>
                <p>آخر تحديث: {formatArabicDate(member.updatedAt)}</p>
                {member.lastContactedAt && (
                  <p className="text-sky-300">
                    آخر تواصل مسجل: {formatArabicDate(member.lastContactedAt)}
                  </p>
                )}
                {member.welcomeEmailSentAt && (
                  <p className="text-emerald-300">
                    تاريخ إرسال إيميل الترحيب:{" "}
                    {formatArabicDate(member.welcomeEmailSentAt)}
                  </p>
                )}
              </div>
            </>
          )}

          {activeTab === "outreach" && (
            <div className="space-y-5">
              {/* WhatsApp Multi-Template Card */}
              <div className="space-y-3 rounded-2xl border border-[#FDC903]/25 bg-[#020D2B]/90 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FDC903]">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>تواصل عبر واتساب بقوالب جاهزة</span>
                  </span>
                  <span dir="ltr" className="font-latin text-xs text-slate-400">
                    {whatsapp}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="drawer-wa-template"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    اختر نوع الرسالة
                  </label>
                  <select
                    id="drawer-wa-template"
                    value={waTemplate}
                    onChange={(e) =>
                      handleSelectWaTemplate(
                        e.target.value as WhatsAppTemplateKey,
                      )
                    }
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    {WHATSAPP_TEMPLATE_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-wa-body"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    نص الرسالة (قابل للتعديل قبل الإرسال)
                  </label>
                  <textarea
                    id="drawer-wa-body"
                    rows={4}
                    value={waMessageText}
                    onChange={(e) => setWaMessageText(e.target.value)}
                    className="w-full resize-none rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs leading-6 text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void handleRecordWaSend()}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FDC903] px-4 py-2.5 text-xs font-bold text-[#000B27] hover:bg-[#FFD93D]"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>فتح واتساب وتسجيل التواصل</span>
                    </a>
                  ) : (
                    <span className="text-xs text-rose-300">
                      رقم الواتساب غير صالح للإرسال المباشر.
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyText("msg", waMessageText)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-[#04143D] px-3 py-2.5 text-xs text-slate-200 hover:border-[#FDC903]/45"
                  >
                    {copiedField === "msg" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ النص</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Direct Email Card */}
              <div className="space-y-3 rounded-2xl border border-sky-400/25 bg-[#020D2B]/90 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>إرسال إيميل مباشر للعضو</span>
                  </span>
                  <span dir="ltr" className="font-latin text-xs text-slate-400">
                    {email}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="drawer-email-preset"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    قالب البريد
                  </label>
                  <select
                    id="drawer-email-preset"
                    value={emailPreset}
                    onChange={(e) =>
                      handleSelectEmailPreset(
                        e.target.value as MemberEmailPreset,
                      )
                    }
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  >
                    <option value="welcome">
                      إيميل قبول + رابط الدخول للـ Community
                    </option>
                    <option value="follow_up">
                      إيميل متابعة وتذكير بالانضمام
                    </option>
                    <option value="rejection">
                      إيميل اعتذار لطيف وتشجيع للدفعات القادمة
                    </option>
                    <option value="custom">رسالة مخصصة</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-email-subject"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    عنوان الرسالة (Subject)
                  </label>
                  <input
                    id="drawer-email-subject"
                    type="text"
                    maxLength={160}
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="drawer-email-body"
                    className="mb-1 block text-xs text-slate-300"
                  >
                    نص الرسالة
                  </label>
                  <textarea
                    id="drawer-email-body"
                    rows={5}
                    maxLength={2500}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full resize-none rounded-xl border border-white/12 bg-[#04143D] px-3 py-2 text-xs leading-6 text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>

                {emailFeedback && (
                  <p
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      emailFeedback.ok
                        ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-200"
                        : "border-rose-500/35 bg-rose-500/12 text-rose-200"
                    }`}
                  >
                    {emailFeedback.message}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isSendingEmail}
                  onClick={() => void handleSendEmail()}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-100 hover:bg-sky-500/30 disabled:opacity-60"
                >
                  {isSendingEmail ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>إرسال الإيميل الآن إلى {member.email}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === "activity" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-300">
                  سجل جميع الإجراءات التي نُفّذت على هذا العضو:
                </p>
                <button
                  type="button"
                  onClick={() => setActivityNonce((n) => n + 1)}
                  className="cursor-pointer text-[11px] text-[#FDC903] hover:underline"
                >
                  تحديث السجل
                </button>
              </div>

              {isLoadingActivity && activityLogs.length === 0 ? (
                <ActivityDrawerSkeleton />
              ) : activityLogs.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#020D2B]/70 p-6 text-center text-xs text-slate-400">
                  لا توجد إجراءات مسجلة على هذا العضو بعد.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/10 bg-[#020D2B]/80">
                  {activityLogs.map((log) => (
                    <div key={log.id} className="space-y-1 px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">
                          {log.actorName}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatArabicDate(log.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-slate-300">
                        {log.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
          {canDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void onDelete(member.id)}
                  className="cursor-pointer rounded-xl bg-rose-500 px-3 py-2 text-xs font-bold text-white hover:bg-rose-400"
                >
                  تأكيد الحذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/25 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>حذف العضو</span>
              </button>
            )
          ) : (
            <span className="text-[11px] text-slate-400">
              {canManage ? "" : "وضع العرض فقط"}
            </span>
          )}

          {activeTab === "overview" && canManage ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FDC903] px-5 py-2.5 text-sm font-bold text-[#000B27] hover:bg-[#FFD93D] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>حفظ التغييرات</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/15 bg-[#020D2B] px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#FDC903]/45 hover:text-[#FDC903]"
            >
              إغلاق
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
