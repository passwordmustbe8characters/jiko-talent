import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import VennMark from './VennMark';
import ThemeSwitch from './ThemeSwitch';

function getLagosTime() {
  return new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

const NAV_LINKS = [
  { label: 'Sample Pack', href: '#sample-pack' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Guarantee', href: '#guarantee' },
];

export default function MotionMinimalNav({ onRequestClick, expanded = false }) {
  const [menuState, setMenuState] = useState({ open: false, forExpanded: false });
  const [time, setTime] = useState(getLagosTime);

  const open = menuState.open && menuState.forExpanded === expanded;
  const closeMenu = () => setMenuState((prev) => ({ ...prev, open: false }));
  const toggleMenu = () =>
    setMenuState((prev) => ({
      open: !(prev.open && prev.forExpanded === expanded),
      forExpanded: expanded,
    }));

  useEffect(() => {
    const interval = setInterval(() => setTime(getLagosTime()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuState((prev) => ({ ...prev, open: false }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className={`fixed inset-x-0 z-50 flex justify-center transition-[top,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none ${
        expanded ? 'top-0 px-0' : 'top-4 px-4'
      }`}
    >
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
        className={`pointer-events-auto transition-[background-color,border-color,border-radius,box-shadow] duration-300 ${
          expanded
            ? 'w-full rounded-none bg-venn-surface/80 backdrop-blur-xl border-b border-venn-border shadow-[0_8px_30px_-16px_rgba(15,17,21,0.12)]'
            : open
              ? 'w-full max-w-90 sm:max-w-102.5 rounded-2xl bg-venn-surface/95 backdrop-blur-md border border-venn-border shadow-[0_24px_60px_-15px_rgba(15,17,21,0.22)] p-2'
              : 'w-full max-w-90 sm:max-w-102.5 rounded-2xl bg-transparent p-0'
        }`}
      >
        {expanded ? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMenu}
                className="md:hidden inline-flex items-center justify-center p-2 rounded-lg text-venn-ink hover:bg-venn-canvas transition cursor-pointer"
                aria-expanded={open}
                aria-label={open ? 'Close menu' : 'Open menu'}
              >
                {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>

              <a href="#" className="flex items-center gap-2 select-none">
                <VennMark size={20} />
                <span className="font-display font-semibold text-base tracking-tight text-venn-ink">
                  venn
                </span>
              </a>
            </div>

            <nav className="hidden md:flex items-center gap-7">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-xs font-medium text-venn-muted hover:text-venn-ink transition-colors"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/apply"
                className="text-xs font-medium text-venn-muted hover:text-venn-cobalt transition-colors"
              >
                For Talent
              </Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <ThemeSwitch className="text-venn-ink/80! hover:text-venn-ink! hover:bg-venn-border/40!" />
              <button
                type="button"
                onClick={() => onRequestClick('priority_120k')}
                className="inline-flex items-center gap-1.5 bg-venn-cobalt hover:opacity-90 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition cursor-pointer"
              >
                Request Shortlist
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between bg-[#0F1115] dark:bg-[#161A22] text-white border border-white/10 rounded-xl px-3.5 py-2 shadow-[0_10px_30px_-10px_rgba(15,17,21,0.4)]">
            <button
              type="button"
              onClick={toggleMenu}
              className="flex items-center gap-2 text-xs font-medium text-white/90 hover:text-white transition cursor-pointer"
              aria-expanded={open}
              aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>{open ? 'Close' : 'Menu'}</span>
            </button>

            <a
              href="#"
              onClick={closeMenu}
              className="flex items-center gap-2 select-none"
            >
              <VennMark size={20} darkSurface />
              <span className="font-display font-semibold text-sm tracking-tight text-white">
                venn
              </span>
            </a>

            <div className="flex items-center gap-1.5">
              <ThemeSwitch />
              <span className="font-mono text-[11px] tabular-nums text-white/75">
                {time} WAT
              </span>
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="nav-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={`overflow-hidden ${expanded ? 'border-t border-venn-border md:hidden' : ''}`}
            >
              <div className={`pt-4 pb-4 space-y-4 ${expanded ? 'px-5' : 'px-3 pb-3'}`}>
                <div>
                  <p className="font-label text-[10px] font-semibold uppercase tracking-[0.16em] text-venn-muted mb-2">
                    Menu
                  </p>
                  <nav className="flex flex-col space-y-1">
                    {NAV_LINKS.map((item) => (
                      <a
                        key={item.href}
                        href={item.href}
                        onClick={closeMenu}
                        className="font-display text-[17px] font-semibold text-venn-ink hover:text-venn-cobalt py-1 transition-colors"
                      >
                        {item.label}
                      </a>
                    ))}
                  </nav>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onRequestClick('priority_120k');
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-venn-cobalt hover:opacity-90 text-white text-sm font-semibold py-2.5 px-4 rounded-xl transition cursor-pointer"
                >
                  Request a Shortlist
                  <ArrowUpRight className="w-4 h-4" />
                </button>

                <div className="border-t border-venn-border pt-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-venn-muted mb-1">
                      Early-Career Builders
                    </p>
                    <Link
                      to="/apply"
                      onClick={closeMenu}
                      className="font-medium text-venn-ink hover:text-venn-cobalt inline-flex items-center gap-1 transition"
                    >
                      Join the talent pool
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <span className="font-mono text-[10px] text-venn-muted bg-venn-canvas border border-venn-border px-2 py-1 rounded-md">
                    36H SLA
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}