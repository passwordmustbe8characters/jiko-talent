import express from 'express';
import vennRoutes, { vennAdminRouter } from './routes/venn.mjs';
import 'dotenv/config';
import crypto from 'crypto'; // Native Node module to generate unique Group IDs
import { eq } from 'drizzle-orm';
import * as schema from './db/schema.js';
import { db } from './db/index.js';
import adminRoutes from './src/lead-pipeline/admin/routes.mjs';
import { students } from './db/schema.js';
import { pool } from './src/lead-pipeline/db.mjs';
import clientLeadsRoutes from './routes/clientLeads.mjs';
import { saveStudentTags } from './src/lead-pipeline/studentTags.mjs';

const app = express();
const PORT = process.env.PORT || 3000;
const jikoStudents = schema.jikoStudents || schema.students;

const allowedOrigins = new Set(
  [
    'http://localhost:5173',
    'https://usevenn.xyz',
    'https://www.usevenn.xyz',
    'https://usevenn.vercel.app',
    'https://jiko-talent.vercel.app',
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
    ...(process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
      : []),
  ]
    .filter(Boolean)
    .map((url) => url.replace(/\/$/, ''))
);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const cleanOrigin = origin ? origin.replace(/\/$/, '') : '';

  if (!origin || allowedOrigins.has(cleanOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-admin-secret');
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  next();
});

