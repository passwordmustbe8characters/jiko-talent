import express from 'express';
import { pool } from '../src/lead-pipeline/db.mjs';
import { requireAdmin } from '../src/lead-pipeline/admin/auth.mjs';
import { runCrackedHunter, runFounderRecon } from '../services/leadHunter.mjs';

const router = express.Router();


const SKIP_KEYWORDS = [
  'scholarship',
  'fellowship',
  'phd',
  'master’s',
  'masters',
  'grant',
  'bank teller',
  'access bank',
  'firstbank',
  'first bank',
  'wema bank',
  'union bank',
  'ecobank',
  'providus',
  'chevron',
  'exxonmobil',
  'nlng',
  'dufil',
  'heineken',
  'lafarge',
  'unilever',
  'pwc',
  'kpmg',
  'mckinsey',
  'bcg',
  'driver',
  'security supervisor',
  'nurse',
  'pharmacist',
  'medical doctor',
  'lecturer',
  'professor',
  'federal university',
  'teaching hospital',
  'frsc',
  'waec',
  'neco',
];

const TRACK_RULES = [
  {
    track: 'content_video',
    label: 'Content & Video Creation',
    keywords: ['content creator', 'video editor', 'short-form video', 'tiktok', 'reels', 'motion designer', 'animator', 'ai video'],
  },
  {
    track: 'ui_ux',
    label: 'UI/UX Design',
    keywords: ['ui/ux', 'ux/ui', 'product designer', 'figma', 'web designer'],
  },
  {
    track: 'frontend',
    label: 'Frontend',
    keywords: ['frontend', 'front-end', 'react', 'next.js', 'wordpress developer', 'website development'],
  },
  {
    track: 'fullstack',
    label: 'Full-Stack',
    keywords: ['full-stack', 'fullstack', 'software engineer', 'software developer', 'web developer', 'app development'],
  },
  {
    track: 'backend',
    label: 'Backend',
    keywords: ['backend', 'back-end', 'node.js', 'api developer'],
  },
  {
    track: 'ai_ops',
    label: 'AI Ops & Automation',
    keywords: ['ai engineer', 'prompt engineer', 'ai automation', 'ai content', 'ai product', 'llm', 'machine learning'],
  },
  {
    track: 'growth',
    label: 'Growth & Marketing',
    keywords: ['social media manager', 'digital marketer', 'digital marketing', 'growth', 'seo', 'copywriter', 'content writer', 'paid ads', 'community manager'],
  },
  {
    track: 'brand_design',
    label: 'Brand & Graphic Design',
    keywords: ['graphic designer', 'graphics designer', 'brand designer', 'creative designer', 'visual designer'],
  },
  {
    track: 'data_bi',
    label: 'Data & BI',
    keywords: ['data analyst', 'business analyst', 'power bi', 'data scientist'],
  },
  {
    track: 'qa_support',
    label: 'QA & Tech Support',
    keywords: ['qa engineer', 'qa analyst', 'software tester', 'technical support'],
  },
];

