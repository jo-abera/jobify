/**
 * Admin area layout — sidebar, top bar, and shared dashboard card primitives.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ADMIN_TABS = [
  { id: 'stats', label: 'Dashboard', icon: 'dashboard' },
  { id: 'jobs', label: 'Jobs', icon: 'jobs' },
  { id: 'users', label: 'Users', icon: 'users' },
  { id: 'scraper', label: 'Scraper', icon: 'scraper' },
];

const PAGE_COPY = {
  stats: {
    title: 'Dashboard',
    subtitle: 'Overview of listings, seekers, and application activity.',
  },
  jobs: {
    title: 'Jobs',
    subtitle: 'Search, review, and remove scraped or manual listings.',
  },
  users: {
    title: 'Users',
    subtitle: 'Manage accounts, bans, and admin promotions.',
  },
  scraper: {
    title: 'Scraper',
    subtitle: 'Run Telegram ingestion and review configured sources.',
  },
};

function NavIcon({ name }) {
  const cls = 'h-5 w-5 shrink-0';
  if (name === 'dashboard') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="3" y="3" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.75" />
        <rect x="13" y="3" width="8" height="5" rx="2" stroke="currentColor" strokeWidth="1.75" />
        <rect x="13" y="10" width="8" height="11" rx="2" stroke="currentColor" strokeWidth="1.75" />
        <rect x="3" y="13" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  if (name === 'jobs') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <rect x="4" y="7" width="16" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  if (name === 'users') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="9" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.75" />
        <path
          d="M3.5 19.5c.5-3 2.5-5 5.5-5s5 2 5.5 5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M16 8.5a2.25 2.25 0 1 1 0 4.5M14.5 19.5c.35-2 1.6-3.5 3.5-3.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 4v5h.01M4 9a7 7 0 1 0 1.4-4.2L4 9z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AdminKpiCard({ label, value, hint, highlight = false }) {
  if (highlight) {
    return (
      <div className="admin-kpi-highlight rounded-2xl p-5 shadow-md">
        <p className="text-3xl font-bold tabular-nums tracking-tight">{value ?? '—'}</p>
        <p className="mt-1 text-sm font-semibold text-white/95">{label}</p>
        {hint ? <p className="mt-2 text-xs text-white/75">{hint}</p> : null}
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border bg-bg-card p-5 shadow-sm">
      <p className="text-3xl font-semibold tabular-nums text-text-primary">{value ?? '—'}</p>
      <p className="mt-1 text-sm text-text-secondary">{label}</p>
      {hint ? <p className="mt-2 text-xs text-text-muted">{hint}</p> : null}
    </div>
  );
}

export function AdminChartCard({ title, subtitle, children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-border bg-bg-card p-5 shadow-sm md:p-6 ${className}`}
    >
      <div className="mb-4">
        <h3 className="text-base font-semibold text-text-primary">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}

function SidebarBrand() {
  return (
    <div className="flex items-center gap-2 px-4 py-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-primary text-sm font-bold text-white">
        J
      </span>
      <div>
        <p className="text-sm font-bold tracking-tight text-text-primary">Jobify</p>
        <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-text-muted">
          Admin
        </p>
      </div>
    </div>
  );
}

export function AdminSidebar({ tab, setTab, mobileOpen, onCloseMobile }) {
  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onCloseMobile}
        />
      ) : null}
      <aside
        className={`admin-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-bg-secondary pt-14 transition-transform lg:static lg:z-auto lg:pt-0 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarBrand />
        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Admin">
          {ADMIN_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  onCloseMobile?.();
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-all ${
                  active
                    ? 'bg-blue-light font-semibold text-blue-text shadow-sm ring-1 ring-blue-primary/15 dark:bg-blue-primary/15 dark:ring-blue-primary/30'
                    : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                }`}
              >
                <NavIcon name={item.icon} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="border-t border-border p-4">
          <Link
            to="/profile"
            className="block rounded-xl border border-border bg-bg-card px-3 py-2.5 text-center text-sm font-medium text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            Account settings
          </Link>
        </div>
      </aside>
    </>
  );
}

export function AdminTopBar({ tab, onOpenMenu }) {
  const { user } = useAuth();
  const copy = PAGE_COPY[tab] || PAGE_COPY.stats;

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-bg-card/90 px-4 py-3 backdrop-blur-md md:px-6">
      <button
        type="button"
        className="rounded-lg border border-border p-2 text-text-secondary hover:bg-bg-hover lg:hidden"
        aria-label="Open menu"
        onClick={onOpenMenu}
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        </svg>
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-bold text-text-primary md:text-xl">{copy.title}</h1>
        <p className="hidden truncate text-xs text-text-muted sm:block">{copy.subtitle}</p>
      </div>
      {user ? (
        <div className="hidden text-right sm:block">
          <p className="truncate text-sm font-medium text-text-primary">{user.name}</p>
          <p className="text-xs text-blue-text">Administrator</p>
        </div>
      ) : null}
    </header>
  );
}

export default function AdminLayout({ tab, setTab, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="admin-studio flex min-h-[calc(100vh-3.5rem)] w-full">
      <AdminSidebar
        tab={tab}
        setTab={setTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopBar tab={tab} onOpenMenu={() => setMobileOpen(true)} />
        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">{children}</div>
      </div>
    </div>
  );
}