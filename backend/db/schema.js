// backend/db/schema.js
import crypto from 'node:crypto';
import multer from 'multer';
import {
  vennHiringRequests,
  vennDecisionPacks,
  vennPackCandidates,
  vennPackConnections,
  vennVerificationTokens,
} from '../db/schema.js';

import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';

// 1. EXISTING TABLE — Upgraded for Open Early-Career + Zero-Storage Verification
export const students = pgTable('jiko_students', {
  id: serial('id').primaryKey(),
  matricNumber: text('matric_number'), // Nullable for non-student / open early-career builders
  city: text('city'),
  careerStage: text('career_stage'),
  nyscStatus: text('nysc_status'),
  track: text('track'),
  salaryExpectation: text('salary_expectation'),
  honestyConfirmed: boolean('honesty_confirmed').default(false).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  whatsappNumber: varchar('whatsapp_number', { length: 20 }).notNull(),
  projectTitle: varchar('project_title', { length: 255 }),
  roleInProject: varchar('role_in_project', { length: 255 }).notNull(),
  isGroupProject: varchar('is_group_project', { length: 10 }),
  groupId: varchar('group_id', { length: 100 }),
  githubLink: text('github_link'),
  driveLink: text('drive_link'),
  skills: text('skills'),

  // --- NEW VENN EARLY-CAREER & EMPLOYER FILTER COLUMNS ---
  careerStage: varchar('career_stage', { length: 40 }).default('fresh_grad').notNull(),
  // 'final_year' | 'awaiting_nysc' | 'serving_nysc' | 'fresh_grad' | 'self_taught'
  nyscStatus: varchar('nysc_status', { length: 40 }).default('not_applicable').notNull(),
  // 'awaiting' | 'serving' | 'completed' | 'exempt' | 'not_applicable'
  track: varchar('track', { length: 60 }), // 'frontend' | 'backend' | 'fullstack' | 'ui_ux' | 'brand_design'
  city: varchar('city', { length: 100 }), // e.g. 'Lagos', 'Enugu', 'Abuja'
  salaryExpectation: varchar('salary_expectation', { length: 80 }), // e.g. '₦200k–₦250k/mo'

  // --- NEW ZERO-STORAGE VERIFICATION FLAGS (Never stores raw IDs) ---
  academicVerified: boolean('academic_verified').default(false).notNull(), // .edu.ng OTP
  docVerified: boolean('doc_verified').default(false).notNull(), // Top-5 RAM check
  verifiedCredentialLabel: varchar('verified_credential_label', { length: 120 }), // e.g. 'NYSC 2026 Batch C'
  docVerificationHash: varchar('doc_verification_hash', { length: 128 }).unique(), // salted SHA-256

  createdAt: timestamp('created_at').defaultNow(),
});

