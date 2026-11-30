const cloudinary = require('./cloudinary');

/** Normalize avatar URLs before sending user JSON to the client. */
function sanitizeUserForClient(user) {
  if (!user || typeof user !== 'object') return user;
  if (!user.avatar) return user;
  return {
    ...user,
    avatar: cloudinary.buildAvatarDeliveryUrl(user.avatar),
  };
}

module.exports = { sanitizeUserForClient };