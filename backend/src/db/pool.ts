import pg from "pg";
import { getDatabaseUrl } from "../config/env.js";

const { Pool } = pg;

let poolInstance: pg.Pool | null = null;

function prepareConnection(rawUrl: string): {
  connectionString: string;
  ssl: pg.PoolConfig["ssl"];
} {
  try {
    const parsed = new URL(rawUrl);
    const isLocal =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    const sslMode = parsed.searchParams.get("sslmode");

    if (process.env.DATABASE_SSL === "disable") {
      parsed.searchParams.set("sslmode", "disable");
      return { connectionString: parsed.toString(), ssl: false };
    }

    if (isLocal && !sslMode) {
      return { connectionString: rawUrl, ssl: undefined };
    }

    if (process.env.DATABASE_SSL === "no-verify" || sslMode === "no-verify") {
      parsed.searchParams.set("sslmode", "no-verify");
      return {
        connectionString: parsed.toString(),
        ssl: { rejectUnauthorized: false },
      };
    }

    return {
      connectionString: rawUrl,
      ssl: { rejectUnauthorized: true },
    };
  } catch {
    return { connectionString: rawUrl, ssl: undefined };
  }
}

/** Returns a lazy-initialized PostgreSQL Pool so builds and typechecks work without DATABASE_URL. */
export function getPool(): pg.Pool {
  if (!poolInstance) {
    const isVercel = Boolean(process.env.VERCEL);
    const { connectionString, ssl } = prepareConnection(getDatabaseUrl());
    const pool = new Pool({
      connectionString,
      max: isVercel ? 3 : 10,
      idleTimeoutMillis: isVercel ? 10_000 : 30_000,
      connectionTimeoutMillis: 15_000,
      ssl,
    });
    pool.on("error", (err) => {
      console.error("PostgreSQL pool idle client error:", err.message);
      if (poolInstance === pool) {
        poolInstance = null;
      }
    });
    poolInstance = pool;
  }
  return poolInstance;
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
