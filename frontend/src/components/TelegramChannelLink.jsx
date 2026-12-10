/**
 * Link to @jobify_jobs — opens in a new tab.
 * variant: compact (hero card) | inline (footer / text rows)
 */
import { TELEGRAM_JOBS_CHANNEL_URL } from '../constants/links';

function TelegramLogo({ className = 'h-5 w-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  );
}

const heroPillClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-bg-card px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors hover:border-blue-primary/30 hover:bg-bg-hover';

export function heroQuickLinkClass(active = false) {
  return `${heroPillClass} ${
    active ? 'text-blue-text' : 'text-text-primary hover:text-blue-text'
  }`;
}

export default function TelegramChannelLink({ variant = 'inline', className = '' }) {
  if (variant === 'segment') {
    return (
      <a
        href={TELEGRAM_JOBS_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center gap-1.5 text-text-secondary hover:bg-bg-card/70 hover:text-blue-text ${className || ''}`}
      >
        <TelegramLogo className="h-4 w-4 shrink-0 text-blue-text/90" />
        <span className="truncate">Telegram</span>
      </a>
    );
  }

  if (variant === 'pill') {
    return (
      <a
        href={TELEGRAM_JOBS_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`${heroPillClass} text-text-primary hover:text-blue-text ${className}`}
      >
        <TelegramLogo className="h-4 w-4 text-blue-text" />
        <span>@jobify_jobs</span>
      </a>
    );
  }

  if (variant === 'inline') {
    return (
      <a
        href={TELEGRAM_JOBS_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`text-sm text-blue-text hover:underline ${className}`}
      >
        @jobify_jobs on Telegram
      </a>
    );
  }

  return (
    <a
      href={TELEGRAM_JOBS_CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`group flex max-w-xl items-center gap-3 rounded-2xl border border-border bg-bg-card px-4 py-3 shadow-sm transition-colors hover:border-blue-primary/30 hover:bg-bg-hover ${className}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-light text-blue-text">
        <TelegramLogo />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-semibold text-text-primary group-hover:text-blue-text">
          New jobs on Telegram
        </span>
        <span className="block text-xs text-text-secondary mt-0.5">@jobify_jobs</span>
      </span>
      <span
        className="shrink-0 text-lg text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-blue-text"
        aria-hidden
      >
        →
      </span>
    </a>
  );
}