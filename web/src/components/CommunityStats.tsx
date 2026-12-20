import {
  CommunityStatsSkeleton,
  CommunityStatsView,
  type PublicCommunityStats,
} from "@/components/CommunityStatsView";

async function fetchPublicStats(): Promise<PublicCommunityStats | null> {
  const baseUrl =
    process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
    "http://localhost:4000";

  try {
    const response = await fetch(`${baseUrl}/api/public/stats`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      ok?: boolean;
      stats?: PublicCommunityStats;
    };

    return data.ok && data.stats ? data.stats : null;
  } catch {
    return null;
  }
}

export async function CommunityStats() {
  const stats = await fetchPublicStats();
  return <CommunityStatsView stats={stats} />;
}

export function CommunityStatsFallback() {
  return <CommunityStatsSkeleton />;
}
