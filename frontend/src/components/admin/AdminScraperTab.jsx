import { useEffect, useState } from 'react';
import { getTelegramConfig, runTelegramPublish } from '../../api/admin.api';

const STORAGE_KEY = 'jobify-last-scraper-run';

const SCRAPER_CHANNELS = [
  { handle: '@josad_software', label: 'Josad Software' },
  { handle: '@freelance_ethio', label: 'Afriwork' },
  { handle: '@geezjobs_ethiopia', label: 'GeezJobs' },
  { handle: '@hahujobs', label: 'Hahu Jobs' },
  { handle: '@effoyjobs', label: 'Effoy Jobs' },
  { handle: '@addis_zemen_vacancy', label: 'Addis Zemen' },
  { handle: '@Maroset', label: 'Maroset' },
];

function formatDateTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function RunButton({
  running,
  onClick,
  className = '',
  idleLabel = 'Run scraper now',
  runningLabel = 'Starting…',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={running}
      className={`btn-brand rounded-xl px-6 py-2.5 font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {running ? runningLabel : idleLabel}
    </button>
  );
}

function StatusMessage({ message, isError }) {
  if (!message) return null;
  return (
    <p
      className={`rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-red-200 bg-rejected/40 text-red-800 dark:border-red-900/50 dark:text-red-300'
          : 'border-green-200 bg-offered/30 text-green-900 dark:border-green-900/40 dark:text-green-300'
      }`}
    >
      {message}
    </p>
  );
}

function ConfigBadge({ ok, label }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
        ok
          ? 'bg-offered/40 text-green-900 dark:text-green-300'
          : 'bg-rejected/30 text-red-800 dark:text-red-300'
      }`}
    >
      {label}
    </span>
  );
}

