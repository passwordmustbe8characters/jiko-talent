// backend/migrate_venn.mjs
import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;

const sql = `
-- 1. Upgrade existing jiko_students table safely (keeps all existing rows)
ALTER TABLE jiko_students ALTER COLUMN matric_number DROP NOT NULL;
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS career_stage VARCHAR(40) NOT NULL DEFAULT 'fresh_grad';
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS nysc_status VARCHAR(40) NOT NULL DEFAULT 'not_applicable';
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS track VARCHAR(60);
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS city VARCHAR(100);
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS salary_expectation VARCHAR(80);
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS academic_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS doc_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS verified_credential_label VARCHAR(120);
ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS doc_verification_hash VARCHAR(128) UNIQUE;

-- 2. Shortlist Intake Form submissions
CREATE TABLE IF NOT EXISTS venn_hiring_requests (
  id SERIAL PRIMARY KEY,
  company_name VARCHAR(255) NOT NULL,
  contact_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  whatsapp VARCHAR(30) NOT NULL,
  role_title VARCHAR(255) NOT NULL,
  track VARCHAR(60) NOT NULL,
  must_have_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  work_mode VARCHAR(60) NOT NULL,
  budget_range VARCHAR(120) NOT NULL,
  brief TEXT NOT NULL,
  tier VARCHAR(40) NOT NULL,
  requires_doc_check BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(40) NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE venn_hiring_requests ADD COLUMN IF NOT EXISTS roles JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 3. Shareable Decision Packs (/pack/:slug)
CREATE TABLE IF NOT EXISTS venn_decision_packs (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  request_id INTEGER REFERENCES venn_hiring_requests(id) ON DELETE SET NULL,
  company_name VARCHAR(255) NOT NULL,
  role_title VARCHAR(255) NOT NULL,
  pool_screened INTEGER NOT NULL DEFAULT 25,
  delivery_hours INTEGER NOT NULL DEFAULT 42,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 4. Ranked finalists inside each Decision Pack
CREATE TABLE IF NOT EXISTS venn_pack_candidates (
  id SERIAL PRIMARY KEY,
  pack_id INTEGER NOT NULL REFERENCES venn_decision_packs(id) ON DELETE CASCADE,
  student_id INTEGER REFERENCES jiko_students(id) ON DELETE SET NULL,
  rank INTEGER NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role_label VARCHAR(255) NOT NULL,
  city VARCHAR(120) NOT NULL,
  nysc_label VARCHAR(80) NOT NULL,
  salary_fit VARCHAR(80) NOT NULL,
  avatar_url TEXT,
  verified_badge VARCHAR(120),
  clip_url TEXT NOT NULL,
  clip_duration_sec INTEGER NOT NULL DEFAULT 85,
  clip_prompt TEXT NOT NULL,
  verified_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  scores JSONB NOT NULL,
  verdict TEXT NOT NULL,
  watchout_note TEXT NOT NULL,
  contact_email VARCHAR(255),
  contact_whatsapp VARCHAR(30)
);

CREATE INDEX IF NOT EXISTS venn_pack_candidates_pack_id_idx ON venn_pack_candidates(pack_id);

-- 5. Tracks "Connect & Hire" and "Ask a quick follow-up" clicks
CREATE TABLE IF NOT EXISTS venn_pack_connections (
  id SERIAL PRIMARY KEY,
  pack_id INTEGER NOT NULL REFERENCES venn_decision_packs(id) ON DELETE CASCADE,
  pack_candidate_id INTEGER NOT NULL REFERENCES venn_pack_candidates(id) ON DELETE CASCADE,
  action_type VARCHAR(40) NOT NULL,
  founder_note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 6. Single-use expiring tokens for Top-5 zero-storage check
CREATE TABLE IF NOT EXISTS venn_verification_tokens (
  id SERIAL PRIMARY KEY,
  token VARCHAR(80) NOT NULL UNIQUE,
  student_id INTEGER NOT NULL REFERENCES jiko_students(id) ON DELETE CASCADE,
  pack_id INTEGER REFERENCES venn_decision_packs(id) ON DELETE CASCADE,
  required_doc_type VARCHAR(60) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
`;

const client = new Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();
  await client.query(sql);
  console.log('✅ Venn tables created and jiko_students upgraded safely.');
} catch (err) {
  console.error('❌ Migration failed:', err.message);
} finally {
  await client.end();
}