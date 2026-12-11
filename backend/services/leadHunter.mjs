import { pool } from '../src/lead-pipeline/db.mjs';

const SERPER_URL = 'https://google.serper.dev/search';
const GETXAPI_URL = 'https://api.getxapi.com/twitter/tweet/advanced_search';

const TIMEOUT_MS = 6500;
const MAX_ENRICH_PER_RUN = 6;

const BLOCKED_TERMS = [
  'hire me',
  'open to work',
  'looking for a job',
  'looking for a role',
  'seeking a role',
  'available for work',
  'virtual assistant',
  'reddit account',
  'customer service',
  'customer support',
  'call center',
  'sales rep',
  'erecruiter',
  'zohorecruit',
  'afconrecruit',
  'jobberman',
  'myjobmag',
  'hotnigerianjobs',
  'recruitment agency',
  'staffing agency',
];

const TRACK_RULES = [
  {
    track: 'FULLSTACK',
    label: 'Full-Stack',
    keywords: ['full stack', 'full-stack', 'fullstack', 'founding engineer', 'ai engineer', 'software engineer', 'next.js', 'nextjs', 'mern', 'node', 'postgres', 'django', 'fastapi'],
  },
  {
    track: 'FRONTEND',
    label: 'Frontend',
    keywords: ['frontend', 'front-end', 'front end', 'react', 'typescript', 'vue', 'tailwind', 'web developer'],
  },
  {
    track: 'BACKEND',
    label: 'Backend',
    keywords: ['backend', 'back-end', 'back end', 'api engineer', 'golang', 'python developer', 'node.js developer', 'laravel'],
  },
  {
    track: 'BRAND_DESIGN',
    label: 'Brand & Product Design',
    keywords: ['product designer', 'ui/ux', 'ui ux', 'brand designer', 'graphic designer', 'graphics designer', 'visual designer', 'figma', 'creative director'],
  },
  {
    track: 'CONTENT_VIDEO',
    label: 'Content & Video',
    keywords: ['video editor', 'short-form', 'short form', 'motion designer', 'content creator', 'reels editor', 'ai video'],
  },
  {
    track: 'GROWTH',
    label: 'Growth',
    keywords: ['growth marketer', 'performance marketer', 'social media manager', 'content strategist'],
  },
];

