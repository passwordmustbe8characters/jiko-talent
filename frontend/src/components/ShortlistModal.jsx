import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  X,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Plus,
  Trash2,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const EASE_LUCID = [0.22, 1, 0.36, 1];

const TIERS = [
  {
    id: 'single_75k',
    shortLabel: 'Single Role (₦75,000)',
    label: 'Single Role — ₦75,000 (15 vetted → Top 3)',
    maxRoles: 1,
  },
  {
    id: 'priority_120k',
    shortLabel: 'Priority Hire (₦120,000)',
    label: 'Priority Hire — ₦120,000 (25 vetted → Top 5)',
    maxRoles: 1,
  },
  {
    id: 'cohort_220k',
    shortLabel: 'Team / Cohort (₦220,000)',
    label: 'Team / Cohort — ₦220,000 (50 vetted → Top 10 · up to 2 roles)',
    maxRoles: 2,
  },
  {
    id: 'custom_batch',
    shortLabel: 'Custom Multi-Role (Quote)',
    label: 'Custom Multi-Role — Flat Quote on WhatsApp (2+ roles)',
    maxRoles: 5,
  },
];

const TRACK_OPTIONS = [
  { value: 'frontend', label: 'Frontend Engineering' },
  { value: 'backend', label: 'Backend Engineering' },
  { value: 'fullstack', label: 'Full-Stack Engineering' },
  { value: 'ui_ux', label: 'UI/UX Product Design' },
  { value: 'brand_design', label: 'Brand & Graphic Design' },
];

const MAX_ROLES = 5;

const STEP_VARIANTS = {
  enter: (dir) => ({
    opacity: 0,
    x: dir > 0 ? 26 : -26,
    filter: 'blur(3px)',
  }),
  center: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir > 0 ? -26 : 26,
    filter: 'blur(3px)',
  }),
};

const ROLE_CARD_VARIANTS = {
  initial: {
    opacity: 0,
    y: 14,
    scale: 0.975,
    filter: 'blur(4px)',
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.97,
    filter: 'blur(4px)',
  },
};

function makeRole(id, defaultTrack = 'frontend') {
  return {
    id,
    roleTitle: '',
    track: defaultTrack,
    skillsText: '',
    budgetRange: '',
    brief: '',
  };
}

