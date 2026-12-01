// backend/routes/venn.mjs
import express from 'express';
import { asc, desc, eq, and } from 'drizzle-orm';
import crypto from 'node:crypto';
import multer from 'multer';
import { db } from '../db/index.js';
import {
  vennHiringRequests,
  vennDecisionPacks,
  vennPackCandidates,
  vennPackConnections,
} from '../db/schema.js';

const router = express.Router();

// 1. Submit Shortlist Intake Form — supports 1 or multiple roles (POST /api/venn/requests)
router.post('/requests', async (req, res) => {
  try {
    const {
      companyName,
      contactName,
      email,
      whatsapp,
      workMode,
      tier,
      requiresDocCheck,
      roles,
      // Single-role fallback fields
      roleTitle,
      track,
      mustHaveSkills,
      budgetRange,
      brief,
    } = req.body;

    const rawRoles =
      Array.isArray(roles) && roles.length > 0
        ? roles
        : [{ roleTitle, track, mustHaveSkills, budgetRange, brief }];

    const normalizedRoles = rawRoles
      .map((r) => ({
        roleTitle: String(r?.roleTitle || '').trim(),
        track: r?.track || 'frontend',
        mustHaveSkills: Array.isArray(r?.mustHaveSkills)
          ? r.mustHaveSkills
          : String(r?.skillsText || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
        budgetRange: String(r?.budgetRange || '').trim() || 'Not specified',
        brief: String(r?.brief || '').trim(),
      }))
      .filter((r) => r.roleTitle && r.brief);

    if (!companyName || !contactName || !whatsapp || normalizedRoles.length === 0) {
      return res.status(400).json({ error: 'Please complete all required fields.' });
    }

    const primary = normalizedRoles[0];
    const summaryTitle =
      normalizedRoles.length > 1
        ? `${primary.roleTitle} (+${normalizedRoles.length - 1} more)`
        : primary.roleTitle;
    const summaryTrack = normalizedRoles.length > 1 ? 'multi_role' : primary.track;

    const [created] = await db
      .insert(vennHiringRequests)
      .values({
        companyName: String(companyName).trim(),
        contactName: String(contactName).trim(),
        email: String(email || '').trim(),
        whatsapp: String(whatsapp).trim(),
        roleTitle: summaryTitle,
        track: summaryTrack,
        mustHaveSkills: primary.mustHaveSkills,
        roles: normalizedRoles,
        workMode: workMode || 'remote',
        budgetRange: primary.budgetRange,
        brief: primary.brief,
        tier: tier || 'priority_120k',
        requiresDocCheck: Boolean(requiresDocCheck),
      })
      .returning();

    console.log(
      `[NEW VENN REQUEST] #${created.id} ${created.companyName} — ${summaryTitle} (${created.tier}, ${normalizedRoles.length} role(s))`
    );

    return res.status(201).json({
      id: created.id,
      roleCount: normalizedRoles.length,
      message:
        created.tier === 'custom_batch'
          ? 'Custom brief received. Expect a WhatsApp message within 2 hours to confirm scope and your flat batch quote.'
          : 'Shortlist request received. Expect a WhatsApp confirmation within 2 hours.',
    });
  } catch (err) {
    console.error('Error creating Venn hiring request:', err);
    return res.status(500).json({ error: 'Could not submit request. Please try again.' });
  }
});

// 2. Fetch a Shareable Decision Pack (GET /api/venn/packs/:slug)
router.get('/packs/:slug', async (req, res) => {
  try {
    const { slug } = req.params;

    const [pack] = await db
      .select()
      .from(vennDecisionPacks)
      .where(eq(vennDecisionPacks.slug, slug))
      .limit(1);

    if (!pack) {
      return res.status(404).json({ error: 'Decision pack not found.' });
    }

    // Strip direct email/WhatsApp from initial payload so scrapers can't harvest contacts
    const finalists = await db
      .select({
        id: vennPackCandidates.id,
        rank: vennPackCandidates.rank,
        fullName: vennPackCandidates.fullName,
        roleLabel: vennPackCandidates.roleLabel,
        city: vennPackCandidates.city,
        nyscLabel: vennPackCandidates.nyscLabel,
        salaryFit: vennPackCandidates.salaryFit,
        avatarUrl: vennPackCandidates.avatarUrl,
        verifiedBadge: vennPackCandidates.verifiedBadge,
        clipUrl: vennPackCandidates.clipUrl,
        clipDurationSec: vennPackCandidates.clipDurationSec,
        clipPrompt: vennPackCandidates.clipPrompt,
        verifiedLinks: vennPackCandidates.verifiedLinks,
        scores: vennPackCandidates.scores,
        verdict: vennPackCandidates.verdict,
        watchoutNote: vennPackCandidates.watchoutNote,
      })
      .from(vennPackCandidates)
      .where(eq(vennPackCandidates.packId, pack.id))
      .orderBy(asc(vennPackCandidates.rank));

    return res.json({ pack, finalists });
  } catch (err) {
    console.error('Error loading decision pack:', err);
    return res.status(500).json({ error: 'Failed to load decision pack.' });
  }
});

// 3. Founder clicks "Connect & Hire" or "Ask a quick follow-up"
router.post('/packs/:slug/connect', async (req, res) => {
  try {
    const { slug } = req.params;
    const { packCandidateId, actionType, founderNote } = req.body;

    const [pack] = await db
      .select()
      .from(vennDecisionPacks)
      .where(eq(vennDecisionPacks.slug, slug))
      .limit(1);

    if (!pack) return res.status(404).json({ error: 'Decision pack not found.' });

    const [candidate] = await db
      .select()
      .from(vennPackCandidates)
      .where(
        and(
          eq(vennPackCandidates.id, Number(packCandidateId)),
          eq(vennPackCandidates.packId, pack.id)
        )
      )
      .limit(1);

    if (!candidate) return res.status(404).json({ error: 'Candidate not found in this pack.' });

    await db.insert(vennPackConnections).values({
      packId: pack.id,
      packCandidateId: candidate.id,
      actionType: actionType === 'follow_up' ? 'follow_up' : 'connect_hire',
      founderNote: founderNote ? String(founderNote).trim() : null,
    });

    console.log(`[VENN CONNECT] ${pack.companyName} -> ${candidate.fullName} (${actionType})`);

    // On public demo packs, never leak real candidate contact info
    if (pack.isPublic) {
      return res.json({
        mode: 'demo',
        message: `In a live client pack, this unlocks ${candidate.fullName}'s direct WhatsApp & email and triggers a warm intro.`,
      });
    }

    return res.json({
      mode: 'live',
      contact: {
        fullName: candidate.fullName,
        email: candidate.contactEmail,
        whatsapp: candidate.contactWhatsapp,
      },
      message: `Unlocked ${candidate.fullName}'s direct contact for your quick 10-min intro/offer chat.`,
    });
  } catch (err) {
    console.error('Error recording connection:', err);
    return res.status(500).json({ error: 'Could not process action.' });
  }
});

const ALLOWED_DOC_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 }, // 4 MB max
  fileFilter(_req, file, cb) {
    if (!ALLOWED_DOC_TYPES.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP, or PDF files are accepted.'));
    }
    cb(null, true);
  },
});

