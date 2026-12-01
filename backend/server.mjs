import express from 'express';
import vennRoutes from './routes/venn.mjs';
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
    'https://usevenn.vercel.app',
    'https://jiko-talent.vercel.app',
    'http://localhost:5173',
    'http://localhost:5174',
    process.env.FRONTEND_URL,
  ]
    .filter(Boolean)
    .map((url) => url.replace(/\/$/, ''))
);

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

app.use(cors({
  origin: [
    /^http:\/\/localhost:\d+$/,
    /^http:\/\/127\.0\.0\.1:\d+$/,
    'https://jiko-talent.vercel.app',
    process.env.FRONTEND_URL,
  ].filter(Boolean),
}));
app.use(express.json());
app.use('/api/admin', adminRoutes);
app.use('/api/venn', vennRoutes);

app.post('/api/apply', async (req, res) => {
  try {
    const {
      name,
      email,
      whatsappNumber,
      city,
      careerStage,
      nyscStatus,
      track,
      salaryExpectation,
      roleInProject,
      isGroupProject,
      projectTitle,
      githubLink,
      driveLink,
      skills,
      shareConsent,
      honestyConfirmed,
      teamGroupId,
    } = req.body;

    if (!name?.trim() || !email?.trim() || !whatsappNumber?.trim() || !track || !skills?.trim()) {
      return res.status(400).json({ error: 'Please complete all required profile fields.' });
    }

    if (!honestyConfirmed) {
      return res
        .status(400)
        .json({ error: 'Please confirm your work ownership declaration before submitting.' });
    }

    // Preserve team linking: reuse ?groupId= if joining a team, or generate one for new group projects
    let finalGroupId = teamGroupId || null;
    let generatedGroupId = null;
    let inheritedProject = {};

    if (teamGroupId) {
      const [lead] = await db
        .select()
        .from(jikoStudents)
        .where(eq(jikoStudents.teamGroupId, teamGroupId))
        .limit(1);

      if (lead) {
        inheritedProject = {
          projectTitle: lead.projectTitle,
          githubLink: lead.githubLink,
          driveLink: lead.driveLink,
          isGroupProject: 'Yes',
        };
      }
    } else if (isGroupProject === 'Yes') {
      generatedGroupId = `venn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      finalGroupId = generatedGroupId;
    }

    await db.insert(jikoStudents).values({
      matricNumber: null,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      whatsappNumber: whatsappNumber.trim(),
      city: city?.trim() || 'Nigeria',
      careerStage: careerStage || 'Early-Career Builder',
      nyscStatus: nyscStatus || 'Not Specified',
      track,
      salaryExpectation: salaryExpectation || 'Open',
      roleInProject: roleInProject?.trim() || track,
      isGroupProject: inheritedProject.isGroupProject || isGroupProject || 'No',
      projectTitle: inheritedProject.projectTitle || projectTitle?.trim() || 'Shipped Portfolio Work',
      githubLink: inheritedProject.githubLink || githubLink?.trim() || '',
      driveLink: inheritedProject.driveLink || driveLink?.trim() || '',
      skills: skills.trim(),
      shareConsent: shareConsent || 'Yes',
      honestyConfirmed: true,
      teamGroupId: finalGroupId,
    });

    console.log(`[NEW VENN TALENT] ${name.trim()} — ${track} (${city || 'NG'})`);
    return res.status(201).json({
      success: true,
      generatedGroupId,
    });
  } catch (err) {
  console.error('Error saving Venn talent application:', err);
  return res.status(500).json({
    error: err.detail || err.message || 'Could not save your profile. Please try again.',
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