import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { clearToken, getToken } from './api';
import Login from './Login';
import VennCommandCenter from './VennCommandCenter';
import Batches from './Batches';
import BatchDetail from './BatchDetail';
import LeadDetail from './LeadDetail';
import Results from './Results';
import ClientLeadsTab from './ClientLeadsTab';

export default function AdminApp() {
  const [signedIn, setSignedIn] = useState(Boolean(getToken()));
  const location = useLocation();

  // api.js fires this when the server says the token is missing or expired
  useEffect(() => {
    const onLogout = () => setSignedIn(false);
    window.addEventListener('jiko-admin-logout', onLogout);
    return () => window.removeEventListener('jiko-admin-logout', onLogout);
  }, []);

  if (!signedIn) return <Login onSuccess={() => setSignedIn(true)} />;

  const isBatches =
    location.pathname.startsWith('/admin/batches') ||
    location.pathname.startsWith('/admin/leads');
  const isResults = location.pathname.startsWith('/admin/results');
  const isClientLeads = location.pathname.startsWith('/admin/client-leads');
  const isCommandCenter = !isBatches && !isResults && !isClientLeads;

  return (
    <div className="min-h-screen bg-[#F4F4F0] selection:bg-blue-200">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <span className="font-bold text-slate-900 font-['Sora',_sans-serif] text-lg">
              Venn Admin
            </span>
            <Link
              to="/admin"
              className={`text-sm font-bold transition ${
                isCommandCenter ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Command Center
            </Link>
            <Link
              to="/admin/client-leads"
              className={`text-sm font-bold transition ${
                isClientLeads ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Client Leads
            </Link>
            <Link
              to="/admin/batches"
              className={`text-sm font-bold transition ${
                isBatches ? 'text-rose-900' : 'text-slate-500 hover:text-rose-900'
              }`}
            >
              Discovery Batches
            </Link>
            <Link
              to="/admin/results"
              className={`text-sm font-bold transition ${
                isResults ? 'text-rose-900' : 'text-slate-500 hover:text-rose-900'
              }`}
            >
              Batch Results
            </Link>
          </div>
          <button
            onClick={() => { clearToken(); setSignedIn(false); }}
            className="text-sm font-bold text-slate-400 hover:text-rose-900 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 font-['Alan_Sans',_sans-serif]">
        <Routes>
          <Route index element={<VennCommandCenter />} />
          <Route path="client-leads" element={<ClientLeadsTab />} />
          <Route path="batches" element={<Batches />} />
          <Route path="batches/:id" element={<BatchDetail />} />
          <Route path="leads/:id" element={<LeadDetail />} />
          <Route path="results" element={<Results />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}