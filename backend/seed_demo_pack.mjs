// backend/seed_demo_pack.mjs
import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db } from './db/index.js';
import { vennDecisionPacks, vennPackCandidates } from './db/schema.js';

const DEMO_PACK = {
  slug: 'demo',
  companyName: 'Paygrid Labs (Sample)',
  roleTitle: 'Junior Frontend Engineer — React & TypeScript',
  poolScreened: 25,
  deliveryHours: 31,
  isPublic: true,
};

const DEMO_CANDIDATES = [
  {
    rank: 1,
    fullName: 'Chinedu Eze',
    roleLabel: 'Frontend Engineer · React / TypeScript / Tailwind',
    city: 'Lagos (Hybrid / Remote)',
    nyscLabel: 'NYSC Completed',
    salaryFit: '₦220k–₦280k/mo',
    avatarUrl: null,
    verifiedBadge: 'NYSC Verified',
    clipUrl: 'preview', // Replace with Cloudflare R2 MP4 URL when hosted
    clipDurationSec: 84,
    clipPrompt:
      'Why did you avoid Redux for cart state, and how did you prevent stale prices across tabs?',
    verifiedLinks: [
      { label: 'GitHub Repo', url: 'https://github.com' },
      { label: 'Live Checkout App', url: 'https://vercel.com' },
    ],
    scores: { craftDepth: 9.2, problemSolving: 9.0, communication: 9.4, jdFit: 8.8 },
    verdict:
      'Rewrote API polling to optimistic React Query updates under live questioning without hesitation. Clean, self-authored Git commit history across 3 shipped React applications.',
    watchoutNote:
      'Limited automated testing experience (Jest/Playwright)—will need 1 week to pick up your team QA conventions.',
    contactEmail: 'demo-protected@venn.local',
    contactWhatsapp: '+2348000000001',
  },
  {
    rank: 2,
    fullName: 'Amaka Osei',
    roleLabel: 'Design Engineer · React / Figma / Motion',
    city: 'Abuja (Remote)',
    nyscLabel: 'Serving NYSC',
    salaryFit: '₦200k–₦260k/mo',
    avatarUrl: null,
    verifiedBadge: 'Portfolio Verified',
    clipUrl: 'preview',
    clipDurationSec: 78,
    clipPrompt:
      'Walk through how you translated your Figma tokens into responsive components without layout shift.',
    verifiedLinks: [
      { label: 'GitHub', url: 'https://github.com' },
      { label: 'Figma Design System', url: 'https://figma.com' },
    ],
    scores: { craftDepth: 9.3, problemSolving: 8.7, communication: 9.1, jdFit: 8.6 },
    verdict:
      'Opened raw Figma auto-layout tokens and matching Tailwind v4 code live, rebuilding a mobile drawer state in 90 seconds. Rare eye for crisp Nigerian fintech UX.',
    watchoutNote:
      'Stronger on UI architecture and state polish than complex backend API integrations.',
    contactEmail: 'demo-protected@venn.local',
    contactWhatsapp: '+2348000000002',
  },
  {
    rank: 3,
    fullName: 'Tobi Adeyemi',
    roleLabel: 'Full-Stack Junior · React / Node.js / Postgres',
    city: 'Lagos (On-site / Hybrid)',
    nyscLabel: 'Awaiting NYSC',
    salaryFit: '₦180k–₦250k/mo',
    avatarUrl: null,
    verifiedBadge: 'NYSC Eligible',
    clipUrl: 'preview',
    clipDurationSec: 91,
    clipPrompt:
      'How do you keep Paystack checkout retries from double-crediting a user wallet?',
    verifiedLinks: [
      { label: 'GitHub Repo', url: 'https://github.com' },
      { label: 'Live API Demo', url: 'https://render.com' },
    ],
    scores: { craftDepth: 8.8, problemSolving: 9.2, communication: 8.4, jdFit: 8.9 },
    verdict:
      'Walked straight into his Postgres transaction code and demonstrated idempotency keys and webhook signature checks live. Zero hand-waving on edge cases.',
    watchoutNote:
      'Speaks slightly fast during architecture explanations; strong written PR notes balance it well.',
    contactEmail: 'demo-protected@venn.local',
    contactWhatsapp: '+2348000000003',
  },
  {
    rank: 4,
    fullName: 'Zainab Ibrahim',
    roleLabel: 'Frontend Developer · Next.js / TypeScript',
    city: 'Kaduna / Remote',
    nyscLabel: 'NYSC Completed',
    salaryFit: '₦180k–₦230k/mo',
    avatarUrl: null,
    verifiedBadge: 'Repo Verified',
    clipUrl: 'preview',
    clipDurationSec: 82,
    clipPrompt:
      'Why did you choose server components for the merchant dashboard table instead of client fetching?',
    verifiedLinks: [
      { label: 'GitHub', url: 'https://github.com' },
      { label: 'Live Dashboard', url: 'https://vercel.com' },
    ],
    scores: { craftDepth: 8.6, problemSolving: 8.7, communication: 8.9, jdFit: 8.5 },
    verdict:
      'Very structured thinker with clean TypeScript hygiene. Explained caching boundaries and pagination trade-offs clearly using real Lighthouse numbers from her own project.',
    watchoutNote:
      'Has worked mostly solo on freelance builds—will benefit from clear sprint tickets during her first 2 weeks.',
    contactEmail: 'demo-protected@venn.local',
    contactWhatsapp: '+2348000000004',
  },
  {
    rank: 5,
    fullName: 'Kelechi Nwosu',
    roleLabel: 'Frontend Engineer · React / Redux Toolkit',
    city: 'Enugu (Remote)',
    nyscLabel: 'Final Year (Available Remote)',
    salaryFit: '₦150k–₦200k/mo',
    avatarUrl: null,
    verifiedBadge: 'Academic Verified',
    clipUrl: 'preview',
    clipDurationSec: 87,
    clipPrompt:
      'Show us the toughest bug you fixed in your last project and how you traced it.',
    verifiedLinks: [
      { label: 'GitHub', url: 'https://github.com' },
      { label: 'Live App', url: 'https://vercel.com' },
    ],
    scores: { craftDepth: 8.4, problemSolving: 8.8, communication: 8.5, jdFit: 8.2 },
    verdict:
      'High-grit builder who debugged a live race condition in his auth interceptor on screen. Best value option in this batch if budget is tight.',
    watchoutNote:
      'Visual spacing and CSS polish still need a designer’s Figma specs—do not ask him to design UI from scratch.',
    contactEmail: 'demo-protected@venn.local',
    contactWhatsapp: '+2348000000005',
  },
];

async function seed() {
  try {
    // Remove previous demo pack if re-seeding (cascades to candidates & connections)
    await db
      .delete(vennDecisionPacks)
      .where(eq(vennDecisionPacks.slug, DEMO_PACK.slug));

    const [pack] = await db
      .insert(vennDecisionPacks)
      .values(DEMO_PACK)
      .returning();

    await db.insert(vennPackCandidates).values(
      DEMO_CANDIDATES.map((c) => ({
        ...c,
        packId: pack.id,
      }))
    );

    console.log(
      `✅ Seeded public Decision Pack "/pack/${pack.slug}" with ${DEMO_CANDIDATES.length} finalists.`
    );
    process.exit(0);
  } catch (err) {
    console.error('❌ Failed to seed demo pack:', err);
    process.exit(1);
  }
}

seed();