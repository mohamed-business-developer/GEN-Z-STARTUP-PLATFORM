import { EGYPT_GOVERNORATES } from "../lib/governorates.js";
import { getPool } from "./pool.js";

export const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin',
  permissions TEXT[] NOT NULL DEFAULT ARRAY['members.view', 'members.manage', 'members.outreach', 'members.export', 'tasks.view']::text[],
  managed_governorates TEXT[] NOT NULL DEFAULT '{}'::text[],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE admins
  ADD COLUMN IF NOT EXISTS permissions TEXT[] NOT NULL DEFAULT ARRAY['members.view', 'members.manage', 'members.outreach', 'members.export', 'tasks.view']::text[];

ALTER TABLE admins
  ADD COLUMN IF NOT EXISTS managed_governorates TEXT[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE admins
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE admins
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

ALTER TABLE admins
  DROP CONSTRAINT IF EXISTS admins_role_check;

UPDATE admins
SET role = 'community_admin'
WHERE role = 'group_admin';

UPDATE admins
SET role = 'super_admin'
WHERE role IS NULL OR role = 'admin' OR role NOT IN ('super_admin', 'community_admin');

UPDATE admins
SET managed_governorates = '{}'::text[]
WHERE role = 'community_admin' AND cardinality(managed_governorates) > 0;

ALTER TABLE admins
  ADD CONSTRAINT admins_role_check CHECK (role IN ('super_admin', 'community_admin'));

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
  follow_up_status TEXT NOT NULL DEFAULT 'pending' CHECK (follow_up_status IN ('pending', 'contacted', 'invited', 'joined')),
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  assigned_to UUID REFERENCES admins(id) ON DELETE SET NULL,
  last_contacted_at TIMESTAMPTZ,
  welcome_email_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS admin_notes TEXT NOT NULL DEFAULT '';

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS governorate TEXT NOT NULL DEFAULT 'unspecified';

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS follow_up_status TEXT NOT NULL DEFAULT 'pending';

ALTER TABLE members
  DROP CONSTRAINT IF EXISTS members_follow_up_status_check;

ALTER TABLE members
  ADD CONSTRAINT members_follow_up_status_check
  CHECK (follow_up_status IN ('pending', 'contacted', 'invited', 'joined'));

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES admins(id) ON DELETE SET NULL;

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS last_contacted_at TIMESTAMPTZ;

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS welcome_email_sent_at TIMESTAMPTZ;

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

CREATE INDEX IF NOT EXISTS idx_members_follow_up
  ON members (follow_up_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_members_assigned
  ON members (assigned_to);

CREATE INDEX IF NOT EXISTS idx_members_tags_gin
  ON members USING GIN (tags);

CREATE TABLE IF NOT EXISTS community_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  community_platform TEXT NOT NULL DEFAULT 'whatsapp' CHECK (community_platform IN ('whatsapp', 'discord')),
  community_invite_url TEXT NOT NULL DEFAULT '',
  welcome_message_template TEXT NOT NULL DEFAULT 'أهلاً بك يا {name} في مجتمع Gen Z Startup! يسعدنا انضمامك معانا.',
  email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notification_email TEXT NOT NULL DEFAULT '',
  auto_email_on_approve BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE community_settings
  ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE community_settings
  ADD COLUMN IF NOT EXISTS notification_email TEXT NOT NULL DEFAULT '';

ALTER TABLE community_settings
  ADD COLUMN IF NOT EXISTS auto_email_on_approve BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO community_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS governorate_groups (
  code TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  invite_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  welcome_template TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE governorate_groups
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';

ALTER TABLE governorate_groups
  ADD COLUMN IF NOT EXISTS rules TEXT NOT NULL DEFAULT '';

ALTER TABLE governorate_groups
  ADD COLUMN IF NOT EXISTS welcome_template TEXT NOT NULL DEFAULT '';

DROP TABLE IF EXISTS group_content_items;

CREATE TABLE IF NOT EXISTS group_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_kind TEXT NOT NULL DEFAULT 'task' CHECK (item_kind IN ('task', 'target')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  governorate_code TEXT NOT NULL DEFAULT 'all',
  assigned_to UUID REFERENCES admins(id) ON DELETE CASCADE,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'review', 'done')),
  metric_type TEXT NOT NULL DEFAULT 'manual' CHECK (metric_type IN ('manual', 'members_total', 'members_approved')),
  target_value INTEGER NOT NULL DEFAULT 1,
  current_value INTEGER NOT NULL DEFAULT 0,
  target_unit TEXT NOT NULL DEFAULT '',
  completion_notes TEXT NOT NULL DEFAULT '',
  due_date TIMESTAMPTZ,
  created_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_group_tasks_assigned
  ON group_tasks (assigned_to, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_group_tasks_gov
  ON group_tasks (governorate_code, item_kind);

CREATE INDEX IF NOT EXISTS idx_group_tasks_due
  ON group_tasks (due_date ASC NULLS LAST);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  governorate_code TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at
  ON admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_actor
  ON admin_audit_logs (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_gov
  ON admin_audit_logs (governorate_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_entity
  ON admin_audit_logs (entity_type, entity_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_entity_type_created
  ON admin_audit_logs (entity_type, created_at DESC);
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
