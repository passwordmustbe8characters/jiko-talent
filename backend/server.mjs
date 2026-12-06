import express from 'express';
import vennRoutes, { vennAdminRouter } from './routes/venn.mjs';
import cors from 'cors';
import 'dotenv/config';
import crypto from 'crypto'; // Native Node module to generate unique Group IDs
import { eq } from 'drizzle-orm'; 
import * as schema from './db/schema.js';
import { db } from './db/index.js';
import adminRoutes from './src/lead-pipeline/admin/routes.mjs';
import { students } from './db/schema.js';
import { pool } from './src/lead-pipeline/db.mjs';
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

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (Postman/curl) or whitelisted origins
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.options('*', cors(corsOptions));

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin.replace(/\/$/, ''))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-secret'],
    credentials: true,
  })
);


app.use(express.json());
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

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'venn-api' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Venn Backend running on http://localhost:${PORT}`);
  });
}

export default app;