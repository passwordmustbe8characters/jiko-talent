import { useEffect, useState } from 'react';
import {
  RefreshCw,
  Mail,
  Copy,
  Check,
  ExternalLink,
  Search,
  CheckCircle2,
  XCircle,
  Calendar,
  Radar,
  UserCheck,
  Crosshair,
  Globe,
  BookmarkPlus,
} from 'lucide-react';
import { getToken } from './api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const CHANNEL_STYLES = {
  x: 'bg-slate-900 text-white',
  instagram: 'bg-pink-50 text-pink-700 border border-pink-200',
  linkedin: 'bg-sky-50 text-sky-700 border border-sky-200',
  ats: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  reddit: 'bg-orange-50 text-orange-700 border border-orange-200',
  smartyacad: 'bg-slate-100 text-slate-600',
};

function formatPostedDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  const relative =
    diffDays <= 0 ? 'Today' : diffDays === 1 ? '1d ago' : diffDays < 30 ? `${diffDays}d ago` : `${Math.floor(diffDays / 30)}mo ago`;
  return `${formatted} · ${relative}`;
}

export default function ClientLeadsTab() {
  const [leads, setLeads] = useState([]);
  const [filter, setFilter] = useState('new');
  const [channelFilter, setChannelFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hunting, setHunting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Founder Recon ("Sherlock") state
  const [reconCompany, setReconCompany] = useState('');
  const [reconRole, setReconRole] = useState('');
  const [reconPlatform, setReconPlatform] = useState('instagram');
  const [reconExtra, setReconExtra] = useState('');
  const [reconLoading, setReconLoading] = useState(false);
  const [reconError, setReconError] = useState('');
  const [reconResult, setReconResult] = useState(null);
  const [savingRecon, setSavingRecon] = useState(false);

  const authHeaders = () => {
    const token = getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchLeads = async (status = filter) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/client-leads?status=${status}`, {
        headers: authHeaders(),
      });
      if (res.status === 401) {
        window.dispatchEvent(new Event('jiko-admin-logout'));
        return;
      }
      const data = await res.json();
      if (res.ok) setLeads(data.leads || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchLeads(filter);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [filter]);

  const handleSync = async () => {
    setSyncing(true);
    setStatusMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/client-leads/sync`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (res.status === 401) {
        window.dispatchEvent(new Event('jiko-admin-logout'));
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`SmartyAcad: scanned ${data.scanned} · ${data.inserted} new`);
        fetchLeads(filter);
      } else {
        setStatusMsg(data.error || 'Sync failed');
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleHunt = async () => {
    setHunting(true);
    setStatusMsg('Sweeping X, IG, LinkedIn, ATS & Reddit...');
    try {
      const res = await fetch(`${API_BASE}/api/admin/client-leads/hunt`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (res.status === 401) {
        window.dispatchEvent(new Event('jiko-admin-logout'));
        return;
      }
      const data = await res.json();
      if (res.ok) {
        const errHint = data.insert_error ? ` · DB Error: ${data.insert_error}` : '';
        setStatusMsg(
          `Hunter: ${data.scanned} matched · ${data.inserted} new · ${data.enriched} enriched${errHint}`
        );
        fetchLeads(filter);
      } else {
        setStatusMsg(data.error || 'Hunt failed');
      }
    } finally {
      setHunting(false);
    }
  };

  const handleRecon = async (e) => {
    e.preventDefault();
    if (!reconCompany.trim()) return;
    setReconLoading(true);
    setReconError('');
    setReconResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/admin/client-leads/recon`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          company: reconCompany.trim(),
          role: reconRole.trim(),
          platform: reconPlatform,
          extra: reconExtra.trim(),
        }),
      });
      if (res.status === 401) {
        window.dispatchEvent(new Event('jiko-admin-logout'));
        return;
      }
      const data = await res.json();
      if (res.ok) setReconResult(data);
      else setReconError(data.error || 'Recon lookup failed');
    } catch (err) {
      setReconError(err.message || 'Network error');
    } finally {
      setReconLoading(false);
    }
  };

  const handleSaveRecon = async () => {
    if (!reconResult) return;
    setSavingRecon(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/client-leads/manual`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(reconResult),
      });
      if (res.ok) {
        setStatusMsg(`Saved ${reconResult.company} to Client Leads`);
        setReconResult(null);
        setReconCompany('');
        setReconRole('');
        setReconExtra('');
        fetchLeads(filter);
      }
    } finally {
      setSavingRecon(false);
    }
  };

  const updateStatus = async (id, status) => {
    await fetch(`${API_BASE}/api/admin/client-leads/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    setLeads((prev) => prev.filter((l) => l.id !== id));
  };

  const copyText = async (key, text) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const visibleLeads =
    channelFilter === 'all'
      ? leads
      : leads.filter((l) => (l.source_channel || 'smartyacad') === channelFilter);

  return (
    <div className="space-y-6">
      {/* FOUNDER RECON ("SHERLOCK") PANEL */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Founder Recon (Sherlock Search)</h2>
            <span className="text-[11px] text-slate-500">
              Spotted a hiring post on IG, X, or LinkedIn? Drop what you know to pull the founder + socials.
            </span>
          </div>
        </div>

        <form onSubmit={handleRecon} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={reconCompany}
            onChange={(e) => setReconCompany(e.target.value)}
            placeholder="Company name or @handle (e.g. Studio Kola)"
            className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
            required
          />
          <input
            type="text"
            value={reconRole}
            onChange={(e) => setReconRole(e.target.value)}
            placeholder="Role hiring for (e.g. Brand Designer)"
            className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
          />
          <select
            value={reconPlatform}
            onChange={(e) => setReconPlatform(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-blue-600"
          >
            <option value="instagram">Saw on Instagram</option>
            <option value="x">Saw on X</option>
            <option value="linkedin">Saw on LinkedIn</option>
            <option value="website">Saw on Website</option>
          </select>
          <input
            type="text"
            value={reconExtra}
            onChange={(e) => setReconExtra(e.target.value)}
            placeholder="Optional: city, post link, industry..."
            className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={reconLoading}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
          >
            <Search className={`w-3.5 h-3.5 ${reconLoading ? 'animate-spin' : ''}`} />
            {reconLoading ? 'Investigating...' : 'Find Founder'}
          </button>
        </form>

        {reconError && <p className="text-xs text-rose-600 font-medium">{reconError}</p>}

        {reconResult && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Dossier: {reconResult.company}{' '}
                  <span className="text-xs font-medium text-slate-500">· {reconResult.role}</span>
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {reconResult.brand_socials?.website && (
                    <a
                      href={reconResult.brand_socials.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline"
                    >
                      <Globe className="w-3 h-3" /> Website
                    </a>
                  )}
                  {reconResult.brand_socials?.instagram && (
                    <a
                      href={reconResult.brand_socials.instagram}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-pink-700 hover:underline"
                    >
                      Brand IG
                    </a>
                  )}
                  {reconResult.brand_socials?.x && (
                    <a
                      href={reconResult.brand_socials.x}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-slate-800 hover:underline"
                    >
                      Brand X
                    </a>
                  )}
                  {reconResult.emails?.map((email) => (
                    <a
                      key={email}
                      href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(reconResult.email_subject || '')}&body=${encodeURIComponent(reconResult.email_draft || '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold"
                    >
                      <Mail className="w-3 h-3" /> {email}
                    </a>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveRecon}
                disabled={savingRecon}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                {savingRecon ? 'Saving...' : 'Save to Client Leads'}
              </button>
            </div>

            {reconResult.people?.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Key People Found ({reconResult.people.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {reconResult.people.map((person, idx) => (
                    <div key={idx} className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{person.name}</p>
                        <p className="text-[11px] text-slate-500">{person.role}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {person.linkedin && (
                          <a
                            href={person.linkedin}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-bold hover:bg-sky-100"
                          >
                            LinkedIn
                          </a>
                        )}
                        {person.x && (
                          <a
                            href={person.x}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-bold"
                          >
                            Personal X
                          </a>
                        )}
                        {person.instagram && (
                          <a
                            href={person.instagram}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-md bg-pink-50 border border-pink-200 text-pink-700 text-[11px] font-bold"
                          >
                            Personal IG
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                No LinkedIn founder profile indexed under that exact spelling — try adding the city or parent company name in the optional box, or check the Brand IG/Website links above.
              </p>
            )}

            <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase text-slate-500">Tailored Cracked DM</span>
                <button
                  type="button"
                  onClick={() => copyText('recon-dm', reconResult.dm_draft)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                >
                  {copiedId === 'recon-dm' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedId === 'recon-dm' ? 'Copied' : 'Copy DM'}
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{reconResult.dm_draft}</p>
            </div>
          </div>
        )}
      </div>

      {/* EXISTING LEADS CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {['new', 'sent', 'replied', 'dismissed'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize border transition cursor-pointer ${
                filter === tab
                  ? 'border-blue-600 bg-blue-50 text-blue-600'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {statusMsg && <span className="text-xs font-medium text-slate-600">{statusMsg}</span>}
          <button
            type="button"
            onClick={handleHunt}
            disabled={hunting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
          >
            <Radar className={`w-3.5 h-3.5 ${hunting ? 'animate-spin' : ''}`} />
            {hunting ? 'Hunting X, IG, ATS...' : 'Run Cracked Hunter'}
          </button>
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:border-blue-600 disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync SmartyAcad'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {['all', 'x', 'instagram', 'linkedin', 'ats', 'reddit', 'smartyacad'].map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setChannelFilter(ch)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wide transition cursor-pointer ${
              channelFilter === ch
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {ch === 'ats' ? 'ATS Boards' : ch}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-10 text-center">Loading leads...</p>
      ) : visibleLeads.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No {filter} leads in this channel yet. Click <strong>Run Cracked Hunter</strong> to sweep X, Instagram, LinkedIn, and startup ATS boards.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleLeads.map((lead) => {
            const channel = lead.source_channel || 'smartyacad';
            const postedLabel = formatPostedDate(lead.published_at);

            const gmailHref = lead.contact_email
              ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                  lead.contact_email
                )}&su=${encodeURIComponent(lead.email_subject || '')}&body=${encodeURIComponent(
                  lead.email_draft || ''
                )}`
              : null;

            const xHref =
              lead.decision_maker_x ||
              `https://x.com/search?q=${encodeURIComponent(lead.company_name)}`;

            const liHref = lead.decision_maker_linkedin || lead.linkedin_search_url;

            return (
              <div
                key={lead.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">
                        {lead.company_name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          CHANNEL_STYLES[channel] || CHANNEL_STYLES.smartyacad
                        }`}
                      >
                        {channel}
                      </span>
                      {lead.big_fish_score && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {lead.big_fish_score}/10
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-blue-50 text-blue-600">
                        {lead.matched_track} · {lead.matched_builders_count} in pool
                      </span>
                      {lead.pay_band && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          {lead.pay_band}
                        </span>
                      )}
                      {postedLabel && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {postedLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-600">{lead.title}</p>
                    {lead.hiring_snippet && (
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {lead.hiring_snippet}
                      </p>
                    )}
                  </div>

                  <a
                    href={lead.external_apply_url || lead.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 transition shrink-0"
                    title="Open original post"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {(lead.decision_maker_name || lead.decision_maker_x || lead.decision_maker_ig || lead.decision_maker_linkedin) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px]">
                    <UserCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="font-bold text-slate-800">
                      {lead.decision_maker_name || 'Key Contact'}
                    </span>
                    {lead.decision_maker_role && (
                      <span className="text-slate-500 truncate max-w-[240px]">
                        · {lead.decision_maker_role}
                      </span>
                    )}
                  </div>
                )}

                <div className="rounded-xl bg-[#F4F4F0] border border-slate-200 p-3 text-xs text-slate-700 leading-relaxed">
                  {lead.dm_draft}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(`dm-${lead.id}`, lead.dm_draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:opacity-90 transition cursor-pointer"
                  >
                    {copiedId === `dm-${lead.id}` ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === `dm-${lead.id}` ? 'Copied DM' : 'Copy DM'}
                  </button>

                  {gmailHref && (
                    <a
                      href={gmailHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Email
                    </a>
                  )}

                  {lead.decision_maker_ig && (
                    <a
                      href={lead.decision_maker_ig}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-pink-200 bg-pink-50 text-xs font-bold text-pink-700 hover:bg-pink-100 transition"
                    >
                      DM on IG
                    </a>
                  )}

                  <a
                    href={xHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-slate-900 transition"
                  >
                    {lead.decision_maker_x ? 'DM on X' : 'Find on X'}
                  </a>

                  {liHref && (
                    <a
                      href={liHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-blue-600 transition"
                    >
                      <Search className="w-3.5 h-3.5 text-blue-600" />
                      {lead.decision_maker_linkedin ? 'LinkedIn Profile' : 'Find Founder'}
                    </a>
                  )}

                  <div className="ml-auto flex items-center gap-1.5">
                    {filter !== 'sent' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(lead.id, 'sent')}
                        title="Mark as Sent"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Sent
                      </button>
                    )}
                    {filter !== 'dismissed' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(lead.id, 'dismissed')}
                        title="Dismiss"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}