export default function AdminScraperTab({ onRun }) {
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [telegram, setTelegram] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishMessage, setPublishMessage] = useState('');
  const [publishError, setPublishError] = useState(false);
  const [lastRun, setLastRun] = useState(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEY);
  });

  const refreshTelegram = () =>
    getTelegramConfig()
      .then((res) => setTelegram(res.data))
      .catch(() => setTelegram(null));

  useEffect(() => {
    refreshTelegram();
  }, []);

  const handlePublish = async () => {
    setPublishing(true);
    setPublishMessage('');
    setPublishError(false);
    const pendingBefore = telegram?.pendingPublishCount;
    try {
      const res = await runTelegramPublish();
      setPublishMessage(res.data.message);

      let confirmed = false;
      for (let i = 0; i < 20; i += 1) {
        await new Promise((r) => setTimeout(r, 1500));
        const cfg = await getTelegramConfig();
        setTelegram(cfg.data);
        const stillRunning = cfg.data.publishStatus?.running;
        const pendingAfter = cfg.data.pendingPublishCount;
        if (
          typeof pendingBefore === 'number' &&
          typeof pendingAfter === 'number' &&
          pendingAfter < pendingBefore
        ) {
          const sent = pendingBefore - pendingAfter;
          setPublishMessage(
            `Sent ${sent} job(s) to @${cfg.data.channelId?.replace(/^@/, '') || 'jobify_jobs'}. Check the channel.`,
          );
          confirmed = true;
          break;
        }
        if (!stillRunning && i >= 2) break;
      }
      if (!confirmed && typeof pendingBefore === 'number') {
        setPublishMessage(
          (m) =>
            `${m} If the queue did not drop, check Render logs for [telegram-publish] Failed.`,
        );
      }
    } catch (err) {
      setPublishError(true);
      setPublishMessage(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to start Telegram publish.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleRun = async () => {
    setRunning(true);
    setMessage('');
    setIsError(false);
    try {
      const text = await onRun();
      setMessage(text);
      const now = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, now);
      setLastRun(now);
    } catch (err) {
      setIsError(true);
      setMessage(
        err?.message ||
          'Failed to start scraper. Check server logs and Telegram credentials.',
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-bg-card p-6 shadow-sm text-center sm:text-left lg:col-span-2">
        <h2 className="text-lg font-semibold text-text-primary">Job scraper</h2>
        <p className="mt-2 text-sm text-text-secondary">
          Start a background scrape; new jobs usually show up within a few minutes. The server also
          runs hourly.
        </p>
        <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:items-center">
          <RunButton running={running} onClick={handleRun} />
          {lastRun && (
            <span className="text-xs text-text-muted">Last run: {formatDateTime(lastRun)}</span>
          )}
        </div>
        {message && (
          <div className="mt-4">
            <StatusMessage message={message} isError={isError} />
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-bg-card p-6 shadow-sm lg:col-span-2">
        <h2 className="text-lg font-semibold text-text-primary">Telegram distribution</h2>
        <p className="mt-2 text-sm text-text-secondary">
          Bot token stays on the server. Set env vars on Render/local <code className="text-xs">.env</code>{' '}
          — not editable here.
        </p>
        {telegram ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <ConfigBadge ok={telegram.botConfigured} label="Bot token" />
            <ConfigBadge
              ok={Boolean(telegram.botUsername)}
              label={telegram.botUsername ? `@${telegram.botUsername}` : 'Bot username'}
            />
            <ConfigBadge
              ok={Boolean(telegram.channelId)}
              label={telegram.channelId || 'Channel ID missing'}
            />
            <ConfigBadge
              ok={telegram.publishReady}
              label={
                telegram.publishReady
                  ? `Publish on (${telegram.publishCron})`
                  : telegram.publishEnabled
                    ? 'Publish enabled — env incomplete'
                    : 'Publish off'
              }
            />
            <ConfigBadge
              ok={telegram.botUpdatesEnabled}
              label={telegram.botUpdatesEnabled ? 'Bot /start on' : 'Bot /start off'}
            />
          </div>
        ) : (
          <p className="mt-3 text-sm text-text-muted">Could not load Telegram config.</p>
        )}
        {telegram?.missingForPublish?.length > 0 && (
          <p className="mt-3 text-xs text-text-muted">
            Still needed for channel posting: {telegram.missingForPublish.join(', ')}
          </p>
        )}
        {typeof telegram?.pendingPublishCount === 'number' && (
          <div className="mt-3 space-y-1 text-sm text-text-secondary">
            <p>
              Ready to publish (last{' '}
              {telegram.publishFreshHours ?? 48}h source post date):{' '}
              <span className="font-semibold text-text-primary">
                {telegram.pendingPublishCount}
              </span>
            </p>
            {typeof telegram.pendingPublishBacklogCount === 'number' &&
              telegram.pendingPublishBacklogCount !== telegram.pendingPublishCount && (
                <p className="text-xs text-text-muted">
                  Older backlog still not on channel: {telegram.pendingPublishBacklogCount}{' '}
                  (set <code className="text-xs">TELEGRAM_PUBLISH_FRESH_HOURS=0</code> on Render
                  to drain).
                </p>
              )}
          </div>
        )}
        <div className="mt-5 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <RunButton
            running={publishing}
            onClick={handlePublish}
            className="sm:min-w-[12rem]"
            idleLabel="Publish to channel"
            runningLabel="Publishing…"
          />
          <span className="text-xs text-text-muted">
            Posts up to 10 pending jobs with a View &amp; Apply button (cron when publish is on).
          </span>
        </div>
        {publishMessage && (
          <div className="mt-3">
            <StatusMessage message={publishMessage} isError={publishError} />
          </div>
        )}
      </div>

      <details className="rounded-2xl border border-border bg-bg-card px-5 py-4 shadow-sm lg:col-span-2">
        <summary className="cursor-pointer text-sm font-medium text-text-primary">
          Telegram sources ({SCRAPER_CHANNELS.length})
        </summary>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {SCRAPER_CHANNELS.map((ch) => (
            <li key={ch.handle} className="text-sm text-text-secondary">
              <span className="font-medium text-blue-text">{ch.handle}</span>
              <span className="text-text-muted"> · {ch.label}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}