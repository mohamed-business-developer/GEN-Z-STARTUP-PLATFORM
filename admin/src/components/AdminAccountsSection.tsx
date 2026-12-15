"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
  X,
} from "lucide-react";
import type {
  AdminAccount,
  AdminRole,
  AdminUser,
  GovernorateGroup,
} from "@/lib/backend";
import { formatArabicDate, GOVERNORATE_FALLBACK_LIST } from "@/lib/constants";

export function AdminAccountsSection({
  currentAdmin,
  governorates,
}: {
  currentAdmin: AdminUser;
  governorates: GovernorateGroup[];
}) {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [resolvedNonce, setResolvedNonce] = useState(-1);
  const isLoading = resolvedNonce !== reloadNonce;
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccount | null>(
    null,
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("group_admin");
  const [managedGovs, setManagedGovs] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const govOptions =
    governorates.length > 0
      ? governorates.map((g) => ({ code: g.code, nameAr: g.nameAr }))
      : GOVERNORATE_FALLBACK_LIST;

  const govNameMap = new Map(
    govOptions.map((g) => [g.code, g.nameAr] as const),
  );

  useEffect(() => {
    let cancelled = false;

    async function loadAccounts() {
      try {
        const response = await fetch("/api/admins", { cache: "no-store" });
        const data = (await response.json()) as {
          ok?: boolean;
          message?: string;
          admins?: AdminAccount[];
        };

        if (cancelled) return;

        if (!response.ok || !data.ok || !Array.isArray(data.admins)) {
          setError(data.message ?? "تعذر تحميل حسابات الإدارة.");
        } else {
          setError(null);
          setAccounts(data.admins);
        }
      } catch {
        if (!cancelled) {
          setError("تعذر الاتصال بالسيرفر لجلب حسابات الإدارة.");
        }
      } finally {
        if (!cancelled) {
          setResolvedNonce(reloadNonce);
        }
      }
    }

    void loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  function triggerReload() {
    setReloadNonce((n) => n + 1);
  }

  function openCreateModal() {
    setEditingAccount(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("group_admin");
    setManagedGovs([]);
    setIsActive(true);
    setFormError(null);
    setShowModal(true);
  }

  function openEditModal(account: AdminAccount) {
    setEditingAccount(account);
    setName(account.name);
    setEmail(account.email);
    setPassword("");
    setRole(account.role);
    setManagedGovs(account.managedGovernorates);
    setIsActive(account.isActive);
    setFormError(null);
    setShowModal(true);
  }

  function toggleGovSelection(code: string) {
    setManagedGovs((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code],
    );
  }

  async function handleSaveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!editingAccount && password.trim().length < 8) {
      setFormError("كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
      return;
    }

    if (role === "group_admin" && managedGovs.length === 0) {
      setFormError("اختر محافظة واحدة على الأقل لهذا الـ Group Admin.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        role,
        managedGovernorates: role === "super_admin" ? [] : managedGovs,
        isActive,
      };
      if (password.trim()) {
        payload.password = password.trim();
      }

      const url = editingAccount
        ? `/api/admins/${editingAccount.id}`
        : "/api/admins";
      const method = editingAccount ? "PATCH" : "POST";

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
        setFormError(data.message ?? "تعذر حفظ بيانات الحساب.");
        return;
      }

      setShowModal(false);
      triggerReload();
    } catch {
      setFormError("تعذر الاتصال بالسيرفر.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleActive(account: AdminAccount) {
    setBusyId(account.id);
    setError(null);
    try {
      const response = await fetch(`/api/admins/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !account.isActive }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.message ?? "تعذر تغيير حالة الحساب.");
      } else {
        triggerReload();
      }
    } catch {
      setError("تعذر الاتصال بالسيرفر.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(accountId: string) {
    setBusyId(accountId);
    setError(null);
    try {
      const response = await fetch(`/api/admins/${accountId}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.message ?? "تعذر حذف الحساب.");
      } else {
        setConfirmDeleteId(null);
        triggerReload();
      }
    } catch {
      setError("تعذر الاتصال بالسيرفر.");
    } finally {
      setBusyId(null);
    }
  }

  const superCount = accounts.filter((a) => a.role === "super_admin").length;
  const groupAdminCount = accounts.filter(
    (a) => a.role === "group_admin",
  ).length;

  return (
    <div className="space-y-5">
      {/* Header & Summary */}
      <div className="rounded-2xl border border-white/10 bg-[#04143D]/80 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FDC903]/30 bg-[#FDC903]/15 text-[#FDC903]">
              <UserCog className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                إدارة حسابات المشرفين والصلاحيات
              </h2>
              <p className="mt-0.5 text-xs leading-5 text-slate-300">
                أضف مشرفين بدور <strong className="text-[#FDC903]">Super Admin</strong>{" "}
                (صلاحية كاملة) أو <strong className="text-sky-300">Group Admin</strong>{" "}
                لإدارة جروبات ومحتوى محافظات محددة.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FDC903] px-4 py-2.5 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)] hover:bg-[#FFD93D] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة مشرف جديد</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5 text-xs">
          <span className="rounded-xl border border-[#FDC903]/30 bg-[#FDC903]/10 px-3 py-1.5 font-semibold text-[#FFD93D]">
            Super Admins: {superCount}
          </span>
          <span className="rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 py-1.5 font-semibold text-sky-300">
            Group Admins: {groupAdminCount}
          </span>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Accounts List */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#04143D]/70 py-14 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#FDC903]" />
          <span>جاري تحميل حسابات الإدارة...</span>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {accounts.map((acc) => {
            const isSelf = acc.id === currentAdmin.id;
            const isSuper = acc.role === "super_admin";
            const isBusy = busyId === acc.id;

            return (
              <article
                key={acc.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  acc.isActive
                    ? isSuper
                      ? "border-[#FDC903]/30 bg-[#04143D]/85"
                      : "border-white/10 bg-[#04143D]/75"
                    : "border-rose-500/25 bg-[#04143D]/45 opacity-80"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-white">
                          {acc.name}
                        </h3>
                        {isSelf && (
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                            أنت
                          </span>
                        )}
                      </div>
                      <p
                        dir="ltr"
                        className="mt-0.5 truncate font-latin text-left text-xs text-slate-400"
                      >
                        {acc.email}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          isSuper
                            ? "border-[#FDC903]/40 bg-[#FDC903]/15 text-[#FFD93D]"
                            : "border-sky-400/35 bg-sky-400/12 text-sky-300"
                        }`}
                      >
                        {isSuper ? (
                          <Shield className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )}
                        {isSuper ? "Super Admin" : "Group Admin"}
                      </span>

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          acc.isActive
                            ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
                            : "border-rose-400/35 bg-rose-400/10 text-rose-300"
                        }`}
                      >
                        {acc.isActive ? "نشط" : "موقوف"}
                      </span>
                    </div>
                  </div>

                  {/* Scope Pills */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#020D2B]/70 p-3">
                    {isSuper ? (
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#FFD93D]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          تحكم كامل بجميع المحافظات الـ 28 والإعدادات والحسابات
                        </span>
                      </p>
                    ) : acc.managedGovernorates.length === 0 ? (
                      <p className="text-xs text-amber-300">
                        لم يتم تعيين أي محافظات لهذا الحساب بعد.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-[11px] text-slate-400">
                          المحافظات المسندة ({acc.managedGovernorates.length}):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {acc.managedGovernorates.map((code) => (
                            <span
                              key={code}
                              className="inline-flex items-center gap-1 rounded-md border border-[#FDC903]/25 bg-[#FDC903]/[0.08] px-2 py-0.5 text-[11px] text-[#FFD93D]"
                            >
                              <MapPin className="h-2.5 w-2.5" />
                              {govNameMap.get(code) ?? code}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-white/[0.07] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      آخر دخول:{" "}
                      {acc.lastLoginAt
                        ? formatArabicDate(acc.lastLoginAt)
                        : "لم يسجل دخولاً بعد"}
                    </span>
                    <span>العمليات المسجلة: {acc.actionsCount}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(acc)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-[#020D2B] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#FDC903]/50 hover:text-[#FDC903]"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>تعديل الصلاحيات</span>
                    </button>

                    {!isSelf && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(acc)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50 ${
                            acc.isActive
                              ? "border-amber-400/30 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20"
                              : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20"
                          }`}
                        >
                          {acc.isActive ? (
                            <>
                              <UserX className="h-3 w-3" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3 w-3" />
                              <span>تفعيل</span>
                            </>
                          )}
                        </button>

                        {confirmDeleteId === acc.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(acc.id)}
                              className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="cursor-pointer rounded-lg border border-white/15 px-2 py-1.5 text-xs text-slate-300"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(acc.id)}
                            aria-label={`حذف ${acc.name}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-500/25 bg-[#020D2B] text-rose-300 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Admin Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editingAccount ? "تعديل مشرف" : "إضافة مشرف جديد"}
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#04143D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="text-base font-bold text-white">
                {editingAccount
                  ? `تعديل حساب: ${editingAccount.name}`
                  : "إنشاء حساب مشرف جديد"}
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

            <form onSubmit={handleSaveAccount} className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="adm-name"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    اسم المشرف *
                  </label>
                  <input
                    id="adm-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-sm text-white focus:border-[#FDC903] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="adm-email"
                    className="mb-1 block text-xs font-medium text-slate-200"
                  >
                    البريد الإلكتروني *
                  </label>
                  <input
                    id="adm-email"
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-left text-xs text-white focus:border-[#FDC903] focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="adm-password"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  {editingAccount
                    ? "كلمة المرور الجديدة (اتركها فارغة لو مش هتغيرها)"
                    : "كلمة المرور * (8 أحرف على الأقل)"}
                </label>
                <input
                  id="adm-password"
                  type="password"
                  required={!editingAccount}
                  minLength={editingAccount ? undefined : 8}
                  dir="ltr"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/12 bg-[#020D2B] px-3.5 py-2.5 text-left text-sm text-white focus:border-[#FDC903] focus:outline-none"
                />
              </div>

              {/* Role Selector */}
              <div>
                <p className="mb-2 text-xs font-medium text-slate-200">
                  الصلاحية (Role)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setRole("group_admin")}
                    className={`cursor-pointer rounded-xl border p-3.5 text-right transition-colors ${
                      role === "group_admin"
                        ? "border-sky-400 bg-sky-400/12"
                        : "border-white/10 bg-[#020D2B] hover:border-white/25"
                    }`}
                  >
                    <p className="text-xs font-bold text-sky-300">
                      Group Admin (مسؤول جروب)
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-300">
                      يدير أعضاء، روابط، قوانين، محتوى، وتقويم ومهام المحافظات
                      المعيّنة له فقط.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole("super_admin")}
                    className={`cursor-pointer rounded-xl border p-3.5 text-right transition-colors ${
                      role === "super_admin"
                        ? "border-[#FDC903] bg-[#FDC903]/12"
                        : "border-white/10 bg-[#020D2B] hover:border-white/25"
                    }`}
                  >
                    <p className="text-xs font-bold text-[#FDC903]">
                      Super Admin (مدير أعلى)
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-300">
                      تحكم كامل في المنصة، حسابات الإدارة، سجل النشاط، وجميع
                      المحافظات.
                    </p>
                  </button>
                </div>
              </div>

              {/* Assigned Governorates Grid */}
              {role === "group_admin" && (
                <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#020D2B]/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      اختر المحافظات المسندة ({managedGovs.length} من{" "}
                      {govOptions.length})
                    </span>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          setManagedGovs(govOptions.map((g) => g.code))
                        }
                        className="cursor-pointer text-[#FDC903] hover:underline"
                      >
                        تحديد الكل
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        type="button"
                        onClick={() => setManagedGovs([])}
                        className="cursor-pointer text-slate-400 hover:text-white"
                      >
                        مسح الاختيار
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {govOptions.map((gov) => {
                      const selected = managedGovs.includes(gov.code);
                      return (
                        <button
                          key={gov.code}
                          type="button"
                          onClick={() => toggleGovSelection(gov.code)}
                          className={`cursor-pointer truncate rounded-lg border px-2.5 py-1.5 text-right text-xs transition-colors ${
                            selected
                              ? "border-[#FDC903] bg-[#FDC903]/15 font-semibold text-[#FFD93D]"
                              : "border-white/10 bg-[#04143D]/70 text-slate-300 hover:border-white/25"
                          }`}
                        >
                          {gov.nameAr}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#FDC903]"
                />
                <span>تفعيل الحساب والسماح بتسجيل الدخول</span>
              </label>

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
                    {editingAccount ? "حفظ التعديلات" : "إنشاء الحساب"}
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
