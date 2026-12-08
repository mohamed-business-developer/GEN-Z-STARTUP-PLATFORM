import "dotenv/config";
import { closePool } from "../db/pool.js";
import { ensureSchema } from "../db/schema.js";

async function main() {
  await ensureSchema();
  console.log("PostgreSQL schema initialized successfully.");
}

main()
  .catch((error) => {
    console.error("Failed to initialize database schema:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
