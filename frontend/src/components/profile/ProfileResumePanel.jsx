/**
 * Resume management and optional AI scoring (against tracker jobs).
 */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getSavedJobs } from '../../api/tracker.api';
import { scoreResume, scoreResumeFile, scoreStoredResume } from '../../api/resume.api';
import ResumeScoreResult from '../ResumeScoreResult';
import { useAuth } from '../../context/AuthContext';
import SplitResumeLayout from '../resume/ResumeScorerLayouts';
import { MIN_JOB_DESCRIPTION_CHARS } from '../resume/ResumeScorerFields';
import ProfileCurrentResume from './ProfileCurrentResume';
import ProfileResumeStorage from './ProfileResumeStorage';
import ProfileResumeVersionHistory from './ProfileResumeVersionHistory';

export default function ProfileResumePanel({ showIntro = true, showScoring = true }) {
  const { user } = useAuth();
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const hasSavedResume = Boolean(user?.resumeUrl && user?.resumeFileName);
  const [inputMode, setInputMode] = useState('upload');
  const [resume, setResume] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [savedJobs, setSavedJobs] = useState([]);
  const [jobId, setJobId] = useState('');
  const [jobInputMode, setJobInputMode] = useState('paste');
  const [jobDescription, setJobDescription] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!showScoring) return;
    if (hasSavedResume) setInputMode('saved');
    else setInputMode((mode) => (mode === 'saved' ? 'upload' : mode));
  }, [hasSavedResume, showScoring]);

  useEffect(() => {
    if (!showScoring) return undefined;
    getSavedJobs()
      .then((res) => {
        setSavedJobs(res.data);
        if (res.data.length > 0) {
          setJobId(res.data[0].jobId);
          setJobInputMode('saved');
        } else {
          setJobInputMode('paste');
        }
      })
      .catch(() => {});
    return undefined;
  }, [showScoring]);

  const getErrorMessage = (err) =>
    err.response?.data?.message ||
    err.response?.data?.error ||
    'An error occurred while scoring the resume.';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setResumeFile(file || null);
    setError('');
  };

  const jobTargetReady =
    jobInputMode === 'saved'
      ? savedJobs.length > 0 && Boolean(jobId)
      : jobDescription.trim().length >= MIN_JOB_DESCRIPTION_CHARS;

  const canSubmit =
    jobTargetReady &&
    (inputMode === 'saved'
      ? hasSavedResume
      : inputMode === 'upload'
        ? !!resumeFile
        : !!resume.trim());

  const buildJobTarget = () =>
    jobInputMode === 'saved'
      ? { jobId }
      : { jobDescription: jobDescription.trim() };

  const handleScore = async (e) => {
    e.preventDefault();
    if (jobInputMode === 'saved' && (!jobId || savedJobs.length === 0)) {
      setError('Select a saved job from your tracker, or paste an external job description.');
      return;
    }
    if (
      jobInputMode === 'paste' &&
      jobDescription.trim().length < MIN_JOB_DESCRIPTION_CHARS
    ) {
      setError(
        `Paste the full job description (at least ${MIN_JOB_DESCRIPTION_CHARS} characters).`,
      );
      return;
    }
    if (inputMode === 'saved' && !hasSavedResume) {
      setError('Save a resume above first, or switch to upload/paste.');
      return;
    }
    if (inputMode === 'upload' && !resumeFile) {
      setError('Please upload a resume file (PDF/DOCX/TXT).');
      return;
    }
    if (inputMode === 'paste' && !resume.trim()) {
      setError('Please paste your resume text.');
      return;
    }

    setError('');
    setLoading(true);
    setResult(null);

    try {
      const jobTarget = buildJobTarget();
      const res =
        inputMode === 'saved'
          ? await scoreStoredResume(jobTarget)
          : inputMode === 'upload'
            ? await scoreResumeFile(jobTarget, resumeFile)
            : await scoreResume({ ...jobTarget, resume: resume.trim() });
      setResult(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fieldProps = {
    inputMode,
    setInputMode,
    resume,
    setResume,
    resumeFile,
    onFileChange: handleFileChange,
    hasSavedResume,
    savedJobs,
    jobId,
    setJobId,
    jobInputMode,
    setJobInputMode,
    jobDescription,
    setJobDescription,
    error,
    loading,
    canSubmit,
    onClearError: () => setError(''),
  };

  return (
    <main className="space-y-6">
      {showIntro ? (
        <header>
          <h2 className="text-lg font-semibold text-text-primary">
            {showScoring ? 'Resume & AI matching' : 'Your resume'}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {showScoring ? (
              <>
                Save a resume on your account, then score it against saved listings or pasted job
                descriptions from anywhere (one-off upload/paste works for scoring only).
              </>
            ) : (
              <>
                Upload, preview, and manage versions here. To score against a saved job, open{' '}
                <Link to="/resume" className="font-medium text-blue-text hover:underline">
                  Resume
                </Link>{' '}
                in the main navigation.
              </>
            )}
          </p>
        </header>
      ) : null}

      <ProfileCurrentResume />

      <ProfileResumeStorage onUpdated={() => setHistoryRefresh((n) => n + 1)} />

      <ProfileResumeVersionHistory refreshKey={historyRefresh} />

      {showScoring ? (
        <>
          <SplitResumeLayout {...fieldProps} onSubmit={handleScore} />
          {result ? <ResumeScoreResult result={result} profileSkills={user?.skills} /> : null}
        </>
      ) : null}
    </main>
  );
}