function ShortlistModalSheet({ initialTier, onClose }) {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [tier, setTier] = useState(initialTier);
  const [tierNotice, setTierNotice] = useState('');
  const [roles, setRoles] = useState(() =>
    initialTier === 'custom_batch'
      ? [makeRole(1, 'frontend'), makeRole(2, 'ui_ux')]
      : [makeRole(1, 'frontend')]
  );

  const [details, setDetails] = useState({
    workMode: 'remote',
    requiresDocCheck: initialTier === 'cohort_220k',
    contactName: '',
    companyName: '',
    whatsapp: '',
    email: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [contentHeight, setContentHeight] = useState('auto');

  const sheetRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Smoothly glides the modal height across step switches and role additions/removals
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContentHeight(entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const goToStep = (nextStep) => {
    setError('');
    setDirection(nextStep > step ? 1 : -1);
    setStep(nextStep);
    sheetRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateRole = (id, field, value) => {
    setRoles((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleAddRole = () => {
    if (roles.length >= MAX_ROLES) return;
    const nextCount = roles.length + 1;
    const suggestedTrack = nextCount === 2 ? 'ui_ux' : 'backend';
    setRoles((prev) => [...prev, makeRole(Date.now(), suggestedTrack)]);

    if (nextCount === 2 && (tier === 'single_75k' || tier === 'priority_120k')) {
      setTier('cohort_220k');
      setTierNotice('Switched to Team / Cohort (₦220,000) to cover 2 roles.');
    } else if (nextCount >= 3 && tier !== 'custom_batch') {
      setTier('custom_batch');
      setTierNotice(
        'Switched to Custom Multi-Role for 3+ roles — we will confirm your flat quote on WhatsApp.'
      );
    }
  };

  const handleRemoveRole = (id) => {
    if (roles.length <= 1) return;
    setRoles((prev) => prev.filter((r) => r.id !== id));
    setTierNotice('');
  };

  const handleDetailChange = (e) => {
    const { name, value, type, checked } = e.target;
    setDetails((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleContinue = () => {
    setError('');
    for (let i = 0; i < roles.length; i++) {
      const r = roles[i];
      if (!r.roleTitle.trim() || !r.budgetRange.trim() || !r.brief.trim()) {
        setError(
          roles.length > 1
            ? `Please complete Role #${i + 1} (title, pay range, and 30-day brief).`
            : 'Please complete the role title, pay range, and 30-day brief.'
        );
        return;
      }
    }
    goToStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payloadRoles = roles.map((r) => ({
        roleTitle: r.roleTitle.trim(),
        track: r.track,
        mustHaveSkills: r.skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        budgetRange: r.budgetRange.trim(),
        brief: r.brief.trim(),
      }));

      const res = await fetch(`${API_BASE}/api/venn/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier,
          roles: payloadRoles,
          workMode: details.workMode,
          requiresDocCheck: details.requiresDocCheck,
          contactName: details.contactName,
          companyName: details.companyName,
          whatsapp: details.whatsapp,
          email: details.email,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit request.');

      setDirection(1);
      setSubmitted({
        id: data.id,
        roleCount: payloadRoles.length,
        isCustom: tier === 'custom_batch',
      });
      sheetRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const activeTierMeta = TIERS.find((t) => t.id === tier) || TIERS[1];
  const viewKey = submitted ? 'submitted' : `step-${step}`;

  const inputClass =
    'w-full rounded-xl border border-venn-border bg-venn-canvas text-venn-ink placeholder:text-venn-muted/65 px-3.5 py-2.5 text-sm focus:outline-none focus:border-venn-cobalt transition';

  return (
    <motion.div
      ref={sheetRef}
      initial={{ opacity: 0, y: 24, scale: 0.96, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: 16, scale: 0.97, filter: 'blur(4px)' }}
      transition={{ duration: 0.3, ease: EASE_LUCID }}
      className="relative z-10 w-full max-w-xl max-h-[92dvh] overflow-y-auto overflow-x-hidden bg-venn-surface border border-venn-border rounded-t-3xl sm:rounded-2xl pb-[env(safe-area-inset-bottom)] shadow-2xl will-change-transform"
    >
      {/* Clean Header */}
      <div className="sticky top-0 z-20 bg-venn-surface/95 backdrop-blur-md border-b border-venn-border px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-venn-ink">
            Request Your Venn Shortlist
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-venn-muted hover:text-venn-ink hover:bg-venn-canvas transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Fluid 2-Step Progress Bar */}
        {!submitted && (
          <div className="mt-3 space-y-1.5">
            <div className="h-1 w-full rounded-full bg-venn-border overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-venn-cobalt"
                initial={false}
                animate={{ width: step === 1 ? '50%' : '100%' }}
                transition={{ duration: 0.38, ease: EASE_LUCID }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className={step === 1 ? 'text-venn-ink font-medium' : 'text-venn-muted'}>
                01 · Role Brief
              </span>
              <span className={step === 2 ? 'text-venn-ink font-medium' : 'text-venn-muted'}>
                02 · Your Details
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Smoothly Morphing Card Body */}
      <motion.div
        initial={false}
        animate={{ height: contentHeight }}
        transition={{ duration: 0.34, ease: EASE_LUCID }}
        className="overflow-hidden"
      >
        <div ref={contentRef}>
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            {submitted ? (
              <motion.div
                key={viewKey}
                custom={direction}
                variants={STEP_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: EASE_LUCID }}
                className="p-8 text-center space-y-4"
              >
                <div className="w-12 h-12 rounded-full bg-venn-cobalt-tint text-venn-cobalt flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <p className="font-mono text-xs text-venn-muted">
                    REQUEST #{submitted.id} · {submitted.roleCount}{' '}
                    {submitted.roleCount === 1 ? 'ROLE' : 'ROLES'}
                  </p>
                  <h3 className="text-xl font-semibold text-venn-ink">
                    We&apos;re reviewing your brief now.
                  </h3>
                  <p className="text-sm text-venn-muted max-w-md mx-auto pt-1 leading-relaxed">
                    {submitted.isCustom
                      ? 'Expect a quick WhatsApp message within 2 hours to confirm role scope and share your custom flat batch quote.'
                      : 'Expect a quick WhatsApp message within 2 hours to confirm role scope and share your Paystack/transfer link before the 36-hour clock starts.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-4 inline-flex items-center justify-center bg-venn-ink text-venn-canvas text-sm font-semibold px-6 py-2.5 rounded-xl hover:opacity-90 active:scale-[0.98] transition cursor-pointer"
                >
                  Back to Venn
                </button>
              </motion.div>
            ) : step === 1 ? (
              /* STEP 1: PACKAGE & ROLES */
              <motion.div
                key={viewKey}
                custom={direction}
                variants={STEP_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: EASE_LUCID }}
                className="p-6 space-y-5"
              >
                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted mb-1.5">
                    Package
                  </label>
                  <select
                    value={tier}
                    onChange={(e) => {
                      setTier(e.target.value);
                      setTierNotice('');
                    }}
                    className={`${inputClass} font-medium`}
                  >
                    {TIERS.map((t) => {
                      const disabled = roles.length > t.maxRoles;
                      return (
                        <option key={t.id} value={t.id} disabled={disabled}>
                          {t.label}
                          {disabled ? ` (max ${t.maxRoles})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <AnimatePresence initial={false}>
                    {tierNotice && (
                      <motion.p
                        key={tierNotice}
                        initial={{ opacity: 0, y: -4, filter: 'blur(2px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, y: -4, filter: 'blur(2px)' }}
                        transition={{ duration: 0.22, ease: EASE_LUCID }}
                        className="mt-1.5 text-[11px] text-venn-cobalt font-medium"
                      >
                        {tierNotice}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {/* Repeatable Role Cards with Lucid Add / Remove Transitions */}
                <div className="relative space-y-4">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {roles.map((role, index) => (
                      <motion.div
                        key={role.id}
                        layout="position"
                        variants={ROLE_CARD_VARIANTS}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={{ duration: 0.28, ease: EASE_LUCID }}
                        className="rounded-xl border border-venn-border bg-venn-canvas/40 p-4 space-y-3.5"
                      >
                        {roles.length > 1 && (
                          <div className="flex items-center justify-between border-b border-venn-border/70 pb-2.5">
                            <span className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-cobalt">
                              Role #{index + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveRole(role.id)}
                              className="inline-flex items-center gap-1 text-[11px] text-venn-muted hover:text-red-500 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-medium text-venn-ink mb-1.5">
                              Role Title *
                            </label>
                            <input
                              value={role.roleTitle}
                              onChange={(e) => updateRole(role.id, 'roleTitle', e.target.value)}
                              placeholder={
                                index === 0
                                  ? 'e.g. Junior React Developer'
                                  : 'e.g. UI/UX Product Designer'
                              }
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-venn-ink mb-1.5">
                              Track *
                            </label>
                            <select
                              value={role.track}
                              onChange={(e) => updateRole(role.id, 'track', e.target.value)}
                              className={inputClass}
                            >
                              {TRACK_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-medium text-venn-ink mb-1.5">
                              Must-Have Stack / Tools
                            </label>
                            <input
                              value={role.skillsText}
                              onChange={(e) => updateRole(role.id, 'skillsText', e.target.value)}
                              placeholder={
                                role.track.includes('design')
                                  ? 'Figma, Illustrator, Framer'
                                  : 'React, TypeScript, Tailwind'
                              }
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-venn-ink mb-1.5">
                              Monthly Pay / Allowance *
                            </label>
                            <input
                              value={role.budgetRange}
                              onChange={(e) => updateRole(role.id, 'budgetRange', e.target.value)}
                              placeholder="e.g. ₦200k–₦300k/mo"
                              className={inputClass}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-venn-ink mb-1.5">
                            What will they ship in their first 30 days? (or paste JD) *
                          </label>
                          <textarea
                            rows={2}
                            value={role.brief}
                            onChange={(e) => updateRole(role.id, 'brief', e.target.value)}
                            placeholder="e.g. Convert our Figma screens into responsive React components and hook them up to our API."
                            className={inputClass}
                          />
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                <AnimatePresence initial={false}>
                  {roles.length < MAX_ROLES && (
                    <motion.button
                      layout="position"
                      type="button"
                      onClick={handleAddRole}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22, ease: EASE_LUCID }}
                      className="w-full py-2.5 px-4 rounded-xl border border-dashed border-venn-border hover:border-venn-cobalt text-xs font-semibold text-venn-muted hover:text-venn-cobalt inline-flex items-center justify-center gap-1.5 active:scale-[0.985] transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add another role (e.g. Designer + Developer)
                    </motion.button>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  onClick={handleContinue}
                  className="w-full flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 active:scale-[0.985] text-white font-semibold text-sm py-3 px-5 rounded-xl transition cursor-pointer"
                >
                  Next: Your Details
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            ) : (
              /* STEP 2: LOGISTICS, VERIFICATION & YOUR DETAILS */
              <motion.form
                key={viewKey}
                custom={direction}
                variants={STEP_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.24, ease: EASE_LUCID }}
                onSubmit={handleSubmit}
                className="p-6 space-y-5"
              >
                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400">
                    {error}
                  </div>
                )}

                {/* Compact Step 1 Summary Strip */}
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-venn-canvas border border-venn-border text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-venn-ink truncate">
                      {roles.map((r) => r.roleTitle.trim()).join(' + ')}
                    </p>
                    <p className="text-venn-muted mt-0.5">{activeTierMeta.shortLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="shrink-0 font-semibold text-venn-cobalt hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-venn-ink mb-1.5">
                    Work Mode *
                  </label>
                  <select
                    name="workMode"
                    value={details.workMode}
                    onChange={handleDetailChange}
                    className={inputClass}
                  >
                    <option value="remote">Remote (Anywhere in Nigeria)</option>
                    <option value="lagos_hybrid">Lagos — Hybrid</option>
                    <option value="lagos_onsite">Lagos — On-site</option>
                    <option value="abuja">Abuja — Hybrid / On-site</option>
                    <option value="nysc_ppa">NYSC PPA Placement</option>
                  </select>
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-venn-canvas border border-venn-border cursor-pointer">
                  <input
                    type="checkbox"
                    name="requiresDocCheck"
                    checked={details.requiresDocCheck}
                    onChange={handleDetailChange}
                    className="mt-0.5 h-4 w-4 accent-[#0047FF]"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-venn-ink inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-venn-cobalt" />
                      Require NYSC / Graduation verification on finalists
                    </span>
                    <p className="text-venn-muted mt-0.5">
                      Check this for NYSC PPA or Graduate Trainee roles. Verified via Venn&apos;s
                      zero-storage check before pack delivery.
                    </p>
                  </div>
                </label>

                <div className="border-t border-venn-border pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-venn-ink mb-1.5">
                      Your Name *
                    </label>
                    <input
                      required
                      name="contactName"
                      value={details.contactName}
                      onChange={handleDetailChange}
                      placeholder="Adaeze Okafor"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-venn-ink mb-1.5">
                      Company *
                    </label>
                    <input
                      required
                      name="companyName"
                      value={details.companyName}
                      onChange={handleDetailChange}
                      placeholder="Paygrid Labs"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-venn-ink mb-1.5">
                      WhatsApp Number *
                    </label>
                    <input
                      required
                      name="whatsapp"
                      value={details.whatsapp}
                      onChange={handleDetailChange}
                      placeholder="+234 803 000 0000"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-venn-ink mb-1.5">
                      Work Email *
                    </label>
                    <input
                      required
                      type="email"
                      name="email"
                      value={details.email}
                      onChange={handleDetailChange}
                      placeholder="adaeze@company.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-venn-border bg-venn-canvas text-venn-ink text-sm font-semibold hover:border-venn-ink/40 active:scale-[0.985] transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 active:scale-[0.985] disabled:opacity-60 text-white font-semibold text-sm py-3 px-5 rounded-xl transition cursor-pointer"
                  >
                    {submitting
                      ? 'Submitting Brief...'
                      : tier === 'custom_batch'
                        ? 'Request Custom Quote'
                        : 'Send Shortlist Brief'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function ShortlistModal({ isOpen, initialTier, onClose }) {
  const dragControls = useDragControls();
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={isMobile ? { y: '100%' } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.38, ease: [0.32, 0.72, 0, 1] }}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 500) {
                onClose();
              }
            }}
            className="relative z-10 flex flex-col w-full max-w-xl max-h-[92dvh] sm:max-h-[88vh] bg-venn-surface border border-venn-border border-b-0 sm:border-b rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden will-change-transform"
          >
            {/* Mobile Drag Pill — pull down to dismiss */}
            <div
              onPointerDown={(e) => isMobile && dragControls.start(e)}
              className="sm:hidden flex h-7 shrink-0 items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            >
              <span className="h-1 w-9 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            {/* Scrollable Shortlist Form */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
              <ShortlistModalSheet initialTier={initialTier} onClose={onClose} />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}