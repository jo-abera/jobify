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
        if (res.data.length > 0) setJobId(res.data[0].jobId);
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

  const canSubmit =
    savedJobs.length > 0 &&
    jobId &&
    (inputMode === 'saved'
      ? hasSavedResume
      : inputMode === 'upload'
        ? !!resumeFile
        : !!resume.trim());

  const handleScore = async (e) => {
    e.preventDefault();
    if (!jobId) {
      setError('Please select a saved job from your tracker.');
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
      const res =
        inputMode === 'saved'
          ? await scoreStoredResume(jobId)
          : inputMode === 'upload'
            ? await scoreResumeFile(jobId, resumeFile)
            : await scoreResume({ jobId, resume: resume.trim() });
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
                Save a resume on your account, then score it against jobs in your tracker (or use a
                one-off upload/paste for scoring only).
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