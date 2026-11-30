import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Play,
  Pause,
  Video,
  AlertCircle,
  RotateCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import MotionMinimalNav from '../components/MotionMinimalNav';
import ShortlistModal from '../components/ShortlistModal';
import DotFieldBackground from '../components/DotFieldBackground';
import FinalistDeck from '../components/FinalistDeck';
import FlipCard from '../components/FlipCard';
import VennMark, { VennLogo } from '../components/VennMark';

const REVEAL_EASE = [0.22, 1, 0.36, 1];

// Subtle letter-by-letter bottom mask wave (preserves word wrapping cleanly)
function WaveMaskedLine({ segments, startIndex = 0 }) {
  let cursor = startIndex;

  return (
    <span className="block overflow-hidden pb-[0.12em] -mb-[0.12em]">
      {segments.map((seg, sIdx) => {
        const words = seg.text.split(' ');
        return (
          <span key={sIdx} className={seg.className || ''}>
            {words.map((word, wIdx) => {
              const isLastWord = wIdx === words.length - 1;
              return (
                <span key={`${sIdx}-${wIdx}`} className="inline-block whitespace-nowrap">
                  {Array.from(word).map((char, cIdx) => {
                    const delay = cursor * 0.013;
                    cursor += 1;
                    return (
                      <motion.span
                        key={cIdx}
                        className="inline-block will-change-transform"
                        initial={{ y: '115%', opacity: 0.01 }}
                        animate={{ y: '0%', opacity: 1 }}
                        transition={{ duration: 0.62, delay, ease: REVEAL_EASE }}
                      >
                        {char}
                      </motion.span>
                    );
                  })}
                  {!isLastWord && <span className="inline-block">&nbsp;</span>}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
}

const DEMO_FINALISTS = [
  {
    id: 'chinedu-eze',
    rank: 1,
    initials: 'CE',
    name: 'Chinedu Eze',
    role: 'Frontend Engineer · React / TypeScript',
    city: 'Lagos (Hybrid / Remote)',
    availability: 'Available Immediately',
    salary: '₦220k–₦280k/mo',
    badge: 'NYSC Verified',
    overall: '9.1',
    clipDuration: '01:24',
    clipSeconds: 84,
    clipMode: 'Screen-Shared Repo',
    clipQuestion: 'Why did you avoid Redux for cart state?',
    clipTranscript:
      '"Cart state only syncs on checkout, so Context + optimistic React Query cut bundle weight and eliminated stale-tab bugs."',
    stack: ['React', 'TypeScript', 'Tailwind', 'Node.js'],
    links: ['GitHub ✓', 'Live App ✓'],
    scores: [
      { label: 'Craft Depth', score: '9.2' },
      { label: 'Problem Solving', score: '9.0' },
      { label: 'Communication', score: '9.4' },
      { label: 'Role Fit', score: '8.8' },
    ],
    verdict:
      'Rewrote API polling to optimistic updates under live questioning without hesitation. Clean Git commit history across 3 shipped React apps.',
    watchout:
      'Limited automated testing experience (Jest/Playwright)—will need 1 week of team QA conventions.',
    clipUrl: null, // Drop Cloudflare R2 MP4 URL here once hosted
  },
  {
    id: 'amaka-osei',
    rank: 2,
    initials: 'AO',
    name: 'Amaka Osei',
    role: 'Product Designer · UI/UX Systems',
    city: 'Abuja (Remote)',
    availability: 'Available in 1 Week',
    salary: '₦200k–₦260k/mo',
    badge: 'Portfolio Verified',
    overall: '8.9',
    clipDuration: '01:18',
    clipSeconds: 78,
    clipMode: 'Live Figma File',
    clipQuestion: 'Walk us through how you fixed checkout drop-off.',
    clipTranscript:
      '"Users abandoned on bank-transfer confirmation, so we collapsed 4 modal screens into one inline status drawer with auto-copy."',
    stack: ['Figma', 'Design Systems', 'Prototyping', 'UX Writing'],
    links: ['Figma ✓', 'Behance ✓'],
    scores: [
      { label: 'Craft Depth', score: '9.3' },
      { label: 'Problem Solving', score: '8.7' },
      { label: 'Communication', score: '9.1' },
      { label: 'Role Fit', score: '8.6' },
    ],
    verdict:
      'Opened raw auto-layout component tokens live and rebuilt a mobile state in 90 seconds. Strong grasp of Nigerian fintech UX friction.',
    watchout:
      'Stronger on product UI than heavy motion/illustration—pair with a brand designer for ad campaigns.',
    clipUrl: null,
  },
  {
    id: 'tobi-adeyemi',
    rank: 3,
    initials: 'TA',
    name: 'Tobi Adeyemi',
    role: 'Backend Engineer · Node / Postgres',
    city: 'Lagos (On-site / Hybrid)',
    availability: 'Awaiting NYSC',
    salary: '₦180k–₦250k/mo',
    badge: 'NYSC Eligible',
    overall: '8.8',
    clipDuration: '01:31',
    clipSeconds: 91,
    clipMode: 'Live API Trace',
    clipQuestion: 'How do you stop double-charging on webhook retries?',
    clipTranscript:
      '"Every Paystack reference hits a unique constraint inside a Postgres transaction with an idempotency key before crediting wallets."',
    stack: ['Node.js', 'PostgreSQL', 'Redis', 'Docker'],
    links: ['GitHub ✓', 'API Docs ✓'],
    scores: [
      { label: 'Craft Depth', score: '8.9' },
      { label: 'Problem Solving', score: '9.1' },
      { label: 'Communication', score: '8.4' },
      { label: 'Role Fit', score: '8.9' },
    ],
    verdict:
      'Demonstrated clean webhook idempotency and query indexing directly inside his live codebase. Zero hand-waving on edge cases.',
    watchout:
      'Speaks slightly fast during architecture walkthroughs; concise written PR descriptions compensate well.',
    clipUrl: null,
  },
];

const PRICING_TIERS = [
  {
    id: 'single_75k',
    name: 'Single Role',
    price: '₦75,000',
    ratio: '15 VETTED → TOP 3',
    summary: 'For teams filling one urgent junior role fast.',
    features: [
      '15 builders vetted via live work reviews',
      'Top 3 ranked finalists in one link',
      '90-sec highlight clip per finalist',
      'Verified GitHub & portfolio ownership',
      'Direct contact unlock · ₦0 placement fee',
    ],
    bestFor: 'Founders who need 1 sharp developer or designer on board this week.',
    savings: [
      { label: 'Screening time saved', value: '~15 hours' },
      { label: 'Typical agency fee', value: '₦360k+' },
      { label: 'Hire cap from pack', value: 'Unlimited' },
    ],
    guarantee: 'If none of your Top 3 fit your brief, we vet 10 more candidates at ₦0.',
    featured: false,
  },
  {
    id: 'priority_120k',
    name: 'Priority Hire',
    price: '₦120,000',
    ratio: '25 VETTED → TOP 5',
    summary: 'Standard batch for startups hiring tech or design talent.',
    features: [
      '25 builders vetted in live work reviews',
      'Top 5 ranked finalists + scorecards',
      '90-sec captioned highlight clips',
      'Optional NYSC / grad verification',
      '10-candidate free redo guarantee',
    ],
    bestFor: 'Growing startups comparing multiple strong juniors before picking the best fit.',
    savings: [
      { label: 'Screening time saved', value: '~25 hours' },
      { label: 'Typical agency fee', value: '₦450k+' },
      { label: 'Hire cap from pack', value: 'Unlimited' },
    ],
    guarantee: '10-candidate free redo plus instant replacement if eligibility doesn’t match.',
    featured: true,
  },
  {
    id: 'cohort_220k',
    name: 'Team / Cohort',
    price: '₦220,000',
    ratio: '50 VETTED → TOP 10',
    summary: 'For multi-hire sprints, agencies, or NYSC cohorts.',
    features: [
      '50 builders vetted across 1–2 tracks',
      'Top 10 ranked finalists in one pack',
      'Custom questions for your stack',
      'NYSC / grad verification included',
      'Priority 36-hour turnaround',
    ],
    bestFor: 'Agencies, studios, and fintechs hiring 2+ roles or an NYSC PPA intake.',
    savings: [
      { label: 'Screening time saved', value: '~45 hours' },
      { label: 'Typical agency fee', value: '₦900k+' },
      { label: 'Hire cap from pack', value: 'Unlimited' },
    ],
    guarantee: '10-candidate free redo per track with zero per-hire commissions.',
    featured: false,
  },
];

const WAVE_BARS = [28, 52, 74, 42, 88, 65, 36, 92, 58, 76, 44, 82, 61, 38, 70, 48, 84, 54, 34, 62];

function formatClock(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/* Hover-reactive mini visuals for the 3 "How Venn Works" step cards */
function StepMicroVisual({ step }) {
  if (step === '01') {
    return (
      <div className="h-24 rounded-xl bg-venn-surface border border-venn-border p-3 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-venn-muted">BRIEF.JSON</span>
          <span className="w-5 h-5 rounded-full bg-venn-cobalt-tint text-venn-cobalt flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:bg-venn-cobalt group-hover:text-white">
            <Check className="w-3 h-3" />
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['React', '₦250k/mo', 'Remote'].map((tag, i) => (
            <span
              key={tag}
              style={{ transitionDelay: `${i * 45}ms` }}
              className="font-mono text-[10px] px-2 py-0.5 rounded-md border border-venn-border bg-venn-canvas text-venn-muted transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-venn-cobalt/40 group-hover:text-venn-ink"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (step === '02') {
    return (
      <div className="h-24 rounded-xl bg-venn-surface border border-venn-border p-3 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-venn-ink">
            <span className="w-1.5 h-1.5 rounded-full bg-venn-cobalt group-hover:animate-ping" />
            LIVE REVIEW
          </span>
          <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 opacity-70 transition-opacity duration-300 group-hover:opacity-100">
            OWNER ✓
          </span>
        </div>
        <div className="flex items-end gap-1 h-9 px-1">
          {[35, 65, 90, 50, 80, 45, 95, 60, 40, 75, 55, 85].map((h, i) => (
            <span
              key={i}
              style={{
                height: `${h}%`,
                transitionDelay: `${i * 22}ms`,
              }}
              className="flex-1 rounded-full bg-venn-border transition-all duration-300 origin-bottom group-hover:bg-venn-cobalt group-hover:scale-y-110"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-24 rounded-xl bg-venn-surface border border-venn-border p-3 flex items-center justify-center relative overflow-hidden">
      <div className="w-full max-w-[210px] relative h-14">
        <div className="absolute inset-x-3 top-3 h-10 rounded-lg border border-venn-border bg-venn-canvas transition-transform duration-300 group-hover:translate-y-1.5 group-hover:-rotate-2" />
        <div className="absolute inset-x-1.5 top-1.5 h-10 rounded-lg border border-venn-border bg-venn-canvas transition-transform duration-300 group-hover:translate-y-0.5 group-hover:rotate-1" />
        <div className="absolute inset-x-0 top-0 h-11 rounded-lg border border-venn-border bg-venn-surface px-3 flex items-center justify-between shadow-xs transition-all duration-300 group-hover:-translate-y-1 group-hover:border-venn-cobalt">
          <span className="font-mono text-[10px] font-semibold text-venn-ink">#01 TOP MATCH</span>
          <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-venn-cobalt-tint text-venn-cobalt">
            9.1/10
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState('priority_120k');
  const [navExpanded, setNavExpanded] = useState(false);
  const [activeFinalist, setActiveFinalist] = useState(DEMO_FINALISTS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const heroHeadingRef = useRef(null);

  // Morph navbar to full-width blur when hero headline reaches the top navbar
  useEffect(() => {
    const onScroll = () => {
      if (!heroHeadingRef.current) return;
      const top = heroHeadingRef.current.getBoundingClientRect().top;
      setNavExpanded(top <= 84);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);


  // Simulated mini-clip timer (until real Cloudflare R2 MP4 URLs are plugged in)
  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= activeFinalist.clipSeconds) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isPlaying, activeFinalist.clipSeconds]);

  const openModal = (tier = 'priority_120k') => {
    setSelectedTier(tier);
    setModalOpen(true);
  };

  const progressPct = Math.min(100, (elapsed / activeFinalist.clipSeconds) * 100);

  return (
    <div className="min-h-screen bg-venn-canvas text-venn-ink selection:bg-venn-cobalt selection:text-white">
      <MotionMinimalNav onRequestClick={openModal} expanded={navExpanded} />

      {/* HERO WITH INTERACTIVE HALFTONE DOT FIELD */}
      <DotFieldBackground className="pt-36 sm:pt-44 pb-20 px-4 sm:px-6 lg:px-8">
        <header className="max-w-6xl mx-auto">
          <div className="max-w-4xl mx-auto text-center">
            <h1
              ref={heroHeadingRef}
              className="text-4xl sm:text-5xl lg:text-[64px] font-semibold leading-[1.06] text-venn-ink"
            >
              <WaveMaskedLine
                startIndex={0}
                segments={[{ text: 'Skip the boring interviews;' }]}
              />
              <WaveMaskedLine
                startIndex={24}
                segments={[
                  { text: 'hire the best fit in ' },
                  { text: '36 hours', className: 'text-venn-cobalt' },
                ]}
              />
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.36, ease: REVEAL_EASE }}
              className="mt-6 text-base sm:text-lg text-venn-muted max-w-xl mx-auto leading-relaxed"
            >
              Share your role. We vet candidates through live work reviews and deliver your
              strongest matches, ready to hire.
            </motion.p>

            {/* Two Primary Buttons: Employer Shortlist + Talent/Grad Sign Up */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.46, ease: REVEAL_EASE }}
              className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
            >
              <button
                type="button"
                onClick={() => openModal('priority_120k')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 text-white font-semibold text-sm px-6 py-3.5 rounded-xl transition cursor-pointer shadow-[0_8px_24px_-8px_rgba(0,71,255,0.45)]"
              >
                Request a Shortlist
                <ArrowRight className="w-4 h-4" />
              </button>

              <Link
                to="/apply"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-venn-surface/90 backdrop-blur-xs hover:bg-venn-surface border border-venn-border text-venn-ink font-semibold text-sm px-6 py-3.5 rounded-xl transition"
              >
                Join as Talent
                <ArrowUpRight className="w-4 h-4 text-venn-muted" />
              </Link>
            </motion.div>
          </div>
        </header>
      </DotFieldBackground>

     {/* PREMIUM SAMPLE DECISION PACK (THROW DECK + SYNCED LIVE INSPECTOR) */}
      <section
        id="sample-pack"
        className="pb-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto scroll-mt-24"
      >
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
              Sample Decision Pack
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold text-venn-ink">
              One clean link. Flick through your Top finalists.
            </h2>
          </div>
          <Link
            to="/pack/demo"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-venn-cobalt hover:underline self-start sm:self-auto"
          >
            Open full 5-finalist demo pack
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-venn-surface border border-venn-border rounded-2xl overflow-hidden shadow-[0_24px_70px_-28px_rgba(15,17,21,0.16)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-venn-border">
            {/* LEFT: Kokonut UI Physics Throw Deck */}
            <div className="lg:col-span-5 p-6 sm:p-8 flex items-center justify-center bg-venn-canvas/45 overflow-hidden">
              <FinalistDeck
                candidates={DEMO_FINALISTS}
                onChange={(top) => {
                  setActiveFinalist(top);
                  setIsPlaying(false);
                  setElapsed(0);
                }}
              />
            </div>

            {/* RIGHT: Live Synced Decision Inspector + Playable Mini Clip */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeFinalist.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: REVEAL_EASE }}
                  className="space-y-5"
                >
                  {/* Candidate Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-semibold text-venn-ink">
                          {activeFinalist.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 px-2 py-0.5 rounded-md">
                          <Check className="w-3 h-3" /> {activeFinalist.badge}
                        </span>
                      </div>
                      <p className="text-xs text-venn-muted mt-1">
                        {activeFinalist.city} · {activeFinalist.availability} ·{' '}
                        <span className="font-mono tabular-nums text-venn-ink font-medium">
                          {activeFinalist.salary}
                        </span>
                      </p>
                    </div>

                    <span className="font-mono text-xs tabular-nums font-semibold bg-venn-cobalt-tint text-venn-cobalt px-2.5 py-1 rounded-lg">
                      {activeFinalist.overall} / 10 OVERALL
                    </span>
                  </div>

                  {/* Interactive Mini Defense Clip Player (Ready for R2 MP4 swap) */}
                  <div className="relative rounded-xl bg-[#0B0D12] border border-white/10 p-4 text-white overflow-hidden">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-white/85 bg-white/10 px-2.5 py-1 rounded-md">
                        <Video className="w-3 h-3 text-[#336DFF]" /> {activeFinalist.clipMode}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-white/70">
                        {formatClock(elapsed)} / {activeFinalist.clipDuration}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        aria-label={isPlaying ? 'Pause defense preview' : 'Play defense preview'}
                        className="w-11 h-11 rounded-full bg-white text-[#0F1115] hover:bg-venn-cobalt hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer shadow-lg"
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5 fill-current" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-xs font-medium text-white/95 truncate">
                          Q: &ldquo;{activeFinalist.clipQuestion}&rdquo;
                        </p>
                        {/* Live Audio Waveform Visualizer */}
                        <div className="flex items-end gap-[3px] h-7">
                          {WAVE_BARS.map((height, idx) => {
                            const barPct = ((idx + 1) / WAVE_BARS.length) * 100;
                            const active = barPct <= progressPct;
                            return (
                              <motion.span
                                key={idx}
                                animate={
                                  isPlaying
                                    ? { scaleY: [0.45, 1.15, 0.6, 1] }
                                    : { scaleY: 0.7 }
                                }
                                transition={
                                  isPlaying
                                    ? {
                                        duration: 0.7 + (idx % 4) * 0.14,
                                        repeat: Infinity,
                                        ease: 'easeInOut',
                                      }
                                    : { duration: 0.2 }
                                }
                                style={{ height: `${height}%` }}
                                className={`flex-1 rounded-full origin-bottom transition-colors ${
                                  active ? 'bg-[#336DFF]' : 'bg-white/25'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Synced Caption Strip */}
                    <div className="mt-3.5 pt-3 border-t border-white/10 flex items-start justify-between gap-3">
                      <p className="text-[11px] text-white/75 leading-relaxed">
                        {activeFinalist.clipTranscript}
                      </p>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-400 shrink-0 mt-0.5">
                        {isPlaying ? 'PLAYING' : 'PREVIEW'}
                      </span>
                    </div>
                  </div>

                  {/* 4-Metric Scorecard */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {activeFinalist.scores.map((m) => (
                      <div
                        key={m.label}
                        className="p-3 rounded-xl bg-venn-canvas border border-venn-border"
                      >
                        <p className="text-[11px] text-venn-muted">{m.label}</p>
                        <p className="font-mono text-base font-semibold tabular-nums text-venn-ink mt-1">
                          {m.score}
                          <span className="text-xs text-venn-muted font-normal">/10</span>
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Honest Verdict + Watch-out */}
                  <div className="space-y-2.5 text-sm">
                    <p className="text-venn-ink leading-relaxed">
                      <span className="font-semibold">Venn Verdict:</span> {activeFinalist.verdict}
                    </p>
                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-950 dark:text-amber-200">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p>
                        <span className="font-semibold">Watch-out:</span> {activeFinalist.watchout}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-venn-border">
                <div className="flex items-center gap-2 font-mono text-[11px] text-venn-muted">
                  {activeFinalist.links.map((l) => (
                    <span
                      key={l}
                      className="px-2 py-1 rounded-md bg-venn-canvas border border-venn-border"
                    >
                      {l}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => openModal('priority_120k')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-venn-ink text-venn-canvas hover:bg-venn-cobalt hover:text-white px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Get a pack like this for your role
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-STEP PROCESS WITH HOVER MICRO-ANIMATIONS */}
      <section
        id="how-it-works"
        className="py-24 px-4 sm:px-6 lg:px-8 border-t border-venn-border bg-venn-surface scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl">
            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
              How Venn Works
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold text-venn-ink">
              From role brief to verified shortlist in three steps.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                num: '01',
                title: 'Drop a 60-second brief',
                body: 'Tell us the stack, monthly pay band, work mode, and what they need to ship in their first 30 days. No account setup or long HR forms.',
              },
              {
                num: '02',
                title: 'We run live work reviews',
                body: 'We verify real repo and design-file ownership, then evaluate 15–50 builders in live 10-minute project conversations so inflated resumes never slip through.',
              },
              {
                num: '03',
                title: 'Review your Top 5 in 36 hours',
                body: 'Open one clean link. Watch 90-second highlight clips, scan honest scorecards, and click Connect & Hire to go straight to a quick offer chat.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="group relative rounded-2xl border border-venn-border bg-venn-canvas p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-300 hover:-translate-y-1 hover:border-venn-cobalt/50 hover:shadow-[0_18px_40px_-24px_rgba(0,71,255,0.22)]"
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-venn-cobalt bg-venn-cobalt-tint px-2.5 py-1 rounded-md">
                      STEP {step.num}
                    </span>
                    <Sparkles className="w-3.5 h-3.5 text-venn-border transition-colors duration-300 group-hover:text-venn-cobalt" />
                  </div>

                  {/* Interactive Hover Mini-Visual */}
                  <StepMicroVisual step={step.num} />
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-venn-ink">{step.title}</h3>
                  <p className="mt-2 text-sm text-venn-muted leading-relaxed">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING SECTION WITH 3D FLIP CARDS */}
      <section
        id="pricing"
        className="py-24 px-4 sm:px-6 lg:px-8 border-t border-venn-border scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
              Flat Upfront Pricing
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-semibold text-venn-ink">
              Pay once per batch. Hire as many as you like at ₦0 placement fee.
            </h2>
           <p className="mt-3 text-xs text-venn-muted">
  Click or drag any card to flip for savings &amp; guarantee details.
</p>
          </div>

          {/* Slim Custom Multi-Role Batch Bar */}
          <div className="mt-10 rounded-2xl border border-venn-border bg-venn-surface p-6 sm:px-8 sm:py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="space-y-1">
              <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
                Custom Multi-Role Batch
              </p>
              <h3 className="text-base sm:text-lg font-semibold text-venn-ink">
                Hiring across multiple roles or building a squad?
              </h3>
              <p className="text-xs sm:text-sm text-venn-muted">
                Combine developers, designers, and NYSC hires into one vetted sprint with a single flat quote.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openModal('custom_batch')}
              className="w-full md:w-auto shrink-0 inline-flex items-center justify-center gap-2 bg-venn-ink text-venn-canvas hover:bg-venn-cobalt hover:text-white text-xs sm:text-sm font-semibold px-5 py-3 rounded-xl transition cursor-pointer"
            >
              Request Custom Batch
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Universal Rules Strip (Clean Sans, No Boxy Mono) */}
          <div
            id="guarantee"
            className="mt-9 px-6 py-3.5 rounded-xl bg-venn-surface border border-venn-border flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-sans text-xs sm:text-[13px] font-medium tracking-tight text-venn-muted"
          >
            <span className="text-venn-ink">One-time payment</span>
            <span className="w-1 h-1 rounded-full bg-venn-border" aria-hidden="true" />
            <span className="text-venn-cobalt font-semibold">₦0 placement fees</span>
            <span className="w-1 h-1 rounded-full bg-venn-border" aria-hidden="true" />
            <span className="text-venn-ink">36-hour delivery</span>
            <span className="w-1 h-1 rounded-full bg-venn-border" aria-hidden="true" />
            <span className="text-venn-ink">10-candidate free redo guarantee</span>
          </div>

          {/* 3 Interactive 3D Flip Pricing Cards */}
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-7">
            {PRICING_TIERS.map((tier) => (
              <FlipCard
                key={tier.id}
                label={`${tier.name} package — ${tier.price}`}
                featured={tier.featured}
                front={
                  <div className="h-full p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-venn-ink">{tier.name}</h3>
                        {tier.featured ? (
                          <span className="font-label text-[10px] font-semibold uppercase tracking-[0.12em] bg-venn-cobalt text-white px-2.5 py-1 rounded-md">
                            Most Popular
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-flip="front"
                            className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-venn-muted hover:text-venn-cobalt transition cursor-pointer"
                          >
                            <RotateCw className="w-3 h-3" /> Compare
                          </button>
                        )}
                      </div>

                      <div className="mt-4 flex items-baseline gap-1.5">
                        <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-venn-ink">
                          {tier.price}
                        </span>
                        <span className="text-xs text-venn-muted">/ batch</span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] tabular-nums font-medium bg-venn-cobalt-tint text-venn-cobalt px-2 py-0.5 rounded-md">
                          {tier.ratio}
                        </span>
                        {tier.featured && (
                          <button
                            type="button"
                            data-flip="front"
                            className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-venn-muted hover:text-venn-cobalt transition cursor-pointer"
                          >
                            <RotateCw className="w-3 h-3" /> Compare
                          </button>
                        )}
                      </div>

                      <p className="mt-3.5 text-xs text-venn-muted leading-relaxed">
                        {tier.summary}
                      </p>

                      <ul className="mt-4 space-y-2 border-t border-venn-border pt-4">
                        {tier.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-2 text-xs text-venn-ink leading-snug"
                          >
                            <Check className="w-3.5 h-3.5 text-venn-cobalt shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => openModal(tier.id)}
                      className={`mt-5 w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        tier.featured
                          ? 'bg-venn-cobalt hover:opacity-90 text-white'
                          : 'bg-venn-ink text-venn-canvas hover:opacity-90'
                      }`}
                    >
                      Select {tier.name}
                    </button>
                  </div>
                }
                back={
                  <div className="h-full p-6 flex flex-col justify-between bg-venn-canvas/40">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-cobalt">
                          Why This Batch
                        </span>
                        <button
                          type="button"
                          data-flip="back"
                          className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-venn-muted hover:text-venn-ink transition cursor-pointer"
                        >
                          <RotateCw className="w-3 h-3" /> Back
                        </button>
                      </div>

                      <div className="p-3.5 rounded-xl bg-venn-surface border border-venn-border">
                        <p className="font-label text-[10px] font-semibold uppercase tracking-[0.12em] text-venn-muted">
                          Best For
                        </p>
                        <p className="mt-1.5 text-xs text-venn-ink leading-relaxed">
                          {tier.bestFor}
                        </p>
                      </div>

                      {/* Buyer ROI Snapshot */}
                      <div className="space-y-2">
                        {tier.savings.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between text-xs border-b border-venn-border/70 pb-2 last:border-b-0"
                          >
                            <span className="text-venn-muted">{row.label}</span>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-venn-ink">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Guarantee Note */}
                      <div className="p-3 rounded-xl bg-venn-cobalt-tint/60 border border-venn-cobalt/20 flex items-start gap-2 text-xs">
                        <ShieldCheck className="w-4 h-4 text-venn-cobalt shrink-0 mt-0.5" />
                        <p className="text-venn-ink leading-snug">{tier.guarantee}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="font-sans text-[11px] text-center text-venn-muted">
                        Paystack or Bank Transfer · ₦0 placement fee
                      </p>
                      <button
                        type="button"
                        onClick={() => openModal(tier.id)}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-venn-cobalt hover:opacity-90 text-white transition cursor-pointer"
                      >
                        Start {tier.name} Batch
                      </button>
                    </div>
                  </div>
                }
              />
            ))}
          </div>
        </div>
      </section>

      {/* FOUNDER TRUST STRIP & FOOTER */}
      <footer className="border-t border-venn-border bg-venn-surface py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-md">
            <div className="flex items-center gap-2.5">
              <VennMark size={24} />
              <VennLogo className="h-7 w-auto" variant="white" />
            </div>
            <p className="text-xs text-venn-muted leading-relaxed">
              Built by <span className="text-venn-ink font-medium">Okechukwu Delight Joseph</span>{' '}
              to replace CV noise with live proof. If nobody in your pack fits your brief, we vet
              10 additional candidates at zero extra cost.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-venn-muted">
            <Link to="/apply" className="text-venn-ink font-medium hover:text-venn-cobalt transition">
              Are you an early-career builder? Apply →
            </Link>
            <span className="font-mono text-[11px]">© {new Date().getFullYear()} VENN</span>
          </div>
        </div>
      </footer>

      <ShortlistModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTier={selectedTier}
      />
    </div>
  );
}