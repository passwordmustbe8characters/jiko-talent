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
            className="hover:text-venn-cobalt transition"
          >
            X (@usevenn_xyz) ↗
          </a>
        </div>
      </div>
    </footer>
  );
}