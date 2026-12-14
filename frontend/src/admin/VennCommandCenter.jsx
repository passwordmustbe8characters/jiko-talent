import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Briefcase,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Filter,
  Layers,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { api } from './api';

const CAL_INTERVIEW_URL =
  import.meta.env.VITE_CAL_INTERVIEW_URL || 'https://cal.com/delight-joseph-c10qlc/interview';

const TRACK_LABELS = {
  frontend: 'Frontend',
  backend: 'Backend',
  fullstack: 'Full-Stack',
  ui_ux: 'UI/UX Design',
  brand_design: 'Brand Design',
  data_bi: 'Data & BI',
  ai_ops: 'AI Ops',
  growth: 'Growth',
  other: 'Custom Role',
  qa_support: 'QA & Tech Support',
  unspecified: 'Other',
};

const TIER_LABELS = {
  pilot_50k: 'Pilot · ₦50k',
  single_75k: 'Single Role · ₦75k',
  priority_120k: 'Priority 24h · ₦120k',
  cohort_220k: 'Team Cohort · ₦220k',
};

const STATUS_STYLES = {
  new: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-800 border-blue-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  delivered: 'bg-purple-50 text-purple-800 border-purple-200',
};

const BUILDER_STAGE_STYLES = {
  signed_up: 'bg-slate-50 text-slate-700 border-slate-200',
  matched: 'bg-blue-50 text-blue-700 border-blue-200',
  interviewed: 'bg-amber-50 text-amber-800 border-amber-200',
  hired: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const STAGE_ORDER = {
  signed_up: 0,
  matched: 1,
  interviewed: 2,
  hired: 3,
};

function parseSkillTags(raw) {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeSkillToken(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\.js$/i, '')
    .replace(/[^a-z0-9+#/]+/g, ' ')
    .trim();
}

function skillsOverlap(builderSkill, targetTag) {
  const a = normalizeSkillToken(builderSkill);
  const b = normalizeSkillToken(targetTag);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 3 && b.includes(a)) return true;
  if (b.length >= 3 && a.includes(b)) return true;
  return false;
}

function makeEmptyCandidate() {
  return {
    uid: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    studentId: null,
    name: '',
    headline: '',
    city: '',
    nyscStatus: '',
    salaryExpectation: '',
    institution: '',
    courseOfStudy: '',
    skills: '',
    projectTitle: '',
    githubLink: '',
    driveLink: '',
    docVerified: false,
    verifiedCredentialLabel: '',
    fitScore: 92,
    craftScore: 94,
    whyShortlisted: '',
    watchout: '',
    clipUrl: '',
  };
}

function buildCalInterviewUrl(builder) {
  const url = new URL(CAL_INTERVIEW_URL);
  if (builder?.name) url.searchParams.set('name', builder.name.trim());
  if (builder?.email) url.searchParams.set('email', builder.email.trim());
  const primaryProject = (builder?.githubLink || builder?.driveLink || '').trim();
  if (primaryProject) url.searchParams.set('project_link', primaryProject);
  return url.toString();
}

function normalizeWhatsAppDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}

function buildWhatsAppInviteUrl(builder) {
  const digits = normalizeWhatsAppDigits(builder?.whatsappNumber);
  if (!digits) return null;

  const firstName = (builder?.name || '').trim().split(/\s+/)[0] || 'there';
  const project = (builder?.projectTitle || '').trim();
  const projectClause = project ? ` (${project})` : '';
  const bookingUrl = buildCalInterviewUrl(builder);

  const message =
    `Hey ${firstName}, Delight from Venn here.\n\n` +
    `Checked out your submission${projectClause} — looks solid. Next step to get verified and put in front of hiring teams is a quick 10-minute live walkthrough where you share your screen and show us how you built it (no CV or trivia questions, just your real work).\n\n` +
    `Pick any 10-min slot that works for you here:\n${bookingUrl}\n\n` +
    `Make sure you can share your screen on the call. See you on there!`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export default function VennCommandCenter() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'builders' | 'packs' | 'verifications'
  const [trackFilter, setTrackFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [generatingFor, setGeneratingFor] = useState(null);
  const [updatingStageId, setUpdatingStageId] = useState(null);

  // Horizontal KPI Rail Scroll State
  const kpiRailRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Tag-Based Shortlist Matching State
  const [matchContext, setMatchContext] = useState(null);

  // Decision Pack Creator State
  const [packForm, setPackForm] = useState({
    requestId: '',
    companyName: '',
    roleTitle: '',
    track: 'fullstack',
    slug: '',
    summaryNote: '',
    markDelivered: true,
  });
  const [packCandidates, setPackCandidates] = useState([]);
  const [builderPickerId, setBuilderPickerId] = useState('');
  const [publishingPack, setPublishingPack] = useState(false);
  const [publishedPackUrl, setPublishedPackUrl] = useState('');

  const updateRailArrows = useCallback(() => {
    const el = kpiRailRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  }, []);

  const scrollKpiRail = (dir) => {
    const el = kpiRailRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  useEffect(() => {
    updateRailArrows();
    window.addEventListener('resize', updateRailArrows);
    return () => window.removeEventListener('resize', updateRailArrows);
  }, [data, updateRailArrows]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api('/venn/overview');
      setData(res);
    } catch (err) {
      setError(err.message || 'Could not load Venn telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitialOverview = async () => {
      try {
        const res = await api('/venn/overview');
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load Venn telemetry.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadInitialOverview();

    return () => {
      cancelled = true;
    };
  }, []);

  const copyText = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      // Clipboard fallback
    }
  };

  const handleStatusChange = async (requestId, nextStatus) => {
    try {
      await api(`/venn/requests/${requestId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setData((prev) => {
        if (!prev) return prev;
        const updatedRequests = prev.requests.map((r) =>
          r.id === requestId ? { ...r, status: nextStatus } : r
        );
        return {
          ...prev,
          stats: {
            ...prev.stats,
            newRequests: updatedRequests.filter((r) => r.status === 'new').length,
          },
          requests: updatedRequests,
        };
      });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBuilderStageChange = async (builder, nextStage) => {
    let hiredCompany = builder.hiredCompany || '';

    if (nextStage === 'hired') {
      const entered = window.prompt(
        `Which company hired ${builder.name}? (Optional — press OK to skip)`,
        hiredCompany
      );
      if (entered === null) return; // Admin cancelled
      hiredCompany = entered.trim();
    } else if (builder.pipelineStatus === 'hired') {
      hiredCompany = '';
    }

    setUpdatingStageId(builder.id);
    try {
      await api(`/venn/builders/${builder.id}/stage`, {
        method: 'PATCH',
        body: { pipelineStatus: nextStage, hiredCompany },
      });

      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          builders: prev.builders.map((b) =>
            b.id === builder.id
              ? { ...b, pipelineStatus: nextStage, hiredCompany: hiredCompany || null }
              : b
          ),
        };
      });
    } catch (err) {
      alert(err.message || 'Could not update builder stage.');
    } finally {
      setUpdatingStageId(null);
    }
  };

  const handleGenerateVerifyLink = async (builder) => {
    setGeneratingFor(builder.id);
    try {
      const res = await api('/venn/verify/create', {
        method: 'POST',
        body: {
          candidateName: builder.name,
          candidateEmail: builder.email,
          roleContext: `${TRACK_LABELS[builder.track] || builder.track || 'Early-Career'} Shortlist`,
        },
      });
      await copyText(res.verifyUrl, `builder-${builder.id}`);
      loadOverview();
    } catch (err) {
      alert(err.message);
    } finally {
      setGeneratingFor(null);
    }
  };

  const handleStartTagMatch = (req) => {
    const reqTrack = (req.track || '').toLowerCase();
    const skillTags = parseSkillTags(req.mustHaveSkills);

    setTrackFilter('all');
    setStageFilter('all');
    setSearch('');
    setMatchContext({
      requestId: req.id,
      companyName: req.companyName,
      roleTitle: req.roleTitle,
      track: reqTrack,
      enforceTrack: Boolean(reqTrack),
      includeFullstack: reqTrack === 'frontend' || reqTrack === 'backend',
      workMode: req.workMode || '',
      budgetRange: req.budgetRange || '',
      allSkills: skillTags,
      activeSkills: skillTags,
      requireSkillOverlap: false,
    });
    setActiveTab('builders');
  };

  const toggleMatchSkillTag = (skill) => {
    setMatchContext((prev) => {
      if (!prev) return prev;
      const exists = prev.activeSkills.includes(skill);
      const nextSkills = exists
        ? prev.activeSkills.filter((s) => s !== skill)
        : [...prev.activeSkills, skill];
      return { ...prev, activeSkills: nextSkills };
    });
  };

  const handlePrefillFromRequest = (reqId) => {
    if (!reqId) {
      setPackForm((prev) => ({ ...prev, requestId: '' }));
      return;
    }
    const req = data?.requests?.find((r) => String(r.id) === String(reqId));
    if (!req) return;
    setPackForm((prev) => ({
      ...prev,
      requestId: String(req.id),
      companyName: req.companyName || '',
      roleTitle: req.roleTitle || '',
      track: req.track || 'fullstack',
      summaryNote: `Curated ${TRACK_LABELS[req.track] || req.track} shortlist for ${req.companyName} (${req.roleTitle}) — screened via 10-minute live project walkthroughs.`,
    }));
  };

  const handleAddBuilderToPack = (builderId, linkedRequestId = null) => {
    if (!builderId || packCandidates.length >= 5) return;
    const b = data?.builders?.find((item) => String(item.id) === String(builderId));
    if (!b) return;

    if (linkedRequestId && String(packForm.requestId) !== String(linkedRequestId)) {
      handlePrefillFromRequest(linkedRequestId);
    }

    if (packCandidates.some((c) => c.studentId === b.id)) {
      alert(`${b.name} is already in this Decision Pack.`);
      return;
    }

    setPackCandidates((prev) => [
      ...prev,
      {
        uid: `${Date.now()}_${b.id}`,
        studentId: b.id,
        name: b.name || '',
        headline: b.targetRole || b.roleInProject || TRACK_LABELS[b.track] || '',
        city: b.city || '',
        nyscStatus: b.nyscStatus || '',
        salaryExpectation: b.salaryExpectation || '',
        institution: b.institution || '',
        courseOfStudy: b.courseOfStudy || '',
        skills: b.skills || '',
        projectTitle: b.projectTitle || '',
        githubLink: b.githubLink || '',
        driveLink: b.driveLink || '',
        docVerified: Boolean(b.docVerified || b.academicVerified),
        verifiedCredentialLabel: b.verifiedCredentialLabel || '',
        fitScore: 92,
        craftScore: 94,
        whyShortlisted: `Shipped ${b.projectTitle || 'production work'} (${b.roleInProject || 'Builder'}). Verified live walkthrough.`,
        watchout: '',
        clipUrl: '',
      },
    ]);
    setBuilderPickerId('');
  };

  const handleAddManualCandidate = () => {
    if (packCandidates.length >= 5) return;
    setPackCandidates((prev) => [...prev, makeEmptyCandidate()]);
  };

  const updateCandidate = (uid, field, value) => {
    setPackCandidates((prev) =>
      prev.map((c) => (c.uid === uid ? { ...c, [field]: value } : c))
    );
  };

  const moveCandidate = (index, dir) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= packCandidates.length) return;
    setPackCandidates((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeCandidate = (uid) => {
    setPackCandidates((prev) => prev.filter((c) => c.uid !== uid));
  };

  const handlePublishPack = async (e) => {
    e.preventDefault();
    if (!packForm.companyName.trim() || !packForm.roleTitle.trim()) {
      alert('Enter the company name and role title.');
      return;
    }
    if (packCandidates.length === 0) {
      alert('Add at least 1 builder to this Decision Pack.');
      return;
    }
    if (packCandidates.some((c) => !c.name.trim())) {
      alert('Every finalist card must have a builder name.');
      return;
    }

    setPublishingPack(true);
    setPublishedPackUrl('');
    try {
      const res = await api('/venn/packs', {
        method: 'POST',
        body: {
          ...packForm,
          candidates: packCandidates,
        },
      });
      const liveUrl = `${window.location.origin}/pack/${res.pack.slug}`;
      setPublishedPackUrl(liveUrl);
      await copyText(liveUrl, 'published-pack');
      setPackForm({
        requestId: '',
        companyName: '',
        roleTitle: '',
        track: 'fullstack',
        slug: '',
        summaryNote: '',
        markDelivered: true,
      });
      setPackCandidates([]);
      loadOverview();
    } catch (err) {
      alert(err.message || 'Failed to publish Decision Pack.');
    } finally {
      setPublishingPack(false);
    }
  };

  const funnelMetrics = useMemo(() => {
    const builders = data?.builders || [];
    const requests = data?.requests || [];
    const packs = data?.packs || [];

    const stageRank = (b) => STAGE_ORDER[b.pipelineStatus || 'signed_up'] ?? 0;

    const totalSignups = builders.length;
    const matchedCount = builders.filter((b) => stageRank(b) >= 1).length;
    const interviewedCount = builders.filter((b) => stageRank(b) >= 2).length;
    const hiredCount = builders.filter((b) => stageRank(b) >= 3).length;

    const servicedClientsSet = new Set();
    packs.forEach((p) => {
      const name = String(p.companyName || '').trim().toLowerCase();
      if (name) servicedClientsSet.add(name);
    });
    requests.forEach((r) => {
      if (r.status === 'delivered' || r.status === 'paid') {
        const name = String(r.companyName || '').trim().toLowerCase();
        if (name) servicedClientsSet.add(name);
      }
    });

    return {
      totalSignups,
      matchedCount,
      interviewedCount,
      packsProduced: packs.length,
      clientsServiced: servicedClientsSet.size,
      hiredCount,
    };
  }, [data]);

  const buildersBySource = useMemo(() => {
    const counts = {};
    (data?.builders || []).forEach((b) => {
      const src = String(b.referralSource || 'Direct').trim() || 'Direct';
      counts[src] = (counts[src] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [data]);

  const filteredRequests = useMemo(() => {
    if (!data?.requests) return [];
    return data.requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (trackFilter !== 'all' && (r.track || '').toLowerCase() !== trackFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.companyName} ${r.contactName} ${r.roleTitle} ${r.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, statusFilter, trackFilter, search]);

  const filteredBuilders = useMemo(() => {
    if (!data?.builders) return [];

    const enriched = data.builders.map((b) => {
      const builderSkills = parseSkillTags(b.skills);
      if (!matchContext) {
        return { ...b, _builderSkills: builderSkills, _matchedTags: [], _matchScore: 0 };
      }

      const matchedTags = matchContext.activeSkills.filter((reqSkill) =>
        builderSkills.some((bs) => skillsOverlap(bs, reqSkill))
      );

      return {
        ...b,
        _builderSkills: builderSkills,
        _matchedTags: matchedTags,
        _matchScore: matchedTags.length,
      };
    });

    const filtered = enriched.filter((b) => {
      const bTrack = (b.track || '').toLowerCase();
      const bStage = b.pipelineStatus || 'signed_up';

      if (stageFilter !== 'all' && bStage !== stageFilter) {
        return false;
      }

      if (matchContext) {
        if (matchContext.enforceTrack && matchContext.track) {
          const directMatch = bTrack === matchContext.track;
          const fullstackMatch = matchContext.includeFullstack && bTrack === 'fullstack';
          if (!directMatch && !fullstackMatch) return false;
        }
        if (
          matchContext.requireSkillOverlap &&
          matchContext.activeSkills.length > 0 &&
          b._matchScore === 0
        ) {
          return false;
        }
      } else if (trackFilter !== 'all' && bTrack !== trackFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${b.name} ${b.email} ${b.city || ''} ${b.willingToRelocate || ''} ${b.targetRole || ''} ${b.hiredCompany || ''} ${b.institution || ''} ${b.courseOfStudy || ''} ${b.skills || ''} ${b.roleInProject || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    if (matchContext) {
      return filtered.sort((a, b) => {
        if (b._matchScore !== a._matchScore) return b._matchScore - a._matchScore;
        const aExact = (a.track || '').toLowerCase() === matchContext.track ? 1 : 0;
        const bExact = (b.track || '').toLowerCase() === matchContext.track ? 1 : 0;
        return bExact - aExact;
      });
    }

    return filtered;
  }, [data, matchContext, trackFilter, stageFilter, search]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading Venn Command Center...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 flex items-center justify-between">
        <span>{error}</span>
        <button
          onClick={loadOverview}
          className="rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { stats, breakdowns, verifications } = data;

  const kpiCards = [
    {
      id: 'signups',
      label: 'Builder Sign-ups',
      value: funnelMetrics.totalSignups,
      sub: `${stats.verifiedBuilders} verified profiles`,
      icon: Users,
      accent: 'text-slate-900',
      onClick: () => {
        setMatchContext(null);
        setStageFilter('all');
        setActiveTab('builders');
      },
    },
    {
      id: 'matched',
      label: 'Matched Candidates',
      value: funnelMetrics.matchedCount,
      sub: 'Shortlisted against client briefs',
      icon: UserCheck,
      accent: 'text-blue-700',
      onClick: () => {
        setMatchContext(null);
        setStageFilter('matched');
        setActiveTab('builders');
      },
    },
    {
      id: 'interviewed',
      label: 'Interviewed by Us',
      value: funnelMetrics.interviewedCount,
      sub: 'Passed 10-min live walkthrough',
      icon: Video,
      accent: 'text-amber-700',
      onClick: () => {
        setMatchContext(null);
        setStageFilter('interviewed');
        setActiveTab('builders');
      },
    },
    {
      id: 'packs',
      label: 'Decision Packs Produced',
      value: funnelMetrics.packsProduced,
      sub: `${stats.totalConnections} founder connect clicks`,
      icon: Layers,
      accent: 'text-slate-900',
      onClick: () => setActiveTab('packs'),
    },
    {
      id: 'clients',
      label: 'Clients Serviced',
      value: funnelMetrics.clientsServiced,
      sub: `${stats.totalRequests} total shortlist requests`,
      icon: Building2,
      accent: 'text-indigo-700',
      onClick: () => setActiveTab('requests'),
    },
    {
      id: 'hired',
      label: 'Students Hired',
      value: funnelMetrics.hiredCount,
      sub: 'Placed with hiring teams',
      icon: Award,
      accent: 'text-emerald-700',
      onClick: () => {
        setMatchContext(null);
        setStageFilter('hired');
        setActiveTab('builders');
      },
    },
    {
      id: 'requests',
      label: 'Shortlist Requests',
      value: stats.totalRequests,
      sub: `${stats.newRequests} new awaiting review`,
      subClass: stats.newRequests > 0 ? 'font-bold text-amber-700' : 'text-slate-500',
      icon: Briefcase,
      accent: 'text-slate-900',
      onClick: () => setActiveTab('requests'),
    },
    {
      id: 'verifications',
      label: 'Zero-Storage Checks',
      value: verifications.filter((v) => v.status === 'verified').length,
      suffix: `/${verifications.length}`,
      sub: 'SHA-256 RAM verified',
      icon: ShieldCheck,
      accent: 'text-slate-900',
      onClick: () => setActiveTab('verifications'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-bold text-xl text-slate-900 font-['Sora',_sans-serif]">
            Venn Command Center
          </h1>
          <p className="text-xs text-slate-500">
            Monitor sign-ups, matched &amp; interviewed builders, Decision Packs, clients serviced &amp; hires
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('packs')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Decision Pack
          </button>
          <button
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-slate-300 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Horizontal Scroll KPI Rail (Clipped Viewport — Off-screen Cards Stay Hidden Until Scrolled) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Pipeline Metrics · Scroll horizontally ({kpiCards.length} cards)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollKpiRail(-1)}
              disabled={!canScrollLeft}
              aria-label="Scroll metrics left"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-slate-400 disabled:opacity-30 cursor-pointer disabled:cursor-default transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollKpiRail(1)}
              disabled={!canScrollRight}
              aria-label="Scroll metrics right"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-slate-400 disabled:opacity-30 cursor-pointer disabled:cursor-default transition"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl">
          <div
            ref={kpiRailRef}
            onScroll={updateRailArrows}
            className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={card.onClick}
                  className="shrink-0 w-[225px] sm:w-[250px] snap-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-blue-400 hover:shadow-sm transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-bold truncate pr-2">{card.label}</span>
                    <Icon className="h-4 w-4 shrink-0" />
                  </div>
                  <p
                    className={`mt-2 font-bold text-2xl tabular-nums font-['Sora',_sans-serif] ${card.accent}`}
                  >
                    {card.value}
                    {card.suffix && (
                      <span className="text-sm font-normal text-slate-400">{card.suffix}</span>
                    )}
                  </p>
                  <p className={`mt-0.5 text-[11px] truncate ${card.subClass || 'text-slate-500'}`}>
                    {card.sub}
                  </p>
                </button>
              );
            })}
          </div>

          {canScrollLeft && (
            <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#F4F4F0] to-transparent" />
          )}
          {canScrollRight && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#F4F4F0] to-transparent" />
          )}
        </div>
      </div>

      {/* Category Breakdown Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Builder Sign-ups by Category
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(breakdowns.buildersByTrack).length === 0 ? (
              <p className="text-xs text-slate-500">No builder sign-ups yet.</p>
            ) : (
              Object.entries(breakdowns.buildersByTrack)
                .sort((a, b) => b[1] - a[1])
                .map(([track, count]) => (
                  <button
                    key={track}
                    onClick={() => {
                      setMatchContext(null);
                      setActiveTab('builders');
                      setTrackFilter(trackFilter === track ? 'all' : track);
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      !matchContext && trackFilter === track
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-[#F4F4F0] text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{TRACK_LABELS[track] || track}</span>
                    <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[11px] tabular-nums">
                      {count}
                    </span>
                  </button>
                ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Shortlist Requests by Track &amp; Tier
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(breakdowns.requestsByTrack).length === 0 ? (
              <p className="text-xs text-slate-500">No employer shortlist requests yet.</p>
            ) : (
              Object.entries(breakdowns.requestsByTrack)
                .sort((a, b) => b[1] - a[1])
                .map(([track, count]) => (
                  <button
                    key={track}
                    onClick={() => {
                      setActiveTab('requests');
                      setTrackFilter(trackFilter === track ? 'all' : track);
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      trackFilter === track
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-[#F4F4F0] text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{TRACK_LABELS[track] || track}</span>
                    <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[11px] tabular-nums">
                      {count}
                    </span>
                  </button>
                ))
            )}
          </div>
          {Object.keys(breakdowns.requestsByTier).length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-500">
              {Object.entries(breakdowns.requestsByTier).map(([tier, count]) => (
                <span key={tier} className="rounded-lg bg-[#F4F4F0] px-2 py-1">
                  {TIER_LABELS[tier] || tier}: <strong className="text-slate-800">{count}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {buildersBySource.length > 0 && (
          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Sources:
            </span>
            {buildersBySource.map(([source, count]) => (
              <span key={source} className="rounded-lg bg-[#F4F4F0] px-2 py-1">
                {source}: <strong className="text-slate-800">{count}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Sub-Tabs & Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: 'requests', label: `Shortlist Requests (${data.requests.length})` },
            { id: 'builders', label: `Builder Sign-ups (${data.builders.length})` },
            { id: 'packs', label: `Decision Packs (${data.packs.length})` },
            { id: 'verifications', label: `Verifications (${verifications.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === 'requests' || activeTab === 'builders') && (
          <div className="flex flex-wrap items-center gap-2">
            {!matchContext && trackFilter !== 'all' && (
              <button
                onClick={() => setTrackFilter('all')}
                className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 cursor-pointer"
              >
                Track: {TRACK_LABELS[trackFilter] || trackFilter} ×
              </button>
            )}

            {activeTab === 'requests' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="confirmed">Confirmed</option>
                <option value="paid">Paid</option>
                <option value="delivered">Delivered</option>
              </select>
            )}

            {activeTab === 'builders' && (
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none"
              >
                <option value="all">All Stages</option>
                <option value="signed_up">Signed Up</option>
                <option value="matched">Matched</option>
                <option value="interviewed">Interviewed</option>
                <option value="hired">Hired</option>
              </select>
            )}

            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, role, skills, city..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-slate-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: SHORTLIST REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-3">
          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No shortlist requests match your current filter.
            </div>
          ) : (
            filteredRequests.map((req) => {
              const reqSkills = parseSkillTags(req.mustHaveSkills);
              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm text-slate-900">{req.companyName}</h3>
                        <span className="rounded-lg bg-[#F4F4F0] px-2 py-0.5 text-[11px] font-bold text-slate-700">
                          {TIER_LABELS[req.tier] || req.tier}
                        </span>
                        <span className="rounded-lg bg-[#F4F4F0] px-2 py-0.5 text-[11px] text-slate-600">
                          {TRACK_LABELS[req.track] || req.track}
                        </span>
                        {req.requiresDocCheck && (
                          <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            Doc Check Requested
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-bold text-slate-800">
                        Role: {req.roleTitle} ·{' '}
                        <span className="font-normal text-slate-500">
                          {req.workMode} · {req.budgetRange}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Contact: {req.contactName} ({req.email} ·{' '}
                        <a
                          href={`https://wa.me/${normalizeWhatsAppDigits(req.whatsapp)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-blue-600 underline"
                        >
                          {req.whatsapp}
                        </a>
                        )
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start">
                      <button
                        type="button"
                        onClick={() => handleStartTagMatch(req)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-600 transition cursor-pointer"
                      >
                        <Filter className="h-3.5 w-3.5" />
                        Match Builders
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handlePrefillFromRequest(req.id);
                          setActiveTab('packs');
                        }}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                      >
                        Build Pack →
                      </button>
                      <select
                        value={req.status}
                        onChange={(e) => handleStatusChange(req.id, e.target.value)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold outline-none cursor-pointer ${
                          STATUS_STYLES[req.status] || 'border-slate-200 bg-white'
                        }`}
                      >
                        <option value="new">New</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="paid">Paid</option>
                        <option value="delivered">Delivered</option>
                      </select>
                    </div>
                  </div>

                  {reqSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {reqSkills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-slate-200 bg-[#F4F4F0] px-2 py-0.5 text-[11px] text-slate-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="rounded-xl bg-[#F4F4F0] p-3 text-xs leading-relaxed text-slate-600">
                    {req.brief}
                  </p>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: BUILDER SIGN-UPS */}
      {activeTab === 'builders' && (
        <div className="space-y-3">
          {/* Active Tag-Based Request Matcher Banner */}
          {matchContext && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white">
                    <Tag className="h-3 w-3" />
                    Auto-Matched Pool
                  </span>
                  <p className="text-xs font-bold text-slate-900">
                    {matchContext.companyName} — {matchContext.roleTitle}
                  </p>
                  <span className="text-[11px] text-slate-600">
                    ({filteredBuilders.length}{' '}
                    {filteredBuilders.length === 1 ? 'builder' : 'builders'} · Budget:{' '}
                    {matchContext.budgetRange || 'Open'} · {matchContext.workMode || 'Any mode'})
                  </span>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      handlePrefillFromRequest(matchContext.requestId);
                      setActiveTab('packs');
                    }}
                    className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Open Pack ({packCandidates.length}/5) →
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatchContext(null)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-400 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>
              </div>

              {/* Interactive Tag Toggles */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                  Tags:
                </span>

                {matchContext.track && (
                  <button
                    type="button"
                    onClick={() =>
                      setMatchContext((prev) => ({ ...prev, enforceTrack: !prev.enforceTrack }))
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      matchContext.enforceTrack
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-500 line-through'
                    }`}
                  >
                    Track: {TRACK_LABELS[matchContext.track] || matchContext.track}
                  </button>
                )}

                {(matchContext.track === 'frontend' || matchContext.track === 'backend') &&
                  matchContext.enforceTrack && (
                    <button
                      type="button"
                      onClick={() =>
                        setMatchContext((prev) => ({
                          ...prev,
                          includeFullstack: !prev.includeFullstack,
                        }))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        matchContext.includeFullstack
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      {matchContext.includeFullstack ? '✓ ' : '+ '}Include Full-Stack
                    </button>
                  )}

                {matchContext.allSkills.map((skill) => {
                  const active = matchContext.activeSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleMatchSkillTag(skill)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white text-slate-400 line-through'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      {skill}
                    </button>
                  );
                })}

                {matchContext.activeSkills.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setMatchContext((prev) => ({
                        ...prev,
                        requireSkillOverlap: !prev.requireSkillOverlap,
                      }))
                    }
                    className={`ml-auto inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      matchContext.requireSkillOverlap
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {matchContext.requireSkillOverlap
                      ? 'Showing Skill Matches Only'
                      : 'Filter: Require ≥1 Skill Tag'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F4F4F0]/70 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Builder</th>
                  <th className="px-4 py-3">Category &amp; Stage</th>
                  <th className="px-4 py-3">Location &amp; Pay</th>
                  <th className="px-4 py-3">Proof &amp; Skills</th>
                  <th className="px-4 py-3 text-right">Stage &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBuilders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No builder sign-ups match your current tags or filter.
                    </td>
                  </tr>
                ) : (
                  filteredBuilders.map((b) => {
                    const alreadyInPack = packCandidates.some((c) => c.studentId === b.id);
                    const currentStage = b.pipelineStatus || 'signed_up';
                    const waInviteUrl = buildWhatsAppInviteUrl(b);

                    return (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-bold text-slate-900">{b.name}</p>
                          <p className="text-slate-500">{b.email}</p>
                          <a
                            href={`https://wa.me/${normalizeWhatsAppDigits(b.whatsappNumber)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-bold text-blue-600 underline"
                          >
                            {b.whatsappNumber}
                          </a>
                          {currentStage === 'hired' && b.hiredCompany && (
                            <p className="mt-1 inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Hired @ {b.hiredCompany}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                              {TRACK_LABELS[b.track] || b.track || 'Unspecified'}
                            </span>
                            {matchContext && matchContext.activeSkills.length > 0 && (
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  b._matchScore > 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {b._matchScore}/{matchContext.activeSkills.length} tags
                              </span>
                            )}
                          </div>
                          {b.targetRole && (
                            <p className="text-[11px] font-bold text-slate-800">
                              Desired: {b.targetRole}
                            </p>
                          )}
                          <p className="text-slate-500 capitalize">
                            {(b.careerStage || '').replace(/_/g, ' ')} · NYSC:{' '}
                            {(b.nyscStatus || '').replace(/_/g, ' ')}
                          </p>
                          {(b.institution || b.courseOfStudy) && (
                            <p className="text-[11px] font-medium text-slate-700 pt-0.5">
                              {b.institution || 'Institution not listed'}
                              {b.courseOfStudy ? ` · ${b.courseOfStudy}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top space-y-0.5">
                          <p className="font-bold text-slate-800">{b.city || '—'}</p>
                          <p className="text-slate-500">{b.salaryExpectation || '—'}</p>
                          {b.willingToRelocate && (
                            <p className="text-[11px] font-medium text-slate-600">
                              Relocate: {b.willingToRelocate}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top max-w-xs space-y-1.5">
                          <p className="font-bold text-slate-800 truncate">
                            {b.projectTitle || b.roleInProject}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {b._builderSkills.map((skill, idx) => {
                              const isHighlighted =
                                matchContext &&
                                matchContext.activeSkills.some((reqSkill) =>
                                  skillsOverlap(skill, reqSkill)
                                );
                              return (
                                <span
                                  key={idx}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                    isHighlighted
                                      ? 'bg-blue-600 text-white font-bold'
                                      : 'bg-[#F4F4F0] text-slate-600'
                                  }`}
                                >
                                  {skill}
                                </span>
                              );
                            })}
                          </div>
                          <div className="flex items-center gap-3 pt-0.5">
                            {b.githubLink && (
                              <a
                                href={b.githubLink}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 underline"
                              >
                                Primary Link <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {b.driveLink && (
                              <a
                                href={b.driveLink}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 underline"
                              >
                                Secondary <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <select
                              value={currentStage}
                              disabled={updatingStageId === b.id}
                              onChange={(e) => handleBuilderStageChange(b, e.target.value)}
                              className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold outline-none cursor-pointer disabled:opacity-50 ${
                                BUILDER_STAGE_STYLES[currentStage] ||
                                'border-slate-200 bg-white text-slate-700'
                              }`}
                            >
                              <option value="signed_up">Signed Up</option>
                              <option value="matched">Matched</option>
                              <option value="interviewed">Interviewed</option>
                              <option value="hired">Hired</option>
                            </select>

                            {matchContext && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAddBuilderToPack(b.id, matchContext.requestId)
                                }
                                disabled={alreadyInPack || packCandidates.length >= 5}
                                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                                  alreadyInPack
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40'
                                }`}
                              >
                                {alreadyInPack ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    In Pack
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3 w-3" />
                                    Add to Pack
                                  </>
                                )}
                              </button>
                            )}

                            {/* Primary Action: Pre-filled 10-Min Walkthrough Booking Link */}
                            <button
                              type="button"
                              onClick={() =>
                                copyText(buildCalInterviewUrl(b), `interview-${b.id}`)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-600 transition cursor-pointer"
                              title="Copy pre-filled 10-min Cal.com walkthrough link"
                            >
                              {copiedId === `interview-${b.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                  Copied Link
                                </>
                              ) : (
                                <>
                                  <Calendar className="h-3.5 w-3.5" />
                                  Copy Interview Link
                                </>
                              )}
                            </button>

                            {/* 1-Click WhatsApp Invite with Pre-filled Booking Link */}
                            {waInviteUrl && (
                              <a
                                href={waInviteUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition"
                                title="Open WhatsApp with invite message + pre-filled booking link"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                WhatsApp Invite
                              </a>
                            )}

                            {/* Secondary Action: Zero-Storage NYSC / Graduation Doc Check */}
                            <button
                              type="button"
                              onClick={() => handleGenerateVerifyLink(b)}
                              disabled={generatingFor === b.id}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
                              title="Copy one-time NYSC / graduation doc verification link"
                            >
                              {copiedId === `builder-${b.id}` ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  Copied Doc Link
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="h-3 w-3" />
                                  {generatingFor === b.id ? 'Creating...' : 'Copy Doc Link'}
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DECISION PACK CREATOR & PUBLISHED PACKS */}
      {activeTab === 'packs' && (
        <div className="space-y-6">
          {publishedPackUrl && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  Decision Pack Published &amp; Copied to Clipboard
                </p>
                <p className="font-mono text-xs text-emerald-700 mt-0.5">{publishedPackUrl}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(publishedPackUrl, 'published-pack')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedId === 'published-pack' ? 'Copied!' : 'Copy URL'}
                </button>
                <a
                  href={publishedPackUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900"
                >
                  Open Pack <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Pack Assembler Form */}
          <form
            onSubmit={handlePublishPack}
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-bold text-base text-slate-900 font-['Sora',_sans-serif]">
                  Publish New Decision Pack
                </h2>
                <p className="text-xs text-slate-500">
                  Select 1–5 vetted builders, score fit &amp; craft, attach watchouts and clips, and ship a live founder link.
                </p>
              </div>

              {data.requests.length > 0 && (
                <select
                  value={packForm.requestId}
                  onChange={(e) => handlePrefillFromRequest(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F4F4F0] px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                >
                  <option value="">Prefill from Shortlist Request...</option>
                  {data.requests.map((r) => (
                    <option key={r.id} value={r.id}>
                      #{r.id} · {r.companyName} — {r.roleTitle}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={packForm.companyName}
                  onChange={(e) => setPackForm((p) => ({ ...p, companyName: e.target.value }))}
                  placeholder="e.g. Paystack / Acme Labs"
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F4F0]/60 px-3 py-2 text-xs font-bold outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Role Title *
                </label>
                <input
                  type="text"
                  required
                  value={packForm.roleTitle}
                  onChange={(e) => setPackForm((p) => ({ ...p, roleTitle: e.target.value }))}
                  placeholder="e.g. Junior Full-Stack Engineer"
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F4F0]/60 px-3 py-2 text-xs font-bold outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Track
                </label>
                <select
                  value={packForm.track}
                  onChange={(e) => setPackForm((p) => ({ ...p, track: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F4F0]/60 px-3 py-2 text-xs font-bold outline-none focus:border-blue-600"
                >
                  {Object.entries(TRACK_LABELS)
                    .filter(([k]) => k !== 'unspecified')
                    .map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Custom Slug (Optional)
                </label>
                <input
                  type="text"
                  value={packForm.slug}
                  onChange={(e) => setPackForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="auto-generated if blank"
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F4F0]/60 px-3 py-2 font-mono text-xs outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Curator Summary Note
              </label>
              <textarea
                rows={2}
                value={packForm.summaryNote}
                onChange={(e) => setPackForm((p) => ({ ...p, summaryNote: e.target.value }))}
                placeholder="Brief context for the founder on how these finalists were screened..."
                className="w-full rounded-xl border border-slate-200 bg-[#F4F4F0]/60 px-3 py-2 text-xs outline-none focus:border-blue-600"
              />
            </div>

            {/* Add Finalist Bar */}
            <div className="rounded-xl border border-slate-200 bg-[#F4F4F0]/70 p-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <select
                  value={builderPickerId}
                  onChange={(e) => handleAddBuilderToPack(e.target.value)}
                  disabled={packCandidates.length >= 5}
                  className="flex-1 min-w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none"
                >
                  <option value="">
                    + Pick a builder from talent pool ({packCandidates.length}/5 selected)...
                  </option>
                  {data.builders.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.targetRole || TRACK_LABELS[b.track] || b.track} (
                      {b.city || 'Nigeria'} · {b.salaryExpectation || 'Open'})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleAddManualCandidate}
                  disabled={packCandidates.length >= 5}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-slate-400 disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Manual Entry
                </button>
              </div>
            </div>

            {/* Selected Finalist Scorecards */}
            {packCandidates.length > 0 && (
              <div className="space-y-4">
                {packCandidates.map((c, idx) => (
                  <div
                    key={c.uid}
                    className="rounded-2xl border border-slate-200 bg-[#F4F4F0]/40 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 text-white text-[11px]">
                          #{idx + 1}
                        </span>
                        {c.name || 'New Finalist'}
                        {c.docVerified && (
                          <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Verified
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveCandidate(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCandidate(idx, 1)}
                          disabled={idx === packCandidates.length - 1}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCandidate(c.uid)}
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 cursor-pointer"
                          title="Remove finalist"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={c.name}
                          onChange={(e) => updateCandidate(c.uid, 'name', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Role / Headline
                        </label>
                        <input
                          type="text"
                          value={c.headline}
                          onChange={(e) => updateCandidate(c.uid, 'headline', e.target.value)}
                          placeholder="e.g. Full-Stack Builder"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          JD Fit Score (0–100)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={c.fitScore}
                          onChange={(e) => updateCandidate(c.uid, 'fitScore', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Craft Score (0–100)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={c.craftScore}
                          onChange={(e) => updateCandidate(c.uid, 'craftScore', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Primary Proof Link
                        </label>
                        <input
                          type="text"
                          value={c.githubLink}
                          onChange={(e) => updateCandidate(c.uid, 'githubLink', e.target.value)}
                          placeholder="https://github.com/..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          90-Sec Live Review Clip URL
                        </label>
                        <input
                          type="text"
                          value={c.clipUrl}
                          onChange={(e) => updateCandidate(c.uid, 'clipUrl', e.target.value)}
                          placeholder="https://loom.com/share/..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Pay Band / City
                        </label>
                        <input
                          type="text"
                          value={`${c.salaryExpectation}${c.city ? ` · ${c.city}` : ''}`}
                          onChange={(e) =>
                            updateCandidate(c.uid, 'salaryExpectation', e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Why Shortlisted (Proof &amp; Strengths)
                        </label>
                        <textarea
                          rows={2}
                          value={c.whyShortlisted}
                          onChange={(e) => updateCandidate(c.uid, 'whyShortlisted', e.target.value)}
                          placeholder="What stood out during the 10-min live walkthrough..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Honest Watchout / Tradeoff Note
                        </label>
                        <textarea
                          rows={2}
                          value={c.watchout}
                          onChange={(e) => updateCandidate(c.uid, 'watchout', e.target.value)}
                          placeholder="e.g. Strong React/Node execution, lighter on AWS DevOps..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-slate-100">
              {packForm.requestId ? (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={packForm.markDelivered}
                    onChange={(e) =>
                      setPackForm((p) => ({ ...p, markDelivered: e.target.checked }))
                    }
                    className="h-4 w-4 accent-blue-600"
                  />
                  Mark Request #{packForm.requestId} as Delivered on publish
                </label>
              ) : (
                <span className="text-xs text-slate-400">
                  Tip: Select a shortlist request above to auto-link and mark delivered.
                </span>
              )}

              <button
                type="submit"
                disabled={publishingPack || packCandidates.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
              >
                <Layers className="h-4 w-4" />
                {publishingPack ? 'Publishing Pack...' : 'Publish Decision Pack'}
              </button>
            </div>
          </form>

          {/* Existing Published Packs Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F4F4F0]/70 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Company &amp; Role</th>
                  <th className="px-4 py-3">Track</th>
                  <th className="px-4 py-3">Live URL</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.packs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No Decision Packs published yet.
                    </td>
                  </tr>
                ) : (
                  data.packs.map((pack) => {
                    const url = `${window.location.origin}/pack/${pack.slug}`;
                    return (
                      <tr key={pack.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-slate-900">{pack.companyName}</p>
                          <p className="text-slate-500">{pack.roleTitle}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                            {TRACK_LABELS[pack.track] || pack.track || 'General'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-slate-600">
                          /pack/{pack.slug}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(url, `pack-${pack.id}`)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-[#F4F4F0] px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-slate-400 cursor-pointer"
                            >
                              {copiedId === `pack-${pack.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Link
                                </>
                              )}
                            </button>
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-blue-600 hover:border-blue-300"
                            >
                              Open <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ZERO-STORAGE VERIFICATIONS */}
      {activeTab === 'verifications' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F4F4F0]/70 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Context</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SHA-256 Fingerprint</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {verifications.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    No verification tokens created yet.
                  </td>
                </tr>
              ) : (
                verifications.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{v.candidateName}</p>
                      <p className="text-slate-500">{v.candidateEmail || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{v.roleContext}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          v.status === 'verified'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {v.fileFingerprint ? `${v.fileFingerprint.slice(0, 20)}...` : 'Awaiting upload'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}