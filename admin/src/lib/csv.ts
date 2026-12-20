import type { CommunityMember } from "@/lib/backend";
import { FOLLOW_UP_META, STAGE_LABELS, STATUS_META } from "@/lib/constants";

/** Neutralizes leading spreadsheet formula prefixes before quoting a CSV cell. */
export function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, " ").trim();
  const formulaSafe = /^[=+\-@\t\r]/.test(normalized)
    ? `'${normalized}`
    : normalized;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function downloadMembersCsv(members: CommunityMember[]) {
  const headers = [
    "الاسم",
    "البريد الإلكتروني",
    "الواتساب",
    "مرحلة المشروع",
    "الحالة",
    "حالة المتابعة",
    "التصنيفات",
    "المشرف المسؤول",
    "نبذة المشروع",
    "ملاحظات الإدارة",
    "تاريخ التسجيل",
  ];

  const rows = members.map((m) => [
    m.fullName,
    m.email,
    m.whatsapp,
    STAGE_LABELS[m.stage],
    STATUS_META[m.status].label,
    FOLLOW_UP_META[m.followUpStatus ?? "pending"].label,
    (m.tags ?? []).join(" | "),
    m.assignedToName || "",
    m.projectBrief,
    m.adminNotes,
    m.createdAt,
  ]);

  const csvContent =
    "\uFEFF" +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `genz-startup-members-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