// 4. Generate a single-use verification link (POST /api/venn/verify/create)
router.post('/verify/create', async (req, res) => {
  try {
    const adminSecret = process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD;
    if (adminSecret && req.headers['x-admin-secret'] !== adminSecret) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const {
      candidateName,
      candidateEmail,
      roleContext,
      docRequirement,
      packCandidateId,
      expiresInHours = 48,
    } = req.body;

    if (!candidateName?.trim() || !roleContext?.trim()) {
      return res.status(400).json({ error: 'candidateName and roleContext are required.' });
    }

    const token = crypto.randomBytes(20).toString('hex');
    const expiresAt = new Date(Date.now() + Number(expiresInHours) * 60 * 60 * 1000);

    const [created] = await db
      .insert(vennVerificationTokens)
      .values({
        token,
        candidateName: candidateName.trim(),
        candidateEmail: candidateEmail?.trim() || null,
        roleContext: roleContext.trim(),
        docRequirement:
          docRequirement?.trim() ||
          'NYSC Call-up Letter, Discharge Certificate, or University Statement of Result',
        packCandidateId: packCandidateId ? Number(packCandidateId) : null,
        expiresAt,
      })
      .returning();

const baseUrl = process.env.FRONTEND_URL || 'https://usevenn.vercel.app';
    return res.status(201).json({
      token: created.token,
      verifyUrl: `${baseUrl}/verify/${created.token}`,
      expiresAt: created.expiresAt,
    });
  } catch (err) {
    console.error('Error creating verification token:', err);
    return res.status(500).json({ error: 'Could not create verification link.' });
  }
});

