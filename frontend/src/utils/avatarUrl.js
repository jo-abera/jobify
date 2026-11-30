/**
 * Cloudinary delivery transforms — keep avatars small for navbar / profile previews.
 */
export function getAvatarDisplayUrl(url, { width = 256, height = 256 } = {}) {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('data:')) return url;
  if (!url.includes('res.cloudinary.com')) return url;

  const tx = `f_auto,q_auto:good,w_${width},h_${height},c_fill,g_auto`;
  const marker = '/image/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;

  const rest = url.slice(idx + marker.length);
  if (rest.startsWith(`${tx}/`)) return url;

  return `${url.slice(0, idx + marker.length)}${tx}/${rest}`;
}

export function isCloudinaryAvatar(url) {
  return Boolean(url && url.includes('res.cloudinary.com'));
}