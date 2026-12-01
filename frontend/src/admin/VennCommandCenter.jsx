import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from './api';

const TRACK_LABELS = {
  frontend: 'Frontend',
  backend: 'Backend',
  fullstack: 'Full-Stack',
  ui_ux: 'UI/UX Design',
  brand_design: 'Brand Design',
  data_bi: 'Data & BI',
  ai_ops: 'AI Ops',
  growth: 'Growth',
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

export default function VennCommandCenter() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'builders' | 'verifications'
  const [trackFilter, setTrackFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [generatingFor, setGeneratingFor] = useState(null);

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
      await navigator.clipboard.writeText(res.verifyUrl);
      setCopiedId(`builder-${builder.id}`);
      setTimeout(() => setCopiedId(null), 2500);
      loadOverview();
    } catch (err) {
      alert(err.message);
    } finally {
      setGeneratingFor(null);
    }
  };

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
    return data.builders.filter((b) => {
      if (trackFilter !== 'all' && (b.track || '').toLowerCase() !== trackFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${b.name} ${b.email} ${b.city || ''} ${b.skills || ''} ${b.roleInProject || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, trackFilter, search]);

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

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-bold text-xl text-slate-900 font-['Sora',_sans-serif]">
            Venn Command Center
          </h1>
          <p className="text-xs text-slate-500">
            Monitor builder sign-ups, category distribution, and employer shortlist requests
          </p>
        </div>
        <button
          onClick={loadOverview}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-slate-300 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">Builder Sign-ups</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-2 font-bold text-2xl text-slate-900 tabular-nums font-['Sora',_sans-serif]">
            {stats.totalBuilders}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.verifiedBuilders} verified profiles
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">Shortlist Requests</span>
            <Briefcase className="h-4 w-4" />
          </div>
          <p className="mt-2 font-bold text-2xl text-slate-900 tabular-nums font-['Sora',_sans-serif]">
            {stats.totalRequests}
          </p>
          <p className="mt-0.5 text-[11px] font-bold text-amber-700">
            {stats.newRequests} new awaiting review
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">Decision Packs</span>
            <Layers className="h-4 w-4" />
          </div>
          <p className="mt-2 font-bold text-2xl text-slate-900 tabular-nums font-['Sora',_sans-serif]">
            {stats.totalPacks}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.totalConnections} founder connect clicks
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold">Zero-Storage Checks</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="mt-2 font-bold text-2xl text-slate-900 tabular-nums font-['Sora',_sans-serif]">
            {verifications.filter((v) => v.status === 'verified').length}
            <span className="text-sm font-normal text-slate-400">/{verifications.length}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">SHA-256 RAM verified</p>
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
                      setActiveTab('builders');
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
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Shortlist Requests by Track & Tier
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
      </div>

      {/* Sub-Tabs & Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: 'requests', label: `Shortlist Requests (${data.requests.length})` },
            { id: 'builders', label: `Builder Sign-ups (${data.builders.length})` },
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

        <div className="flex flex-wrap items-center gap-2">
          {trackFilter !== 'all' && (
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

          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, company, skills, city..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-slate-400"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: SHORTLIST REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-3">
          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No shortlist requests match your current filter.
            </div>
          ) : (
            filteredRequests.map((req) => (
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
                        href={`https://wa.me/${req.whatsapp.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-blue-600 underline"
                      >
                        {req.whatsapp}
                      </a>
                      )
                    </p>
                  </div>

                  <select
                    value={req.status}
                    onChange={(e) => handleStatusChange(req.id, e.target.value)}
                    className={`self-start rounded-xl border px-3 py-1.5 text-xs font-bold outline-none cursor-pointer ${
                      STATUS_STYLES[req.status] || 'border-slate-200 bg-white'
                    }`}
                  >
                    <option value="new">New</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="paid">Paid</option>
                    <option value="delivered">Delivered</option>
                  </select>
                </div>

                {Array.isArray(req.mustHaveSkills) && req.mustHaveSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {req.mustHaveSkills.map((skill, idx) => (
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
            ))
          )}
        </div>
      )}

      {/* TAB 2: BUILDER SIGN-UPS */}
      {activeTab === 'builders' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F4F4F0]/70 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Builder</th>
                <th className="px-4 py-3">Category & Stage</th>
                <th className="px-4 py-3">Location & Pay</th>
                <th className="px-4 py-3">Proof & Skills</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBuilders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No builder sign-ups match your filter.
                  </td>
                </tr>
              ) : (
                filteredBuilders.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-bold text-slate-900">{b.name}</p>
                      <p className="text-slate-500">{b.email}</p>
                      <a
                        href={`https://wa.me/${(b.whatsappNumber || '').replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-bold text-blue-600 underline"
                      >
                        {b.whatsappNumber}
                      </a>
                    </td>
                    <td className="px-4 py-3.5 align-top space-y-1">
                      <span className="inline-block rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                        {TRACK_LABELS[b.track] || b.track || 'Unspecified'}
                      </span>
                      <p className="text-slate-500 capitalize">
                        {(b.careerStage || '').replace(/_/g, ' ')} · NYSC:{' '}
                        {(b.nyscStatus || '').replace(/_/g, ' ')}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-bold text-slate-800">{b.city || '—'}</p>
                      <p className="text-slate-500">{b.salaryExpectation || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-xs space-y-1">
                      <p className="font-bold text-slate-800 truncate">
                        {b.projectTitle || b.roleInProject}
                      </p>
                      <p className="text-slate-500 line-clamp-2">{b.skills}</p>
                      <div className="flex items-center gap-3 pt-0.5">
                        {b.githubLink && (
                          <a
                            href={b.githubLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 underline"
                          >
                            GitHub <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {b.driveLink && (
                          <a
                            href={b.driveLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 underline"
                          >
                            Live/Drive <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <button
                        onClick={() => handleGenerateVerifyLink(b)}
                        disabled={generatingFor === b.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F4F4F0] px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-slate-400 cursor-pointer"
                      >
                        {copiedId === `builder-${b.id}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied Verify URL
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            {generatingFor === b.id ? 'Creating...' : 'Copy Verify Link'}
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: ZERO-STORAGE VERIFICATIONS */}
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