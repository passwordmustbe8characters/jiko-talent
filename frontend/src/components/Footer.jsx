import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-venn-border bg-venn-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-venn-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-venn-ink">Venn</span>
          <span>·</span>
          <span>Proof-of-work talent matching for builders &amp; hiring teams</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link to="/apply" className="hover:text-venn-ink transition">
            Join Talent Pool
          </Link>
          <a
            href="mailto:support@usevenn.xyz"
            className="font-medium text-venn-ink hover:text-venn-cobalt transition"
          >
            support@usevenn.xyz
          </a>
          <a
            href="https://x.com/usevenn_xyz"
            target="_blank"
            rel="noreferrer"
            aria-label="Follow Venn on X"
            className="inline-flex items-center gap-1.5 font-medium text-venn-ink hover:text-venn-cobalt transition"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="w-3.5 h-3.5 fill-current shrink-0">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            <span>@usevenn_xyz</span>
          </a>
          <a
            href="https://instagram.com/usevenn_xyz"
            target="_blank"
            rel="noreferrer"
            aria-label="Follow Venn on Instagram"
            className="inline-flex items-center gap-1.5 font-medium text-venn-ink hover:text-venn-cobalt transition"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="w-3.5 h-3.5 shrink-0"
            >
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
            </svg>
            <span>Instagram</span>
          </a>
        </div>
      </div>
    </footer>
  );
}