// 2. NEW: Shortlist Intake Form submissions from founders (No login required)
export const vennHiringRequests = pgTable('venn_hiring_requests', {
  id: serial('id').primaryKey(),
  companyName: varchar('company_name', { length: 255 }).notNull(),
  contactName: varchar('contact_name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  whatsapp: varchar('whatsapp', { length: 30 }).notNull(),
  roleTitle: varchar('role_title', { length: 255 }).notNull(),
  track: varchar('track', { length: 60 }).notNull(),
  mustHaveSkills: jsonb('must_have_skills').default([]).notNull(),
  roles: jsonb('roles').default([]).notNull(), // Multi-role array for Team/Cohort & Custom batches
  workMode: varchar('work_mode', { length: 60 }).notNull(),
  budgetRange: varchar('budget_range', { length: 120 }).notNull(),
  brief: text('brief').notNull(),
  tier: varchar('tier', { length: 40 }).notNull(), // 'single_75k' | 'priority_120k' | 'cohort_220k' | 'pilot_50k'
  requiresDocCheck: boolean('requires_doc_check').default(false).notNull(),
  status: varchar('status', { length: 40 }).default('new').notNull(), // 'new' | 'confirmed' | 'paid' | 'delivered'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. NEW: Shareable Decision Packs (/pack/:slug)
export const vennDecisionPacks = pgTable('venn_decision_packs', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 120 }).notNull().unique(), // e.g. 'demo' or 'sigma-design-7x4k'
  requestId: integer('request_id').references(() => vennHiringRequests.id, {
    onDelete: 'set null',
  }),
  companyName: varchar('company_name', { length: 255 }).notNull(),
  roleTitle: varchar('role_title', { length: 255 }).notNull(),
  poolScreened: integer('pool_screened').default(25).notNull(),
  deliveryHours: integer('delivery_hours').default(42).notNull(),
  isPublic: boolean('is_public').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 4. NEW: Ranked finalists inside each Decision Pack
export const vennPackCandidates = pgTable(
  'venn_pack_candidates',
  {
    id: serial('id').primaryKey(),
    packId: integer('pack_id')
      .notNull()
      .references(() => vennDecisionPacks.id, { onDelete: 'cascade' }),
    studentId: integer('student_id').references(() => students.id, {
      onDelete: 'set null',
    }),
    rank: integer('rank').notNull(), // 1..5
    fullName: varchar('full_name', { length: 255 }).notNull(),
    roleLabel: varchar('role_label', { length: 255 }).notNull(),
    city: varchar('city', { length: 120 }).notNull(),
    nyscLabel: varchar('nysc_label', { length: 80 }).notNull(),
    salaryFit: varchar('salary_fit', { length: 80 }).notNull(),
    avatarUrl: text('avatar_url'),
    verifiedBadge: varchar('verified_badge', { length: 120 }),
    clipUrl: text('clip_url').notNull(), // Cloudflare R2 MP4 URL
    clipDurationSec: integer('clip_duration_sec').default(85).notNull(),
    clipPrompt: text('clip_prompt').notNull(),
    verifiedLinks: jsonb('verified_links').default([]).notNull(),
    scores: jsonb('scores').notNull(), // { craftDepth, problemSolving, communication, jdFit }
    verdict: text('verdict').notNull(),
    watchoutNote: text('watchout_note').notNull(),
    contactEmail: varchar('contact_email', { length: 255 }),
    contactWhatsapp: varchar('contact_whatsapp', { length: 30 }),
  },
  (table) => [index('venn_pack_candidates_pack_id_idx').on(table.packId)]
);

// 5. NEW: Tracks when a founder clicks "Connect & Hire" or "Ask a quick follow-up"
export const vennPackConnections = pgTable('venn_pack_connections', {
  id: serial('id').primaryKey(),
  packId: integer('pack_id')
    .notNull()
    .references(() => vennDecisionPacks.id, { onDelete: 'cascade' }),
  packCandidateId: integer('pack_candidate_id')
    .notNull()
    .references(() => vennPackCandidates.id, { onDelete: 'cascade' }),
  actionType: varchar('action_type', { length: 40 }).notNull(), // 'connect_hire' | 'follow_up'
  founderNote: text('founder_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. NEW: Single-use expiring tokens for the Top-5 zero-storage check
export const vennVerificationTokens = pgTable('venn_verification_tokens', {
  id: serial('id').primaryKey(),
  token: text('token').notNull().unique(),
  candidateName: text('candidate_name').notNull(),
  candidateEmail: text('candidate_email'),
  roleContext: text('role_context').notNull(),
  docRequirement: text('doc_requirement').default('NYSC Call-up Letter, Certificate, or Statement of Result').notNull(),
  packCandidateId: integer('pack_candidate_id').references(() => vennPackCandidates.id, {
    onDelete: 'set null',
  }),
  status: text('status').default('pending').notNull(), // 'pending' | 'verified'
  fileFingerprint: text('file_fingerprint'), // SHA-256 hash only — zero file storage
  fileMimeType: text('file_mime_type'),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});