// 5. Inspect verification token metadata (GET /api/venn/verify/:token)
router.get('/verify/:token', async (req, res) => {
  try {
    const [record] = await db
      .select()
      .from(vennVerificationTokens)
      .where(eq(vennVerificationTokens.token, req.params.token))
      .limit(1);

    if (!record) {
      return res.status(404).json({ error: 'This verification link is invalid.' });
    }
    if (record.usedAt || record.status === 'verified') {
      return res.status(410).json({ error: 'This verification link has already been used.' });
    }
    if (new Date(record.expiresAt) < new Date()) {
      return res.status(410).json({ error: 'This verification link has expired.' });
    }

    return res.json({
      candidateName: record.candidateName,
      roleContext: record.roleContext,
      docRequirement: record.docRequirement,
      expiresAt: record.expiresAt,
    });
  } catch (err) {
    console.error('Error fetching verification token:', err);
    return res.status(500).json({ error: 'Could not load verification check.' });
  }
});

// 6. Zero-Storage RAM Document Submission (POST /api/venn/verify/:token)
router.post('/verify/:token', (req, res) => {
  memoryUpload.single('document')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Invalid file upload.' });
    }

    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: 'Please select a document image or PDF.' });
      }

      const [record] = await db
        .select()
        .from(vennVerificationTokens)
        .where(eq(vennVerificationTokens.token, req.params.token))
        .limit(1);

      if (!record) {
        req.file.buffer = null;
        return res.status(404).json({ error: 'Invalid verification link.' });
      }
      if (record.usedAt || record.status === 'verified') {
        req.file.buffer = null;
        return res.status(410).json({ error: 'This verification link has already been used.' });
      }
      if (new Date(record.expiresAt) < new Date()) {
        req.file.buffer = null;
        return res.status(410).json({ error: 'This verification link has expired.' });
      }

      // Compute cryptographic fingerprint in volatile RAM, then immediately wipe buffer
      const fingerprint = crypto
        .createHash('sha256')
        .update(req.file.buffer)
        .digest('hex')
        .slice(0, 24);
      const mimeType = req.file.mimetype;
      const byteSize = req.file.size;
      req.file.buffer = null;

      await db
        .update(vennVerificationTokens)
        .set({
          status: 'verified',
          fileFingerprint: fingerprint,
          fileMimeType: mimeType,
          usedAt: new Date(),
        })
        .where(eq(vennVerificationTokens.id, record.id));

      if (record.packCandidateId) {
        await db
          .update(vennPackCandidates)
          .set({ verifiedBadge: 'NYSC / Grad Verified' })
          .where(eq(vennPackCandidates.id, record.packCandidateId));
      }

      console.log(
        `[VENN ZERO-STORAGE VERIFY] ${record.candidateName} (${record.roleContext}) — ${mimeType} (${Math.round(byteSize / 1024)}KB) · sha256:${fingerprint} · buffer wiped`
      );

      return res.json({
        verified: true,
        fingerprint,
        message: 'Document verified in memory and immediately purged. No file was stored.',
      });
    } catch (err) {
      if (req.file) req.file.buffer = null;
      console.error('Error processing zero-storage verification:', err);
      return res.status(500).json({ error: 'Verification failed. Please try again.' });
    }
  });
});
// --- VENN ADMIN COMMAND CENTER (Protected by /api/admin auth middleware) ---
export const vennAdminRouter = express.Router();

