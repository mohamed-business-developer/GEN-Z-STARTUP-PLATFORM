import { EGYPT_GOVERNORATES } from "../lib/governorates.js";
import { getPool } from "./pool.js";

export const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  governorate TEXT NOT NULL DEFAULT 'unspecified',
  stage TEXT NOT NULL CHECK (stage IN ('idea', 'mvp', 'live')),
  project_brief TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS admin_notes TEXT NOT NULL DEFAULT '';

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS governorate TEXT NOT NULL DEFAULT 'unspecified';

CREATE UNIQUE INDEX IF NOT EXISTS idx_members_email_lower_unique
  ON members (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_members_created_at
  ON members (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_members_stage
  ON members (stage);

CREATE INDEX IF NOT EXISTS idx_members_status
  ON members (status);

CREATE INDEX IF NOT EXISTS idx_members_governorate
  ON members (governorate);

CREATE TABLE IF NOT EXISTS community_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  community_platform TEXT NOT NULL DEFAULT 'whatsapp' CHECK (community_platform IN ('whatsapp', 'discord')),
  community_invite_url TEXT NOT NULL DEFAULT '',
  welcome_message_template TEXT NOT NULL DEFAULT 'أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.',
  email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notification_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE community_settings
  ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE community_settings
  ADD COLUMN IF NOT EXISTS notification_email TEXT NOT NULL DEFAULT '';

INSERT INTO community_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS governorate_groups (
  code TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  invite_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export async function ensureSchema(): Promise<void> {
  const pool = getPool();
  await pool.query(SCHEMA_SQL);

  const codes = EGYPT_GOVERNORATES.map((item) => item.code);
  const names = EGYPT_GOVERNORATES.map((item) => item.nameAr);
  const sortOrders = EGYPT_GOVERNORATES.map((item) => item.sortOrder);

  await pool.query(
    `INSERT INTO governorate_groups (code, name_ar, sort_order)
     SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[])
     ON CONFLICT (code) DO UPDATE SET
       name_ar = EXCLUDED.name_ar,
       sort_order = EXCLUDED.sort_order`,
    [codes, names, sortOrders],
  );
}
