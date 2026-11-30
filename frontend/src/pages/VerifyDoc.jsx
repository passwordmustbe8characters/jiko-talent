import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ShieldCheck,
  Upload,
  Camera,
  FileText,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  X,
} from 'lucide-react';
import { VennLogo } from '../components/VennMark';
import ThemeSwitch from '../components/ThemeSwitch';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const EASE_LUCID = [0.22, 1, 0.36, 1];
const MAX_BYTES = 8 * 1024 * 1024;

function VerifyContent({ token }) {
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'invalid' | 'done'
  const [errorMsg, setErrorMsg] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function checkToken() {
      try {
        const res = await fetch(`${API_BASE}/api/venn/verify/${encodeURIComponent(token)}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setErrorMsg(data.error || 'This verification link is no longer active.');
          setStatus('invalid');
          return;
        }
        setMeta(data);
        setStatus('ready');
      } catch {
        if (cancelled) return;
        setErrorMsg('Could not reach Venn verification server.');
        setStatus('invalid');
      }
    }

    checkToken();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleFilePick = (picked) => {
    setErrorMsg('');
    if (!picked) return;
    if (picked.size > MAX_BYTES) {
      setErrorMsg('File exceeds 8 MB. Please upload a clearer compressed photo or PDF.');
      return;
    }
    setFile(picked);
  };

  const clearFile = () => {
    setFile(null);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setErrorMsg('');

    try {
      const form = new FormData();
      form.append('document', file);

      const res = await fetch(`${API_BASE}/api/venn/verify/${encodeURIComponent(token)}`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');

      setResult(data);
      setStatus('done');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-venn-canvas text-venn-ink flex flex-col selection:bg-venn-cobalt selection:text-white">
      <header className="border-b border-venn-border bg-venn-surface/85 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center select-none">
            <VennLogo className="h-6 sm:h-7 w-auto" />
          </Link>
          <ThemeSwitch className="text-venn-ink/80! hover:text-venn-ink! hover:bg-venn-border/40!" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        {status === 'loading' && (
          <p className="font-mono text-xs text-venn-muted">Validating single-use check...</p>
        )}

        {status === 'invalid' && (
          <div className="max-w-md w-full rounded-2xl border border-venn-border bg-venn-surface p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-venn-ink">Link Unavailable</h1>
            <p className="text-sm text-venn-muted leading-relaxed">{errorMsg}</p>
            <Link
              to="/"
              className="inline-flex items-center justify-center bg-venn-ink text-venn-canvas text-xs font-semibold px-5 py-2.5 rounded-xl hover:opacity-90 transition"
            >
              Return to Venn
            </Link>
          </div>
        )}

        {status === 'done' && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE_LUCID }}
            className="max-w-md w-full rounded-2xl border border-venn-border bg-venn-surface p-8 text-center space-y-4 shadow-[0_20px_50px_-24px_rgba(15,17,21,0.16)]"
          >
            <div className="w-12 h-12 rounded-2xl bg-venn-cobalt-tint text-venn-cobalt flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
              Zero-Storage Check Complete
            </p>
            <h1 className="text-2xl font-semibold text-venn-ink">Credential Verified</h1>
            <p className="text-sm text-venn-muted leading-relaxed">{result?.message}</p>
            {result?.fingerprint && (
              <p className="font-mono text-[11px] text-venn-muted bg-venn-canvas border border-venn-border rounded-lg py-2 px-3">
                Audit Fingerprint: {result.fingerprint}
              </p>
            )}
          </motion.div>
        )}

        {status === 'ready' && meta && (
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE_LUCID }}
            className="max-w-lg w-full rounded-2xl border border-venn-border bg-venn-surface p-6 sm:p-8 space-y-6 shadow-[0_20px_50px_-24px_rgba(15,17,21,0.16)]"
          >
            <div className="space-y-1.5">
              <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-cobalt">
                Finalist Credential Check · {meta.roleContext}
              </p>
              <h1 className="text-xl sm:text-2xl font-semibold text-venn-ink">
                Hi {meta.candidateName}, verify your eligibility
              </h1>
              <p className="text-xs sm:text-sm text-venn-muted leading-relaxed">
                Upload a clear photo or PDF of your{' '}
                <strong className="text-venn-ink font-medium">{meta.docRequirement}</strong>.
              </p>
            </div>

            {/* Zero-Storage Guarantee Box */}
            <div className="p-3.5 rounded-xl bg-venn-cobalt-tint/60 border border-venn-cobalt/25 flex items-start gap-2.5 text-xs">
              <Lock className="w-4 h-4 text-venn-cobalt shrink-0 mt-0.5" />
              <div className="leading-relaxed text-venn-ink">
                <span className="font-semibold">Zero-Storage Privacy Guarantee:</span> Your file is
                inspected strictly in volatile server memory and purged immediately. Venn never
                stores ID or NYSC documents on disk or cloud storage.
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}

            {/* Hidden Native Inputs: Rear Camera + File/PDF Picker */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
              className="hidden"
            />

            {file ? (
              <div className="rounded-xl border border-venn-cobalt/40 bg-venn-cobalt-tint/40 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-5 h-5 text-venn-cobalt shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-venn-ink truncate">
                      {file.name}
                    </p>
                    <p className="font-mono text-[10px] text-venn-muted">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to verify
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearFile}
                  aria-label="Remove selected file"
                  className="p-1.5 rounded-lg text-venn-muted hover:text-red-500 hover:bg-venn-surface transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="rounded-xl border-2 border-dashed border-venn-border hover:border-venn-cobalt bg-venn-canvas/60 p-5 text-center space-y-2 transition active:scale-[0.985] cursor-pointer"
                  >
                    <Camera className="w-6 h-6 text-venn-cobalt mx-auto" />
                    <p className="text-xs sm:text-sm font-semibold text-venn-ink">
                      Snap with Camera
                    </p>
                    <p className="font-mono text-[10px] text-venn-muted">
                      Direct mobile photo
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-xl border-2 border-dashed border-venn-border hover:border-venn-cobalt bg-venn-canvas/60 p-5 text-center space-y-2 transition active:scale-[0.985] cursor-pointer"
                  >
                    <Upload className="w-6 h-6 text-venn-muted mx-auto" />
                    <p className="text-xs sm:text-sm font-semibold text-venn-ink">
                      Choose File / PDF
                    </p>
                    <p className="font-mono text-[10px] text-venn-muted">
                      JPG, PNG, WEBP, PDF
                    </p>
                  </button>
                </div>
                <p className="text-center font-mono text-[10px] text-venn-muted">
                  Maximum file size: 8 MB
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={!file || uploading}
              className="w-full inline-flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 active:scale-[0.985] disabled:opacity-45 text-white py-3.5 px-5 rounded-xl font-semibold text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" />
              {uploading ? 'Verifying & Purging File...' : 'Verify & Purge Immediately'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.form>
        )}
      </main>
    </div>
  );
}

export default function VerifyDoc() {
  const { token } = useParams();
  return <VerifyContent key={token} token={token} />;
}