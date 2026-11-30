import { defineConfig } from 'drizzle-kit';
import 'dotenv/config';

export default defineConfig({
  schema: './db/schema.js',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: (globalThis as typeof globalThis & {
      process: { env: Record<string, string | undefined> };
    }).process.env.DATABASE_URL!,
  },
  // Manages jiko_students + all new Venn tables while shielding department_directory & lead-pipeline
  tablesFilter: ['jiko_students', 'venn_*'],
});