function decodeHtml(str = '') {
  return str
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, '-')
    .replace(/&#8217;|&#8216;|&rsquo;|&lsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCompanyName(title) {
  const clean = title
    .replace(/\b(2025|2026|2027)\b/g, '')
    .replace(/\|.*$/, '')
    .trim();

  const atMatch = clean.match(/\bat\s+([A-Z][A-Za-z0-9&.,'\-\s]{1,45})$/i);
  if (atMatch) return atMatch[1].trim();

  const leadingMatch = clean.match(
    /^([A-Z][A-Za-z0-9&.,'\-\s]{1,40}?)\s+(is Hiring|Opens|Recruitment|Remote|Internship|NYSC|Graduate|Job|Career|Tech)/i
  );
  if (leadingMatch) return leadingMatch[1].trim();

  return clean.split(/[-:–]/)[0].trim().slice(0, 45);
}

function extractContacts(rawHtml, plainText) {
  const emails = plainText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const contactEmail =
    emails.find((e) => !/smartyacad|example\.com|wordpress/i.test(e)) || null;

  const waLinkMatch = rawHtml.match(/https?:\/\/(?:wa\.me|wa\.link|api\.whatsapp\.com)\/[^\s"'<>]+/i);
  const ngPhoneMatch = plainText.match(/(?:\+234|0)[789][01]\d[\s-]?\d{3}[\s-]?\d{4}/);
  const contactWhatsapp = waLinkMatch ? waLinkMatch[0] : ngPhoneMatch ? ngPhoneMatch[0] : null;

  const hrefMatches = [...rawHtml.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1]);
  const externalApplyUrl =
    hrefMatches.find(
      (url) =>
        !/smartyacad\.com|whatsapp\.com\/channel|facebook\.com\/sharer|twitter\.com\/intent/i.test(url)
    ) || null;

  return { contactEmail, contactWhatsapp, externalApplyUrl };
}

function buildDrafts({ company, title, trackLabel, builderCount }) {
  const countPhrase =
    builderCount >= 2
      ? `${builderCount} strong ${trackLabel} builders`
      : `vetted ${trackLabel} builders`;

  const emailSubject = `Vetted ${trackLabel} builders for ${company}`;

  const emailDraft = `Hi ${company} team,

Saw your opening (${title}). If your inbox is already flooded with generic CVs, I run Venn (usevenn.xyz) — we vet early-career Nigerian builders and creators through live 10-minute walkthroughs of their actual shipped work.

I already have ${countPhrase} ready in our pool who fit this track. Happy to send over an anonymized preview with their live work links and our screening notes — zero upfront fee to review, and you only pay a flat shortlist fee if you like them and want to unlock their contacts.

Want me to send the preview across?

— Delight, Venn (hello@usevenn.xyz)`;

  const dmDraft = `Hi ${company} team — saw you're hiring (${title}). I run Venn (usevenn.xyz), where we vet early-career Nigerian builders/creators via live 10-min walkthroughs of their actual shipped work instead of CVs. I have ${countPhrase} ready right now. Want me to send an anonymized preview of their work? Zero upfront cost to look — you only pay if you want to unlock contacts.`;

  return { emailSubject, emailDraft, dmDraft };
}

// POST /api/admin/leads/sync — Pull fresh jobs from SmartyAcad WordPress API
router.post('/sync', requireAdmin, async (_req, res) => {
  try {
    // Category 10 = Jobs on jobs.smartyacad.com
    const wpUrl =
      'https://jobs.smartyacad.com/wp-json/wp/v2/posts?categories=10&per_page=30&_fields=id,date,link,title,content';

    const wpRes = await fetch(wpUrl, {
      headers: { 'User-Agent': 'VennLeadSync/1.0' },
    });

    if (!wpRes.ok) {
      return res.status(502).json({ error: `SmartyAcad returned HTTP ${wpRes.status}` });
    }

    const posts = await wpRes.json();

    // Count current Venn builders per track so drafts use real live numbers
    const countRes = await pool.query(
      'SELECT track, COUNT(*)::int AS total FROM jiko_students GROUP BY track'
    );
    const trackCounts = Object.fromEntries(countRes.rows.map((r) => [r.track, r.total]));

    let inserted = 0;
    let skipped = 0;

    for (const post of posts) {
      const title = decodeHtml(post?.title?.rendered || '');
      const rawHtml = post?.content?.rendered || '';
      const plainText = decodeHtml(rawHtml);
      const searchable = `${title} ${plainText}`.toLowerCase();

      if (SKIP_KEYWORDS.some((kw) => searchable.includes(kw))) {
        skipped++;
        continue;
      }

      const matched = TRACK_RULES.find((rule) =>
        rule.keywords.some((kw) => searchable.includes(kw))
      );

      if (!matched) {
        skipped++;
        continue;
      }

      const company = extractCompanyName(title);
      const { contactEmail, contactWhatsapp, externalApplyUrl } = extractContacts(
        rawHtml,
        plainText
      );

      const builderCount = trackCounts[matched.track] || 0;
      const { emailSubject, emailDraft, dmDraft } = buildDrafts({
        company,
        title,
        trackLabel: matched.label,
        builderCount,
      });

      const linkedinSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
        `"${company}" Founder OR CTO OR HR OR Talent`
      )}`;
      const xSearchUrl = `https://x.com/search?q=${encodeURIComponent(
        `"${company}" hiring`
      )}&f=live`;

      const result = await pool.query(
        `INSERT INTO venn_client_leads (
          wp_post_id, published_at, title, company_name, matched_track,
          matched_builders_count, source_url, external_apply_url,
          contact_email, contact_whatsapp, linkedin_search_url, x_search_url,
          email_subject, email_draft, dm_draft
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        ON CONFLICT (wp_post_id) DO NOTHING
        RETURNING id`,
        [
          post.id,
          post.date || new Date().toISOString(),
          title,
          company,
          matched.track,
          builderCount,
          post.link,
          externalApplyUrl,
          contactEmail,
          contactWhatsapp,
          linkedinSearchUrl,
          xSearchUrl,
          emailSubject,
          emailDraft,
          dmDraft,
        ]
      );

      if (result.rowCount > 0) inserted++;
    }

    return res.json({
      success: true,
      scanned: posts.length,
      inserted,
      skipped,
    });
  } catch (err) {
    console.error('Lead sync error:', err);
    return res.status(500).json({ error: 'Failed to sync leads from SmartyAcad.' });
  }
});

router.post('/hunt', requireAdmin, async (req, res) => {
  try {
    const result = await runCrackedHunter();
    res.json(result);
  } catch (err) {
    console.error('Cracked Hunter error:', err);
    res.status(500).json({ error: err.message || 'Hunter sweep failed' });
  }
});


router.post('/recon', requireAdmin, async (req, res) => {
  try {
    const dossier = await runFounderRecon(req.body || {});
    res.json(dossier);
  } catch (err) {
    console.error('Founder Recon error:', err);
    res.status(400).json({ error: err.message || 'Founder Recon failed' });
  }
});

router.post('/manual', requireAdmin, async (req, res) => {
  try {
    const d = req.body || {};
    const topPerson = Array.isArray(d.people) && d.people[0] ? d.people[0] : {};
    const sourceUrl = d.source_url || `manual://${encodeURIComponent(d.company || 'lead')}-${Date.now()}`;
    const linkedinUrl =
      topPerson.linkedin ||
      d.brand_socials?.linkedin_company ||
      `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${d.company} founder`)}`;
    const xUrl =
      topPerson.x ||
      d.brand_socials?.x ||
      `https://x.com/search?q=${encodeURIComponent(d.company || '')}&f=live`;
    const igUrl = topPerson.instagram || d.brand_socials?.instagram || null;

    const { rows } = await pool.query(
      `INSERT INTO venn_client_leads (
        source_url, external_apply_url, source_channel, company_name, title,
        matched_track, matched_builders_count, published_at, contact_email,
        email_subject, email_draft, dm_draft, linkedin_search_url, x_search_url, status,
        big_fish_score, hiring_snippet, decision_maker_name, decision_maker_role,
        decision_maker_linkedin, decision_maker_x, decision_maker_ig
      ) VALUES (
        $1,$2,$3,$4,$5,$6,0,NOW(),$7,$8,$9,$10,$11,$12,'new',9,$13,$14,$15,$16,$17,$18
      ) RETURNING *`,
      [
        sourceUrl,
        sourceUrl,
        d.platform || 'instagram',
        d.company || 'Manual Target',
        d.role || 'Hiring Role',
        d.matched_track || 'FULLSTACK',
        d.emails?.[0] || null,
        d.email_subject || '',
        d.email_draft || '',
        d.dm_draft || '',
        linkedinUrl,
        xUrl,
        topPerson.snippet || d.press_mentions?.[0]?.snippet || null,
        topPerson.name || null,
        topPerson.role || null,
        topPerson.linkedin || null,
        topPerson.x || d.brand_socials?.x || null,
        igUrl,
      ]
    );
    res.json({ lead: rows[0] });
  } catch (err) {
    console.error('Save manual lead error:', err);
    res.status(500).json({ error: err.message || 'Could not save lead' });
  }
});

// GET /api/admin/leads — List leads for the Admin dashboard
router.get('/', requireAdmin, async (req, res) => {
  try {
    const status = String(req.query.status || 'new');
    const query =
  status === 'all'
    ? 'SELECT * FROM venn_client_leads ORDER BY COALESCE(big_fish_score, 5) DESC, published_at DESC NULLS LAST LIMIT 100'
    : 'SELECT * FROM venn_client_leads WHERE status = $1 ORDER BY COALESCE(big_fish_score, 5) DESC, published_at DESC NULLS LAST LIMIT 100';
    const params = status === 'all' ? [] : [status];
    const { rows } = await pool.query(query, params);
    return res.json({ leads: rows });
  } catch (err) {
    console.error('Error fetching client leads:', err);
    return res.status(500).json({ error: 'Could not load leads.' });
  }
});

// PATCH /api/admin/leads/:id — Mark as sent, replied, or dismissed
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['new', 'sent', 'replied', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const { rows } = await pool.query(
      'UPDATE venn_client_leads SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Lead not found.' });
    return res.json({ lead: rows[0] });
  } catch (err) {
    console.error('Error updating lead status:', err);
    return res.status(500).json({ error: 'Could not update lead.' });
  }
});

export default router;