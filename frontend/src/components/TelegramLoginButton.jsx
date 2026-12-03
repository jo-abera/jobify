/**
 * Telegram Login Widget — verifies on backend POST /api/auth/telegram/login.
 * Set VITE_TELEGRAM_BOT_USERNAME (same bot as backend TELEGRAM_BOT_USERNAME).
 * In @BotFather: /setdomain for your frontend domain.
 */

import { useEffect, useRef, useState } from 'react';
import { getTelegramWidgetConfig, loginWithTelegram } from '../api/auth.api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { parseAuthResponse } from '../utils/authResponse';
import { homePathForUser } from '../utils/authPaths';

const ENV_BOT = import.meta.env.VITE_TELEGRAM_BOT_USERNAME?.replace(/^@/, '');

/** Telegram compares window.location.hostname to BotFather /setdomain (not localhost). */
function canUseTelegramLoginWidget() {
  if (import.meta.env.VITE_TELEGRAM_LOGIN_FORCE === 'true') return true;
  const host = window.location.hostname;
  return (
    host !== 'localhost' &&
    host !== '127.0.0.1' &&
    host !== '0.0.0.0'
  );
}

export default function TelegramLoginButton({ onError }) {
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const { login } = useAuth();
  const [botUsername, setBotUsername] = useState(ENV_BOT || '');
  const [loading, setLoading] = useState(false);
  const [domainHint, setDomainHint] = useState('');
  const widgetAllowed = canUseTelegramLoginWidget();

  useEffect(() => {
    if (ENV_BOT) return;
    getTelegramWidgetConfig()
      .then((res) => {
        if (res.data?.enabled && res.data?.botUsername) {
          setBotUsername(res.data.botUsername);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!widgetAllowed || !botUsername || !containerRef.current) return undefined;

    window.jobifyTelegramAuth = async (user) => {
      setLoading(true);
      onError?.('');
      try {
        const res = await loginWithTelegram(user);
        const { user: profile, token } = parseAuthResponse(res);
        login(profile, token);
        navigate(homePathForUser(profile));
      } catch (err) {
        onError?.(
          err?.response?.data?.message || 'Telegram sign-in failed. Try again.',
        );
      } finally {
        setLoading(false);
      }
    };

    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', botUsername);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '12');
    script.setAttribute('data-onauth', 'jobifyTelegramAuth(user)');
    script.setAttribute('data-request-access', 'write');
    containerRef.current.replaceChildren(script);

    const domainCheck = window.setTimeout(() => {
      const text = containerRef.current?.textContent?.trim() || '';
      if (text.toLowerCase().includes('bot domain invalid')) {
        const host = window.location.hostname;
        setDomainHint(
          `Link this site in @BotFather: /setdomain → your bot → ${host} (hostname only, no https or port).`,
        );
        containerRef.current?.replaceChildren();
      }
    }, 1500);

    return () => {
      window.clearTimeout(domainCheck);
      delete window.jobifyTelegramAuth;
      if (containerRef.current) containerRef.current.replaceChildren();
    };
  }, [botUsername, login, navigate, onError, widgetAllowed]);

  if (!botUsername) return null;

  if (!widgetAllowed) {
    return (
      <p className="text-center text-xs text-text-muted leading-relaxed px-2">
        Telegram sign-in works on your deployed domain. In @BotFather use{' '}
        <span className="font-mono">/setdomain</span> for that hostname, or use
        a tunnel (ngrok) with{' '}
        <span className="font-mono">VITE_TELEGRAM_LOGIN_FORCE=true</span> for
        local tests.
      </p>
    );
  }

  return (
    <div className="w-full space-y-2">
      {domainHint && (
        <p className="text-center text-xs text-amber-700 dark:text-amber-300 leading-relaxed px-2">
          {domainHint}
        </p>
      )}
      <div
        ref={containerRef}
        className={`flex justify-center min-h-[44px] ${loading ? 'pointer-events-none opacity-60' : ''}`}
      />
    </div>
  );
}