import FileDropZone from '../FileDropZone';
import ResumeScoreResult from '../ResumeScoreResult';
import SavedResumePdfPreview from '../resume/SavedResumePdfPreview';

const ACCEPT =
  '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';

export default function JobDetailResumeMatch({
  user,
  hasSavedResume,
  inputMode,
  setInputMode,
  resumeText,
  setResumeText,
  resumeFile,
  setResumeFile,
  scoreResult,
  scoreError,
  setScoreError,
  scoring,
  onScore,
  canScore,
  embedded = false,
}) {
  if (!user) return null;

  const shell = embedded
    ? 'flex h-full min-h-0 flex-col gap-4'
    : 'rounded-card border border-border bg-bg-card p-6';

  return (
    <div className={shell}>
      <div>
        <h2 className="text-lg font-semibold text-text-primary">AI Resume Match</h2>
        <p className="mt-1 text-sm text-text-muted">
          Score your saved resume, upload a file, or paste text to see how well you match this role.
        </p>
      </div>

      <SavedResumePdfPreview
        title="Your resume"
        compact={embedded}
        showEmptyHint
        className={embedded ? 'shrink-0' : ''}
      />

      <div
        className={`grid w-full gap-1 rounded-lg border border-border bg-bg-secondary p-1 ${
          hasSavedResume ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {hasSavedResume ? (
          <button
            type="button"
            onClick={() => {
              setInputMode('saved');
              setScoreError('');
            }}
            className={`min-w-0 rounded-md px-1.5 py-1.5 text-center text-xs font-medium leading-tight transition-colors sm:px-2 sm:text-sm ${
              inputMode === 'saved'
                ? 'border border-blue-primary/25 bg-blue-light text-blue-text'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Saved resume
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setInputMode('upload');
            setScoreError('');
          }}
          className={`min-w-0 rounded-md px-1.5 py-1.5 text-center text-xs font-medium leading-tight transition-colors sm:px-2 sm:text-sm ${
            inputMode === 'upload'
              ? 'border border-blue-primary/25 bg-blue-light text-blue-text'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Upload file
        </button>
        <button
          type="button"
          onClick={() => {
            setInputMode('paste');
            setScoreError('');
          }}
          className={`min-w-0 rounded-md px-1.5 py-1.5 text-center text-xs font-medium leading-tight transition-colors sm:px-2 sm:text-sm ${
            inputMode === 'paste'
              ? 'border border-blue-primary/25 bg-blue-light text-blue-text'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Paste text
        </button>
      </div>

      {inputMode === 'saved' ? (
        <p className="rounded-xl border border-border bg-bg-primary px-4 py-3 text-sm text-text-secondary">
          Uses your{' '}
          <strong className="font-medium text-text-primary">current resume</strong> on Jobify. Switch
          to upload or paste to score a different version for this role only.
        </p>
      ) : inputMode === 'upload' ? (
        <div className={embedded ? 'flex min-h-0 flex-1 flex-col' : undefined}>
          <FileDropZone
            accept={ACCEPT}
            file={resumeFile}
            compact={embedded}
            className={embedded ? 'flex min-h-0 flex-1 flex-col justify-center' : ''}
            chooseLabel="Choose a file"
            onFileSelect={(file) => {
              setResumeFile(file);
              setScoreError('');
            }}
          />
        </div>
      ) : (
        <textarea
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          rows={embedded ? 8 : 6}
          placeholder="Paste your resume text here..."
          className={`w-full resize-y rounded-lg border border-border bg-bg-secondary px-4 py-3 text-text-primary focus:border-border-hover focus:outline-none focus:ring-0 ${
            embedded ? 'min-h-[10rem] flex-1' : 'mb-1'
          }`}
        />
      )}

      <button
        type="button"
        onClick={onScore}
        disabled={scoring || !canScore}
        className="btn-brand rounded-xl px-6 py-2.5 font-semibold text-white transition-colors disabled:opacity-50"
      >
        {scoring ? 'Scoring...' : 'Score my resume'}
      </button>

      {scoreError && <p className="text-sm text-red-300">{scoreError}</p>}

      {scoreResult && (
        <ResumeScoreResult result={scoreResult} compact profileSkills={user?.skills} />
      )}
    </div>
  );
}