import { useEffect, useState } from 'react';
import api from '../api/axios';
import { getAvatarDisplayUrl, isCloudinaryAvatar } from '../utils/avatarUrl';

/**
 * Profile / navbar avatar with optimized CDN URL and API fallback on load failure.
 */
export default function AvatarImage({
  src,
  alt = '',
  className = '',
  size = 256,
  onFailed,
}) {
  const [resolvedSrc, setResolvedSrc] = useState('');
  const [useProxy, setUseProxy] = useState(false);

  useEffect(() => {
    setUseProxy(false);
    if (!src) {
      setResolvedSrc('');
      return;
    }
    if (src.startsWith('data:')) {
      setResolvedSrc(src);
      return;
    }
    setResolvedSrc(getAvatarDisplayUrl(src, { width: size, height: size }));
  }, [src, size]);

  useEffect(() => {
    if (!useProxy) return undefined;
    let objectUrl;
    let cancelled = false;

    (async () => {
      try {
        const res = await api.get('/api/auth/avatar/preview', {
          responseType: 'blob',
        });
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setResolvedSrc(objectUrl);
      } catch {
        if (!cancelled) onFailed?.();
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [useProxy, onFailed]);

  if (!resolvedSrc) return null;

  const handleError = () => {
    if (isCloudinaryAvatar(src) && !useProxy) {
      setUseProxy(true);
      return;
    }
    setResolvedSrc('');
    onFailed?.();
  };

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      decoding="async"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={handleError}
    />
  );
}