/**
 * Single job detail page.
 *
 * Loads job by route param :id, optional save-to-tracker, and inline AI resume
 * scoring (upload or paste). External Apply link goes to employer URL.
 */

import { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getJobById } from '../api/jobs.api';
import { saveJob, getSavedJobs } from '../api/tracker.api';
import { scoreResume, scoreResumeFile, scoreStoredResume } from '../api/resume.api';
import { useAuth } from '../context/AuthContext';
import JobDetailResumeMatch from '../components/job/JobDetailResumeMatch';
import { SplitJobDetailLayout } from '../components/job/JobDetailLayouts';
import EmptyState from '../components/EmptyState';
import { recordJobView } from '../utils/recentlyViewedJobs';

export default function JobDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromTelegram = searchParams.get('utm_source') === 'telegram';
  const { user } = useAuth();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const hasSavedResume = Boolean(user?.resumeUrl && user?.resumeFileName);
  const [inputMode, setInputMode] = useState('upload');
  const [resumeText, setResumeText] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [scoreResult, setScoreResult] = useState(null);
  const [scoreError, setScoreError] = useState('');
  const [scoring, setScoring] = useState(false);

  useEffect(() => {
    getJobById(id)
      .then((res) => {
        setJob(res.data);
        recordJobView(res.data.id);
      })
      .catch(() => setJob(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (user) {
      getSavedJobs()
        .then((res) => {
          const found = res.data.some((s) => s.jobId === id);
          setSaved(found);
        })
        .catch(() => {});
    }
  }, [user, id]);

  useEffect(() => {
    if (hasSavedResume) setInputMode('saved');
    else setInputMode((mode) => (mode === 'saved' ? 'upload' : mode));
  }, [hasSavedResume]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveJob(id);
      setSaved(true);
    } catch (err) {
      if (err.response?.status === 400) setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const handleScore = async () => {
    if (inputMode === 'saved' && !hasSavedResume) {
      setScoreError('Add a resume in Profile first, or switch to upload/paste.');
      return;
    }
    if (inputMode === 'upload' && !resumeFile) {
      setScoreError('Please select a file to upload.');
      return;
    }
    if (inputMode === 'paste' && !resumeText.trim()) {
      setScoreError('Please paste your resume text.');
      return;
    }
    setScoring(true);
    setScoreResult(null);
    setScoreError('');

    try {
      const res =
        inputMode === 'saved'
          ? await scoreStoredResume({ jobId: id })
          : inputMode === 'upload'
            ? await scoreResumeFile({ jobId: id }, resumeFile)
            : await scoreResume({ resume: resumeText, jobId: id });
      setScoreResult(res.data);
    } catch (err) {
      setScoreError(
        err.response?.data?.message ||
          'Failed to score resume. Check your GROQ_API_KEY.'
      );
    } finally {
      setScoring(false);
    }
  };

  const canScore =
    inputMode === 'saved'
      ? hasSavedResume
      : inputMode === 'upload'
        ? !!resumeFile
        : !!resumeText.trim();

  if (loading)
    return (
      <p className="text-text-muted text-center py-12">
        Loading job details...
      </p>
    );
  if (!job)
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          icon="?"
          title="Job not found"
          description="It may have expired, been removed, or the link is incorrect."
        >
          <Link
            to="/jobs"
            className="rounded-xl border border-blue-primary bg-blue-primary/10 px-4 py-2 text-sm font-medium text-blue-text hover:bg-blue-primary/20"
          >
            Browse jobs
          </Link>
        </EmptyState>
      </div>
    );

  const resumeMatch = user ? (
    <JobDetailResumeMatch
      user={user}
      hasSavedResume={hasSavedResume}
      inputMode={inputMode}
      setInputMode={setInputMode}
      resumeText={resumeText}
      setResumeText={setResumeText}
      resumeFile={resumeFile}
      setResumeFile={setResumeFile}
      scoreResult={scoreResult}
      scoreError={scoreError}
      setScoreError={setScoreError}
      scoring={scoring}
      onScore={handleScore}
      canScore={canScore}
      embedded
    />
  ) : null;

  return (
    <div className="mx-auto max-w-5xl px-4">
      {fromTelegram && (
        <p className="mb-4 rounded-xl border border-blue-primary/30 bg-blue-primary/10 px-4 py-3 text-sm text-blue-text">
          Opened from Telegram — save this job or sign in to track your applications.
        </p>
      )}
      <SplitJobDetailLayout
        job={job}
        user={user}
        saved={saved}
        saving={saving}
        onSave={handleSave}
        resumeMatch={resumeMatch}
      />
    </div>
  );
}