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

  const formatted = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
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
    const timeoutId = setTimeout(() => fetchLeads(filter), 0);
    return () => clearTimeout(timeoutId);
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
        setStatusMsg(
          `Hunter: ${data.scanned} matched · ${data.inserted} new leads · ${data.enriched} decision-makers enriched`
        );
        fetchLeads(filter);
      } else {
        setStatusMsg(data.error || 'Hunt failed');
      }
    } finally {
      setHunting(false);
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
    <div className="space-y-5">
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

      {/* Channel Filter Pills */}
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

                {/* Decision-Maker Box */}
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