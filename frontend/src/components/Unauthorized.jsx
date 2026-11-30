import { Link } from 'react-router-dom';

/**
 * Shown when an admin tries to open applicant-only routes.
 */
export default function Unauthorized() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-text-muted">
        Access restricted
      </p>
      <h1 className="mt-3 text-2xl font-bold text-text-primary">Unauthorized</h1>
      <p className="mt-3 text-sm leading-relaxed text-text-secondary">
        This area is for job seekers. Admin accounts use the dashboard to manage jobs, users, and
        the scraper.
      </p>
      <Link
        to="/admin"
        className="btn-brand mt-8 inline-flex rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
      >
        Go to admin dashboard
      </Link>
    </div>
  );
}