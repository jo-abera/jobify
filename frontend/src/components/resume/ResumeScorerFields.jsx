import FileDropZone from '../FileDropZone';

export const RESUME_FILE_ACCEPT =
  '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';

export function ModeToggle({ inputMode, setInputMode, onClearError, hasSavedResume }) {
  const modes = [
    ...(hasSavedResume ? [{ id: 'saved', label: 'Saved resume' }] : []),
    { id: 'upload', label: 'Upload file' },
    { id: 'paste', label: 'Paste text' },
  ];

  return (
    <div
      className={`grid w-full max-w-2xl gap-2 ${hasSavedResume ? 'grid-cols-3' : 'grid-cols-2'}`}
    >
      {modes.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            setInputMode(id);
            onClearError?.();
          }}
          className={`min-w-0 rounded-full px-2 py-2 text-center text-sm font-medium leading-tight transition-all sm:px-3 ${
            inputMode === id
              ? 'border border-blue-primary/25 bg-blue-light text-blue-text'
              : 'border border-border text-text-secondary hover:bg-bg-hover'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ResumeInputSection({
  inputMode,
  resume,
  setResume,
  resumeFile,
  onFileChange,
  hasSavedResume,
}) {
  if (inputMode === 'saved') {
    return (
      <div className="rounded-xl border border-border bg-bg-card px-4 py-4 text-sm text-text-secondary">
        <p>
          Uses your <strong className="font-medium text-text-primary">Current resume</strong>.
          Upload a replacement above if you want to score an updated file.
        </p>
        {!hasSavedResume && (
          <p className="mt-2 text-red-300">No saved resume yet — upload one above.</p>
        )}
      </div>
    );
  }

  if (inputMode === 'upload') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-text-muted">
          Your resume
        </label>
        <FileDropZone
          inputId="resume-file-input"
          accept={RESUME_FILE_ACCEPT}
          file={resumeFile}
          chooseLabel="Choose a file"
          onFileSelect={(f) =>
            onFileChange({ target: { files: [f] } })
          }
        />
      </div>
    );
  }

  return (
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-text-muted">
        Your resume
      </label>
      <textarea
        value={resume}
        onChange={(e) => setResume(e.target.value)}
        rows={10}
        placeholder="Paste your resume text here..."
        className="w-full resize-y rounded-2xl border border-border bg-bg-card px-4 py-3 text-text-primary focus:border-border-hover focus:outline-none focus:ring-0"
      />
    </div>
  );
}

export function jobOptionLabel(saved) {
  const title = (saved.job.title || 'Role').slice(0, 80);
  let company = (saved.job.company || '').trim();
  if (company.length > 48 || /^description:/i.test(company)) {
    company = saved.job.location?.trim() || 'View job details';
  }
  return `${title} · ${company.slice(0, 48)}`;
}

export const MIN_JOB_DESCRIPTION_CHARS = 80;

export function JobModeToggle({
  jobInputMode,
  setJobInputMode,
  onClearError,
  hasSavedJobs,
}) {
  const modes = [
    ...(hasSavedJobs ? [{ id: 'saved', label: 'Saved job' }] : []),
    { id: 'paste', label: 'Paste job description' },
  ];

  return (
    <div
      className={`grid w-full gap-2 ${hasSavedJobs ? 'grid-cols-2' : 'grid-cols-1'}`}
    >
      {modes.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            setJobInputMode(id);
            onClearError?.();
          }}
          className={`min-w-0 rounded-full px-2 py-2 text-center text-sm font-medium leading-tight transition-all sm:px-3 ${
            jobInputMode === id
              ? 'border border-blue-primary/25 bg-blue-light text-blue-text'
              : 'border border-border text-text-secondary hover:bg-bg-hover'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function JobSelectSection({
  savedJobs,
  jobId,
  setJobId,
  jobInputMode,
  setJobInputMode,
  jobDescription,
  setJobDescription,
  onClearError,
}) {
  const hasSavedJobs = savedJobs.length > 0;

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-text-muted">
          Target job
        </label>
        <JobModeToggle
          jobInputMode={jobInputMode}
          setJobInputMode={setJobInputMode}
          onClearError={onClearError}
          hasSavedJobs={hasSavedJobs}
        />
      </div>

      {jobInputMode === 'saved' ? (
        <div>
          <select
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            className="w-full rounded-xl border border-border bg-bg-card px-4 py-3 text-sm text-text-primary focus:border-border-hover focus:outline-none focus:ring-0"
          >
            {savedJobs.map((s) => (
              <option key={s.jobId} value={s.jobId}>
                {jobOptionLabel(s)}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-text-muted">
            Uses the full description from a job saved in your tracker.
          </p>
        </div>
      ) : (
        <div>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            rows={10}
            placeholder="Paste a job description from LinkedIn, company sites, or any listing…"
            className="w-full resize-y rounded-2xl border border-border bg-bg-primary px-4 py-3 text-sm text-text-primary focus:border-border-hover focus:outline-none focus:ring-0"
          />
          <p className="mt-2 text-xs text-text-muted">
            Works for external roles — no need to save the job on Jobify first.
            {jobDescription.trim().length > 0 &&
            jobDescription.trim().length < MIN_JOB_DESCRIPTION_CHARS
              ? ` Add at least ${MIN_JOB_DESCRIPTION_CHARS} characters.`
              : null}
          </p>
        </div>
      )}
    </div>
  );
}

export function ScoreError({ error }) {
  if (!error) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-rejected px-4 py-3 text-sm text-red-300">{error}</div>
  );
}

export function ScoreSubmitButton({ loading, disabled }) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className="btn-brand w-full rounded-xl px-6 py-3 font-semibold text-white transition-all disabled:opacity-50 sm:w-auto"
    >
      {loading ? 'Scoring…' : 'Score my resume'}
    </button>
  );
}