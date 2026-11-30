export function isAdminUser(user) {
  return user?.role === 'admin';
}

/** Default landing path after sign-in */
export function homePathForUser(user) {
  return isAdminUser(user) ? '/admin' : '/tracker';
}