async function fetchWithTimeout(url, options = {}, ms = TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function serperSearch(q, { tbs = 'qdr:w', num = 10, gl = 'ng' } = {}) {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) return [];
  const body = { q, num, hl: 'en' };
  if (gl) body.gl = gl;
  if (tbs) body.tbs = tbs;

  const data = await fetchWithTimeout(SERPER_URL, {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return Array.isArray(data?.organic) ? data.organic : [];
}

async function getXSearch(q) {
  const apiKey = process.env.GETXAPI_API_KEY || process.env.GETXAPI_KEY;
  if (!apiKey) return [];
  const url = `${GETXAPI_URL}?q=${encodeURIComponent(q)}&product=Latest`;
  const data = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  return Array.isArray(data?.tweets) ? data.tweets : [];
}

function daysAgoDate(days) {
  return new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
}

function parseLooseDate(str) {
  if (!str) return new Date().toISOString();
  const rel = String(str).toLowerCase().trim();
  const m = rel.match(/(\d+)\s*(hour|hr|day|week|month)/);
  if (m) {
    const n = Number(m[1]);
    const mult = m[2].startsWith('h')
      ? 3600e3
      : m[2].startsWith('d')
      ? 86400e3
      : m[2].startsWith('w')
      ? 7 * 86400e3
      : 30 * 86400e3;
    return new Date(Date.now() - n * mult).toISOString();
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function extractPayBand(text) {
  const m = text.match(
    /(?:₦|NGN\s?|N\s?)\d{2,3}(?:,\d{3}|k)(?:\s*[-–to]+\s*(?:₦|NGN\s?|N\s?)?\d{2,3}(?:,\d{3}|k))?|\$\d{1,3}(?:,\d{3}|k)(?:\s*[-–to]+\s*\$?\d{1,3}(?:,\d{3}|k))?|\b[2-9]00k(?:\s*[-–to]+\s*(?:[3-9]00k|1m))?\b/i
  );
  return m ? m[0].trim() : null;
}

function extractEmails(text) {
  const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const clean = [];
  for (const raw of matches) {
    const email = raw.toLowerCase().replace(/\.$/, '');
    if (/(example\.com|sentry\.io|wixpress|schema\.org|w3\.org)/i.test(email)) continue;
    if (!clean.includes(email)) clean.push(email);
  }
  return clean;
}

function detectTrack(text) {
  const lower = text.toLowerCase();
  for (const rule of TRACK_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return { track: rule.track, label: rule.label };
    }
  }
  return null;
}

function isNoise(text) {
  const lower = text.toLowerCase();
  if (BLOCKED_TERMS.some((term) => lower.includes(term))) return true;
  if (/^\s*rt\s+@/i.test(text)) return true;
  const hasHiringIntent = /(hiring|looking for|need a|seeking a|join our team|open role|role:|we're growing|apply)/i.test(lower);
  return !hasHiringIntent;
}

function extractInstagramHandle(link, title, snippet) {
  const urlMatch = link?.match(/instagram\.com\/([a-zA-Z0-9._]+)\/(?:p|reel)\//i);
  if (urlMatch && !['p', 'reel', 'explore'].includes(urlMatch[1].toLowerCase())) {
    return urlMatch[1];
  }
  const textMatch = `${title} ${snippet}`.match(/\(@([a-zA-Z0-9._]{2,30})\)/);
  return textMatch ? textMatch[1] : null;
}

function extractLinkedInPosterUrl(link) {
  const m = link?.match(/linkedin\.com\/posts\/([a-zA-Z0-9-]+?)_/i);
  return m ? `https://www.linkedin.com/in/${m[1]}` : null;
}

function cleanCompanyName(rawTitle, channel, fallback) {
  if (fallback && fallback.length > 1) return fallback.slice(0, 60);
  if (channel === 'ats') {
    const atMatch = rawTitle.match(/\bat\s+([A-Z][A-Za-z0-9&.\- ]{1,40})/);
    if (atMatch) return atMatch[1].trim();
    const parts = rawTitle.split(/[-–|·]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) return parts[parts.length - 1].slice(0, 50);
  }
  const clean = rawTitle
    .replace(/\s*on\s+(X|Twitter|Instagram|LinkedIn).*$/i, '')
    .replace(/\(@[^)]+\)/g, '')
    .split(/[:|–-]/)[0]
    .trim();
  return (clean || 'Hiring Team').slice(0, 55);
}

function scoreLead({ channel, text, payBand, bio = '', likes = 0 }) {
  let score = 5;
  const lower = `${text} ${bio}`.toLowerCase();

  if (channel === 'ats') score += 3;
  if (channel === 'x' || channel === 'linkedin' || channel === 'instagram') score += 1;
  if (payBand) score += 2;
  if (/(founder|co-founder|cto|ceo|head of eng|creative director|studio|agency|yc|techstars|backed)/i.test(lower)) {
    score += 2;
  }
  if (/(full-stack|fullstack|frontend|react|next\.js|typescript|product designer|ai engineer)/i.test(lower)) {
    score += 1;
  }
  if (likes >= 5) score += 1;
  if (/(intern\b|unpaid|volunteer|commission only)/i.test(lower)) score -= 3;

  return Math.max(1, Math.min(10, score));
}

export function buildOutreachCopy(lead) {
  const firstName = lead.decision_maker_name
    ? lead.decision_maker_name.split(/\s+/)[0]
    : null;
  const greeting = firstName ? `Hey ${firstName}` : `Hey ${lead.company_name} team`;
  const roleShort = (lead.title || lead.track_label || 'your open role').slice(0, 55);
  const payNote = lead.pay_band ? ` in the ${lead.pay_band} range` : '';

  let hook = `spotted your ${roleShort} opening`;
  if (lead.source_channel === 'x') hook = `saw your post on X looking for ${roleShort}`;
  if (lead.source_channel === 'instagram') hook = `saw your IG post hiring for ${roleShort}`;
  if (lead.source_channel === 'linkedin') hook = `saw your LinkedIn post hiring for ${roleShort}`;

  const trackLabel = lead.track_label || 'tech/design';

  const dm_draft =
    `${greeting} — ${hook}. If sifting through AI-generated portfolios and tutorial clones is eating your week, I build products myself and run Venn (usevenn.xyz), where we grill early-career Nigerian ${trackLabel} builders live for 10 mins on their actual shipped work and write honest screening notes. ` +
    `Want me to drop 3 anonymized builders${payNote} with live links + walkthrough notes in 48h? Zero fee to look.`;

  const email_subject = `3 live-vetted ${trackLabel} builders for ${lead.company_name}`;
  const email_draft =
    `Hi ${firstName || `${lead.company_name} team`},\n\n` +
    `Saw you're hiring for ${roleShort}${payNote}. AI made every junior portfolio look senior, so instead of sending CVs, we run live 10-minute walkthroughs on shipped code/design files at Venn (usevenn.xyz) to separate real shippers from prompt-copiers.\n\n` +
    `I can drop 3 anonymized ${trackLabel} builders with live links and honest engineering/design screening notes into your inbox within 48 hours — zero cost to review.\n\n` +
    `Want me to send the preview pack over?\n\n` +
    `— Delight, Venn (usevenn.xyz)`;

  return { dm_draft, email_subject, email_draft };
}

async function loadBuilderPoolCounts() {
  const counts = {
    FULLSTACK: 0,
    FRONTEND: 0,
    BACKEND: 0,
    BRAND_DESIGN: 0,
    CONTENT_VIDEO: 0,
    GROWTH: 0,
  };
  try {
    const { rows } = await pool.query('SELECT * FROM jiko_students');
    for (const row of rows) {
      const blob = JSON.stringify(row).toLowerCase();
      if (blob.includes('full-stack') || blob.includes('fullstack')) counts.FULLSTACK++;
      else if (blob.includes('frontend') || blob.includes('front-end')) counts.FRONTEND++;
      else if (blob.includes('backend') || blob.includes('back-end')) counts.BACKEND++;
      else if (blob.includes('brand') || blob.includes('graphic') || blob.includes('design')) counts.BRAND_DESIGN++;
      else if (blob.includes('video') || blob.includes('content')) counts.CONTENT_VIDEO++;
      else if (blob.includes('growth') || blob.includes('marketing')) counts.GROWTH++;
    }
  } catch (err) {
    console.warn('Could not compute builder counts:', err.message);
  }
  return counts;
}

async function enrichDecisionMaker(lead) {
  const queryTarget = lead.company_name;
  if (!queryTarget || queryTarget === 'Hiring Team') return lead;

  const tasks = [];

  if (!lead.decision_maker_linkedin) {
    tasks.push(
      serperSearch(
        `site:linkedin.com/in "${queryTarget}" ("Founder" OR "Co-Founder" OR "CEO" OR "CTO" OR "Creative Director" OR "Head of Engineering")`,
        { tbs: null, num: 3, gl: null }
      ).then((results) => {
        const hit = results.find((r) => r.link?.includes('linkedin.com/in/'));
        if (!hit) return;
        lead.decision_maker_linkedin = hit.link;
        const parts = hit.title.split(/\s*[-–|]\s*/);
        if (!lead.decision_maker_name && parts[0]) {
          lead.decision_maker_name = parts[0].replace(/\|.*$/, '').trim().slice(0, 50);
        }
        if (!lead.decision_maker_role && parts[1]) {
          lead.decision_maker_role = parts[1].replace(/LinkedIn/i, '').trim().slice(0, 70);
        }
      })
    );
  }

  if (!lead.decision_maker_x || !lead.decision_maker_ig) {
    const personOrCompany = lead.decision_maker_name
      ? `"${lead.decision_maker_name}" "${queryTarget}"`
      : `"${queryTarget}" ("founder" OR "CEO" OR "CTO" OR "official")`;
    tasks.push(
      serperSearch(`(site:x.com OR site:instagram.com) ${personOrCompany}`, {
        tbs: null,
        num: 4,
        gl: null,
      }).then((results) => {
        for (const r of results) {
          if (!lead.decision_maker_x && /https?:\/\/(x|twitter)\.com\/[a-zA-Z0-9_]+\/?$/i.test(r.link || '')) {
            lead.decision_maker_x = r.link;
          }
          if (
            !lead.decision_maker_ig &&
            /https?:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]+\/?$/i.test(r.link || '') &&
            !/instagram\.com\/(p|reel|explore)/i.test(r.link || '')
          ) {
            lead.decision_maker_ig = r.link;
          }
        }
      })
    );
  }

  await Promise.allSettled(tasks);
  return lead;
}

export async function runCrackedHunter() {
  const sinceDate = daysAgoDate(7);

  const serperPacks = [
    {
      channel: 'instagram',
      gl: 'ng',
      q: `(site:instagram.com/p/ OR site:instagram.com/reel/) ("we're hiring" OR "we are hiring" OR "looking for a") ("developer" OR "designer" OR "video editor" OR "frontend" OR "brand designer") ("Lagos" OR "Abuja" OR "Nigeria" OR "remote" OR "300k" OR "400k" OR "500k")`,
    },
    {
      channel: 'x',
      gl: 'ng',
      q: `site:x.com ("we're hiring" OR "looking for a" OR "need a cracked") ("frontend" OR "fullstack" OR "react" OR "product designer" OR "brand designer" OR "video editor") ("Nigeria" OR "Lagos" OR "remote" OR "300k" OR "400k" OR "500k" OR "pay band") -"hire me" -"open to work"`,
    },
    {
      channel: 'linkedin',
      gl: 'ng',
      q: `site:linkedin.com/posts ("we're hiring" OR "looking for a" OR "join our team") ("frontend" OR "full stack" OR "product designer" OR "brand designer" OR "video editor") ("Nigeria" OR "Lagos" OR "remote") -"open to work" -"looking for a role"`,
    },
    {
      channel: 'ats',
      gl: null,
      q: `(site:wellfound.com/jobs OR site:jobs.ashbyhq.com OR site:boards.greenhouse.io OR site:apply.workable.com) ("Nigeria" OR "Lagos" OR "Africa" OR "EMEA") ("Frontend" OR "Full Stack" OR "Product Designer" OR "Founding Engineer" OR "Brand Designer")`,
    },
    {
      channel: 'reddit',
      gl: null,
      q: `site:reddit.com "[Hiring]" ("React" OR "Full Stack" OR "Frontend" OR "UI/UX" OR "Brand Designer" OR "Video Editor")`,
    },
  ];

  const xQueries = [
    `("we're hiring" OR "looking for a" OR "need a") ("frontend" OR "fullstack" OR "full-stack" OR "react" OR "next.js" OR "ai engineer") ("nigeria" OR "lagos" OR "abuja" OR "remote" OR "300k" OR "400k" OR "500k" OR "pay band") -is:retweet -"hire me" -"open to work" since:${sinceDate}`,
    `("we're hiring" OR "looking for a" OR "need a") ("product designer" OR "brand designer" OR "graphic designer" OR "video editor") ("nigeria" OR "lagos" OR "abuja" OR "remote" OR "300k" OR "400k" OR "500k") -is:retweet -"hire me" -"open to work" since:${sinceDate}`,
  ];

  const [serperResults, xResults, poolCounts] = await Promise.all([
    Promise.allSettled(
      serperPacks.map(async (pack) => {
        const items = await serperSearch(pack.q, { tbs: 'qdr:w', num: 10, gl: pack.gl });
        return items.map((item) => ({ ...item, _channel: pack.channel }));
      })
    ),
    Promise.allSettled(xQueries.map((q) => getXSearch(q))),
    loadBuilderPoolCounts(),
  ]);

  const candidates = [];

  for (const res of serperResults) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      const fullText = `${item.title || ''} ${item.snippet || ''}`;
      if (!item.link || isNoise(fullText)) continue;
      const trackInfo = detectTrack(fullText);
      if (!trackInfo) continue;

      const payBand = extractPayBand(fullText);
      const email = extractEmails(fullText)[0] || null;
      const igHandle =
        item._channel === 'instagram'
          ? extractInstagramHandle(item.link, item.title || '', item.snippet || '')
          : null;
      const liPoster =
        item._channel === 'linkedin' ? extractLinkedInPosterUrl(item.link) : null;

      const companyName = cleanCompanyName(
        item.title || '',
        item._channel,
        igHandle ? `@${igHandle}` : null
      );

      const score = scoreLead({ channel: item._channel, text: fullText, payBand });
      if (score < 6) continue;

      candidates.push({
        source_url: item.link,
        external_apply_url: item.link,
        source_channel: item._channel,
        company_name: companyName,
        title: (item.title || `${trackInfo.label} Role`).slice(0, 140),
        matched_track: trackInfo.track,
        track_label: trackInfo.label,
        matched_builders_count: poolCounts[trackInfo.track] || 0,
        published_at: parseLooseDate(item.date),
        contact_email: email,
        pay_band: payBand,
        big_fish_score: score,
        hiring_snippet: (item.snippet || '').slice(0, 260),
        decision_maker_name:
          item._channel === 'linkedin' ? (item.title || '').split(' on LinkedIn')[0]?.slice(0, 50) : null,
        decision_maker_role: null,
        decision_maker_linkedin: liPoster,
        decision_maker_x:
          item._channel === 'x' && item.link.match(/x\.com\/([a-zA-Z0-9_]+)\/status/)
            ? `https://x.com/${item.link.match(/x\.com\/([a-zA-Z0-9_]+)\/status/)[1]}`
            : null,
        decision_maker_ig: igHandle ? `https://instagram.com/${igHandle}` : null,
      });
    }
  }

  for (const res of xResults) {
    if (res.status !== 'fulfilled') continue;
    for (const t of res.value) {
      const text = t.text || '';
      const author = t.author || {};
      const handle = author.userName || author.username || '';
      const authorName = author.name || handle || 'X Founder';
      const bio = author.description || '';
      const tweetUrl = t.url || (handle && t.id ? `https://x.com/${handle}/status/${t.id}` : null);

      if (!tweetUrl || isNoise(text)) continue;
      const trackInfo = detectTrack(text);
      if (!trackInfo) continue;

      const payBand = extractPayBand(text);
      const email = extractEmails(`${text} ${bio}`)[0] || null;
      const score = scoreLead({
        channel: 'x',
        text,
        bio,
        payBand,
        likes: t.likeCount || 0,
      });
      if (score < 6) continue;

      candidates.push({
        source_url: tweetUrl,
        external_apply_url: tweetUrl,
        source_channel: 'x',
        company_name: authorName.slice(0, 55),
        title: `${trackInfo.label} (Live X Post by @${handle})`,
        matched_track: trackInfo.track,
        track_label: trackInfo.label,
        matched_builders_count: poolCounts[trackInfo.track] || 0,
        published_at: parseLooseDate(t.createdAt || t.created_at),
        contact_email: email,
        pay_band: payBand,
        big_fish_score: score,
        hiring_snippet: text.slice(0, 260),
        decision_maker_name: authorName.slice(0, 50),
        decision_maker_role: bio ? bio.slice(0, 70) : `@${handle} on X`,
        decision_maker_linkedin: null,
        decision_maker_x: author.url || (handle ? `https://x.com/${handle}` : null),
        decision_maker_ig: null,
      });
    }
  }

  const uniqueMap = new Map();
  for (const c of candidates) {
    if (!uniqueMap.has(c.source_url)) uniqueMap.set(c.source_url, c);
  }
  const deduped = Array.from(uniqueMap.values()).sort(
    (a, b) => b.big_fish_score - a.big_fish_score
  );

  const urls = deduped.map((d) => d.source_url);
  let existingSet = new Set();
  if (urls.length > 0) {
    const existing = await pool.query(
      'SELECT source_url FROM venn_client_leads WHERE source_url = ANY($1)',
      [urls]
    );
    existingSet = new Set(existing.rows.map((r) => r.source_url));
  }

  const freshLeads = deduped.filter((d) => !existingSet.has(d.source_url));
  const toEnrich = freshLeads.slice(0, MAX_ENRICH_PER_RUN);
  await Promise.allSettled(toEnrich.map((lead) => enrichDecisionMaker(lead)));

  let inserted = 0;
  let lastInsertError = null;
  for (const lead of freshLeads.slice(0, 20)) {
    const { dm_draft, email_subject, email_draft } = buildOutreachCopy(lead);
    const linkedinSearchUrl =
      lead.decision_maker_linkedin ||
      `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
        `${lead.company_name} founder OR CTO`
      )}`;
    const xSearchUrl =
      lead.decision_maker_x ||
      `https://x.com/search?q=${encodeURIComponent(lead.company_name)}&f=live`;

    try {
      await pool.query(
        `INSERT INTO venn_client_leads (
          source_url, external_apply_url, source_channel, company_name, title,
          matched_track, matched_builders_count, published_at, contact_email,
          email_subject, email_draft, dm_draft, linkedin_search_url, x_search_url, status,
          big_fish_score, pay_band, hiring_snippet, decision_maker_name,
          decision_maker_role, decision_maker_linkedin, decision_maker_x, decision_maker_ig
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'new',$15,$16,$17,$18,$19,$20,$21,$22
        )`,
        [
          lead.source_url,
          lead.external_apply_url,
          lead.source_channel,
          lead.company_name,
          lead.title,
          lead.matched_track,
          lead.matched_builders_count,
          lead.published_at,
          lead.contact_email,
          email_subject,
          email_draft,
          dm_draft,
          linkedinSearchUrl,
          xSearchUrl,
          lead.big_fish_score,
          lead.pay_band,
          lead.hiring_snippet,
          lead.decision_maker_name,
          lead.decision_maker_role,
          lead.decision_maker_linkedin,
          lead.decision_maker_x,
          lead.decision_maker_ig,
        ]
      );
      inserted++;
    } catch (err) {
      lastInsertError = err.message;
      console.warn('Skipped lead insert:', err.message);
    }
  }

  return {
    scanned: deduped.length,
    inserted,
    enriched: toEnrich.length,
    insert_error: inserted === 0 ? lastInsertError : null,
  };
}

// ============================================================
// FOUNDER RECON ("SHERLOCK" ON-DEMAND TARGET LOOKUP)
// ============================================================
export async function runFounderRecon({ company = '', role = '', platform = 'instagram', extra = '' }) {
  const rawCompany = String(company || '').trim();
  if (!rawCompany) throw new Error('Enter a company name or handle to investigate.');

  const cleanCompany = rawCompany.replace(/^@/, '').trim();
  const handleHint = rawCompany.startsWith('@') ? rawCompany : '';
  const extraClean = String(extra || '').trim();
  const hint = [extraClean && !extraClean.startsWith('http') ? extraClean : '', handleHint]
    .filter(Boolean)
    .join(' ');

  // Stage 1: Sweep LinkedIn, X, Instagram, and General Web/Press in parallel
  const [liPeopleRes, xRes, igRes, webRes] = await Promise.all([
    serperSearch(
      `site:linkedin.com/in "${cleanCompany}" ("Founder" OR "Co-Founder" OR "CEO" OR "CTO" OR "Creative Director" OR "Managing Director" OR "Owner" OR "Head of")`,
      { tbs: null, num: 6, gl: null }
    ),
    serperSearch(`site:x.com "${cleanCompany}" ${hint}`, { tbs: null, num: 6, gl: null }),
    serperSearch(`site:instagram.com "${cleanCompany}" ${hint}`, { tbs: null, num: 6, gl: null }),
    serperSearch(
      `"${cleanCompany}" ${hint} ("founder" OR "founded by" OR "CEO" OR "creative director" OR "about" OR "contact" OR "@")`,
      { tbs: null, num: 8, gl: 'ng' }
    ),
  ]);

  const people = [];
  const seenLinkedin = new Set();

  for (const r of liPeopleRes) {
    if (!r.link?.includes('linkedin.com/in/') || seenLinkedin.has(r.link)) continue;
    seenLinkedin.add(r.link);
    const parts = (r.title || '').split(/\s*[-–|]\s*/);
    const name = (parts[0] || '').replace(/\|.*$/, '').trim();
    const roleTitle = (parts[1] || '').replace(/LinkedIn/i, '').trim();
    if (!name || name.length < 2) continue;
    people.push({
      name: name.slice(0, 60),
      role: roleTitle.slice(0, 90) || 'Decision Maker',
      linkedin: r.link,
      x: null,
      instagram: null,
      snippet: (r.snippet || '').slice(0, 180),
    });
  }

  // Brand socials & public website
  const brandSocials = {
    website: null,
    instagram: rawCompany.startsWith('@') ? `https://instagram.com/${cleanCompany}` : null,
    x: null,
    linkedin_company: null,
  };

  for (const r of igRes) {
    if (
      !brandSocials.instagram &&
      /instagram\.com\/[a-zA-Z0-9._]+\/?$/i.test(r.link || '') &&
      !/instagram\.com\/(p|reel|explore)/i.test(r.link || '')
    ) {
      brandSocials.instagram = r.link;
    }
  }

  for (const r of xRes) {
    if (!brandSocials.x && /(x|twitter)\.com\/[a-zA-Z0-9_]+\/?$/i.test(r.link || '')) {
      brandSocials.x = r.link;
    }
  }

  const emails = new Set();
  const pressMentions = [];

  for (const r of [...webRes, ...liPeopleRes, ...xRes, ...igRes]) {
    const blob = `${r.title || ''} ${r.snippet || ''}`;
    for (const e of extractEmails(blob)) emails.add(e);
  }

  for (const r of webRes) {
    const link = r.link || '';
    if (!brandSocials.linkedin_company && link.includes('linkedin.com/company/')) {
      brandSocials.linkedin_company = link;
    }
    if (
      !brandSocials.website &&
      !/linkedin\.com|instagram\.com|x\.com|twitter\.com|facebook\.com|youtube\.com|tiktok\.com|wikipedia\.org/i.test(link)
    ) {
      brandSocials.website = link;
    }
    if (pressMentions.length < 4 && r.snippet) {
      pressMentions.push({ title: r.title, link, snippet: r.snippet });
    }
  }

  // Stage 2: Cross-link the top 2 discovered founders to their personal X, IG & email
  const topPeople = people.slice(0, 2);
  if (topPeople.length > 0) {
    await Promise.allSettled(
      topPeople.map(async (person) => {
        const [socialHits, emailHits] = await Promise.all([
          serperSearch(
            `(site:x.com OR site:instagram.com) "${person.name}" ("${cleanCompany}" OR "Nigeria" OR "Lagos" OR "founder" OR "CEO" OR "CTO")`,
            { tbs: null, num: 5, gl: null }
          ),
          serperSearch(`"${person.name}" "${cleanCompany}" ("@" OR "email" OR "contact")`, {
            tbs: null,
            num: 3,
            gl: null,
          }),
        ]);

        for (const hit of socialHits) {
          if (!person.x && /(x|twitter)\.com\/[a-zA-Z0-9_]+\/?$/i.test(hit.link || '')) {
            person.x = hit.link;
          }
          if (
            !person.instagram &&
            /instagram\.com\/[a-zA-Z0-9._]+\/?$/i.test(hit.link || '') &&
            !/instagram\.com\/(p|reel|explore)/i.test(hit.link || '')
          ) {
            person.instagram = hit.link;
          }
        }
        for (const hit of emailHits) {
          for (const e of extractEmails(`${hit.title || ''} ${hit.snippet || ''}`)) {
            emails.add(e);
          }
        }
      })
    );
  }

  const primaryPerson = people[0] || null;
  const trackInfo = detectTrack(`${role} ${extraClean}`) || { track: 'FULLSTACK', label: role || 'tech/design' };
  const outreach = buildOutreachCopy({
    company_name: cleanCompany,
    title: role || `${cleanCompany} opening`,
    track_label: trackInfo.label,
    source_channel: platform,
    pay_band: extractPayBand(`${role} ${extraClean}`),
    decision_maker_name: primaryPerson?.name || null,
  });

  return {
    company: cleanCompany,
    role: role || `${trackInfo.label} Role`,
    platform,
    matched_track: trackInfo.track,
    people: people.slice(0, 5),
    brand_socials: brandSocials,
    emails: Array.from(emails).slice(0, 6),
    press_mentions: pressMentions,
    ...outreach,
    source_url: extraClean.startsWith('http')
      ? extraClean
      : brandSocials.instagram || brandSocials.website || brandSocials.x || `https://google.com/search?q=${encodeURIComponent(cleanCompany)}`,
  };
}