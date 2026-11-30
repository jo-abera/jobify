/**
 * Resume hub — storage, version history, and AI match scoring against tracker jobs.
 */
import { Link } from 'react-router-dom';
import SectionHeading from '../components/SectionHeading';
import ProfileResumePanel from '../components/profile/ProfileResumePanel';

export default function Resume() {
  return (
    <div>
      <section className="border-b border-border bg-bg-secondary/40">
        <div className="mx-auto max-w-4xl px-4 py-10 md:py-12">
          <SectionHeading
            headingTag="h1"
            className="mb-0"
            overline="AI tools"
            title="Resume & matching"
            description="Upload and manage your resume, then score it against saved jobs or pasted postings from any site."
          />
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8">
        <p className="mb-6 text-sm text-text-secondary">
          Career profile and job preferences live on{' '}
          <Link to="/profile" className="font-medium text-blue-text hover:underline">
            Profile &amp; settings
          </Link>
          .
        </p>
        <ProfileResumePanel showIntro={false} showScoring />
      </div>
    </div>
  );
}