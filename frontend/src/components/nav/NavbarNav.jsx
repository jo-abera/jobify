import { Link } from 'react-router-dom';
import { isAdminUser } from '../../utils/authPaths';
import { TELEGRAM_JOBS_CHANNEL_URL } from '../../constants/links';

const APPLICANT_AUTH_LINKS = [
  { to: '/tracker', label: 'Tracker' },
  { to: '/resume', label: 'Resume' },
];

export function NavbarNav({ pathname, user }) {
  const isActive = (to) => {
    if (to === '/') return pathname === '/';
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  let links;

  if (!user) {
    links = [
      { to: '/jobs', label: 'Jobs' },
      { to: '/companies', label: 'Companies' },
      { to: '/login', label: 'Login' },
    ];
  } else if (isAdminUser(user)) {
    links = [];
  } else {
    links = [
      { to: '/jobs', label: 'Jobs' },
      { to: '/companies', label: 'Companies' },
      ...APPLICANT_AUTH_LINKS,
    ];
  }

  const showTelegram = !user || !isAdminUser(user);

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:gap-x-6 md:flex-nowrap">
      {links.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          className={`nav-link${isActive(to) ? ' nav-link-active' : ''}`}
        >
          {label}
        </Link>
      ))}
      {showTelegram ? (
        <a
          href={TELEGRAM_JOBS_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="nav-link"
        >
          Telegram
        </a>
      ) : null}
    </div>
  );
}