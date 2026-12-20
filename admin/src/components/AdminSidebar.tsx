"use client";

import Image from "next/image";
import {
  Activity,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCog,
  Users,
  X,
} from "lucide-react";
import logoImg from "@/assets/logo.png";
import {
  type AdminUser,
  hasAdminPermission,
  hasAnyAdminPermission,
} from "@/lib/backend";
import { preloadAdminTab, preloadChangePasswordModal } from "@/lib/preload";

export type AdminTab =
  | "overview"
  | "members"
  | "tasks"
  | "admins"
  | "audit"
  | "settings";

interface NavItem {
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  visible: boolean;
}

export function AdminSidebar({
  admin,
  activeTab,
  newMembersCount,
  isLoggingOut,
  onSelectTab,
  onOpenChangePassword,
  onLogout,
  onCloseMobile,
}: {
  admin: AdminUser;
  activeTab: AdminTab;
  newMembersCount?: number;
  isLoggingOut: boolean;
  onSelectTab: (tab: AdminTab) => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
}) {
  const isSuper = admin.role === "super_admin";
  const canViewMembers = hasAdminPermission(admin, "members.view");
  const canViewTasks = hasAnyAdminPermission(admin, [
    "tasks.view",
    "tasks.manage",
  ]);
  const canManageTasks = hasAdminPermission(admin, "tasks.manage");
  const canViewAudit = hasAdminPermission(admin, "audit.view");
  const canManageSettings = hasAdminPermission(admin, "settings.manage");

  const navItems: NavItem[] = [
    {
      id: "overview",
      label: "نظرة عامة وتقارير",
      icon: LayoutDashboard,
      visible: canViewMembers,
    },
    {
      id: "members",
      label: "إدارة الأعضاء",
      icon: Users,
      badge: newMembersCount,
      visible: canViewMembers,
    },
    {
      id: "tasks",
      label: canManageTasks ? "المهام والأهداف" : "مهامي وأهدافي",
      icon: ClipboardList,
      visible: canViewTasks,
    },
    {
      id: "admins",
      label: "حسابات الإدارة",
      icon: UserCog,
      visible: isSuper,
    },
    {
      id: "audit",
      label: "سجل النشاط",
      icon: Activity,
      visible: canViewAudit,
    },
    {
      id: "settings",
      label: "إعدادات المجتمع",
      icon: Settings,
      visible: canManageSettings,
    },
  ];

  const visibleNavItems = navItems.filter((item) => item.visible);

  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5 overflow-y-auto">
        <div className="flex items-center justify-between px-2 pt-1">
          <div>
            <Image
              src={logoImg}
              alt="Gen Z Startup"
              preload
              className="h-9 w-auto object-contain"
            />
            <p className="mt-1.5 text-[11px] font-medium text-slate-400">
              {isSuper ? "بوابة السوبر أدمن" : "مشرف الـ Community"}
            </p>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة"
              className="rounded-lg p-1.5 text-slate-400 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav aria-label="أقسام الإدارة" className="space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showBadge =
              typeof item.badge === "number"
                ? item.badge > 0
                : Boolean(item.badge);
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => preloadAdminTab(item.id)}
                onFocus={() => preloadAdminTab(item.id)}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile?.();
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FDC903] font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.22)]"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {showBadge && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-latin text-[11px] font-bold ${
                      active
                        ? "bg-[#000B27] text-[#FDC903]"
                        : "bg-sky-400/20 text-sky-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 border-t border-white/10 pt-4">
        <div className="rounded-xl border border-white/10 bg-[#020D2B]/90 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-white">
              {admin.name}
            </p>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isSuper
                  ? "bg-[#FDC903]/20 text-[#FFD93D]"
                  : "bg-sky-400/20 text-sky-300"
              }`}
            >
              {isSuper ? "Super Admin" : "Community Admin"}
            </span>
          </div>
          <p
            dir="ltr"
            className="mt-0.5 truncate font-latin text-[11px] text-slate-400"
          >
            {admin.email}
          </p>
        </div>

        <button
          type="button"
          onMouseEnter={preloadChangePasswordModal}
          onFocus={preloadChangePasswordModal}
          onClick={() => {
            onOpenChangePassword();
            onCloseMobile?.();
          }}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903]"
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>تغيير كلمة المرور</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-rose-400/45 hover:bg-rose-500/12 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );
}
