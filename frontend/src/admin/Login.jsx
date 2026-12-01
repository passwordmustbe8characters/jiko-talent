import { useState } from 'react';
import { api, setToken } from './api';

export default function Login({ onSuccess }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api('/login', {
        method: 'POST',
        body: { password },
      });
      setToken(data.token);
      onSuccess();
    } catch (err) {
      setError(err.message || 'Invalid password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F4F0] flex items-center justify-center p-4 font-['Alan_Sans',_sans-serif]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm border border-slate-200/80 space-y-6"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-['Sora',_sans-serif]">
            Venn Admin
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Private area. Sign in to continue.
          </p>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div>
          <input
            type="password"
            required
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full border-b-2 border-slate-300 bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 transition"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-50 transition cursor-pointer"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}