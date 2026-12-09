import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Users,
  SkipForward,
  AlertCircle,
  Mail,
  Pencil,
  X,
  Loader2,
} from 'lucide-react';
import { VennLogo } from '../components/VennMark';
import ThemeSwitch from '../components/ThemeSwitch';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const EASE_LUCID = [0.22, 1, 0.36, 1];

const STORAGE_KEYS = {
  step: 'venn_apply_step',
  data: 'venn_apply_data',
  review: 'venn_apply_review',
};

const DOMAIN_SKILL_GROUPS = {
  engineering: {
    Frontend: ['JavaScript', 'TypeScript', 'React', 'Next.js', 'Vue', 'HTML/CSS', 'Tailwind CSS'],
    Backend: [
      'Node.js',
      'Express',
      'Python',
      'Django',
      'FastAPI',
      'PHP',
      'Laravel',
      'Go',
      'Java',
      'C#/.NET',
      'REST APIs',
    ],
    Databases: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Firebase', 'Supabase'],
    Mobile: ['Flutter', 'React Native', 'Kotlin', 'Swift'],
    'Cloud & DevOps': ['Docker', 'AWS', 'Linux', 'Git/GitHub', 'CI/CD'],
  },
  design: {
    'UI/UX & Product': [
      'UI/UX Design',
      'Figma',
      'Design Systems',
      'Prototyping',
      'Wireframing',
      'Framer',
      'UX Writing',
    ],
    'Brand & Graphic': [
      'Brand Identity',
      'Graphic Design',
      'Adobe Illustrator',
      'Adobe Photoshop',
      'Packaging Design',
      'Typography',
      'Motion Design',
    ],
  },
  data_bi: {
    'Analytics & BI': [
      'SQL',
      'Microsoft Excel',
      'Google Sheets',
      'Power BI',
      'Tableau',
      'Looker Studio',
      'Data Cleaning',
    ],
    'Data Science & Code': [
      'Python',
      'Pandas',
      'NumPy',
      'R',
      'BigQuery',
      'ETL Pipelines',
      'Machine Learning',
    ],
  },
  ai_ops: {
    'AI Models & Agents': [
      'OpenAI API',
      'Claude API',
      'Prompt Engineering',
      'RAG & Vector DBs',
      'AI Agents',
      'Voice / WhatsApp Bots',
      'Eval & Guardrails',
    ],
    'Automation & Stack': [
      'n8n',
      'Make',
      'Zapier',
      'Python',
      'Node.js',
      'REST APIs / Webhooks',
      'Supabase / Airtable',
    ],
  },
  growth: {
    'Content & Organic': [
      'Content Strategy',
      'Copywriting',
      'SEO',
      'Social Media Growth',
      'Short-Form Video',
      'Email / Substack',
      'Community Management',
    ],
    'Acquisition & Analytics': [
      'Meta Ads',
      'Google Ads',
      'Google Analytics (GA4)',
      'Conversion Rate (CRO)',
      'Outbound / Partnerships',
      'Product Launches',
    ],
  },
  content_video: {
    'Creation & Formats': [
      'Short-Form Video (TikTok/Reels)',
      'On-Camera Presenting',
      'Scriptwriting & Hooks',
      'UGC Content',
      'Commentary & Storytelling',
      'YouTube / Long-Form',
      'Social Media Management',
    ],
    'Editing & AI Tools': [
      'CapCut',
      'Adobe Premiere Pro',
      'After Effects',
      'DaVinci Resolve',
      'Canva',
      'AI Video & Voice Tools',
      'Audio & Lighting',
    ],
  },
  qa_support: {
    'Testing & QA': [
      'Manual QA Testing',
      'Test Case Writing',
      'Bug Triage & Reporting',
      'Playwright',
      'Cypress',
      'Selenium',
      'Regression Testing',
    ],
    'API & Support Ops': [
      'Postman / API Testing',
      'Browser DevTools',
      'SQL Logs',
      'Jira / Linear / Notion',
      'Technical Documentation',
      'Customer Onboarding',
    ],
  },
  other: {
    'Product & Operations': [
      'Product Management',
      'Project Management',
      'Business Analysis',
      'Operations & CRM',
      'Notion / Linear / Jira',
      'Technical Writing',
    ],
    'Tech, Cloud & Media': [
      'Flutter / Mobile',
      'Cybersecurity',
      'Cloud / DevOps',
      'Video Editing',
      '3D / Motion',
      'No-Code / Webflow',
    ],
  },
};

const QUICK_CITIES = ['Lagos', 'Abuja', 'Enugu', 'Port Harcourt', 'Ibadan', 'Remote (Nigeria)'];

const RELOCATION_OPTIONS = [
  {
    value: 'Yes',
    label: 'Yes — open to relocating',
    hint: 'Willing to move to another city for the right opportunity',
  },
  {
    value: 'With Support',
    label: 'Yes — with relocation support',
    hint: 'Open to moving if housing or a relocation stipend is provided',
  },
  {
    value: 'No — Remote / Current City Only',
    label: 'No — remote or current city only',
    hint: 'Prefer working remotely or within my current location',
  },
];

const TRACK_OPTIONS = [
  { value: 'frontend', label: 'Frontend Engineering', hint: 'React, Next.js, Vue, Tailwind' },
  { value: 'backend', label: 'Backend Engineering', hint: 'Node, Python, PHP, Go, APIs' },
  { value: 'fullstack', label: 'Full-Stack Engineering', hint: 'End-to-end web products' },
  { value: 'ui_ux', label: 'UI/UX Product Design', hint: 'Figma, product systems, prototypes' },
  { value: 'brand_design', label: 'Brand & Graphic Design', hint: 'Identity, packaging, Illustrator' },
  { value: 'data_bi', label: 'Data & BI', hint: 'SQL, Power BI, Tableau, Python' },
  { value: 'ai_ops', label: 'AI Ops & Automation', hint: 'n8n, Make, LLM APIs, AI agents' },
  { value: 'growth', label: 'Growth & Content', hint: 'SEO, content, ads, community' },
  { value: 'content_video', label: 'Content & Video Creation', hint: 'TikTok/Reels, on-camera, CapCut, AI video' },
  { value: 'qa_support', label: 'QA & Tech Support', hint: 'Manual/automated QA, Postman, docs' },
];

