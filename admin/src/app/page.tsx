import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { AdminDashboardSkeleton } from "@/components/Skeletons";
import { getAdminBootstrapData } from "@/lib/auth";
import type {
  FollowUpStatus,
  MemberSort,
  MemberStatus,
  ProjectStage,
} from "@/lib/backend";

const VALID_STAGES = new Set<string>(["all", "idea", "mvp", "live"]);
const VALID_STATUSES = new Set<string>(["all", "new", "approved", "rejected"]);
const VALID_FOLLOW_UPS = new Set<string>([
  "all",
  "pending",
  "contacted",
  "invited",
  "joined",
]);
const VALID_SORTS = new Set<string>(["newest", "oldest", "name"]);

function getSingleParam(
  raw: string | string[] | undefined,
): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

async function AdminGate({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParamsPromise;
  const stageRaw = getSingleParam(rawParams.stage);
  const statusRaw = getSingleParam(rawParams.status);
  const followUpRaw = getSingleParam(rawParams.followUp);
  const assignedTo = getSingleParam(rawParams.assignedTo)?.trim() || "all";
  const tag = getSingleParam(rawParams.tag)?.trim() || "";
  const sortRaw = getSingleParam(rawParams.sort);
  const search = getSingleParam(rawParams.search)?.trim() || "";
  const pageRaw = Number(getSingleParam(rawParams.page) || "1");

  const stage: "all" | ProjectStage =
    stageRaw && VALID_STAGES.has(stageRaw)
      ? (stageRaw as "all" | ProjectStage)
      : "all";
  const status: "all" | MemberStatus =
    statusRaw && VALID_STATUSES.has(statusRaw)
      ? (statusRaw as "all" | MemberStatus)
      : "all";
  const followUp: "all" | FollowUpStatus =
    followUpRaw && VALID_FOLLOW_UPS.has(followUpRaw)
      ? (followUpRaw as "all" | FollowUpStatus)
      : "all";
  const sort: MemberSort =
    sortRaw && VALID_SORTS.has(sortRaw) ? (sortRaw as MemberSort) : "newest";
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const query = new URLSearchParams({
    page: String(page),
    limit: "20",
    stage,
    status,
    followUp,
    assignedTo,
    sort,
  });
  if (tag) {
    query.set("tag", tag);
  }
  if (search) {
    query.set("search", search);
  }

  const bootstrap = await getAdminBootstrapData(query);
  if (bootstrap.status === "unauthorized") {
    redirect("/login");
  }

  if (bootstrap.status === "error") {
    if (!bootstrap.admin) {
      redirect("/login");
    }
    return <AdminDashboard admin={bootstrap.admin} />;
  }

  const initialQueryKey = `${page}:${stage}:${status}:${followUp}:${assignedTo}:${tag}:${sort}:${search}:0`;

  return (
    <AdminDashboard
      admin={bootstrap.data.admin!}
      initialMembersData={bootstrap.data.membersData}
      initialSettings={bootstrap.data.settings}
      initialQueryKey={initialQueryKey}
    />
  );
}

export default function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminGate searchParamsPromise={searchParams} />
    </Suspense>
  );
}