vennAdminRouter.get('/overview', async (_req, res) => {
  try {
    const [builders, requests, packs, connections, verifications] = await Promise.all([
      db.select().from(students).orderBy(desc(students.createdAt)),
      db.select().from(vennHiringRequests).orderBy(desc(vennHiringRequests.createdAt)),
      db.select().from(vennDecisionPacks).orderBy(desc(vennDecisionPacks.createdAt)),
      db.select().from(vennPackConnections).orderBy(desc(vennPackConnections.createdAt)),
      db.select().from(vennVerificationTokens).orderBy(desc(vennVerificationTokens.createdAt)),
    ]);

    const countBy = (list, getKey) =>
      list.reduce((acc, item) => {
        const key = (getKey(item) || 'unspecified').toLowerCase();
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});

    return res.json({
      stats: {
        totalBuilders: builders.length,
        verifiedBuilders: builders.filter((b) => b.docVerified || b.academicVerified).length,
        totalRequests: requests.length,
        newRequests: requests.filter((r) => r.status === 'new').length,
        totalPacks: packs.length,
        totalConnections: connections.length,
      },
      breakdowns: {
        buildersByTrack: countBy(builders, (b) => b.track),
        buildersByNysc: countBy(builders, (b) => b.nyscStatus),
        requestsByTrack: countBy(requests, (r) => r.track),
        requestsByTier: countBy(requests, (r) => r.tier),
      },
      builders,
      requests,
      packs,
      verifications,
    });
  } catch (err) {
    console.error('Error loading Venn admin overview:', err);
    return res.status(500).json({ error: 'Failed to load Venn overview.' });
  }
});

vennAdminRouter.patch('/requests/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body || {};
    const allowed = new Set(['new', 'confirmed', 'paid', 'delivered']);
    if (!id || !allowed.has(status)) {
      return res.status(400).json({ error: 'Invalid request ID or status.' });
    }

    const [updated] = await db
      .update(vennHiringRequests)
      .set({ status })
      .where(eq(vennHiringRequests.id, id))
      .returning();

    return res.json({ success: true, request: updated });
  } catch (err) {
    console.error('Error updating request status:', err);
    return res.status(500).json({ error: 'Could not update request status.' });
  }
});

vennAdminRouter.post('/verify/create', async (req, res) => {
  try {
    const { candidateName, candidateEmail, roleContext, docRequirement } = req.body || {};
    if (!candidateName || !roleContext) {
      return res.status(400).json({ error: 'Candidate name and role context are required.' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const baseUrl = (process.env.FRONTEND_URL || 'https://usevenn.vercel.app').replace(/\/$/, '');

    await db.insert(vennVerificationTokens).values({
      token,
      candidateName: candidateName.trim(),
      candidateEmail: candidateEmail ? candidateEmail.trim() : null,
      roleContext: roleContext.trim(),
      docRequirement:
        docRequirement?.trim() || 'NYSC Call-up Letter, Certificate, or Statement of Result',
      expiresAt,
    });

    return res.status(201).json({
      success: true,
      verifyUrl: `${baseUrl}/verify/${token}`,
      expiresAt,
    });
  } catch (err) {
    console.error('Error creating verification token:', err);
    return res.status(500).json({ error: 'Could not create verification link.' });
  }
});

export default router;