app.use(express.json());
app.use('/api/admin/client-leads', clientLeadsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/venn', vennAdminRouter);
app.use('/api/venn', vennRoutes);

app.post('/api/apply', async (req, res) => {
  try {
    const {
      matricNumber,
      honestyConfirmed,
      name,
      fullName,
      email,
      whatsappNumber,
      institution,
      courseOfStudy,
      whatsapp,
      projectTitle,
      roleInProject,
      isGroupProject,
      groupId,
      githubLink,
      targetRole,
      willingToRelocate,
      driveLink,
      skills,
      careerStage,
      nyscStatus,
      track,
      city,
      salaryExpectation,
    } = req.body || {};

    const cleanName = (name || fullName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanWhatsapp = (whatsappNumber || whatsapp || '').trim();
    const cleanRole = (roleInProject || '').trim();

    if (!cleanName || !cleanEmail || !cleanWhatsapp || !cleanRole) {
      return res.status(400).json({
        error: 'Name, email, WhatsApp number, and project role are required.',
      });
    }

    const isTeam = String(isGroupProject || 'No').toLowerCase() === 'yes';
    const generatedGroupId = isTeam
      ? (groupId && String(groupId).trim()) || `grp_${crypto.randomBytes(4).toString('hex')}`
      : null;

    const formattedSkills = Array.isArray(skills)
      ? skills.join(', ')
      : (skills || '').trim() || null;

    await db.insert(students).values({
      matricNumber: matricNumber ? String(matricNumber).trim() : null,
      honestyConfirmed: Boolean(honestyConfirmed),
      name: cleanName,
      email: cleanEmail,
      whatsappNumber: cleanWhatsapp,
      institution: institution ? String(institution).trim() : null,
      courseOfStudy: courseOfStudy ? String(courseOfStudy).trim() : null,
      projectTitle: projectTitle ? String(projectTitle).trim() : null,
      roleInProject: cleanRole,
      isGroupProject: isTeam ? 'Yes' : 'No',
      groupId: generatedGroupId,
      githubLink: githubLink ? String(githubLink).trim() : null,
      driveLink: driveLink ? String(driveLink).trim() : null,
      skills: formattedSkills,
      careerStage: (careerStage || 'fresh_grad').trim(),
      referralSource: String(req.body?.referralSource || '').trim() || 'Direct',
      targetRole: String(targetRole || '').trim(),
      willingToRelocate: String(willingToRelocate || '').trim(),
      nyscStatus: careerStage === 'Final-Year Student' ? 'No' : String(nyscStatus || '').trim(),
      track: track ? String(track).trim() : null,
      city: city ? String(city).trim() : null,
      salaryExpectation: salaryExpectation ? String(salaryExpectation).trim() : null,
    });

    return res.status(201).json({
      success: true,
      generatedGroupId,
    });
  } catch (err) {
    const pgErr = err?.cause || err;
    console.error('Error saving Venn talent application:', pgErr);
    if (pgErr?.code === '23505') {
      return res.status(409).json({
        error: 'This email is already registered in the Venn talent pool.',
      });
    }
    return res.status(500).json({
      error: pgErr.detail || pgErr.message || 'Could not save your profile. Please try again.',
    });
  }
});

// 1. Request a 30-minute Magic Edit Link via Brevo
app.post('/api/apply/request-edit', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Please enter the email you applied with.' });
    }

    const found = await pool.query(
      'SELECT id, name, email FROM jiko_students WHERE LOWER(email) = $1 LIMIT 1',
      [cleanEmail]
    );

    // Always return success even if email isn't found (prevents account enumeration)
    if (found.rows.length === 0) {
      return res.json({
        success: true,
        message: 'If that email is in our talent pool, we just sent an edit link.',
      });
    }

    const student = found.rows[0];
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await pool.query(
      'UPDATE jiko_students SET edit_token = $1, edit_token_expires = $2 WHERE id = $3',
      [token, expiresAt, student.id]
    );

    const baseUrl = (process.env.FRONTEND_URL || 'https://usevenn.xyz').replace(/\/$/, '');
    const editUrl = `${baseUrl}/apply?edit=${token}`;

    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': process.env.BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'Venn Support', email: 'support@usevenn.xyz' },
        to: [{ email: student.email, name: student.name || 'Builder' }],
        subject: 'Your Venn profile edit link (valid for 30 mins)',
        htmlContent: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0F1115;">
            <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #2563EB; margin-bottom: 8px;">Venn</p>
            <h2 style="margin: 0 0 12px; font-size: 20px;">Update your builder profile</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #4B5563;">
              Hi ${student.name || 'there'}, click the button below to edit your Venn talent pool profile. This one-time link expires in 30 minutes.
            </p>
            <p style="margin: 24px 0;">
              <a href="${editUrl}" style="display: inline-block; background: #0F1115; color: #FFFFFF; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-size: 14px; font-weight: 600;">
                Edit My Profile &rarr;
              </a>
            </p>
            <p style="font-size: 12px; color: #6B7280; line-height: 1.5;">
              If you didn&apos;t request this, you can safely ignore this email.
            </p>
          </div>
        `,
      }),
    });

    if (!brevoRes.ok) {
      const errText = await brevoRes.text();
      console.error('Brevo email error:', errText);
      return res.status(502).json({ error: 'Could not send email right now. Try again shortly.' });
    }

    return res.json({
      success: true,
      message: 'If that email is in our talent pool, we just sent an edit link.',
    });
  } catch (err) {
    console.error('Error requesting magic edit link:', err);
    return res.status(500).json({ error: 'Could not process edit request.' });
  }
});

// 2. Load existing profile using the Magic Edit token
app.get('/api/apply/edit/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const found = await pool.query(
      'SELECT id FROM jiko_students WHERE edit_token = $1 AND edit_token_expires > NOW() LIMIT 1',
      [token]
    );

    if (found.rows.length === 0) {
      return res.status(404).json({
        error: 'This edit link is invalid or has expired. Request a fresh link.',
      });
    }

    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, found.rows[0].id));

    return res.json({ student });
  } catch (err) {
    console.error('Error fetching profile for edit:', err);
    return res.status(500).json({ error: 'Could not load your profile.' });
  }
});

// 3. Save updated profile and invalidate the one-time token
app.patch('/api/apply/edit/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const found = await pool.query(
      'SELECT id FROM jiko_students WHERE edit_token = $1 AND edit_token_expires > NOW() LIMIT 1',
      [token]
    );

    if (found.rows.length === 0) {
      return res.status(404).json({
        error: 'This edit link has expired. Request a fresh link to save changes.',
      });
    }

    const studentId = found.rows[0].id;
    const {
      matricNumber,
      name,
      fullName,
      whatsappNumber,
      whatsapp,
      institution,
      courseOfStudy,
      projectTitle,
      roleInProject,
      isGroupProject,
      githubLink,
      targetRole,
      willingToRelocate,
      driveLink,
      skills,
      careerStage,
      nyscStatus,
      track,
      city,
      salaryExpectation,
    } = req.body || {};

    const formattedSkills = Array.isArray(skills)
      ? skills.join(', ')
      : (skills || '').trim() || null;

    await db
      .update(students)
      .set({
        matricNumber: matricNumber ? String(matricNumber).trim() : null,
        name: (name || fullName || '').trim(),
        whatsappNumber: (whatsappNumber || whatsapp || '').trim(),
        institution: institution ? String(institution).trim() : null,
        courseOfStudy: courseOfStudy ? String(courseOfStudy).trim() : null,
        projectTitle: projectTitle ? String(projectTitle).trim() : null,
        roleInProject: (roleInProject || '').trim(),
        isGroupProject: String(isGroupProject || 'No').toLowerCase() === 'yes' ? 'Yes' : 'No',
        githubLink: githubLink ? String(githubLink).trim() : null,
        driveLink: driveLink ? String(driveLink).trim() : null,
        skills: formattedSkills,
        careerStage: (careerStage || 'fresh_grad').trim(),
        targetRole: String(targetRole || '').trim(),
        willingToRelocate: String(willingToRelocate || '').trim(),
        nyscStatus: careerStage === 'Final-Year Student' ? 'No' : String(nyscStatus || '').trim(),
        track: track ? String(track).trim() : null,
        city: city ? String(city).trim() : null,
        salaryExpectation: salaryExpectation ? String(salaryExpectation).trim() : null,
      })
      .where(eq(students.id, studentId));

    // Invalidate token so it's single-use
    await pool.query(
      'UPDATE jiko_students SET edit_token = NULL, edit_token_expires = NULL WHERE id = $1',
      [studentId]
    );

    return res.json({ success: true });
  } catch (err) {
    console.error('Error updating Venn talent application:', err);
    return res.status(500).json({ error: 'Could not update your profile. Please try again.' });
  }
});

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'venn-api' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Venn Backend running on http://localhost:${PORT}`);
  });
}

export default app;