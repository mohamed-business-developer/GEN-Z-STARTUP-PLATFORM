import app from "./app.js";
import { getPort } from "./config/env.js";
import { closePool } from "./db/pool.js";

if (!process.env.VERCEL) {
  const port = getPort();

  const server = app.listen(port, () => {
    console.log(`GEN-Z STARTUP Backend listening on http://localhost:${port}`);
    if (!process.env.DATABASE_URL?.trim()) {
      console.warn(
        "[SETUP REQUIRED] DATABASE_URL is missing in backend/.env — add your Neon/Supabase/Postgres URL, then run: npm run db:init && npm run seed:admin",
      );
    }
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

export default app;
