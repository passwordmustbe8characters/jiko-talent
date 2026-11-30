// backend/migrate_verify.mjs
import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db } from './db/index.js';

const STATEMENT = sql`
  CREATE TABLE IF NOT EXISTS venn_verification_tokens (
    id SERIAL PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    candidate_name TEXT NOT NULL,
    candidate_email TEXT,
    role_context TEXT NOT NULL,
    doc_requirement TEXT NOT NULL DEFAULT 'NYSC Call-up Letter, Certificate, or Statement of Result',
    pack_candidate_id INTEGER REFERENCES venn_pack_candidates(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    file_fingerprint TEXT,
    file_mime_type TEXT,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )
`;

async function run() {
  for (let i = 1; i <= 3; i++) {
    try {
      await db.execute(STATEMENT);
      console.log('✅ venn_verification_tokens table is ready.');
      process.exit(0);
    } catch (err) {
      if ((err?.cause?.code === 'ECONNRESET' || err?.code === 'ECONNRESET') && i < 3) {
        await new Promise((r) => setTimeout(r, 800 * i));
        continue;
      }
      console.error('❌ Migration failed:', err.cause || err);
      process.exit(1);
    }
  }
}

run();