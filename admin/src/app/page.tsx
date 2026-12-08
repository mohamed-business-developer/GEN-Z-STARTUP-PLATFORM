import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getAuthenticatedAdmin } from "@/lib/auth";

async function AdminGate() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect("/login");
  }

  return <AdminDashboard admin={admin} />;
}

function DashboardLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#000B27] text-sm text-slate-300">
      جاري تحميل لوحة إدارة المجتمع...
    </div>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AdminGate />
    </Suspense>
  );
}
