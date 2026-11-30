/**
 * Blocks admin accounts from applicant-facing pages (browse, tracker, resume).
 * Profile is intentionally excluded — admins use a slim account page at /profile.
 */

import { useAuth } from '../context/AuthContext';
import { isAdminUser } from '../utils/authPaths';
import Unauthorized from './Unauthorized';

export default function ApplicantRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-text-secondary">
        Loading…
      </div>
    );
  }

  if (user && isAdminUser(user)) {
    return <Unauthorized />;
  }

  return children;
}