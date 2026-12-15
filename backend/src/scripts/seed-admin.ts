import "dotenv/config";
import bcrypt from "bcryptjs";
import { closePool, getPool } from "../db/pool.js";
import { ensureSchema } from "../db/schema.js";

async function main() {
  const name = process.env.ADMIN_NAME?.trim() || "Admin";
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD?.trim();

  if (!email || !password || password.length < 6) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD (min 6 chars) in backend/.env before seeding.",
    );
  }

  await ensureSchema();
  const passwordHash = await bcrypt.hash(password, 12);

  await getPool().query(
    `INSERT INTO admins (name, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, 'super_admin', TRUE)
     ON CONFLICT (email)
     DO UPDATE SET
       name = EXCLUDED.name,
       password_hash = EXCLUDED.password_hash,
       role = 'super_admin',
       is_active = TRUE`,
    [name, email, passwordHash],
  );

  console.log(`Admin user ready: ${email}`);
}

main()
  .catch((error) => {
    console.error("Failed to seed admin user:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