const TRACK_META = {
  frontend: {
    domain: 'engineering',
    targetRolePlaceholder: 'e.g. Junior Frontend Developer, React / Next.js Intern',
    paySubtitle: 'Typical early-career Frontend pay in Nigeria runs ₦150k–₦550k/mo depending on stack depth.',
    payBands: [
      { value: '₦150k–₦250k/mo', label: '₦150k–₦250k / month', hint: 'Entry-level / junior frontend' },
      { value: '₦250k–₦380k/mo', label: '₦250k–₦380k / month', hint: 'Strong React / Next.js execution' },
      { value: '₦380k–₦550k/mo', label: '₦380k–₦550k / month', hint: 'Production TypeScript & UI systems' },
      { value: '₦550k+/mo', label: '₦550k+ / month', hint: 'High-ownership product frontend' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest shipped web build?',
    rolePlaceholder: 'e.g. Frontend Developer, React / Next.js Engineer',
    teamQuestion: 'Did you build this web app with teammates?',
    titleLabel: 'Shipped Web App',
    titleQuestion: 'What is the name of your strongest shipped web app or UI build?',
    projectPlaceholder: 'e.g. CampusGate Student Portal',
    linkLabel: 'GitHub / Live Repo',
    linkQuestion: 'Paste your GitHub repo or live frontend deployment link.',
    linkPlaceholder: 'https://github.com/username/project',
    driveLabel: 'Live Demo / Walkthrough',
    driveQuestion: 'Got a live Vercel/Netlify URL or walkthrough video? (Optional)',
    driveSubtitle: 'Drop a deployed site link or Loom walkthrough if your primary link is a repo.',
  },
  backend: {
    domain: 'engineering',
    targetRolePlaceholder: 'e.g. Junior Backend Engineer, Node.js / Python API Developer',
    paySubtitle: 'Typical early-career Backend pay in Nigeria runs ₦150k–₦600k/mo based on API & DB ownership.',
    payBands: [
      { value: '₦150k–₦250k/mo', label: '₦150k–₦250k / month', hint: 'Entry-level / junior backend' },
      { value: '₦250k–₦400k/mo', label: '₦250k–₦400k / month', hint: 'REST APIs, auth & SQL databases' },
      { value: '₦400k–₦600k/mo', label: '₦400k–₦600k / month', hint: 'Payments, queues, Redis & cloud deploy' },
      { value: '₦600k+/mo', label: '₦600k+ / month', hint: 'High-throughput systems & architecture' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest shipped backend system?',
    rolePlaceholder: 'e.g. Backend API Engineer, Node.js / Python Developer',
    teamQuestion: 'Did you build this backend system with teammates?',
    titleLabel: 'Shipped API / Service',
    titleQuestion: 'What is the name of your strongest shipped backend API or service?',
    projectPlaceholder: 'e.g. Paystack Webhook & Ledger Service',
    linkLabel: 'GitHub / API Repo',
    linkQuestion: 'Paste your GitHub repo or live API documentation link.',
    linkPlaceholder: 'https://github.com/username/api-service',
    driveLabel: 'Live Endpoint / Architecture Doc',
    driveQuestion: 'Got a live endpoint URL, Swagger docs, or system diagram? (Optional)',
    driveSubtitle: 'Drop your live API base URL, Postman docs, or architecture diagram here.',
  },
  fullstack: {
    domain: 'engineering',
    targetRolePlaceholder: 'e.g. Junior Full-Stack Engineer, Product Software Developer',
    paySubtitle: 'Typical early-career Full-Stack pay in Nigeria runs ₦180k–₦600k/mo for end-to-end builders.',
    payBands: [
      { value: '₦180k–₦280k/mo', label: '₦180k–₦280k / month', hint: 'Entry-level full-stack builder' },
      { value: '₦280k–₦420k/mo', label: '₦280k–₦420k / month', hint: 'Ships frontend + backend + DB solo' },
      { value: '₦420k–₦600k/mo', label: '₦420k–₦600k / month', hint: 'Production apps with auth & payments' },
      { value: '₦600k+/mo', label: '₦600k+ / month', hint: 'Lead-caliber product engineer' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest shipped product?',
    rolePlaceholder: 'e.g. Full-Stack Developer, Lead Product Builder',
    teamQuestion: 'Did you build this product with teammates?',
    titleLabel: 'Shipped Product',
    titleQuestion: 'What is the name of your strongest shipped full-stack product?',
    projectPlaceholder: 'e.g. CampusGate Auth & Billing Platform',
    linkLabel: 'GitHub / Live Repo',
    linkQuestion: 'Paste your GitHub repo or live product link.',
    linkPlaceholder: 'https://github.com/username/project',
    driveLabel: 'Live Product URL',
    driveQuestion: 'Got a live deployed URL or demo walkthrough? (Optional)',
    driveSubtitle: 'If you pasted a GitHub repo above, drop the live production URL here.',
  },
  ui_ux: {
    domain: 'design',
    targetRolePlaceholder: 'e.g. Junior Product Designer, UI/UX Designer',
    paySubtitle: 'Typical junior UI/UX Product Designer pay in Nigeria runs ₦120k–₦450k/mo across startups & fintechs.',
    payBands: [
      { value: '₦120k–₦200k/mo', label: '₦120k–₦200k / month', hint: 'Entry-level UI/UX designer' },
      { value: '₦200k–₦320k/mo', label: '₦200k–₦320k / month', hint: 'Startup product & mobile UI flows' },
      { value: '₦320k–₦450k/mo', label: '₦320k–₦450k / month', hint: 'Design systems, research & prototypes' },
      { value: '₦450k+/mo', label: '₦450k+ / month', hint: 'Fintech / SaaS end-to-end product design' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest product case study?',
    rolePlaceholder: 'e.g. Product UI/UX Designer, Interaction Designer',
    teamQuestion: 'Did you design this product with a team?',
    titleLabel: 'Product Case Study',
    titleQuestion: 'What is the name of your strongest UI/UX product case study?',
    projectPlaceholder: 'e.g. Mobile Banking Redesign & Design System',
    linkLabel: 'Figma / Portfolio Link',
    linkQuestion: 'Paste your strongest Figma file, Behance case study, or portfolio link.',
    linkPlaceholder: 'https://figma.com/file/... or behance.net/your-work',
    driveLabel: 'Interactive Prototype / Live Site',
    driveQuestion: 'Got a clickable Figma prototype or live shipped site? (Optional)',
    driveSubtitle: 'Drop a prototype link or live Framer/web build so founders can click through.',
  },
  brand_design: {
    domain: 'design',
    targetRolePlaceholder: 'e.g. Brand Identity Designer, Visual & Graphic Designer',
    paySubtitle: 'Typical early-career Brand & Graphic Designer pay in Nigeria runs ₦80k–₦300k/mo.',
    payBands: [
      { value: '₦80k–₦130k/mo', label: '₦80k–₦130k / month', hint: 'Entry-level social & graphic design' },
      { value: '₦130k–₦200k/mo', label: '₦130k–₦200k / month', hint: 'Brand identity, print & campaign assets' },
      { value: '₦200k–₦300k/mo', label: '₦200k–₦300k / month', hint: 'Packaging, brand systems & motion' },
      { value: '₦300k+/mo', label: '₦300k+ / month', hint: 'Senior-caliber brand & visual lead' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest brand or design project?',
    rolePlaceholder: 'e.g. Lead Brand Designer, Packaging & Visual Designer',
    teamQuestion: 'Did you create this brand project with a team?',
    titleLabel: 'Brand / Design Project',
    titleQuestion: 'What is the name of your strongest brand identity or design project?',
    projectPlaceholder: 'e.g. Green Pureblend Brand Identity & Packaging',
    linkLabel: 'Behance / Portfolio Link',
    linkQuestion: 'Paste your strongest Behance, portfolio, or Google Drive showcase link.',
    linkPlaceholder: 'https://behance.net/your-work or drive.google.com/...',
    driveLabel: 'Brand Guidelines / Mockups',
    driveQuestion: 'Got extra mockups, brand guidelines, or campaign flyers? (Optional)',
    driveSubtitle: 'Drop a Google Drive folder with high-res brand assets or social designs.',
  },
  data_bi: {
    domain: 'data_bi',
    targetRolePlaceholder: 'e.g. Junior Data Analyst, BI & Reporting Analyst',
    paySubtitle: 'Typical junior Data & BI Analyst pay in Nigeria runs ₦150k–₦550k/mo.',
    payBands: [
      { value: '₦150k–₦250k/mo', label: '₦150k–₦250k / month', hint: 'Entry-level Excel, SQL & reporting' },
      { value: '₦250k–₦380k/mo', label: '₦250k–₦380k / month', hint: 'Power BI / Tableau dashboards & SQL' },
      { value: '₦380k–₦550k/mo', label: '₦380k–₦550k / month', hint: 'Python analytics, ETL & product metrics' },
      { value: '₦550k+/mo', label: '₦550k+ / month', hint: 'Fintech / commercial BI & data modeling' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest data or BI project?',
    rolePlaceholder: 'e.g. Data Analyst, BI Dashboard Developer',
    teamQuestion: 'Did you build this data analysis with teammates?',
    titleLabel: 'Dashboard / Analysis',
    titleQuestion: 'What is the name of your strongest BI dashboard or data analysis?',
    projectPlaceholder: 'e.g. Nigerian Fintech Churn & Cohort Dashboard',
    linkLabel: 'Dashboard / Notebook Link',
    linkQuestion: 'Paste your Power BI, Tableau Public, Google Colab, or SQL repo link.',
    linkPlaceholder: 'https://public.tableau.com/... or colab.research.google.com/...',
    driveLabel: 'Report / Walkthrough Link',
    driveQuestion: 'Got a Notion executive summary, Google Sheet, or Loom walkthrough? (Optional)',
    driveSubtitle: 'Drop a write-up explaining the business insights you uncovered.',
  },
  ai_ops: {
    domain: 'ai_ops',
    targetRolePlaceholder: 'e.g. AI Automation Specialist, Applied AI / Agent Builder',
    paySubtitle: 'Typical early-career AI Ops & Automation builder pay in Nigeria runs ₦150k–₦600k/mo.',
    payBands: [
      { value: '₦150k–₦250k/mo', label: '₦150k–₦250k / month', hint: 'No-code automations & prompt workflows' },
      { value: '₦250k–₦400k/mo', label: '₦250k–₦400k / month', hint: 'n8n / Make pipelines & LLM API integrations' },
      { value: '₦400k–₦600k/mo', label: '₦400k–₦600k / month', hint: 'RAG agents, WhatsApp/voice bots & evals' },
      { value: '₦600k+/mo', label: '₦600k+ / month', hint: 'Production AI systems & custom agent stacks' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest AI workflow or automation?',
    rolePlaceholder: 'e.g. AI Automation Builder, Prompt & Agent Engineer',
    teamQuestion: 'Did you build this AI workflow with teammates?',
    titleLabel: 'AI Workflow / Agent',
    titleQuestion: 'What is the name of your strongest AI workflow or automation agent?',
    projectPlaceholder: 'e.g. WhatsApp Support & Invoice Automation Agent',
    linkLabel: 'Workflow / Demo Link',
    linkQuestion: 'Paste your live AI app, n8n/Make workflow, or Loom demo link.',
    linkPlaceholder: 'https://loom.com/share/... or your-agent-demo.vercel.app',
    driveLabel: 'Prompt Architecture / Repo',
    driveQuestion: 'Got a system-prompt doc, architecture diagram, or GitHub repo? (Optional)',
    driveSubtitle: 'Drop a Notion breakdown or repo showing how your workflow handles edge cases.',
  },
  growth: {
    domain: 'growth',
    targetRolePlaceholder: 'e.g. Growth Marketing Associate, SEO & Content Lead',
    paySubtitle: 'Typical early-career Growth & Content pay in Nigeria runs ₦80k–₦380k/mo based on channel ROI.',
    payBands: [
      { value: '₦80k–₦150k/mo', label: '₦80k–₦150k / month', hint: 'Entry-level social, content & community' },
      { value: '₦150k–₦250k/mo', label: '₦150k–₦250k / month', hint: 'SEO, email funnels & multi-channel growth' },
      { value: '₦250k–₦380k/mo', label: '₦250k–₦380k / month', hint: 'Paid ads (Meta/Google), CRO & launches' },
      { value: '₦380k+/mo', label: '₦380k+ / month', hint: 'Full-funnel acquisition & revenue growth' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest growth or content campaign?',
    rolePlaceholder: 'e.g. Growth Marketer, Content & SEO Strategist',
    teamQuestion: 'Did you run this campaign with a team?',
    titleLabel: 'Growth Campaign',
    titleQuestion: 'What is the name of your strongest growth, SEO, or content campaign?',
    projectPlaceholder: 'e.g. 0-to-10k Waitlist & Organic Content Engine',
    linkLabel: 'Campaign / Case Study Link',
    linkQuestion: 'Paste your campaign teardown, Notion case study, or live channel link.',
    linkPlaceholder: 'https://notion.so/your-case-study or drive.google.com/...',
    driveLabel: 'Analytics / Live Channel',
    driveQuestion: 'Got GA4/ads metrics screenshots, a Substack, or landing page? (Optional)',
    driveSubtitle: 'Drop proof of traffic, sign-ups, or conversion numbers you drove.',
  },
  content_video: {
    domain: 'content_video',
    targetRolePlaceholder: 'e.g. Short-Form Video Creator, On-Camera Host, AI Video Editor',
    paySubtitle: 'Typical early-career Content & Video Creator pay in Nigeria runs ₦100k–₦400k/mo.',
    payBands: [
      { value: '₦80k–₦150k/mo', label: '₦80k–₦150k / month', hint: 'Entry-level / NYSC creator or editor' },
      { value: '₦150k–₦250k/mo', label: '₦150k–₦250k / month', hint: 'Consistent short-form video & social editing' },
      { value: '₦250k–₦380k/mo', label: '₦250k–₦380k / month', hint: 'High-retention creator, host, or AI video editor' },
      { value: '₦380k+/mo', label: '₦380k+ / month', hint: 'Lead video producer / multi-channel creator' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest video or content piece?',
    rolePlaceholder: 'e.g. On-Camera Creator & Scriptwriter, Short-Form Video Editor',
    teamQuestion: 'Did you produce this content with a team?',
    titleLabel: 'Best Video / Series',
    titleQuestion: 'What is the title or theme of your strongest video, reel, or content series?',
    projectPlaceholder: 'e.g. 60-Second Nigerian Tech & Current Affairs Breakdowns',
    linkLabel: 'TikTok / IG / Video Link',
    linkQuestion: 'Paste a link to your best published video, TikTok/IG page, or Drive showreel.',
    linkPlaceholder: 'https://tiktok.com/@you or instagram.com/reel/... or drive.google.com/...',
    driveLabel: 'Extra Samples / Showreel',
    driveQuestion: 'Got a Google Drive folder with more videos or a second channel? (Optional)',
    driveSubtitle: 'Drop a Drive folder or second social link so hiring teams can see your range.',
  },
  qa_support: {
    domain: 'qa_support',
    targetRolePlaceholder: 'e.g. Junior QA Engineer, Technical Support Analyst',
    paySubtitle: 'Typical early-career QA & Technical Support pay in Nigeria runs ₦100k–₦420k/mo.',
    payBands: [
      { value: '₦100k–₦180k/mo', label: '₦100k–₦180k / month', hint: 'Technical support & manual QA triage' },
      { value: '₦180k–₦280k/mo', label: '₦180k–₦280k / month', hint: 'Structured test plans, Postman & bug logs' },
      { value: '₦280k–₦420k/mo', label: '₦280k–₦420k / month', hint: 'Automated QA (Playwright / Cypress / CI)' },
      { value: '₦420k+/mo', label: '₦420k+ / month', hint: 'Full-stack test automation & release QA' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest QA or support workflow?',
    rolePlaceholder: 'e.g. QA Engineer, Technical Support Specialist',
    teamQuestion: 'Did you execute this QA or support work with a team?',
    titleLabel: 'QA Suite / Support System',
    titleQuestion: 'What is the name of your strongest QA test suite, bug log, or support setup?',
    projectPlaceholder: 'e.g. Checkout E2E QA Suite & Bug Triage Log',
    linkLabel: 'Test Suite / Bug Log Link',
    linkQuestion: 'Paste your QA test plan, Notion bug report, or Playwright repo link.',
    linkPlaceholder: 'https://notion.so/qa-report or github.com/username/qa-tests',
    driveLabel: 'Postman / Repro Video',
    driveQuestion: 'Got a Postman collection, help-center docs, or Loom bug repro? (Optional)',
    driveSubtitle: 'Drop a Postman API collection or screen recording of a bug reproduction.',
  },
  other: {
    domain: 'other',
    targetRolePlaceholder: 'e.g. Flutter Mobile Dev, Associate Product Manager, DevOps, Video Editor',
    paySubtitle: 'Select the monthly pay range that best fits your desired role and experience level.',
    payBands: [
      { value: '₦100k–₦180k/mo', label: '₦100k–₦180k / month', hint: 'Entry-level / junior role' },
      { value: '₦180k–₦300k/mo', label: '₦180k–₦300k / month', hint: 'Solid shipped portfolio / early-career' },
      { value: '₦300k–₦450k/mo', label: '₦300k–₦450k / month', hint: 'High-impact specialist execution' },
      { value: '₦450k+/mo', label: '₦450k+ / month', hint: 'Advanced ownership / technical lead' },
      { value: 'Open / NYSC PPA', label: 'Open / NYSC PPA Allowance', hint: 'Flexible for NYSC or internship' },
    ],
    roleQuestion: 'What was your exact role on your strongest work sample?',
    rolePlaceholder: 'e.g. Flutter Developer, Associate Product Manager, Video Editor',
    teamQuestion: 'Did you complete this project with a team?',
    titleLabel: 'Strongest Project',
    titleQuestion: 'What is the name of your strongest shipped project or work sample?',
    projectPlaceholder: 'e.g. Mobile Delivery App / Product Launch PRD',
    linkLabel: 'Primary Proof Link',
    linkQuestion: 'Paste the link to your strongest portfolio, repo, doc, or live work.',
    linkPlaceholder: 'https://github.com/... or notion.so/... or drive.google.com/...',
    driveLabel: 'Supporting Link',
    driveQuestion: 'Got a second link, demo video, or supporting folder? (Optional)',
    driveSubtitle: 'Drop any extra proof that shows your results clearly.',
  },
};

const CAREER_STAGES = [
  { value: 'Final-Year Student', label: 'Final-Year Student', hint: 'Wrapping up degree / capstone' },
  { value: 'Fresh Graduate (0–1 yr)', label: 'Fresh Graduate (0–1 yr)', hint: 'Recently graduated or in NYSC' },
  { value: 'Early-Career (1–2 yrs)', label: 'Early-Career Builder (1–2 yrs)', hint: 'Shipped client or startup work' },
  { value: 'Bootcamp / Self-Taught', label: 'Bootcamp / Self-Taught', hint: 'HNG, AltSchool, Genesys, or self-taught' },
];

const EDUCATION_STAGES = new Set([
  'Final-Year Student',
  'Fresh Graduate (0–1 yr)',
  'Early-Career (1–2 yrs)',
]);

const NYSC_OPTIONS = [
  { value: 'Completed', label: 'NYSC Completed' },
  { value: 'Currently Serving', label: 'Currently Serving (Seeking PPA)' },
  { value: 'Awaiting Call-Up', label: 'Awaiting Call-Up' },
  { value: 'Exempted / Not Applicable', label: 'Exempted / Not Applicable' },
];

const REFERRAL_OPTIONS = [
  { value: 'WhatsApp Group', label: 'WhatsApp Group', hint: 'Tech, campus, or NYSC community' },
  { value: 'WhatsApp Status', label: 'WhatsApp Status', hint: 'Saw the flyer on someone’s status' },
  { value: 'Friend / Referral', label: 'Friend or Teammate', hint: 'Someone sent me the link directly' },
  { value: 'X / LinkedIn', label: 'X (Twitter) or LinkedIn', hint: 'Found Venn on social media' },
  { value: 'Campus Flyer / QR', label: 'Campus Flyer / QR Code', hint: 'Scanned a poster or digital flyer' },
  { value: 'Other', label: 'Other', hint: 'Search, Telegram, or somewhere else' },
];

const NIGERIAN_UNIVERSITIES = [
  'University of Nigeria, Nsukka (UNN)',
  'University of Lagos (UNILAG)',
  'Obafemi Awolowo University (OAU)',
  'University of Ibadan (UI)',
  'Federal University of Technology, Akure (FUTA)',
  'Federal University of Technology, Owerri (FUTO)',
  'Covenant University',
  'Babcock University',
  'Ahmadu Bello University (ABU)',
  'University of Ilorin (UNILORIN)',
  'University of Benin (UNIBEN)',
  'University of Port Harcourt (UNIPORT)',
  'Nnamdi Azikiwe University (UNIZIK)',
  'Lagos State University (LASU)',
  'Landmark University',
  'Pan-Atlantic University (PAU)',
  'Federal University of Agriculture, Abeokuta (FUNAAB)',
  'Rivers State University (RSU)',
  'Enugu State University of Science and Technology (ESUT)',
  'Abia State University (ABSU)',
];

const EMPTY_FORM = {
  name: '',
  email: '',
  whatsappNumber: '',
  city: '',
  willingToRelocate: '',
  referralSource: '',
  careerStage: '',
  nyscStatus: '',
  institution: '',
  courseOfStudy: '',
  track: '',
  targetRole: '',
  salaryExpectation: '',
  roleInProject: '',
  isGroupProject: '',
  projectTitle: '',
  githubLink: '',
  driveLink: '',
  skills: '',
  skillsPicked: [],
  skillsOther: '',
  shareConsent: 'Yes',
  honestyConfirmed: false,
};

const SCROLL_STEP_VARIANTS = {
  enter: (dir) => ({
    opacity: 0,
    y: dir > 0 ? 40 : -40,
    filter: 'blur(4px)',
  }),
  center: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
  },
  exit: (dir) => ({
    opacity: 0,
    y: dir > 0 ? -40 : 40,
    filter: 'blur(4px)',
  }),
};

const combineSkills = (picked, other) =>
  [...picked, ...other.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)].join(', ');

function parseSkillsForDomain(skillsStr, domain) {
  const rawList = String(skillsStr || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set(
    Object.values(DOMAIN_SKILL_GROUPS[domain] || DOMAIN_SKILL_GROUPS.other).flat()
  );
  const picked = [];
  const extras = [];
  for (const item of rawList) {
    if (allowed.has(item)) picked.push(item);
    else extras.push(item);
  }
  return {
    skillsPicked: picked,
    skillsOther: extras.join(', '),
    skills: rawList.join(', '),
  };
}

function trackLabelOf(value) {
  if (value === 'other') return 'Custom Role';
  return TRACK_OPTIONS.find((t) => t.value === value)?.label || value;
}

function getTrackMeta(track) {
  return TRACK_META[track] || TRACK_META.other;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const URL_REGEX = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/[^\s]*)?$/i;

function normalizeUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function validateQuestion(q, data) {
  const val = String(data[q.id] || '').trim();

  if (q.type === 'skills') {
    if (!data.skills.trim()) return 'Select at least one skill or tool you personally used.';
    return '';
  }

  if (q.type === 'track') {
    if (!String(data.targetRole || '').trim()) {
      return 'Tell us your desired role in the box inside the track list.';
    }
    return '';
  }

  if (!val) {
    return q.optional ? '' : `Please enter your ${q.label.toLowerCase()}.`;
  }

  if (q.type === 'email') {
    if (!EMAIL_REGEX.test(val)) {
      return 'Enter a valid email address with an @ domain (e.g. name@gmail.com or you@school.edu.ng).';
    }
  }

  if (q.type === 'url') {
    if (/\s/.test(val) || !URL_REGEX.test(val)) {
      return 'Add a valid link with a domain, e.g. github.com/you/repo or notion.so/your-work.';
    }
  }

  if (q.type === 'tel') {
    const digits = val.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      return 'Enter a valid WhatsApp number (e.g. +234 803 000 0000 or 08030000000).';
    }
  }

  return '';
}

function SkillPicker({ domain, picked, other, onChange, onEnter }) {
  const activeGroups = DOMAIN_SKILL_GROUPS[domain] || DOMAIN_SKILL_GROUPS.other;

  const toggle = (skill) =>
    onChange(
      picked.includes(skill) ? picked.filter((s) => s !== skill) : [...picked, skill],
      other
    );

  return (
    <div className="space-y-5">
      <div className="space-y-4">
        {Object.entries(activeGroups).map(([group, skills]) => (
          <div key={group}>
            <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted mb-2">
              {group}
            </p>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => {
                const active = picked.includes(skill);
                return (
                  <button
                    type="button"
                    key={skill}
                    onClick={() => toggle(skill)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-venn-cobalt bg-venn-cobalt-tint text-venn-cobalt'
                        : 'border-venn-border bg-venn-surface text-venn-muted hover:border-venn-ink/40 hover:text-venn-ink'
                    }`}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="pt-1">
        <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted mb-2">
          Anything else?
        </p>
        <input
          type="text"
          value={other}
          onChange={(e) => onChange(picked, e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
          placeholder="Add any extra tools or frameworks (separate with commas)"
          className="w-full text-sm sm:text-base bg-transparent border-b-2 border-venn-border py-2 focus:outline-none focus:border-venn-cobalt transition-colors text-venn-ink placeholder:text-venn-muted/50"
        />
      </div>
    </div>
  );
}

function SmoothVerticalExpand({ children }) {
  const innerRef = useRef(null);
  const [height, setHeight] = useState('auto');

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setHeight(entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={{ duration: 0.28, ease: EASE_LUCID }}
      className="overflow-hidden"
    >
      <div ref={innerRef}>{children}</div>
    </motion.div>
  );
}

function EditLinkModal({ open, initialEmail, onClose }) {
  const [email, setEmail] = useState(initialEmail || '');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const handleRequest = async (e) => {
    e.preventDefault();
    const clean = email.trim();
    if (!EMAIL_REGEX.test(clean)) {
      setStatus('error');
      setMessage('Enter the email address you originally applied with.');
      return;
    }

    setStatus('loading');
    setMessage('');

    try {
      const res = await fetch(`${API_BASE}/api/apply/request-edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus('sent');
        setMessage(
          data.message || 'If that email is in our talent pool, we just sent a 30-minute edit link.'
        );
      } else {
        setStatus('error');
        setMessage(data.error || 'Could not send edit link. Please try again.');
      }
    } catch {
      setStatus('error');
      setMessage('Network error. Please try again shortly.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_LUCID }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full rounded-2xl border border-venn-border bg-venn-surface p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-cobalt">
                  Magic Edit Link
                </p>
                <h2 className="text-lg font-semibold text-venn-ink">
                  Update your Venn profile
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-venn-muted hover:text-venn-ink hover:bg-venn-canvas transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {status === 'sent' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-venn-cobalt-tint/60 border border-venn-cobalt/20 flex items-start gap-3">
                  <Mail className="w-5 h-5 text-venn-cobalt shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-venn-ink">Check your inbox</p>
                    <p className="text-xs text-venn-muted leading-relaxed">{message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-venn-ink text-venn-canvas text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequest} className="space-y-4">
                <p className="text-xs text-venn-muted leading-relaxed">
                  No password needed. Enter the email you used to join the talent pool and we&apos;ll
                  send you a one-time link (valid for 30 mins) to update your role, NYSC status, or
                  project links.
                </p>

                <div className="space-y-1.5">
                  <label className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted">
                    Your Email Address
                  </label>
                  <input
                    type="email"
                    autoFocus
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status === 'error') setStatus('idle');
                    }}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-venn-border bg-venn-canvas px-3.5 py-2.5 text-sm text-venn-ink focus:outline-none focus:border-venn-cobalt transition"
                  />
                </div>

                {status === 'error' && (
                  <p className="text-xs text-red-500 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{message}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-venn-cobalt hover:opacity-90 disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Sending link...
                    </>
                  ) : (
                    <>
                      Send Magic Edit Link
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ApplyHeader({ teamGroupId, isEditMode, onOpenEditModal }) {
  return (
    <header className="sticky top-0 z-40 bg-venn-canvas/85 backdrop-blur-xl border-b border-venn-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center select-none">
            <VennLogo className="h-6 sm:h-7 w-auto" />
          </Link>
          <span className="text-venn-border">/</span>
          <span className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted">
            {isEditMode ? 'Edit Profile' : teamGroupId ? 'Teammate Invite' : 'Talent Pool'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {!isEditMode && onOpenEditModal && (
            <button
              type="button"
              onClick={onOpenEditModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-venn-border bg-venn-surface text-xs font-medium text-venn-muted hover:text-venn-ink hover:border-venn-ink/30 transition cursor-pointer"
            >
              <Pencil className="w-3 h-3 text-venn-cobalt" />
              <span className="hidden sm:inline">Already applied?</span>
              <span>Update</span>
            </button>
          )}
          <ThemeSwitch className="text-venn-ink/80! hover:text-venn-ink! hover:bg-venn-border/40!" />
          <Link
            to="/"
            className="text-xs font-medium text-venn-muted hover:text-venn-ink transition"
          >
            For Employers
          </Link>
        </div>
      </div>
    </header>
  );
}

export default function Apply() {
  const [searchParams] = useSearchParams();
  const teamGroupId = searchParams.get('groupId');
  const editToken = (searchParams.get('edit') || '').trim();
  const isEditMode = Boolean(editToken);
  const urlSource = (searchParams.get('src') || searchParams.get('ref') || '').trim();
  const navigate = useNavigate();
  const roleInputRef = useRef(null);

  const [currentStep, setCurrentStep] = useState(() => {
    if (editToken) return 0;
    const saved = localStorage.getItem(STORAGE_KEYS.step);
    return saved !== null ? Number(JSON.parse(saved)) || 0 : 0;
  });

  const [direction, setDirection] = useState(1);

  const [formData, setFormData] = useState(() => {
    if (editToken) return EMPTY_FORM;
    const saved = localStorage.getItem(STORAGE_KEYS.data);
    return saved !== null ? { ...EMPTY_FORM, ...JSON.parse(saved) } : EMPTY_FORM;
  });

  const [isReviewing, setIsReviewing] = useState(() => {
    if (editToken) return false;
    const saved = localStorage.getItem(STORAGE_KEYS.review);
    return saved !== null ? Boolean(JSON.parse(saved)) : false;
  });

  const [editLoadState, setEditLoadState] = useState(editToken ? 'loading' : 'idle');
  const [editLoadError, setEditLoadError] = useState('');
  const [editModalOpen, setEditModalOpen] = useState(false);

  const [fieldError, setFieldError] = useState('');
  const [editingField, setEditingField] = useState(null);
  const [submitState, setSubmitState] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [isDuplicateEmail, setIsDuplicateEmail] = useState(false);
  const [generatedGroupId, setGeneratedGroupId] = useState(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Load existing builder profile when arriving via ?edit=TOKEN
  useEffect(() => {
    if (!editToken) return;
    let cancelled = false;

    const loadProfile = async () => {
      setEditLoadState('loading');
      setEditLoadError('');
      try {
        const res = await fetch(`${API_BASE}/api/apply/edit/${encodeURIComponent(editToken)}`);
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok || !data.student) {
          setEditLoadState('error');
          setEditLoadError(
            data.error || 'This edit link is invalid or has expired. Request a fresh link.'
          );
          return;
        }

        const s = data.student;
        const trackVal = s.track || 'other';
        const domain = getTrackMeta(trackVal).domain;
        const parsedSkills = parseSkillsForDomain(s.skills, domain);

        setFormData({
          ...EMPTY_FORM,
          name: s.name || '',
          email: s.email || '',
          whatsappNumber: s.whatsappNumber || '',
          city: s.city || '',
          willingToRelocate: s.willingToRelocate || '',
          referralSource: s.referralSource || '',
          careerStage: s.careerStage || '',
          nyscStatus: s.nyscStatus || '',
          institution: s.institution || '',
          courseOfStudy: s.courseOfStudy || '',
          track: trackVal,
          targetRole: s.targetRole || '',
          salaryExpectation: s.salaryExpectation || '',
          roleInProject: s.roleInProject || '',
          isGroupProject: s.isGroupProject || 'No',
          projectTitle: s.projectTitle || '',
          githubLink: s.githubLink || '',
          driveLink: s.driveLink || '',
          ...parsedSkills,
          shareConsent: 'Yes',
          honestyConfirmed: true,
        });

        setEditLoadState('ready');
        setIsReviewing(true);
      } catch {
        if (!cancelled) {
          setEditLoadState('error');
          setEditLoadError('Network error while loading your profile. Please try again.');
        }
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [editToken]);

  const trackMeta = getTrackMeta(formData.track);
  const isFinalYear = formData.careerStage === 'Final-Year Student';
  const showEducationFields = EDUCATION_STAGES.has(formData.careerStage);

  const questions = [
    {
      id: 'name',
      label: 'Full Name',
      question: "What's your full name?",
      type: 'text',
      placeholder: 'e.g. Chinedu Eze',
    },
    {
      id: 'email',
      label: 'Email',
      question: "What's your best email address?",
      type: 'email',
      placeholder: 'you@gmail.com',
      subtitle:
        'Use an active email. If you have a .edu.ng school email, using it speeds up student/grad verification.',
    },
    {
      id: 'whatsappNumber',
      label: 'WhatsApp',
      question: "What's your WhatsApp number?",
      type: 'tel',
      placeholder: '+234 803 000 0000',
      subtitle:
        'We send your formal 10-minute review invite by email first, followed by a quick WhatsApp Business heads-up so you never miss a slot.',
    },
    {
      id: 'city',
      label: 'Location',
      question: 'Where are you currently based?',
      type: 'city',
      placeholder: 'Type your city or tap a quick option below',
    },
    {
      id: 'willingToRelocate',
      label: 'Relocation',
      question: 'Are you willing to relocate for jobs?',
      type: 'cards',
      options: RELOCATION_OPTIONS,
      subtitle: 'Helps us match you accurately to onsite, hybrid, and remote roles.',
    },
    {
      id: 'careerStage',
      label: 'Career Stage',
      question: 'Which best describes where you are right now?',
      type: 'cards',
      options: CAREER_STAGES,
    },
  ];

  if (!isFinalYear) {
    questions.push({
      id: 'nyscStatus',
      label: 'NYSC Status',
      question: "What's your NYSC status?",
      type: 'cards',
      options: NYSC_OPTIONS,
      subtitle: 'Helps us match you to NYSC PPA roles as well as full-time junior hires.',
    });
  }

  if (showEducationFields) {
    questions.push(
      {
        id: 'institution',
        label: 'Institution',
        question: 'Which university or institution did you attend or graduate from? (Optional)',
        type: 'institution',
        optional: true,
        placeholder: 'e.g. University of Nigeria, Nsukka (UNN)',
        subtitle:
          'Start typing to pick your school or enter any polytechnic/college. You can also skip this.',
      },
      {
        id: 'courseOfStudy',
        label: 'Course of Study',
        question: 'What was your course of study? (Optional)',
        type: 'text',
        optional: true,
        placeholder: 'e.g. Computer Science, Electrical Engineering',
        subtitle: 'Helpful context for technical or domain-specific roles—skip if not applicable.',
      }
    );
  }

  questions.push(
    {
      id: 'track',
      label: 'Primary Track & Desired Role',
      question: 'Which track are you strongest in?',
      type: 'track',
      subtitle:
        'Select your track below—or go straight to "Tell us your desired role" if yours isn\'t listed—and type the exact role you want to be hired as.',
    },
    {
      id: 'salaryExpectation',
      label: 'Monthly Pay',
      question: "What's your target monthly pay band?",
      type: 'cards',
      options: trackMeta.payBands,
      subtitle: trackMeta.paySubtitle,
    },
    {
      id: 'roleInProject',
      label: 'Your Role',
      question: trackMeta.roleQuestion,
      type: 'text',
      placeholder: trackMeta.rolePlaceholder,
    }
  );

  if (!teamGroupId) {
    questions.push(
      {
        id: 'isGroupProject',
        label: 'Teamwork',
        question: trackMeta.teamQuestion,
        type: 'cards',
        options: [
          {
            value: 'Yes',
            label: 'Yes — team project',
            hint: "You'll get an invite link so teammates skip re-uploading links",
          },
          { value: 'No', label: 'No — solo work', hint: 'Executed independently from start to finish' },
        ],
      },
      {
        id: 'projectTitle',
        label: trackMeta.titleLabel,
        question: trackMeta.titleQuestion,
        type: 'text',
        placeholder: trackMeta.projectPlaceholder,
      },
      {
        id: 'githubLink',
        label: trackMeta.linkLabel,
        question: trackMeta.linkQuestion,
        type: 'url',
        placeholder: trackMeta.linkPlaceholder,
        subtitle:
          'This is what you will walk us through in a 10-minute live review—make sure it is genuinely yours.',
      },
      {
        id: 'driveLink',
        label: trackMeta.driveLabel,
        question: trackMeta.driveQuestion,
        type: 'url',
        optional: true,
        placeholder: 'https://your-live-demo.com or drive.google.com/...',
        subtitle: trackMeta.driveSubtitle,
      }
    );
  }

  questions.push({
    id: 'skills',
    label: 'Skills & Tools',
    question: 'Which skills and tools did you personally use?',
    type: 'skills',
    subtitle: 'Tap everything you can comfortably defend live on a call.',
  });

  if (!urlSource && !isEditMode) {
    questions.push({
      id: 'referralSource',
      label: 'Discovery',
      question: 'How did you find Venn?',
      type: 'cards',
      options: REFERRAL_OPTIONS,
      subtitle: 'Helps us know which communities are bringing the strongest builders.',
    });
  }

  const safeStep = Math.min(currentStep, questions.length - 1);
  const currentQ = questions[safeStep];

  useEffect(() => {
    if (isEditMode) return;
    localStorage.setItem(STORAGE_KEYS.step, JSON.stringify(safeStep));
    localStorage.setItem(STORAGE_KEYS.data, JSON.stringify(formData));
    localStorage.setItem(STORAGE_KEYS.review, JSON.stringify(isReviewing));
  }, [safeStep, formData, isReviewing, isEditMode]);

  const updateSkills = (picked, other) => {
    setFieldError('');
    setFormData((prev) => ({
      ...prev,
      skillsPicked: picked,
      skillsOther: other,
      skills: combineSkills(picked, other),
    }));
  };

  const updateField = (fieldId, value) => {
    setFieldError('');
    setFormData((prev) => {
      if (fieldId === 'careerStage') {
        const nextIsFinalYear = value === 'Final-Year Student';
        return {
          ...prev,
          careerStage: value,
          nyscStatus: nextIsFinalYear ? 'No' : prev.nyscStatus === 'No' ? '' : prev.nyscStatus,
        };
      }
      if (fieldId === 'track') {
        const nextMeta = getTrackMeta(value);
        const allowed = new Set(Object.values(DOMAIN_SKILL_GROUPS[nextMeta.domain] || {}).flat());
        const filteredPicked = prev.skillsPicked.filter((s) => allowed.has(s));
        const validPay = nextMeta.payBands.some((b) => b.value === prev.salaryExpectation);
        return {
          ...prev,
          track: value,
          salaryExpectation: validPay ? prev.salaryExpectation : '',
          skillsPicked: filteredPicked,
          skills: combineSkills(filteredPicked, prev.skillsOther),
        };
      }
      if (fieldId === 'targetRole') {
        return {
          ...prev,
          targetRole: value,
          track: prev.track || (value.trim() ? 'other' : ''),
        };
      }
      return { ...prev, [fieldId]: value };
    });
  };

  const isAnswered = (q) => {
    if (q.optional) return true;
    if (q.type === 'skills') return formData.skills.trim().length > 0;
    if (q.type === 'track') return formData.targetRole.trim().length > 0;
    return String(formData[q.id] || '').trim().length > 0;
  };

  const handleNext = () => {
    const err = validateQuestion(currentQ, formData);
    if (err) {
      setFieldError(err);
      return;
    }

    if (currentQ.type === 'url' && formData[currentQ.id]?.trim()) {
      updateField(currentQ.id, normalizeUrl(formData[currentQ.id]));
    }

    setFieldError('');
    setDirection(1);
    if (safeStep < questions.length - 1) {
      setCurrentStep(safeStep + 1);
    } else {
      setIsReviewing(true);
    }
  };

  const handleBack = () => {
    setFieldError('');
    setDirection(-1);
    if (isReviewing) {
      setIsReviewing(false);
    } else if (safeStep > 0) {
      setCurrentStep(safeStep - 1);
    }
  };

  const handleCardPick = (fieldId, value) => {
    updateField(fieldId, value);
    setDirection(1);
    setTimeout(() => {
      if (safeStep < questions.length - 1) {
        setCurrentStep(safeStep + 1);
      } else {
        setIsReviewing(true);
      }
    }, 150);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && currentQ.type !== 'cards') {
      e.preventDefault();
      handleNext();
    }
  };

  const submitProfile = async () => {
    for (const q of questions) {
      const err = validateQuestion(q, formData);
      if (err) {
        setSubmitState('error');
        setIsDuplicateEmail(false);
        setErrorMessage(`${q.label}: ${err}`);
        return;
      }
    }

    if (!formData.honestyConfirmed) {
      setSubmitState('error');
      setIsDuplicateEmail(false);
      setErrorMessage('Please tick the ownership & live-review declaration before submitting.');
      return;
    }

    setSubmitState('loading');
    setErrorMessage('');
    setIsDuplicateEmail(false);

    try {
      const payload = {
        ...formData,
        track: formData.track || 'other',
        nyscStatus: isFinalYear ? 'No' : formData.nyscStatus,
        referralSource: urlSource || formData.referralSource || 'Direct',
        institution: showEducationFields ? formData.institution : '',
        courseOfStudy: showEducationFields ? formData.courseOfStudy : '',
        githubLink: normalizeUrl(formData.githubLink),
        driveLink: normalizeUrl(formData.driveLink),
        teamGroupId,
      };

      const endpoint = isEditMode
        ? `${API_BASE}/api/apply/edit/${encodeURIComponent(editToken)}`
        : `${API_BASE}/api/apply`;

      const response = await fetch(endpoint, {
        method: isEditMode ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        setSubmitState('success');
        if (!isEditMode) {
          if (data.generatedGroupId) setGeneratedGroupId(data.generatedGroupId);
          localStorage.removeItem(STORAGE_KEYS.step);
          localStorage.removeItem(STORAGE_KEYS.data);
          localStorage.removeItem(STORAGE_KEYS.review);
        }
      } else {
        setSubmitState('error');
        setIsDuplicateEmail(response.status === 409);
        setErrorMessage(data.error || 'Could not save your profile.');
      }
    } catch {
      setSubmitState('error');
      setErrorMessage('Network error. Make sure the backend server is running.');
    }
  };

  const copyInviteLink = async () => {
    const link = `${window.location.origin}/apply?groupId=${generatedGroupId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const currentValidBadge =
    (currentQ.type === 'email' || currentQ.type === 'url' || currentQ.type === 'tel') &&
    String(formData[currentQ.id] || '').trim().length > 0 &&
    !validateQuestion(currentQ, formData);

  // Loading or Expired Magic Edit Link states
  if (isEditMode && editLoadState === 'loading') {
    return (
      <div className="min-h-screen bg-venn-canvas text-venn-ink flex flex-col">
        <ApplyHeader teamGroupId={teamGroupId} isEditMode />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="flex items-center gap-3 text-sm text-venn-muted">
            <Loader2 className="w-4 h-4 animate-spin text-venn-cobalt" />
            <span>Loading your Venn profile...</span>
          </div>
        </main>
      </div>
    );
  }

  if (isEditMode && editLoadState === 'error') {
    return (
      <div className="min-h-screen bg-venn-canvas text-venn-ink flex flex-col">
        <ApplyHeader teamGroupId={teamGroupId} isEditMode />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-venn-border bg-venn-surface p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-red-500">
                Link Expired
              </p>
              <h1 className="text-xl font-semibold text-venn-ink">
                This edit link is no longer active
              </h1>
              <p className="text-sm text-venn-muted leading-relaxed">{editLoadError}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 bg-venn-cobalt text-white text-xs font-semibold px-5 py-2.5 rounded-xl hover:opacity-90 transition cursor-pointer"
              >
                Request a Fresh Link
              </button>
              <button
                type="button"
                onClick={() => navigate('/apply')}
                className="inline-flex items-center justify-center gap-2 border border-venn-border bg-venn-canvas text-venn-ink text-xs font-semibold px-5 py-2.5 rounded-xl hover:border-venn-ink/40 transition cursor-pointer"
              >
                Back to Apply
              </button>
            </div>
          </div>
        </main>
        <EditLinkModal
          open={editModalOpen}
          initialEmail=""
          onClose={() => setEditModalOpen(false)}
        />
      </div>
    );
  }

  if (submitState === 'success') {
    return (
      <div className="min-h-screen bg-venn-canvas text-venn-ink flex flex-col selection:bg-venn-cobalt selection:text-white">
        <ApplyHeader teamGroupId={teamGroupId} isEditMode={isEditMode} />
        <main className="flex-1 flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.32, ease: EASE_LUCID }}
            className="max-w-lg w-full rounded-2xl border border-venn-border bg-venn-surface p-8 text-center space-y-5 shadow-[0_24px_60px_-28px_rgba(15,17,21,0.16)]"
          >
            <div className="w-14 h-14 rounded-2xl bg-venn-cobalt-tint text-venn-cobalt flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
                {isEditMode ? 'Profile Updated' : 'Profile Saved'}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold text-venn-ink">
                {isEditMode
                  ? 'Your Venn profile is up to date.'
                  : "You're in the Venn talent pool."}
              </h1>
              <p className="text-sm text-venn-muted leading-relaxed">
                {isEditMode
                  ? 'Your latest role, status, and project links are saved. Hiring teams matching your track will see your updated profile automatically.'
                  : "When a startup or agency requests your track and pay band, we'll send a formal invite to your email alongside a quick WhatsApp Business heads-up to schedule your 10-minute live work review—no CVs required."}
              </p>
            </div>

            {!isEditMode && generatedGroupId && (
              <div className="mt-6 p-5 rounded-xl bg-venn-canvas border border-venn-border text-left space-y-3">
                <div className="flex items-center gap-2 text-venn-ink font-semibold text-sm">
                  <Users className="w-4 h-4 text-venn-cobalt" />
                  <span>Invite your project teammates</span>
                </div>
                <p className="text-xs text-venn-muted leading-relaxed">
                  Share this link with teammates who worked on this project with you. They won&apos;t
                  need to re-enter the project title or links.
                </p>
                <div className="flex items-center gap-2 bg-venn-surface p-2.5 rounded-lg border border-venn-border">
                  <span className="font-mono text-[11px] text-venn-muted truncate flex-1">
                    {window.location.origin}/apply?groupId={generatedGroupId}
                  </span>
                  <button
                    type="button"
                    onClick={copyInviteLink}
                    className="inline-flex items-center gap-1.5 bg-venn-cobalt hover:opacity-90 text-white px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 transition cursor-pointer"
                  >
                    {copiedInvite ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedInvite ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {/* Follow Venn on Socials */}
            <div className="p-4 rounded-xl bg-venn-canvas border border-venn-border text-left space-y-3">
              <div className="space-y-0.5">
                <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-cobalt">
                  Stay in the Loop
                </p>
                <p className="text-xs text-venn-muted leading-relaxed">
                  Follow Venn for new role drops, hiring alerts, and builder spotlights.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://x.com/usevenn_xyz"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-venn-border bg-venn-surface text-xs font-semibold text-venn-ink hover:border-venn-cobalt hover:text-venn-cobalt transition"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="w-3.5 h-3.5 fill-current shrink-0">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                  <span>@usevenn_xyz</span>
                </a>
                <a
                  href="https://instagram.com/usevenn_xyz"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-venn-border bg-venn-surface text-xs font-semibold text-venn-ink hover:border-venn-cobalt hover:text-venn-cobalt transition"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="w-3.5 h-3.5 shrink-0"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  <span>Instagram</span>
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center justify-center gap-2 bg-venn-ink text-venn-canvas text-xs font-semibold px-6 py-3 rounded-xl hover:opacity-90 transition cursor-pointer"
            >
              Return to Venn
            </button>
          </motion.div>
        </main>
      </div>
    );
  }

  if (isReviewing) {
    const errorCount = questions.filter((q) => Boolean(validateQuestion(q, formData))).length;
    const regularCount = questions.length - 1;
    const remainder = regularCount % 4;

    return (
      <div className="min-h-screen bg-venn-canvas text-venn-ink flex flex-col selection:bg-venn-cobalt selection:text-white">
        <ApplyHeader
          teamGroupId={teamGroupId}
          isEditMode={isEditMode}
          onOpenEditModal={() => setEditModalOpen(true)}
        />

        <main className="flex-1 flex items-center py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.28, ease: EASE_LUCID }}
            className="max-w-7xl w-full mx-auto space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="p-2.5 rounded-xl border border-venn-border bg-venn-surface hover:border-venn-cobalt text-venn-ink transition cursor-pointer"
                    aria-label="Go back"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div>
                  <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
                    {isEditMode ? 'Edit Mode' : 'Final Check'}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-semibold text-venn-ink">
                    {isEditMode ? 'Update your builder profile' : 'Review your builder profile'}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {errorCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errorCount} {errorCount === 1 ? 'field needs' : 'fields need'} fixing — hover to inspect
                  </span>
                )}
                <p className="hidden sm:block text-xs text-venn-muted">
                  Click any box to edit inline.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-venn-border bg-venn-surface p-5 sm:p-6 shadow-[0_16px_44px_-24px_rgba(15,17,21,0.12)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 items-start">
                {questions.map((q, idx) => {
                  const displayVal =
                    q.id === 'track'
                      ? [trackLabelOf(formData.track || 'other'), formData.targetRole]
                          .filter(Boolean)
                          .join(' · ')
                      : formData[q.id];
                  const isSkills = q.type === 'skills';
                  const isLastRegular = idx === questions.length - 2;
                  const isLocked = isEditMode && q.id === 'email';
                  const isEditing = !isLocked && editingField === q.id;
                  const cellErr = validateQuestion(q, formData);
                  const showErr = Boolean(cellErr && !isEditing);
                  const tooltipBelow = idx < 4;
                  const alignRight = idx % 4 === 3;

                  const fixedSpanClass = isSkills
                    ? remainder === 1
                      ? 'sm:col-span-2 lg:col-span-3'
                      : 'sm:col-span-2 lg:col-span-4'
                    : isLastRegular && remainder === 3
                      ? 'sm:col-span-2 lg:col-span-2'
                      : isLastRegular
                        ? 'sm:col-span-2 lg:col-span-1'
                        : '';

                  return (
                    <div
                      key={q.id}
                      role={!isEditing && !isLocked ? 'button' : undefined}
                      tabIndex={!isEditing && !isLocked ? 0 : undefined}
                      aria-label={!isEditing && !isLocked ? `Edit ${q.label}` : undefined}
                      onClick={() => {
                        if (!isEditing && !isLocked) setEditingField(q.id);
                      }}
                      onKeyDown={(e) => {
                        if (!isEditing && !isLocked && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setEditingField(q.id);
                        }
                      }}
                      className={`group/cell relative rounded-xl border p-4 sm:p-5 lg:min-h-23 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-venn-cobalt ${fixedSpanClass} ${
                        isLocked
                          ? 'border-venn-border/60 bg-venn-canvas/25 opacity-80 cursor-default'
                          : isEditing
                            ? 'border-venn-cobalt bg-venn-canvas shadow-[0_12px_32px_-16px_rgba(0,71,255,0.22)]'
                            : 'cursor-pointer'
                      } ${
                        showErr
                          ? 'border-red-500/45 bg-red-500/5 hover:border-red-500/80'
                          : !isEditing && !isLocked
                            ? 'border-venn-border/80 bg-venn-canvas/40 hover:border-venn-cobalt/50 hover:bg-venn-canvas/85'
                            : ''
                      }`}
                    >
                      {showErr && (
                        <div
                          role="tooltip"
                          className={`pointer-events-none absolute z-30 w-72 sm:w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-red-500/25 bg-venn-surface p-4 shadow-2xl opacity-0 scale-[0.98] transition-all duration-200 ease-out group-hover/cell:opacity-100 group-hover/cell:scale-100 left-0 sm:left-auto ${
                            alignRight ? 'lg:right-0' : 'lg:left-0'
                          } ${
                            tooltipBelow
                              ? 'top-full mt-2.5 -translate-y-1 group-hover/cell:translate-y-0'
                              : 'bottom-full mb-2.5 translate-y-1 group-hover/cell:translate-y-0'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center shrink-0 mt-0.5">
                              <AlertCircle className="w-3.5 h-3.5" />
                            </span>
                            <div className="space-y-1 min-w-0">
                              <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-red-500">
                                Needs Fixing
                              </p>
                              <p className="text-xs text-venn-ink leading-relaxed wrap-break-word">
                                {cellErr}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted truncate">
                          {q.label}
                        </span>

                        {isLocked ? (
                          <span className="font-mono text-[10px] text-venn-muted shrink-0">
                            Locked
                          </span>
                        ) : showErr ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-red-500 shrink-0 whitespace-nowrap">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            Needs fix
                          </span>
                        ) : isEditing ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingField(null);
                            }}
                            className="font-mono text-[10px] font-semibold text-venn-cobalt hover:underline shrink-0 cursor-pointer"
                          >
                            Done
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-venn-cobalt opacity-0 group-hover/cell:opacity-100 transition-opacity shrink-0">
                            Edit
                          </span>
                        )}
                      </div>

                      <SmoothVerticalExpand>
                        {isEditing ? (
                          <div onClick={(e) => e.stopPropagation()}>
                            {q.type === 'skills' ? (
                              <div className="space-y-4 pt-1">
                                <SkillPicker
                                  domain={trackMeta.domain}
                                  picked={formData.skillsPicked}
                                  other={formData.skillsOther}
                                  onChange={updateSkills}
                                  onEnter={() => setEditingField(null)}
                                />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingField(null);
                                  }}
                                  className="bg-venn-cobalt hover:opacity-90 text-white px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer"
                                >
                                  Done Editing Skills
                                </button>
                              </div>
                            ) : q.type === 'track' ? (
                              <div className="space-y-2.5 pt-1">
                                <select
                                  value={formData.track || 'other'}
                                  onChange={(e) => updateField('track', e.target.value)}
                                  className="w-full rounded-lg border border-venn-border bg-venn-surface px-2.5 py-2 text-xs font-semibold text-venn-ink outline-none focus:border-venn-cobalt"
                                >
                                  {TRACK_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                  <option value="other">Other / Custom Role</option>
                                </select>
                                <input
                                  type="text"
                                  autoFocus
                                  value={formData.targetRole || ''}
                                  onChange={(e) => updateField('targetRole', e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === 'Escape') {
                                      setEditingField(null);
                                    }
                                  }}
                                  placeholder="Tell us your desired role..."
                                  className="w-full text-sm bg-transparent border-b-2 border-venn-cobalt focus:outline-none py-1 text-venn-ink"
                                />
                              </div>
                            ) : q.type === 'cards' ? (
                              <div className="flex flex-col gap-1.5 pt-1">
                                {q.options.map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      updateField(q.id, opt.value);
                                      setEditingField(null);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                      formData[q.id] === opt.value
                                        ? 'border-venn-cobalt bg-venn-cobalt-tint text-venn-cobalt'
                                        : 'border-venn-border bg-venn-surface text-venn-muted hover:border-venn-ink/40 hover:text-venn-ink'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <>
                                <input
                                  type={
                                    q.type === 'city' || q.type === 'institution' ? 'text' : q.type
                                  }
                                  list={q.type === 'institution' ? 'ng-universities' : undefined}
                                  autoFocus
                                  value={formData[q.id] || ''}
                                  onChange={(e) => updateField(q.id, e.target.value)}
                                  onBlur={() => setEditingField(null)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === 'Escape') {
                                      setEditingField(null);
                                    }
                                  }}
                                  className="w-full text-sm bg-transparent border-b-2 border-venn-cobalt focus:outline-none py-1 text-venn-ink"
                                />
                                {q.type === 'institution' && (
                                  <datalist id="ng-universities">
                                    {NIGERIAN_UNIVERSITIES.map((uni) => (
                                      <option key={uni} value={uni} />
                                    ))}
                                  </datalist>
                                )}
                              </>
                            )}
                          </div>
                        ) : (
                          <p
                            className={`text-[13px] sm:text-sm font-medium transition-colors wrap-anywhere ${
                              showErr
                                ? 'text-red-500 group-hover/cell:text-red-500'
                                : isLocked
                                  ? 'text-venn-muted'
                                  : 'text-venn-ink group-hover/cell:text-venn-cobalt'
                            }`}
                          >
                            {displayVal ? (
                              displayVal
                            ) : (
                              <span className="text-venn-muted/60 italic font-normal">
                                {q.optional ? 'Skipped — click to add' : 'Empty — click to edit'}
                              </span>
                            )}
                          </p>
                        )}
                      </SmoothVerticalExpand>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-venn-border bg-venn-surface p-4 sm:p-5 shadow-[0_16px_44px_-24px_rgba(15,17,21,0.12)] space-y-3.5">
              {submitState === 'error' && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  {isDuplicateEmail && !isEditMode && (
                    <button
                      type="button"
                      onClick={() => setEditModalOpen(true)}
                      className="font-semibold underline hover:opacity-80 cursor-pointer"
                    >
                      Send magic edit link instead →
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <label className="lg:col-span-4 flex items-start gap-3 p-4 rounded-xl bg-venn-canvas/60 border border-venn-border hover:border-venn-ink/30 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.honestyConfirmed}
                    onChange={(e) => {
                      setSubmitState('idle');
                      setFormData((prev) => ({ ...prev, honestyConfirmed: e.target.checked }));
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#0047FF] shrink-0"
                  />
                  <div className="text-xs leading-relaxed">
                    <span className="font-semibold text-venn-ink inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-venn-cobalt" />
                      Ownership &amp; Live Review *
                    </span>
                    <p className="text-venn-muted mt-0.5">
                      My linked work is genuinely mine and ready for a 10-min live review.
                    </p>
                  </div>
                </label>

                <label className="lg:col-span-4 flex items-start gap-3 p-4 rounded-xl bg-venn-canvas/60 border border-venn-border hover:border-venn-ink/30 transition cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.shareConsent === 'Yes'}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        shareConsent: e.target.checked ? 'Yes' : 'No',
                      }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[#0047FF] shrink-0"
                  />
                  <div className="text-xs leading-relaxed">
                    <span className="font-semibold text-venn-ink">
                      Share profile with hiring teams
                    </span>
                    <p className="text-venn-muted mt-0.5">
                      Include my clip, skills, and project links in matching Decision Packs.
                    </p>
                  </div>
                </label>

                <div className="lg:col-span-4 flex items-center">
                  <button
                    type="button"
                    onClick={submitProfile}
                    disabled={submitState === 'loading'}
                    className="w-full h-full min-h-14 inline-flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 active:scale-[0.985] disabled:opacity-60 text-white py-4 px-6 rounded-xl font-semibold text-sm transition cursor-pointer shadow-[0_12px_30px_-10px_rgba(0,71,255,0.45)]"
                  >
                    {submitState === 'loading'
                      ? isEditMode
                        ? 'Saving Changes...'
                        : 'Saving Profile...'
                      : isEditMode
                        ? 'Save Profile Changes'
                        : 'Confirm & Join Talent Pool'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </main>

        <EditLinkModal
          open={editModalOpen}
          initialEmail={formData.email}
          onClose={() => setEditModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-venn-canvas text-venn-ink flex flex-col selection:bg-venn-cobalt selection:text-white">
      <ApplyHeader
        teamGroupId={teamGroupId}
        isEditMode={isEditMode}
        onOpenEditModal={() => setEditModalOpen(true)}
      />

      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-8">
        {teamGroupId && (
          <div className="mb-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-venn-cobalt-tint text-venn-cobalt text-xs font-medium">
            <Users className="w-3.5 h-3.5" />
            Joining your teammate&apos;s project — shared links are pre-linked automatically.
          </div>
        )}

        <div className="flex items-center gap-4">
          {safeStep > 0 && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Previous question"
              className="p-2 -ml-2 rounded-xl text-venn-muted hover:text-venn-ink hover:bg-venn-surface transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="h-1 bg-venn-border flex-1 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-venn-cobalt rounded-full"
              initial={false}
              animate={{ width: `${((safeStep + 1) / questions.length) * 100}%` }}
              transition={{ duration: 0.36, ease: EASE_LUCID }}
            />
          </div>
          <span className="font-mono text-[11px] tabular-nums text-venn-muted">
            {String(safeStep + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 overflow-hidden">
        <div className="max-w-3xl w-full">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={currentQ.id}
              custom={direction}
              variants={SCROLL_STEP_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.28, ease: EASE_LUCID }}
            >
              <p className="font-label text-[11px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt mb-3">
                {currentQ.label}
              </p>

              <h1 className="text-2xl sm:text-4xl font-semibold text-venn-ink leading-tight">
                {currentQ.question}
              </h1>

              {currentQ.subtitle && (
                <p className="mt-3 text-sm sm:text-base text-venn-muted max-w-2xl leading-relaxed">
                  {currentQ.subtitle}
                </p>
              )}

              <div className="mt-8">
                {currentQ.type === 'track' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {TRACK_OPTIONS.map((opt) => {
                      const selected = formData.track === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            updateField('track', opt.value);
                            setTimeout(() => roleInputRef.current?.focus(), 60);
                          }}
                          className={`text-left p-4 rounded-xl border transition active:scale-[0.985] cursor-pointer ${
                            selected
                              ? 'border-venn-cobalt bg-venn-cobalt-tint/70 shadow-[0_8px_24px_-12px_rgba(0,71,255,0.3)]'
                              : 'border-venn-border bg-venn-surface hover:border-venn-ink/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-display font-semibold text-sm ${
                                selected ? 'text-venn-cobalt' : 'text-venn-ink'
                              }`}
                            >
                              {opt.label}
                            </span>
                            {selected && <Check className="w-4 h-4 text-venn-cobalt shrink-0" />}
                          </div>
                          <p className="mt-1 text-xs text-venn-muted leading-snug">{opt.hint}</p>
                        </button>
                      );
                    })}

                    <div
                      onClick={() => roleInputRef.current?.focus()}
                      className={`sm:col-span-2 lg:col-span-3 text-left p-4 rounded-xl border transition cursor-text ${
                        formData.track === 'other' || formData.targetRole.trim()
                          ? 'border-venn-cobalt bg-venn-cobalt-tint/60 shadow-[0_8px_24px_-12px_rgba(0,71,255,0.22)]'
                          : 'border-venn-border bg-venn-surface hover:border-venn-ink/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="desired-role-input"
                          className={`font-display font-semibold text-sm ${
                            formData.track === 'other' || formData.targetRole.trim()
                              ? 'text-venn-cobalt'
                              : 'text-venn-ink'
                          }`}
                        >
                          Tell us your desired role *
                        </label>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateField('track', 'other');
                            roleInputRef.current?.focus();
                          }}
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                            formData.track === 'other'
                              ? 'border-venn-cobalt bg-venn-cobalt text-white'
                              : 'border-venn-border bg-venn-canvas text-venn-muted hover:text-venn-ink'
                          }`}
                        >
                          {formData.track === 'other' ? 'Custom Track Active' : 'Not listed above?'}
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-venn-muted leading-snug">
                        What exact role are you looking to be hired as?
                      </p>
                      <input
                        id="desired-role-input"
                        ref={roleInputRef}
                        type="text"
                        value={formData.targetRole}
                        onChange={(e) => updateField('targetRole', e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={trackMeta.targetRolePlaceholder}
                        className="mt-2.5 w-full text-sm sm:text-base bg-transparent border-b-2 border-venn-border py-1.5 focus:outline-none focus:border-venn-cobalt transition-colors text-venn-ink placeholder:text-venn-muted/50"
                      />
                    </div>
                  </div>
                ) : currentQ.type === 'cards' ? (
                  <div
                    className={`grid grid-cols-1 gap-3 ${
                      currentQ.options.length > 6 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
                    }`}
                  >
                    {currentQ.options.map((opt) => {
                      const selected = formData[currentQ.id] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleCardPick(currentQ.id, opt.value)}
                          className={`text-left p-4 rounded-xl border transition active:scale-[0.985] cursor-pointer ${
                            selected
                              ? 'border-venn-cobalt bg-venn-cobalt-tint/70 shadow-[0_8px_24px_-12px_rgba(0,71,255,0.3)]'
                              : 'border-venn-border bg-venn-surface hover:border-venn-ink/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-display font-semibold text-sm ${
                                selected ? 'text-venn-cobalt' : 'text-venn-ink'
                              }`}
                            >
                              {opt.label}
                            </span>
                            {selected && <Check className="w-4 h-4 text-venn-cobalt shrink-0" />}
                          </div>
                          {opt.hint && (
                            <p className="mt-1 text-xs text-venn-muted leading-snug">{opt.hint}</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : currentQ.type === 'city' ? (
                  <div className="space-y-5">
                    <input
                      type="text"
                      autoFocus
                      placeholder={currentQ.placeholder}
                      value={formData.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full text-2xl sm:text-3xl bg-transparent border-b-2 border-venn-border py-3 focus:outline-none focus:border-venn-cobalt transition-colors text-venn-ink placeholder:text-venn-muted/45"
                    />
                    <div className="flex flex-wrap gap-2">
                      {QUICK_CITIES.map((city) => (
                        <button
                          key={city}
                          type="button"
                          onClick={() => handleCardPick('city', city)}
                          className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                            formData.city === city
                              ? 'border-venn-cobalt bg-venn-cobalt-tint text-venn-cobalt'
                              : 'border-venn-border bg-venn-surface text-venn-muted hover:border-venn-ink/40 hover:text-venn-ink'
                          }`}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : currentQ.type === 'institution' ? (
                  <div>
                    <input
                      type="text"
                      list="ng-universities"
                      autoFocus
                      placeholder={currentQ.placeholder}
                      value={formData.institution || ''}
                      onChange={(e) => updateField('institution', e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full text-2xl sm:text-3xl bg-transparent border-b-2 border-venn-border py-3 focus:outline-none focus:border-venn-cobalt transition-colors text-venn-ink placeholder:text-venn-muted/45"
                    />
                    <datalist id="ng-universities">
                      {NIGERIAN_UNIVERSITIES.map((uni) => (
                        <option key={uni} value={uni} />
                      ))}
                    </datalist>
                  </div>
                ) : currentQ.type === 'skills' ? (
                  <SkillPicker
                    domain={trackMeta.domain}
                    picked={formData.skillsPicked}
                    other={formData.skillsOther}
                    onChange={updateSkills}
                    onEnter={handleNext}
                  />
                ) : (
                  <div className="relative">
                    <input
                      type={currentQ.type}
                      autoFocus
                      placeholder={currentQ.placeholder}
                      value={formData[currentQ.id] || ''}
                      onChange={(e) => updateField(currentQ.id, e.target.value)}
                      onKeyDown={handleKeyDown}
                      className={`w-full pr-10 text-2xl sm:text-3xl bg-transparent border-b-2 py-3 focus:outline-none transition-colors text-venn-ink placeholder:text-venn-muted/45 ${
                        fieldError
                          ? 'border-red-500 focus:border-red-500'
                          : 'border-venn-border focus:border-venn-cobalt'
                      }`}
                    />
                    {currentValidBadge && (
                      <span
                        title="Looks valid"
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                )}

                <AnimatePresence initial={false}>
                  {fieldError && (
                    <motion.p
                      key={fieldError}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="mt-3 text-xs font-medium text-red-500 flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldError}</span>
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              {currentQ.type !== 'cards' && (
                <div className="mt-9 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={!isAnswered(currentQ)}
                    className="inline-flex items-center gap-2 bg-venn-cobalt hover:opacity-90 active:scale-[0.985] disabled:opacity-35 text-white px-6 py-3 rounded-xl font-semibold text-sm transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    {safeStep === questions.length - 1 ? 'Review Profile' : 'Continue'}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {currentQ.optional && !formData[currentQ.id] && (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-venn-muted hover:text-venn-ink transition cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" /> Skip for now
                    </button>
                  )}

                  <span className="font-mono text-[11px] text-venn-muted">
                    press Enter ↵
                  </span>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {editModalOpen && (
        <EditLinkModal
          open={editModalOpen}
          initialEmail={formData.email}
          onClose={() => setEditModalOpen(false)}
        />
      )}
    </div>
  );
}