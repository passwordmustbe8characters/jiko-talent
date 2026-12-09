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
} from 'lucide-react';
import { getToken } from './api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function formatPostedDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;

  const formatted = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  const relative = diffDays <= 0
    ? 'Today'
    : diffDays === 1
      ? '1d ago'
      : diffDays < 30
        ? `${diffDays}d ago`
        : `${Math.floor(diffDays / 30)}mo ago`;

  return `${formatted} · ${relative}`;
}

export default function ClientLeadsTab() {
  const [leads, setLeads] = useState([]);
  const [filter, setFilter] = useState('new');
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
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
    const timeoutId = window.setTimeout(() => {
      fetchLeads(filter);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [filter]);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg('');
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
        setSyncMsg(`Scanned ${data.scanned} jobs · ${data.inserted} new leads added`);
        fetchLeads(filter);
      } else {
        setSyncMsg(data.error || 'Sync failed');
      }
    } finally {
      setSyncing(false);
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

  return (
    <div className="space-y-6">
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

        <div className="flex items-center gap-3">
          {syncMsg && <span className="text-xs font-medium text-slate-600">{syncMsg}</span>}
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing SmartyAcad...' : 'Sync New Leads'}
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-10 text-center">Loading leads...</p>
      ) : leads.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No {filter} leads yet. Click <strong>Sync New Leads</strong> to pull fresh postings.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {leads.map((lead) => {
            const postedLabel = formatPostedDate(lead.published_at);

            const gmailHref = lead.contact_email
              ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                  lead.contact_email
                )}&su=${encodeURIComponent(lead.email_subject || '')}&body=${encodeURIComponent(
                  lead.email_draft || ''
                )}`
              : null;

            const xCompanySearchUrl = `https://x.com/search?q=${encodeURIComponent(
              lead.company_name
            )}`;

            return (
              <div
                key={lead.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {lead.company_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-blue-50 text-blue-600">
                        {lead.matched_track} · {lead.matched_builders_count} in pool
                      </span>
                      {postedLabel && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Posted {postedLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{lead.title}</p>
                  </div>

                  <a
                    href={lead.external_apply_url || lead.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 transition"
                    title="Open job post"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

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
                      Email {lead.contact_email}
                    </a>
                  )}

                  <a
                    href={lead.linkedin_search_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-blue-600 transition"
                  >
                    <Search className="w-3.5 h-3.5 text-blue-600" />
                    LinkedIn Founder
                  </a>

                  <a
                    href={xCompanySearchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-blue-600 transition"
                  >
                    X Search
                  </a>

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