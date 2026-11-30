// backend/migrate_apply.mjs
import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db } from './db/index.js';

const STATEMENTS = [
  sql`ALTER TABLE jiko_students ALTER COLUMN matric_number DROP NOT NULL`,
  sql`ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS city TEXT`,
  sql`ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS career_stage TEXT`,
  sql`ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS nysc_status TEXT`,
  sql`ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS track TEXT`,
  sql`ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS salary_expectation TEXT`,
  sql`ALTER TABLE jiko_students ADD COLUMN IF NOT EXISTS honesty_confirmed BOOLEAN NOT NULL DEFAULT false`,
];

async function runWithRetry(statement, attempts = 3) {
  for (let i = 1; i <= attempts; i++) {
    try {
      await db.execute(statement);
      return;
    } catch (err) {
      const isReset = err?.cause?.code === 'ECONNRESET' || err?.code === 'ECONNRESET';
      if (isReset && i < attempts) {
        await new Promise((r) => setTimeout(r, 800 * i));
        continue;
      }
      throw err;
    }
  }
}

async function run() {
  try {
    for (const stmt of STATEMENTS) {
      await runWithRetry(stmt);
    }
    console.log('✅ jiko_students is ready for Venn Open Early-Career applications.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.cause || err);
    process.exit(1);
  }
}

run();