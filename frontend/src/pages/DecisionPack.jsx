import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Play,
  Pause,
  Video,
  AlertCircle,
  ExternalLink,
  MessageSquare,
  Phone,
  Mail,
  ShieldCheck,
  LayoutGrid,
  Table2,
  Send,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { VennLogo } from '../components/VennMark';
import ThemeSwitch from '../components/ThemeSwitch';
import ShortlistModal from '../components/ShortlistModal';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const EASE_LUCID = [0.22, 1, 0.36, 1];
const WAVE_BARS = [
  30, 56, 78, 44, 90, 62, 38, 94, 58, 76, 46, 84, 60, 40, 72, 50, 86, 54, 36, 64,
];

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function getAverageScore(scores) {
  if (!scores) return '0.0';
  const vals = [
    scores.craftDepth,
    scores.problemSolving,
    scores.communication,
    scores.jdFit,
  ].filter((v) => typeof v === 'number');
  if (!vals.length) return '0.0';
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

function normalizeWhatsappHref(phone, candidateName, roleTitle) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  const text = encodeURIComponent(
    `Hi ${candidateName}, I just reviewed your Venn Decision Pack for ${roleTitle} and would love to schedule a quick 10-minute intro chat.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

function DecisionPackContent({ slug }) {
  const [pack, setPack] = useState(null);
  const [finalists, setFinalists] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'not_found' | 'error'
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [viewMode, setViewMode] = useState('spotlight'); // 'spotlight' | 'compare'
  const [copied, setCopied] = useState(false);

  // Interactive clip preview state (for non-R2 demo clips)
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // Action states keyed by finalist ID so switching candidates preserves unlocked info
  const [unlockedMap, setUnlockedMap] = useState({});
  const [actionBusy, setActionBusy] = useState(null); // 'connect_hire' | 'follow_up' | null
  const [actionError, setActionError] = useState('');
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpSentMap, setFollowUpSentMap] = useState({});

  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPack() {
      try {
        const res = await fetch(`${API_BASE}/api/venn/packs/${encodeURIComponent(slug)}`);
        if (cancelled) return;
        if (res.status === 404) {
          setStatus('not_found');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load decision pack.');
        if (cancelled) return;

        setPack(data.pack);
        setFinalists(data.finalists || []);
        setSelectedId(data.finalists?.[0]?.id ?? null);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err.message);
        setStatus('error');
      }
    }

    loadPack();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const active = finalists.find((f) => f.id === selectedId) || finalists[0] || null;
  const activeDuration = active?.clipDurationSec || 85;
  const hasRealVideo = Boolean(active?.clipUrl && /^https?:\/\//i.test(active.clipUrl));

  // Ticking preview scrubber for non-hosted demo clips
  useEffect(() => {
    if (!isPlaying || hasRealVideo) return;
    const id = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= activeDuration) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isPlaying, hasRealVideo, activeDuration]);

  const selectCandidate = (id) => {
    setSelectedId(id);
    setViewMode('spotlight');
    setIsPlaying(false);
    setElapsed(0);
    setFollowUpOpen(false);
    setFollowUpNote('');
    setActionError('');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked on non-HTTPS fallback
    }
  };

  const handleConnect = async (candidate, actionType, note = '') => {
    setActionError('');
    setActionBusy(actionType);
    try {
      const res = await fetch(`${API_BASE}/api/venn/packs/${encodeURIComponent(slug)}/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packCandidateId: candidate.id,
          actionType,
          founderNote: note || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not complete request.');

      if (actionType === 'connect_hire') {
        setUnlockedMap((prev) => ({ ...prev, [candidate.id]: data }));
      } else {
        setFollowUpSentMap((prev) => ({ ...prev, [candidate.id]: data.message }));
        setFollowUpNote('');
        setFollowUpOpen(false);
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setActionBusy(null);
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-venn-canvas text-venn-ink flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 text-center">
         <div className="flex justify-center">
  <VennLogo className="h-7 w-auto" />
</div>
          <div className="h-1 w-40 mx-auto rounded-full bg-venn-border overflow-hidden">
            <motion.div
              className="h-full w-1/2 rounded-full bg-venn-cobalt"
              animate={{ x: ['-100%', '220%'] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
          <p className="font-mono text-xs text-venn-muted">Loading Decision Pack...</p>
        </div>
      </div>
    );
  }

  if (status === 'not_found' || status === 'error') {
    return (
      <div className="min-h-screen bg-venn-canvas text-venn-ink flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-venn-border bg-venn-surface p-8 text-center space-y-4">
          <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
            {status === 'not_found' ? 'Pack Not Found' : 'Connection Error'}
          </p>
          <h1 className="text-xl font-semibold text-venn-ink">
            {status === 'not_found'
              ? 'This Decision Pack link does not exist.'
              : 'Could not load this Decision Pack.'}
          </h1>
          <p className="text-sm text-venn-muted">
            {status === 'not_found'
              ? 'Double-check the link shared on WhatsApp, or explore the public sample shortlist.'
              : errorMsg || 'Make sure your backend server is running and try again.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-venn-border text-xs font-semibold text-venn-ink hover:bg-venn-canvas transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Venn
            </Link>
            {slug !== 'demo' && (
              <Link
                to="/pack/demo"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-venn-cobalt text-white text-xs font-semibold hover:opacity-90 transition"
              >
                View Demo Pack
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeUnlock = active ? unlockedMap[active.id] : null;
  const activeFollowUpSent = active ? followUpSentMap[active.id] : null;
  const progressPct = Math.min(100, (elapsed / activeDuration) * 100);

  return (
    <div className="min-h-screen bg-venn-canvas text-venn-ink selection:bg-venn-cobalt selection:text-white">
      {/* STICKY PACK TOPBAR */}
      <header className="sticky top-0 z-40 bg-venn-surface/85 backdrop-blur-xl border-b border-venn-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center shrink-0 select-none">
  <VennLogo className="h-6 sm:h-7 w-auto" />
</Link>
            <span className="hidden sm:inline-block text-venn-border">/</span>
            <span className="hidden sm:inline-block font-mono text-xs text-venn-muted truncate">
              {pack.companyName}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-venn-border bg-venn-canvas text-xs font-medium text-venn-ink hover:border-venn-cobalt transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-venn-muted" />
                  <span className="hidden sm:inline">Share Pack</span>
                </>
              )}
            </button>

            <ThemeSwitch className="text-venn-ink/80! hover:text-venn-ink! hover:bg-venn-border/40!" />

            {pack.isPublic && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-venn-cobalt hover:opacity-90 active:scale-[0.98] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition cursor-pointer"
              >
                Request Your Pack
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* PUBLIC DEMO BANNER */}
        {pack.isPublic && (
          <div className="rounded-xl border border-venn-cobalt/25 bg-venn-cobalt-tint/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center gap-2.5 text-venn-ink">
              <ShieldCheck className="w-4 h-4 text-venn-cobalt shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong className="font-semibold">Public Sample Pack:</strong> Candidate contact
                details are protected here. Paid client packs unlock direct WhatsApp &amp; email on
                one click.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="shrink-0 self-start sm:self-auto font-semibold text-venn-cobalt hover:underline cursor-pointer"
            >
              Order a pack for your role →
            </button>
          </div>
        )}

        {/* PACK OVERVIEW HEADER + VIEW SWITCHER */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-venn-border pb-7">
          <div className="space-y-2.5">
            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
              Venn Decision Pack · {pack.companyName}
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-venn-ink leading-tight">
              {pack.roleTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="font-mono text-[11px] tabular-nums bg-venn-cobalt-tint text-venn-cobalt font-medium px-2.5 py-1 rounded-md">
                {pack.poolScreened} VETTED → TOP {finalists.length}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums bg-venn-surface border border-venn-border text-venn-muted px-2.5 py-1 rounded-md">
                <Clock className="w-3 h-3" /> DELIVERED IN {pack.deliveryHours}H
              </span>
              <span className="font-sans text-xs text-venn-muted px-2 py-1">
                ₦0 placement fees · Hire as many as you fit
              </span>
            </div>
          </div>

          {/* Spotlight vs Compare Table Switcher */}
          <div className="inline-flex self-start lg:self-auto p-1 rounded-xl bg-venn-surface border border-venn-border">
            <button
              type="button"
              onClick={() => setViewMode('spotlight')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'spotlight'
                  ? 'bg-venn-ink text-venn-canvas'
                  : 'text-venn-muted hover:text-venn-ink'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Finalists
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'compare'
                  ? 'bg-venn-ink text-venn-canvas'
                  : 'text-venn-muted hover:text-venn-ink'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Compare All
            </button>
          </div>
        </section>

        {/* VIEW 1: COMPARE ALL MATRIX */}
        {viewMode === 'compare' ? (
          <motion.section
            key="compare-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_LUCID }}
            className="py-3.5 px-4 sm:px-5 sticky left-0 z-10 bg-venn-surface"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-venn-border bg-venn-canvas/60 font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted">
                    <th className="py-3.5 px-4 sm:px-5 sticky left-0 z-10 bg-venn-surface">Finalist</th>
                    <th className="py-3.5 px-4">Overall</th>
                    <th className="py-3.5 px-4">Craft</th>
                    <th className="py-3.5 px-4">Solving</th>
                    <th className="py-3.5 px-4">Comms</th>
                    <th className="py-3.5 px-4">Role Fit</th>
                    <th className="py-3.5 px-4">Monthly Pay</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-venn-border text-xs">
                  {finalists.map((c) => {
                    const avg = getAverageScore(c.scores);
                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-venn-canvas/50 transition-colors"
                      >
                        <td className="py-4 px-4 sm:px-5 sticky left-0 z-10 bg-venn-surface">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[11px] font-semibold text-venn-muted">
                              #0{c.rank}
                            </span>
                            <div>
                              <p className="font-semibold text-venn-ink whitespace-nowrap">{c.fullName}</p>
                              <p className="text-[11px] text-venn-muted">{c.city}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-mono font-semibold tabular-nums bg-venn-cobalt-tint text-venn-cobalt px-2 py-0.5 rounded-md">
                            {avg}
                          </span>
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-venn-ink">
                          {c.scores?.craftDepth ?? '—'}
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-venn-ink">
                          {typeof c.scores?.problemSolving === 'number' ? c.scores.problemSolving.toFixed(1) : '—'}
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-venn-ink">
                          {c.scores?.communication ?? '—'}
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-venn-ink">
                          {c.scores?.jdFit ?? '—'}
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-venn-ink whitespace-nowrap">
                          {c.salaryFit}
                        </td>
                        <td className="py-4 px-4 text-venn-muted whitespace-nowrap">
                          {c.nyscLabel}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => selectCandidate(c.id)}
                            className="inline-flex items-center gap-1 font-semibold text-venn-cobalt hover:underline cursor-pointer"
                          >
                            Open <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.section>
        ) : (
          /* VIEW 2: SPOTLIGHT ROSTER + DEEP-DIVE INSPECTOR */
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT RAIL: Ranked Finalist Selector */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-2.5">
              <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-muted px-1">
                Ranked Shortlist ({finalists.length})
              </p>

             <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-2 lg:pb-0 -mx-4 px-4 lg:mx-0 lg:px-0">
                {finalists.map((c) => {
                  const isSelected = active?.id === c.id;
                  const avg = getAverageScore(c.scores);
                  const isUnlocked = Boolean(unlockedMap[c.id]);

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCandidate(c.id)}
                      className={`min-w-[240px] sm:min-w-[260px] lg:min-w-0 lg:w-full shrink-0 snap-start text-left p-3.5 sm:p-4 rounded-xl border transition cursor-pointer ${
                        isSelected
                          ? 'bg-venn-surface border-venn-cobalt shadow-[0_12px_32px_-18px_rgba(0,71,255,0.28)]'
                          : 'bg-venn-surface/60 border-venn-border hover:border-venn-ink/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg font-display font-semibold text-xs flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-venn-cobalt text-white'
                                : 'bg-venn-canvas border border-venn-border text-venn-ink'
                            }`}
                          >
                            {getInitials(c.fullName)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] font-semibold text-venn-muted">
                                #0{c.rank}
                              </span>
                              <p className="font-display font-semibold text-sm text-venn-ink truncate">
                                {c.fullName}
                              </p>
                            </div>
                            <p className="text-[11px] text-venn-muted truncate mt-0.5">
                              {c.city} · {c.salaryFit}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`font-mono text-xs tabular-nums font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                            isSelected
                              ? 'bg-venn-cobalt-tint text-venn-cobalt'
                              : 'bg-venn-canvas text-venn-ink'
                          }`}
                        >
                          {avg}
                        </span>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-venn-border/70 flex items-center justify-between text-[11px]">
                        <span className="text-venn-muted truncate">{c.nyscLabel}</span>
                        {isUnlocked ? (
                          <span className="font-mono text-[10px] text-venn-cobalt font-semibold shrink-0">
                            CONNECTED ✓
                          </span>
                        ) : c.verifiedBadge ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                            <Check className="w-3 h-3" /> {c.verifiedBadge}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* RIGHT PANEL: Active Finalist Decision Card */}
            {active && (
              <div className="lg:col-span-8">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={active.id}
                    initial={{ opacity: 0, y: 10, filter: 'blur(3px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -8, filter: 'blur(3px)' }}
                    transition={{ duration: 0.24, ease: EASE_LUCID }}
                    className="rounded-2xl border border-venn-border bg-venn-surface overflow-hidden shadow-[0_20px_60px_-28px_rgba(15,17,21,0.12)]"
                  >
                    {/* Candidate Identity Header */}
                    <div className="p-6 sm:p-7 border-b border-venn-border flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-venn-cobalt bg-venn-cobalt-tint px-2 py-0.5 rounded-md">
                            FINALIST #0{active.rank}
                          </span>
                          {active.verifiedBadge && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 px-2 py-0.5 rounded-md">
                              <Check className="w-3 h-3" /> {active.verifiedBadge}
                            </span>
                          )}
                        </div>
                        <h2 className="text-2xl font-semibold text-venn-ink">{active.fullName}</h2>
                        <p className="text-sm text-venn-muted">{active.roleLabel}</p>
                        <p className="text-xs text-venn-muted pt-0.5">
                          {active.city} · {active.nyscLabel} ·{' '}
                          <span className="font-mono tabular-nums font-medium text-venn-ink">
                            {active.salaryFit}
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted">
                          Venn Score
                        </p>
                        <p className="font-mono text-3xl font-semibold tabular-nums text-venn-ink mt-0.5">
                          {getAverageScore(active.scores)}
                          <span className="text-sm font-normal text-venn-muted">/10</span>
                        </p>
                      </div>
                    </div>

                    <div className="p-6 sm:p-7 space-y-6">
                      {/* 90-SECOND DEFENSE CLIP PLAYER */}
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted">
                            90-Second Live Defense Clip
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-venn-muted">
                            {hasRealVideo
                              ? formatClock(activeDuration)
                              : `${formatClock(elapsed)} / ${formatClock(activeDuration)}`}
                          </span>
                        </div>

                        {hasRealVideo ? (
                          <div className="rounded-xl overflow-hidden bg-[#0B0D12] border border-white/10">
                            <video
                              src={active.clipUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full aspect-video bg-black"
                            />
                            <div className="px-4 py-3 border-t border-white/10 text-xs text-white/80">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-[#336DFF] mr-2">
                                PROMPT:
                              </span>
                              &ldquo;{active.clipPrompt}&rdquo;
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl bg-[#0B0D12] border border-white/10 p-5 text-white space-y-4">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-white/85 bg-white/10 px-2.5 py-1 rounded-md">
                                <Video className="w-3 h-3 text-[#336DFF]" /> Live Work Review
                              </span>
                              <span className="font-mono text-[10px] text-emerald-400">
                                {isPlaying ? 'PLAYING PREVIEW' : 'OWNER VERIFIED'}
                              </span>
                            </div>

                            <div className="flex items-center gap-4">
                              <button
                                type="button"
                                onClick={() => setIsPlaying((p) => !p)}
                                aria-label={isPlaying ? 'Pause clip preview' : 'Play clip preview'}
                                className="w-12 h-12 rounded-full bg-white text-[#0F1115] hover:bg-venn-cobalt hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer shadow-lg"
                              >
                                {isPlaying ? (
                                  <Pause className="w-5 h-5 fill-current" />
                                ) : (
                                  <Play className="w-5 h-5 ml-0.5 fill-current" />
                                )}
                              </button>

                              <div className="min-w-0 flex-1 space-y-2.5">
                                <p className="text-xs sm:text-sm font-medium text-white/95 leading-snug">
                                  Q: &ldquo;{active.clipPrompt}&rdquo;
                                </p>
                                <div className="flex items-end gap-[3px] h-8">
                                  {WAVE_BARS.map((height, idx) => {
                                    const barPct = ((idx + 1) / WAVE_BARS.length) * 100;
                                    const lit = barPct <= progressPct;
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
                                          lit ? 'bg-[#336DFF]' : 'bg-white/25'
                                        }`}
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <p className="text-[11px] text-white/55 border-t border-white/10 pt-3">
                              In paid client packs, this streams the candidate&apos;s screen-shared
                              90-second defense clip directly from Cloudflare R2.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* 4-METRIC SCORECARD */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          { label: 'Craft Depth', value: active.scores?.craftDepth },
                          { label: 'Problem Solving', value: active.scores?.problemSolving },
                          { label: 'Communication', value: active.scores?.communication },
                          { label: 'Role Fit', value: active.scores?.jdFit },
                        ].map((metric) => {
                          const num = Number(metric.value || 0);
                          return (
                            <div
                              key={metric.label}
                              className="p-3.5 rounded-xl bg-venn-canvas border border-venn-border space-y-2"
                            >
                              <p className="text-[11px] text-venn-muted">{metric.label}</p>
                              <p className="font-mono text-lg font-semibold tabular-nums text-venn-ink">
                                {num.toFixed(1)}
                                <span className="text-xs font-normal text-venn-muted">/10</span>
                              </p>
                              <div className="h-1 w-full rounded-full bg-venn-border overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-venn-cobalt"
                                  style={{ width: `${Math.min(100, num * 10)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* VERDICT & HONEST WATCH-OUT */}
                      <div className="space-y-3">
                        <div className="p-4 rounded-xl bg-venn-canvas border border-venn-border">
                          <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-cobalt mb-1.5">
                            Venn Verdict
                          </p>
                          <p className="text-sm text-venn-ink leading-relaxed">{active.verdict}</p>
                        </div>

                        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-950 dark:text-amber-200">
                          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            <span className="font-semibold">Honest Watch-out:</span>{' '}
                            {active.watchoutNote}
                          </p>
                        </div>
                      </div>

                      {/* VERIFIED WORK LINKS */}
                      {Array.isArray(active.verifiedLinks) && active.verifiedLinks.length > 0 && (
                        <div>
                          <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted mb-2">
                            Verified Proof Links
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {active.verifiedLinks.map((link) => (
                              <a
                                key={link.label}
                                href={link.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-venn-canvas border border-venn-border hover:border-venn-cobalt text-xs font-medium text-venn-ink transition"
                              >
                                {link.label}
                                <ExternalLink className="w-3 h-3 text-venn-muted" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* ERROR FEEDBACK */}
                      {actionError && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400">
                          {actionError}
                        </div>
                      )}

                      {/* UNLOCKED CONTACT CARD (LIVE OR DEMO RESPONSE) */}
                      <AnimatePresence initial={false}>
                        {activeUnlock && (
                          <motion.div
                            initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
                            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.24, ease: EASE_LUCID }}
                            className="p-4 rounded-xl border border-venn-cobalt/35 bg-venn-cobalt-tint/60 space-y-3"
                          >
                            <div className="flex items-start gap-2.5 text-xs text-venn-ink">
                              <CheckCircle2 className="w-4 h-4 text-venn-cobalt shrink-0 mt-0.5" />
                              <p className="leading-relaxed">{activeUnlock.message}</p>
                            </div>

                            {activeUnlock.mode === 'live' && activeUnlock.contact ? (
                              <div className="flex flex-wrap gap-2.5 pt-1">
                                {activeUnlock.contact.whatsapp && (
                                  <a
                                    href={normalizeWhatsappHref(
                                      activeUnlock.contact.whatsapp,
                                      activeUnlock.contact.fullName,
                                      pack.roleTitle
                                    )}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-venn-cobalt text-white text-xs font-semibold hover:opacity-90 transition"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    WhatsApp {activeUnlock.contact.whatsapp}
                                  </a>
                                )}
                                {activeUnlock.contact.email && (
                                  <a
                                    href={`mailto:${activeUnlock.contact.email}`}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-venn-surface border border-venn-border text-venn-ink text-xs font-semibold hover:border-venn-cobalt transition"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                    {activeUnlock.contact.email}
                                  </a>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-venn-cobalt text-white text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                              >
                                Request a Live Pack for Your Role
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* FOLLOW-UP SENT CONFIRMATION */}
                      {activeFollowUpSent && (
                        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Follow-up note sent to Venn—we&apos;ll get back to you on WhatsApp
                            shortly.
                          </span>
                        </div>
                      )}

                      {/* INLINE FOLLOW-UP NOTE DRAWER */}
                      <AnimatePresence initial={false}>
                        {followUpOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.24, ease: EASE_LUCID }}
                            className="overflow-hidden"
                          >
                            <div className="p-4 rounded-xl bg-venn-canvas border border-venn-border space-y-3">
                              <label className="block text-xs font-medium text-venn-ink">
                                What should we clarify with {active.fullName} before you speak?
                              </label>
                              <textarea
                                rows={2}
                                value={followUpNote}
                                onChange={(e) => setFollowUpNote(e.target.value)}
                                placeholder="e.g. Confirm whether they can work hybrid in Lekki 2 days a week."
                                className="w-full rounded-xl border border-venn-border bg-venn-surface text-venn-ink px-3.5 py-2.5 text-sm focus:outline-none focus:border-venn-cobalt"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setFollowUpOpen(false)}
                                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-venn-muted hover:text-venn-ink transition cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={!followUpNote.trim() || actionBusy === 'follow_up'}
                                  onClick={() =>
                                    handleConnect(active, 'follow_up', followUpNote.trim())
                                  }
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-venn-ink text-venn-canvas text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  {actionBusy === 'follow_up' ? 'Sending...' : 'Send Note'}
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* PRIMARY ACTION FOOTER */}
                      <div className="pt-4 border-t border-venn-border flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <button
                          type="button"
                          disabled={actionBusy === 'connect_hire'}
                          onClick={() => handleConnect(active, 'connect_hire')}
                          className="flex-1 inline-flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 active:scale-[0.985] disabled:opacity-60 text-white text-sm font-semibold py-3 px-5 rounded-xl transition cursor-pointer"
                        >
                          {actionBusy === 'connect_hire'
                            ? 'Unlocking Contact...'
                            : activeUnlock
                              ? 'Contact Unlocked'
                              : `Connect & Hire ${active.fullName.split(' ')[0]}`}
                          <ArrowUpRight className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setFollowUpOpen((prev) => !prev)}
                          className="inline-flex items-center justify-center gap-2 bg-venn-canvas hover:border-venn-ink/40 border border-venn-border text-venn-ink text-sm font-semibold py-3 px-5 rounded-xl transition cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4 text-venn-muted" />
                          Ask a Quick Follow-Up
                        </button>
                      </div>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </div>
            )}
          </section>
        )}
      </main>

      <ShortlistModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTier="priority_120k"
      />
    </div>
  );
}

export default function DecisionPack() {
  const { slug } = useParams();
  return <DecisionPackContent key={slug} slug={slug} />;
}