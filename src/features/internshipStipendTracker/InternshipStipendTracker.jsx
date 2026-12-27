import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  DEFAULT_REFERENCE_DATE,
  ENGAGEMENT_TRACKS,
  EVIDENCE_CHECKLIST,
  JURISDICTIONS,
  VERIFICATION_STATUSES,
  WORKFLOW_STEPS,
} from './catalog';
import { getCopy, getGlossary, SUPPORTED_LANGUAGES } from './locales';
import { clearTrackerDraft, loadTrackerDraft, saveTrackerDraft } from './storage';
import {
  applySourceReviewChange,
  buildEvidenceChronology,
  buildEvidenceCsv,
  buildRedactedTextSummary,
  calculateWorkflowProgress,
  canPerformReviewAction,
  createInitialTrackerState,
  EVIDENCE_CHANNELS,
  findDuplicateEvidence,
  findDuplicateMilestone,
  getJurisdictionScopedSources,
  MILESTONE_STATUSES,
  summarizeMilestones,
  validateEvidenceEntry,
  validateMilestone,
  validateTerms,
} from './trackerEngine';
import './tracker.css';

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function getStatusBadgeClass(status) {
  if (status === 'verified') return 'ist-badge ist-badge--verified';
  if (status === 'conflicting' || status === 'unavailable') return 'ist-badge ist-badge--alert';
  return 'ist-badge ist-badge--warn';
}

function SourceRecordCard({ record, copy, role, onFlagIssue, onStartEdit }) {
  const safeUrl = safeHttpUrl(record.sourceUrl);
  const { freshness } = record;
  const canEdit = canPerformReviewAction(role, 'edit_verified_source');

  return (
    <article className="ist-source-card" data-source-id={record.id}>
      <div className="ist-source-header">
        <div>
          <h4 style={{ margin: 0 }}>{record.title}</h4>
          <p className="ist-muted" style={{ margin: '2px 0 0' }}>
            {record.issuingAuthority}
          </p>
        </div>
        <div className="ist-badges">
          <span className="ist-badge ist-badge--user" style={{ background: '#e2e8f0', color: '#1e293b', borderColor: '#cbd5e1' }}>
            {copy.officialBadge}
          </span>
          <span className={getStatusBadgeClass(freshness.effectiveStatus)}>
            Status: {freshness.effectiveStatus}
          </span>
        </div>
      </div>

      <div className="ist-source-meta">
        <span>Jurisdiction: {JURISDICTIONS[record.jurisdiction]?.label || record.jurisdiction}</span>
        <span>Version: v{record.version}</span>
        <span>Published: {record.publicationDate || 'Not specified on portal'}</span>
        <span>Effective: {record.effectiveDate || 'Not specified on portal'}</span>
        <span>
          Last verified: {record.lastVerifiedAt || 'Never'}
          {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago)` : ''}
        </span>
      </div>

      {freshness.needsReview && (
        <div className="ist-banner ist-banner--warn" role="note">
          <strong>{copy.staleWarningTitle}</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
            {freshness.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="ist-split-note">
        <div className="ist-split-box">
          <strong>{copy.officialInfoLabel}</strong>
          <span>{record.officialSummary}</span>
        </div>
        <div className="ist-split-box">
          <strong>{copy.guidanceLabel}</strong>
          <span>{record.plainGuidance || 'Verify applicability directly with the issuing authority.'}</span>
        </div>
      </div>

      <div className="ist-actions ist-no-print" style={{ marginTop: 10 }}>
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ist-btn ist-btn--secondary"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
          >
            Open official source
          </a>
        ) : (
          <span className="ist-error-text">Source URL failed safety check</span>
        )}
        <button
          type="button"
          className="ist-btn ist-btn--secondary"
          onClick={() => onFlagIssue(record)}
        >
          Flag outdated / conflicting
        </button>
        {canEdit && (
          <button
            type="button"
            className="ist-btn ist-btn--secondary"
            onClick={() => onStartEdit(record)}
          >
            Review / revise record
          </button>
        )}
      </div>

      {record.reviewerNote && (
        <p className="ist-muted" style={{ margin: '8px 0 0', fontSize: '0.84rem' }}>
          Reviewer note: {record.reviewerNote}
        </p>
      )}

      {Array.isArray(record.amendmentHistory) && record.amendmentHistory.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' }}>
            Amendment & version history ({record.amendmentHistory.length})
          </summary>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.85rem' }}>
            {record.amendmentHistory.map((item, idx) => (
              <li key={`${record.id}-hist-${idx}`}>
                <strong>v{item.version}</strong> ({item.status} · {item.recordedAt} · {item.actorRole}):{' '}
                {item.summary}
                {item.reviewerNote ? ` — ${item.reviewerNote}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

const EMPTY_MILESTONE_FORM = {
  periodLabel: '',
  dueDate: '',
  expectedAmount: '',
  receivedAmount: '',
  status: 'delayed',
  note: '',
};

const EMPTY_EVIDENCE_FORM = {
  date: '',
  channel: EVIDENCE_CHANNELS[0],
  referenceHint: '',
  summary: '',
  hasAcknowledgement: false,
};

const EMPTY_SOURCE_FORM = {
  title: '',
  issuingAuthority: '',
  jurisdiction: 'IN',
  engagementTracks: ['academic_internship'],
  sourceUrl: '',
  publicationDate: '',
  effectiveDate: '',
  lastVerifiedAt: DEFAULT_REFERENCE_DATE,
  verificationStatus: 'unverified',
  officialSummary: '',
  plainGuidance: '',
  reviewerNote: '',
};

export default function InternshipStipendTracker() {
  const [initialLoad] = useState(() => {
    const loaded = loadTrackerDraft();
    const base = createInitialTrackerState();
    if (!loaded.state) {
      return { state: base, recovered: false, loadError: loaded.error };
    }
    return {
      state: {
        ...base,
        ...loaded.state,
        terms: { ...base.terms, ...(loaded.state.terms || {}) },
        milestones: Array.isArray(loaded.state.milestones) ? loaded.state.milestones : [],
        evidence: Array.isArray(loaded.state.evidence) ? loaded.state.evidence : [],
        checklist: loaded.state.checklist && typeof loaded.state.checklist === 'object' ? loaded.state.checklist : {},
        sources: Array.isArray(loaded.state.sources) && loaded.state.sources.length
          ? loaded.state.sources
          : base.sources,
        auditHistory: Array.isArray(loaded.state.auditHistory) ? loaded.state.auditHistory : [],
      },
      recovered: loaded.recovered,
      loadError: loaded.error,
    };
  });

  const [state, setState] = useState(initialLoad.state);
  const [recoveredBanner, setRecoveredBanner] = useState(initialLoad.recovered);
  const [storageError, setStorageError] = useState(initialLoad.loadError);
  const [language, setLanguage] = useState('en');
  const [role, setRole] = useState('citizen');
  const [activeStep, setActiveStep] = useState(0);
  const [isOffline, setIsOffline] = useState(
    () => (typeof navigator !== 'undefined' ? navigator.onLine === false : false),
  );
  const [checkPhase, setCheckPhase] = useState('idle'); // idle | loading | error
  const [statusMessage, setStatusMessage] = useState('');

  // Form states
  const [termsErrors, setTermsErrors] = useState({});
  const [milestoneForm, setMilestoneForm] = useState(EMPTY_MILESTONE_FORM);
  const [milestoneErrors, setMilestoneErrors] = useState({});
  const [pendingDuplicateMilestone, setPendingDuplicateMilestone] = useState(null);

  const [evidenceForm, setEvidenceForm] = useState(EMPTY_EVIDENCE_FORM);
  const [evidenceErrors, setEvidenceErrors] = useState({});
  const [pendingDuplicateEvidence, setPendingDuplicateEvidence] = useState(null);

  const [sourceFilter, setSourceFilter] = useState('all');
  const [sourceForm, setSourceForm] = useState(EMPTY_SOURCE_FORM);
  const [editingSourceId, setEditingSourceId] = useState(null);
  const [sourceFormError, setSourceFormError] = useState('');
  const [sourceFormSuccess, setSourceFormSuccess] = useState('');
  const [flagTarget, setFlagTarget] = useState(null);
  const [flagNote, setFlagNote] = useState('');

  const tabRefs = useRef([]);
  const copy = getCopy(language);
  const glossary = getGlossary(language);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const result = saveTrackerDraft({ ...state, updatedAt: new Date().toISOString() });
    if (!result.ok) {
      setStorageError(result.error);
    }
  }, [state]);

  const progress = useMemo(() => calculateWorkflowProgress(state), [state]);
  const ledger = useMemo(() => summarizeMilestones(state.milestones), [state.milestones]);
  const chronology = useMemo(
    () => buildEvidenceChronology(state.milestones, state.evidence),
    [state.milestones, state.evidence],
  );
  const scopedSources = useMemo(
    () =>
      getJurisdictionScopedSources(
        state.sources,
        state.jurisdiction,
        state.engagementTrack,
        DEFAULT_REFERENCE_DATE,
      ),
    [state.sources, state.jurisdiction, state.engagementTrack],
  );

  const filterSources = (list) => {
    if (sourceFilter === 'needs_review') return list.filter((r) => r.freshness.needsReview);
    if (sourceFilter === 'verified') return list.filter((r) => r.freshness.effectiveStatus === 'verified');
    return list;
  };

  const visibleStateSources = filterSources(scopedSources.stateRecords);
  const visibleNationalSources = filterSources(scopedSources.nationalBaseline);

  function handleTabKeyDown(event, index) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (index + 1) % WORKFLOW_STEPS.length;
      setActiveStep(next);
      tabRefs.current[next]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (index - 1 + WORKFLOW_STEPS.length) % WORKFLOW_STEPS.length;
      setActiveStep(prev);
      tabRefs.current[prev]?.focus();
    }
  }

  function handleTermsChange(field, value) {
    setState((prev) => ({ ...prev, terms: { ...prev.terms, [field]: value } }));
    setTermsErrors((prev) => {
      if (!prev[field]) return prev;
      const copyErr = { ...prev };
      delete copyErr[field];
      return copyErr;
    });
  }

  function handleSaveTerms(event) {
    event.preventDefault();
    const check = validateTerms(state.terms);
    setTermsErrors(check.errors);
    if (!check.valid) {
      setStatusMessage('Please fix the highlighted internship term fields.');
      return;
    }
    setStatusMessage('Internship terms saved locally as user-entered details.');
  }

  function addMilestone(allowDuplicate = false) {
    const check = validateMilestone(milestoneForm);
    setMilestoneErrors(check.errors);
    if (!check.valid) {
      setPendingDuplicateMilestone(null);
      setStatusMessage('Review the highlighted stipend milestone fields.');
      return;
    }
    const dup = findDuplicateMilestone(state.milestones, check.normalized);
    if (dup && !allowDuplicate) {
      setPendingDuplicateMilestone(dup);
      setStatusMessage('Possible duplicate milestone detected. Review before adding again.');
      return;
    }
    const record = { id: `ms-${Date.now()}-${state.milestones.length + 1}`, ...check.normalized };
    setState((prev) => ({ ...prev, milestones: [...prev.milestones, record] }));
    setMilestoneForm(EMPTY_MILESTONE_FORM);
    setMilestoneErrors({});
    setPendingDuplicateMilestone(null);
    setStatusMessage('Stipend milestone recorded locally (user-entered — not official status).');
  }

  function removeMilestone(id) {
    setState((prev) => ({ ...prev, milestones: prev.milestones.filter((m) => m.id !== id) }));
    setStatusMessage('Stipend milestone removed from local draft.');
  }

  function addEvidence(allowDuplicate = false) {
    const check = validateEvidenceEntry(evidenceForm);
    setEvidenceErrors(check.errors);
    if (!check.valid) {
      setPendingDuplicateEvidence(null);
      setStatusMessage('Review the highlighted evidence fields.');
      return;
    }
    const dup = findDuplicateEvidence(state.evidence, check.normalized);
    if (dup && !allowDuplicate) {
      setPendingDuplicateEvidence(dup);
      setStatusMessage('Possible duplicate evidence entry detected.');
      return;
    }
    const record = { id: `ev-${Date.now()}-${state.evidence.length + 1}`, ...check.normalized };
    setState((prev) => ({ ...prev, evidence: [...prev.evidence, record] }));
    setEvidenceForm(EMPTY_EVIDENCE_FORM);
    setEvidenceErrors({});
    setPendingDuplicateEvidence(null);
    setStatusMessage('Evidence entry added to chronology (user-entered — not official status).');
  }

  function removeEvidence(id) {
    setState((prev) => ({ ...prev, evidence: prev.evidence.filter((e) => e.id !== id) }));
    setStatusMessage('Evidence entry removed from local draft.');
  }

  function toggleChecklist(itemId) {
    setState((prev) => ({
      ...prev,
      checklist: { ...prev.checklist, [itemId]: !prev.checklist[itemId] },
    }));
  }

  function handleRetryRefresh() {
    setCheckPhase('loading');
    setStatusMessage(copy.loadingLabel);
    window.setTimeout(() => {
      if (isOffline) {
        setCheckPhase('error');
        setStatusMessage(copy.errorLabel);
      } else {
        setCheckPhase('idle');
        setStatusMessage('Source snapshot refreshed using bundled verification timestamps.');
      }
    }, 120);
  }

  function handleSourceSubmit(event) {
    event.preventDefault();
    setSourceFormError('');
    setSourceFormSuccess('');
    const result = applySourceReviewChange({
      sources: state.sources,
      auditHistory: state.auditHistory,
      role,
      action: editingSourceId ? 'revise_source' : 'propose_source',
      targetId: editingSourceId,
      candidate: sourceForm,
      reviewerNote: sourceForm.reviewerNote,
      timestamp: DEFAULT_REFERENCE_DATE,
    });
    if (!result.ok) {
      setSourceFormError(result.error);
      return;
    }
    setState((prev) => ({
      ...prev,
      sources: result.sources,
      auditHistory: result.auditHistory,
    }));
    setSourceFormSuccess(
      editingSourceId
        ? 'Source revision saved with previous version preserved in amendment history.'
        : 'Source proposal recorded as unverified with audit entry.',
    );
    setSourceForm({ ...EMPTY_SOURCE_FORM, jurisdiction: state.jurisdiction === 'UNSPECIFIED' ? 'IN' : state.jurisdiction });
    setEditingSourceId(null);
  }

  function handleStartEditSource(record) {
    setEditingSourceId(record.id);
    setSourceForm({
      title: record.title,
      issuingAuthority: record.issuingAuthority,
      jurisdiction: record.jurisdiction,
      engagementTracks: [...record.engagementTracks],
      sourceUrl: record.sourceUrl,
      publicationDate: record.publicationDate || '',
      effectiveDate: record.effectiveDate || '',
      lastVerifiedAt: record.lastVerifiedAt || DEFAULT_REFERENCE_DATE,
      verificationStatus: record.verificationStatus,
      officialSummary: record.officialSummary,
      plainGuidance: record.plainGuidance || '',
      reviewerNote: '',
    });
    setSourceFormError('');
    setSourceFormSuccess('');
  }

  function handleSubmitFlag(event) {
    event.preventDefault();
    if (!flagTarget) return;
    const result = applySourceReviewChange({
      sources: state.sources,
      auditHistory: state.auditHistory,
      role,
      action: 'flag_issue',
      targetId: flagTarget.id,
      candidate: { verificationStatus: 'conflicting' },
      reviewerNote: flagNote || 'Flagged as outdated or conflicting for review.',
      timestamp: DEFAULT_REFERENCE_DATE,
    });
    if (result.ok) {
      setState((prev) => ({
        ...prev,
        sources: result.sources,
        auditHistory: result.auditHistory,
      }));
      setStatusMessage(`Flagged "${flagTarget.title}" for review. Original version preserved.`);
    } else {
      setStatusMessage(result.error);
    }
    setFlagTarget(null);
    setFlagNote('');
  }

  function handleToggleTrackInSourceForm(trackId) {
    setSourceForm((prev) => {
      const has = prev.engagementTracks.includes(trackId);
      const next = has
        ? prev.engagementTracks.filter((id) => id !== trackId)
        : [...prev.engagementTracks, trackId];
      return { ...prev, engagementTracks: next };
    });
  }

  function handleExportTxt() {
    const text = buildRedactedTextSummary(state, DEFAULT_REFERENCE_DATE);
    downloadTextFile('internship-stipend-evidence-summary.txt', text, 'text/plain;charset=utf-8');
    setStatusMessage('Redacted plain-text summary downloaded locally.');
  }

  function handleExportCsv() {
    const csv = buildEvidenceCsv(state.milestones, state.evidence);
    downloadTextFile('internship-evidence-chronology.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Privacy-redacted evidence CSV downloaded locally.');
  }

  function handleReset() {
    clearTrackerDraft();
    setState(createInitialTrackerState());
    setMilestoneForm(EMPTY_MILESTONE_FORM);
    setEvidenceForm(EMPTY_EVIDENCE_FORM);
    setTermsErrors({});
    setMilestoneErrors({});
    setEvidenceErrors({});
    setPendingDuplicateMilestone(null);
    setPendingDuplicateEvidence(null);
    setRecoveredBanner(false);
    setStorageError(null);
    setStatusMessage('Local draft cleared.');
  }

  return (
    <main className="ist-root" data-testid="internship-stipend-tracker">
      <div className="ist-topbar ist-no-print">
        <nav aria-label="Breadcrumb">
          <Link to="/learn">← Civic learning tools</Link>
          {' · '}
          <Link to="/internship-stipend-followup">Follow-up planner</Link>
        </nav>
        <div className="ist-topbar-controls">
          <label className="ist-inline-control" htmlFor="ist-language">
            {copy.languageLabel}
            <select
              id="ist-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </label>
          <label className="ist-inline-control" htmlFor="ist-role">
            {copy.modeLabel}
            <select id="ist-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="citizen">{copy.modeCitizen}</option>
              <option value="reviewer">{copy.modeReviewer}</option>
            </select>
          </label>
        </div>
      </div>

      <header className="ist-hero">
        <p className="ist-eyebrow">{copy.eyebrow}</p>
        <h1>{copy.title}</h1>
        <p>{copy.subtitle}</p>
      </header>

      <aside className="ist-banner ist-banner--info" role="note">
        <strong>{copy.disclaimerTitle}</strong>
        <p>{copy.disclaimerBody}</p>
        <p>
          <strong>Privacy:</strong> {copy.privacyReminder}
        </p>
      </aside>

      {isOffline && (
        <div className="ist-banner ist-banner--warn" role="alert">
          <strong>Offline mode:</strong> {copy.offlineBanner}
        </div>
      )}

      {storageError && (
        <div className="ist-banner ist-banner--error" role="alert">
          {storageError}
        </div>
      )}

      {recoveredBanner && (
        <div className="ist-banner ist-banner--info ist-no-print" role="status">
          <span>{copy.draftRecoveredBanner}</span>{' '}
          <button
            type="button"
            className="ist-btn ist-btn--secondary"
            style={{ minHeight: 32, padding: '2px 10px', marginLeft: 8 }}
            onClick={() => setRecoveredBanner(false)}
          >
            Dismiss
          </button>
        </div>
      )}

      {checkPhase === 'error' && (
        <div className="ist-banner ist-banner--error" role="alert">
          {copy.errorLabel}{' '}
          <button
            type="button"
            className="ist-btn ist-btn--secondary"
            style={{ minHeight: 32, padding: '2px 10px', marginLeft: 8 }}
            onClick={handleRetryRefresh}
          >
            {copy.retryLabel}
          </button>
        </div>
      )}

      <section className="ist-panel" aria-label={copy.progressLabel}>
        <div className="ist-progress-row">
          <strong>
            {copy.progressLabel}: {progress.completedSteps} / {progress.totalSteps} checkpoints
          </strong>
          <span>
            Required evidence: {progress.requiredCompleted} / {progress.requiredTotal} · {progress.percent}%
          </span>
        </div>
        <div
          className="ist-progress-track"
          role="progressbar"
          aria-label={copy.progressLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
        >
          <div className="ist-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      </section>

      <div
        className="ist-tabs ist-no-print"
        role="tablist"
        aria-label="Internship stipend tracker steps"
      >
        {copy.stepTitles.map((label, idx) => (
          <button
            key={label}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`ist-tab-${idx}`}
            type="button"
            role="tab"
            aria-selected={activeStep === idx}
            aria-controls={`ist-panel-${idx}`}
            tabIndex={activeStep === idx ? 0 : -1}
            className="ist-tab"
            onClick={() => setActiveStep(idx)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* STEP 1: SCOPE & JURISDICTION */}
      {(activeStep === 0) && (
        <section
          id="ist-panel-0"
          role="tabpanel"
          aria-labelledby="ist-tab-0"
          className="ist-panel"
        >
          <h2>{WORKFLOW_STEPS[0].title}</h2>
          <p className="ist-muted">{WORKFLOW_STEPS[0].detail}</p>

          <div className="ist-grid">
            <label className="ist-field" htmlFor="ist-jurisdiction">
              Jurisdiction boundary
              <select
                id="ist-jurisdiction"
                value={state.jurisdiction}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, jurisdiction: e.target.value }))
                }
              >
                {Object.values(JURISDICTIONS).map((j) => (
                  <option key={j.code} value={j.code}>
                    {j.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ist-field" htmlFor="ist-track">
              Placement / engagement track
              <select
                id="ist-track"
                value={state.engagementTrack}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, engagementTrack: e.target.value }))
                }
              >
                {Object.values(ENGAGEMENT_TRACKS).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="ist-banner ist-banner--warn" role="note">
            <strong>Boundary rule:</strong> {scopedSources.mixedBoundaryWarning}
            <p>{scopedSources.jurisdiction.note}</p>
            <p>{scopedSources.engagementTrack.scopeNote}</p>
          </div>

          <div className="ist-actions ist-no-print">
            <button type="button" className="ist-btn" onClick={() => setActiveStep(1)}>
              Next: Internship terms
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: INTERNSHIP TERMS */}
      {(activeStep === 1) && (
        <section
          id="ist-panel-1"
          role="tabpanel"
          aria-labelledby="ist-tab-1"
          className="ist-panel"
        >
          <h2>{WORKFLOW_STEPS[1].title}</h2>
          <p className="ist-muted">
            {WORKFLOW_STEPS[1].detail}{' '}
            <span className="ist-badge ist-badge--user">{copy.userEnteredBadge}</span>
          </p>

          <form onSubmit={handleSaveTerms} noValidate>
            <div className="ist-grid">
              <label className="ist-field" htmlFor="ist-org">
                Organisation / host label (required)
                <input
                  id="ist-org"
                  type="text"
                  maxLength={120}
                  value={state.terms.organisationLabel}
                  onChange={(e) => handleTermsChange('organisationLabel', e.target.value)}
                  placeholder="e.g., Sample Research Lab (non-sensitive)"
                />
                {termsErrors.organisationLabel && (
                  <span className="ist-error-text" role="alert">
                    {termsErrors.organisationLabel}
                  </span>
                )}
              </label>

              <label className="ist-field" htmlFor="ist-role-label">
                Internship role label (optional)
                <input
                  id="ist-role-label"
                  type="text"
                  maxLength={100}
                  value={state.terms.roleLabel}
                  onChange={(e) => handleTermsChange('roleLabel', e.target.value)}
                  placeholder="e.g., Design Intern"
                />
                {termsErrors.roleLabel && (
                  <span className="ist-error-text" role="alert">
                    {termsErrors.roleLabel}
                  </span>
                )}
              </label>

              <label className="ist-field" htmlFor="ist-start-date">
                Start date
                <input
                  id="ist-start-date"
                  type="date"
                  value={state.terms.startDate}
                  onChange={(e) => handleTermsChange('startDate', e.target.value)}
                />
                {termsErrors.startDate && (
                  <span className="ist-error-text" role="alert">
                    {termsErrors.startDate}
                  </span>
                )}
              </label>

              <label className="ist-field" htmlFor="ist-end-date">
                End date
                <input
                  id="ist-end-date"
                  type="date"
                  value={state.terms.endDate}
                  onChange={(e) => handleTermsChange('endDate', e.target.value)}
                />
                {termsErrors.endDate && (
                  <span className="ist-error-text" role="alert">
                    {termsErrors.endDate}
                  </span>
                )}
              </label>

              <label className="ist-field" htmlFor="ist-schedule">
                Agreed stipend schedule
                <select
                  id="ist-schedule"
                  value={state.terms.stipendSchedule}
                  onChange={(e) => handleTermsChange('stipendSchedule', e.target.value)}
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Bi-weekly">Bi-weekly</option>
                  <option value="Milestone-based">Milestone-based</option>
                  <option value="End-of-internship lump sum">End-of-internship lump sum</option>
                  <option value="Unpaid / unclear">Unpaid / unclear</option>
                </select>
              </label>

              <label className="ist-field" htmlFor="ist-amount">
                Agreed amount per period (INR, optional)
                <input
                  id="ist-amount"
                  type="number"
                  min="0"
                  step="1"
                  value={state.terms.agreedAmountPerPeriod}
                  onChange={(e) => handleTermsChange('agreedAmountPerPeriod', e.target.value)}
                  placeholder="e.g., 5000"
                />
                {termsErrors.agreedAmountPerPeriod && (
                  <span className="ist-error-text" role="alert">
                    {termsErrors.agreedAmountPerPeriod}
                  </span>
                )}
              </label>

              <label className="ist-field ist-field--full" htmlFor="ist-payday">
                Stated payment date rule or attendance condition (optional, no personal data)
                <textarea
                  id="ist-payday"
                  maxLength={300}
                  value={state.terms.attendanceConditions}
                  onChange={(e) => handleTermsChange('attendanceConditions', e.target.value)}
                  placeholder="e.g., Monthly stipend after supervisor approves attendance log."
                />
                {termsErrors.attendanceConditions && (
                  <span className="ist-error-text" role="alert">
                    {termsErrors.attendanceConditions}
                  </span>
                )}
              </label>
            </div>

            <div className="ist-actions ist-no-print">
              <button type="submit" className="ist-btn">
                Validate & save terms
              </button>
              <button
                type="button"
                className="ist-btn ist-btn--secondary"
                onClick={() => setActiveStep(2)}
              >
                Next: Stipend milestones
              </button>
            </div>
          </form>
        </section>
      )}

      {/* STEP 3: STIPEND MILESTONES */}
      {(activeStep === 2) && (
        <section
          id="ist-panel-2"
          role="tabpanel"
          aria-labelledby="ist-tab-2"
          className="ist-panel"
        >
          <h2>{WORKFLOW_STEPS[2].title}</h2>
          <p className="ist-muted">
            {copy.disclaimerCalc}{' '}
            <span className="ist-badge ist-badge--user">{copy.userEnteredBadge}</span>
          </p>

          <div className="ist-stat-grid">
            <div className="ist-stat-card">
              <strong>{ledger.count}</strong>
              <span>Milestones logged</span>
            </div>
            <div className="ist-stat-card">
              <strong>₹{ledger.expectedTotal}</strong>
              <span>Expected (user-entered)</span>
            </div>
            <div className="ist-stat-card">
              <strong>₹{ledger.receivedTotal}</strong>
              <span>Recorded received</span>
            </div>
            <div className="ist-stat-card">
              <strong>₹{ledger.variance}</strong>
              <span>Difference</span>
            </div>
          </div>

          <div className="ist-grid">
            <label className="ist-field" htmlFor="ist-ms-period">
              Period label (required)
              <input
                id="ist-ms-period"
                type="text"
                maxLength={100}
                value={milestoneForm.periodLabel}
                onChange={(e) => setMilestoneForm((p) => ({ ...p, periodLabel: e.target.value }))}
                placeholder="e.g., Month 1 — Oct 2026"
              />
              {milestoneErrors.periodLabel && (
                <span className="ist-error-text" role="alert">
                  {milestoneErrors.periodLabel}
                </span>
              )}
            </label>

            <label className="ist-field" htmlFor="ist-ms-date">
              Expected payment date (required)
              <input
                id="ist-ms-date"
                type="date"
                value={milestoneForm.dueDate}
                onChange={(e) => setMilestoneForm((p) => ({ ...p, dueDate: e.target.value }))}
              />
              {milestoneErrors.dueDate && (
                <span className="ist-error-text" role="alert">
                  {milestoneErrors.dueDate}
                </span>
              )}
            </label>

            <label className="ist-field" htmlFor="ist-ms-expected">
              Expected amount (INR, required)
              <input
                id="ist-ms-expected"
                type="number"
                min="0"
                step="1"
                value={milestoneForm.expectedAmount}
                onChange={(e) => setMilestoneForm((p) => ({ ...p, expectedAmount: e.target.value }))}
              />
              {milestoneErrors.expectedAmount && (
                <span className="ist-error-text" role="alert">
                  {milestoneErrors.expectedAmount}
                </span>
              )}
            </label>

            <label className="ist-field" htmlFor="ist-ms-received">
              Received amount (INR)
              <input
                id="ist-ms-received"
                type="number"
                min="0"
                step="1"
                value={milestoneForm.receivedAmount}
                onChange={(e) => setMilestoneForm((p) => ({ ...p, receivedAmount: e.target.value }))}
              />
              {milestoneErrors.receivedAmount && (
                <span className="ist-error-text" role="alert">
                  {milestoneErrors.receivedAmount}
                </span>
              )}
            </label>

            <label className="ist-field" htmlFor="ist-ms-status">
              Your recorded status
              <select
                id="ist-ms-status"
                value={milestoneForm.status}
                onChange={(e) => setMilestoneForm((p) => ({ ...p, status: e.target.value }))}
              >
                {MILESTONE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="ist-field" htmlFor="ist-ms-note">
              Brief note (optional, no bank/ID numbers)
              <input
                id="ist-ms-note"
                type="text"
                maxLength={240}
                value={milestoneForm.note}
                onChange={(e) => setMilestoneForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="e.g., Attendance approved, awaiting reply"
              />
              {milestoneErrors.note && (
                <span className="ist-error-text" role="alert">
                  {milestoneErrors.note}
                </span>
              )}
            </label>
          </div>

          {pendingDuplicateMilestone && (
            <div className="ist-banner ist-banner--warn" role="alert">
              <strong>{copy.duplicateWarningTitle}:</strong> A milestone for{' '}
              “{pendingDuplicateMilestone.periodLabel}” on {pendingDuplicateMilestone.dueDate} with
              expected amount ₹{pendingDuplicateMilestone.expectedAmount} already exists.
              <div className="ist-actions">
                <button
                  type="button"
                  className="ist-btn ist-btn--secondary"
                  onClick={() => addMilestone(true)}
                >
                  Add anyway
                </button>
                <button
                  type="button"
                  className="ist-btn ist-btn--secondary"
                  onClick={() => setPendingDuplicateMilestone(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="ist-actions ist-no-print">
            <button type="button" className="ist-btn" onClick={() => addMilestone(false)}>
              Add stipend milestone
            </button>
            <button
              type="button"
              className="ist-btn ist-btn--secondary"
              onClick={() => setActiveStep(3)}
            >
              Next: Evidence & chronology
            </button>
          </div>

          {state.milestones.length === 0 ? (
            <p className="ist-empty" style={{ marginTop: 14 }}>
              {copy.emptyMilestones}
            </p>
          ) : (
            <div className="ist-table-wrap">
              <table className="ist-table">
                <caption>User-entered stipend milestones (not official status)</caption>
                <thead>
                  <tr>
                    <th scope="col">Period</th>
                    <th scope="col">Expected date</th>
                    <th scope="col">Expected / Received</th>
                    <th scope="col">Origin & status</th>
                    <th scope="col" className="ist-no-print">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.milestones.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.periodLabel}</strong>
                        {m.note ? <div className="ist-muted">{m.note}</div> : null}
                      </td>
                      <td>{m.dueDate}</td>
                      <td>
                        ₹{m.expectedAmount} / ₹{m.receivedAmount}
                      </td>
                      <td>
                        <span className="ist-badge ist-badge--user">User-entered: {m.status}</span>
                      </td>
                      <td className="ist-no-print">
                        <button
                          type="button"
                          className="ist-btn ist-btn--secondary"
                          onClick={() => removeMilestone(m.id)}
                          aria-label={`Remove milestone ${m.periodLabel}`}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* STEP 4: EVIDENCE & CHRONOLOGY */}
      {(activeStep === 3) && (
        <section
          id="ist-panel-3"
          role="tabpanel"
          aria-labelledby="ist-tab-3"
          className="ist-panel"
        >
          <h2>{WORKFLOW_STEPS[3].title}</h2>
          <p className="ist-muted">
            Check off required versus optional evidence and log acknowledgement dates without
            uploading private files.
          </p>

          <h3>Evidence checklist</h3>
          {EVIDENCE_CHECKLIST.map((item) => (
            <label key={item.id} className="ist-check-item">
              <input
                type="checkbox"
                checked={Boolean(state.checklist[item.id])}
                onChange={() => toggleChecklist(item.id)}
              />
              <span>
                <strong>{item.label}</strong>{' '}
                <span className={item.required ? 'ist-badge ist-badge--warn' : 'ist-badge ist-badge--user'}>
                  {item.required ? copy.requiredTag : copy.optionalTag}
                </span>
                <br />
                <span className="ist-muted">{item.note}</span>
              </span>
            </label>
          ))}

          <h3>Log follow-up or acknowledgement evidence</h3>
          <div className="ist-grid">
            <label className="ist-field" htmlFor="ist-ev-date">
              Date (required)
              <input
                id="ist-ev-date"
                type="date"
                value={evidenceForm.date}
                onChange={(e) => setEvidenceForm((p) => ({ ...p, date: e.target.value }))}
              />
              {evidenceErrors.date && (
                <span className="ist-error-text" role="alert">
                  {evidenceErrors.date}
                </span>
              )}
            </label>

            <label className="ist-field" htmlFor="ist-ev-channel">
              Channel (required)
              <select
                id="ist-ev-channel"
                value={evidenceForm.channel}
                onChange={(e) => setEvidenceForm((p) => ({ ...p, channel: e.target.value }))}
              >
                {EVIDENCE_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="ist-field" htmlFor="ist-ev-ref">
              Short non-sensitive label (optional)
              <input
                id="ist-ev-ref"
                type="text"
                maxLength={60}
                value={evidenceForm.referenceHint}
                onChange={(e) => setEvidenceForm((p) => ({ ...p, referenceHint: e.target.value }))}
                placeholder="e.g., Follow-up email #1"
              />
              {evidenceErrors.referenceHint && (
                <span className="ist-error-text" role="alert">
                  {evidenceErrors.referenceHint}
                </span>
              )}
            </label>

            <label className="ist-field" htmlFor="ist-ev-ack" style={{ alignContent: 'center' }}>
              <span>
                <input
                  id="ist-ev-ack"
                  type="checkbox"
                  style={{ width: 18, height: 18, minHeight: 18, marginRight: 8 }}
                  checked={evidenceForm.hasAcknowledgement}
                  onChange={(e) =>
                    setEvidenceForm((p) => ({ ...p, hasAcknowledgement: e.target.checked }))
                  }
                />
                Written acknowledgement received
              </span>
            </label>

            <label className="ist-field ist-field--full" htmlFor="ist-ev-summary">
              Factual summary (required, no passwords/OTPs/IDs)
              <textarea
                id="ist-ev-summary"
                maxLength={400}
                value={evidenceForm.summary}
                onChange={(e) => setEvidenceForm((p) => ({ ...p, summary: e.target.value }))}
                placeholder="e.g., Requested written update on Month 1 stipend status."
              />
              {evidenceErrors.summary && (
                <span className="ist-error-text" role="alert">
                  {evidenceErrors.summary}
                </span>
              )}
            </label>
          </div>

          {pendingDuplicateEvidence && (
            <div className="ist-banner ist-banner--warn" role="alert">
              <strong>{copy.duplicateWarningTitle}:</strong> An evidence entry with the same date,
              channel, and summary already exists.
              <div className="ist-actions">
                <button
                  type="button"
                  className="ist-btn ist-btn--secondary"
                  onClick={() => addEvidence(true)}
                >
                  Add anyway
                </button>
                <button
                  type="button"
                  className="ist-btn ist-btn--secondary"
                  onClick={() => setPendingDuplicateEvidence(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="ist-actions ist-no-print">
            <button type="button" className="ist-btn" onClick={() => addEvidence(false)}>
              Add evidence entry
            </button>
            <button
              type="button"
              className="ist-btn ist-btn--secondary"
              onClick={() => setActiveStep(4)}
            >
              Next: Grievance routes & summary
            </button>
          </div>

          <h3>Combined chronology ({chronology.length})</h3>
          {chronology.length === 0 ? (
            <p className="ist-empty">{copy.emptyEvidence}</p>
          ) : (
            <div className="ist-table-wrap">
              <table className="ist-table">
                <caption>Dated chronology of user-entered milestones and evidence</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Type & origin</th>
                    <th scope="col">Details</th>
                    <th scope="col" className="ist-no-print">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {chronology.map((row) => (
                    <tr key={row.id}>
                      <td>{row.date}</td>
                      <td>
                        <strong>{row.kind}</strong>
                        <br />
                        <span className="ist-badge ist-badge--user">{row.originLabel}</span>
                      </td>
                      <td>
                        <strong>{row.title}</strong>
                        <div className="ist-muted">{row.detail}</div>
                      </td>
                      <td className="ist-no-print">
                        {row.id.startsWith('chr-e-') ? (
                          <button
                            type="button"
                            className="ist-btn ist-btn--secondary"
                            onClick={() => removeEvidence(row.id.replace('chr-e-', ''))}
                          >
                            Remove
                          </button>
                        ) : (
                          <span className="ist-muted">Edit in Step 3</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* STEP 5: GRIEVANCE ROUTES, REVIEW CONTROLS & SUMMARY */}
      {(activeStep === 4) && (
        <section
          id="ist-panel-4"
          role="tabpanel"
          aria-labelledby="ist-tab-4"
          className="ist-panel"
        >
          <h2>{WORKFLOW_STEPS[4].title}</h2>
          <p className="ist-muted">{scopedSources.mixedBoundaryWarning}</p>

          <div className="ist-topbar ist-no-print" style={{ marginTop: 10 }}>
            <label className="ist-inline-control" htmlFor="ist-source-filter">
              Filter sources
              <select
                id="ist-source-filter"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
              >
                <option value="all">All records in scope</option>
                <option value="verified">Verified & fresh only</option>
                <option value="needs_review">Flagged / stale / conflicting / incomplete</option>
              </select>
            </label>
            <button
              type="button"
              className="ist-btn ist-btn--secondary"
              disabled={checkPhase === 'loading'}
              onClick={handleRetryRefresh}
            >
              {checkPhase === 'loading' ? copy.loadingLabel : copy.retryLabel}
            </button>
          </div>

          {flagTarget && (
            <form className="ist-banner ist-banner--warn" onSubmit={handleSubmitFlag}>
              <strong>Flag source for review: {flagTarget.title}</strong>
              <label className="ist-field" htmlFor="ist-flag-note" style={{ marginTop: 8 }}>
                Reason (e.g., broken link, superseded circular, wrong scope)
                <input
                  id="ist-flag-note"
                  type="text"
                  maxLength={240}
                  value={flagNote}
                  onChange={(e) => setFlagNote(e.target.value)}
                  required
                />
              </label>
              <div className="ist-actions">
                <button type="submit" className="ist-btn">
                  Save review flag
                </button>
                <button
                  type="button"
                  className="ist-btn ist-btn--secondary"
                  onClick={() => {
                    setFlagTarget(null);
                    setFlagNote('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {state.jurisdiction !== 'IN' && state.jurisdiction !== 'UNSPECIFIED' && (
            <>
              <h3>
                State-boundary sources — {scopedSources.jurisdiction.label} (
                {visibleStateSources.length})
              </h3>
              {visibleStateSources.length === 0 ? (
                <p className="ist-empty">{copy.emptySources}</p>
              ) : (
                <div className="ist-source-list">
                  {visibleStateSources.map((record) => (
                    <SourceRecordCard
                      key={record.id}
                      record={record}
                      copy={copy}
                      role={role}
                      onFlagIssue={(r) => setFlagTarget(r)}
                      onStartEdit={handleStartEditSource}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          <h3>
            National (Central Baseline) references ({visibleNationalSources.length})
          </h3>
          {visibleNationalSources.length === 0 ? (
            <p className="ist-empty">{copy.emptySources}</p>
          ) : (
            <div className="ist-source-list">
              {visibleNationalSources.map((record) => (
                <SourceRecordCard
                  key={record.id}
                  record={record}
                  copy={copy}
                  role={role}
                  onFlagIssue={(r) => setFlagTarget(r)}
                  onStartEdit={handleStartEditSource}
                />
              ))}
            </div>
          )}

          <div className="ist-panel ist-no-print" style={{ marginTop: 18 }}>
            <h3>
              {editingSourceId
                ? 'Revise public source record (Reviewer mode)'
                : 'Propose a new public source record'}
            </h3>
            <p className="ist-muted">{copy.modeNotice}</p>

            <form onSubmit={handleSourceSubmit} noValidate>
              <div className="ist-grid">
                <label className="ist-field" htmlFor="ist-src-title">
                  Source title
                  <input
                    id="ist-src-title"
                    type="text"
                    value={sourceForm.title}
                    onChange={(e) => setSourceForm((p) => ({ ...p, title: e.target.value }))}
                  />
                </label>

                <label className="ist-field" htmlFor="ist-src-auth">
                  Issuing authority
                  <input
                    id="ist-src-auth"
                    type="text"
                    value={sourceForm.issuingAuthority}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, issuingAuthority: e.target.value }))
                    }
                  />
                </label>

                <label className="ist-field" htmlFor="ist-src-jur">
                  Jurisdiction
                  <select
                    id="ist-src-jur"
                    value={sourceForm.jurisdiction}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, jurisdiction: e.target.value }))
                    }
                  >
                    {Object.values(JURISDICTIONS)
                      .filter((j) => j.code !== 'UNSPECIFIED')
                      .map((j) => (
                        <option key={j.code} value={j.code}>
                          {j.label}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="ist-field" htmlFor="ist-src-url">
                  Authoritative HTTPS URL (.gov.in / .nic.in / .ac.in)
                  <input
                    id="ist-src-url"
                    type="url"
                    value={sourceForm.sourceUrl}
                    onChange={(e) => setSourceForm((p) => ({ ...p, sourceUrl: e.target.value }))}
                    placeholder="https://example.gov.in/"
                  />
                </label>

                <label className="ist-field" htmlFor="ist-src-status">
                  Verification status (Reviewer only)
                  <select
                    id="ist-src-status"
                    value={role === 'reviewer' ? sourceForm.verificationStatus : 'unverified'}
                    disabled={role !== 'reviewer'}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, verificationStatus: e.target.value }))
                    }
                  >
                    {VERIFICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ist-field" htmlFor="ist-src-verified">
                  Last-verified date
                  <input
                    id="ist-src-verified"
                    type="date"
                    value={sourceForm.lastVerifiedAt}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, lastVerifiedAt: e.target.value }))
                    }
                  />
                </label>

                <div className="ist-field ist-field--full">
                  <span>Applicable engagement tracks</span>
                  <div className="ist-checkbox-group">
                    {Object.values(ENGAGEMENT_TRACKS).map((t) => (
                      <label key={t.id}>
                        <input
                          type="checkbox"
                          checked={sourceForm.engagementTracks.includes(t.id)}
                          onChange={() => handleToggleTrackInSourceForm(t.id)}
                        />
                        {t.shortLabel}
                      </label>
                    ))}
                  </div>
                </div>

                <label className="ist-field ist-field--full" htmlFor="ist-src-summary">
                  Published official summary
                  <textarea
                    id="ist-src-summary"
                    value={sourceForm.officialSummary}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, officialSummary: e.target.value }))
                    }
                  />
                </label>

                <label className="ist-field ist-field--full" htmlFor="ist-src-note">
                  Reviewer / contributor note
                  <input
                    id="ist-src-note"
                    type="text"
                    value={sourceForm.reviewerNote}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, reviewerNote: e.target.value }))
                    }
                    placeholder="Reason for adding or updating this record"
                  />
                </label>
              </div>

              {sourceFormError && (
                <p className="ist-error-text" role="alert">
                  {sourceFormError}
                </p>
              )}
              {sourceFormSuccess && (
                <p className="ist-banner ist-banner--info" role="status">
                  {sourceFormSuccess}
                </p>
              )}

              <div className="ist-actions">
                <button type="submit" className="ist-btn">
                  {editingSourceId ? 'Save versioned revision' : 'Submit source proposal'}
                </button>
                {editingSourceId && (
                  <button
                    type="button"
                    className="ist-btn ist-btn--secondary"
                    onClick={() => {
                      setEditingSourceId(null);
                      setSourceForm(EMPTY_SOURCE_FORM);
                      setSourceFormError('');
                    }}
                  >
                    Cancel edit
                  </button>
                )}
              </div>
            </form>

            <h3>Audit history ({state.auditHistory.length})</h3>
            {state.auditHistory.length === 0 ? (
              <p className="ist-empty">{copy.emptyAudit}</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem' }}>
                {state.auditHistory.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.at}</strong> · {entry.actorRole} · {entry.action} on{' '}
                    <em>{entry.recordTitle}</em> ({entry.previousStatus || 'new'} →{' '}
                    {entry.nextStatus}): {entry.note}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* EXPORT / PRINT / RESET */}
      <section className="ist-panel ist-no-print">
        <h2>Export, print, or clear your draft</h2>
        <p className="ist-muted">
          All personal entries stay in this browser’s local storage only. Exports automatically
          redact detected credentials, phone numbers, emails, and ID/bank patterns.
        </p>
        <div className="ist-actions">
          <button type="button" className="ist-btn" onClick={() => window.print()}>
            {copy.printButton}
          </button>
          <button type="button" className="ist-btn ist-btn--secondary" onClick={handleExportTxt}>
            {copy.exportTxtButton}
          </button>
          <button type="button" className="ist-btn ist-btn--secondary" onClick={handleExportCsv}>
            {copy.exportCsvButton}
          </button>
          <button type="button" className="ist-btn ist-btn--danger" onClick={handleReset}>
            {copy.resetButton}
          </button>
        </div>
        <p className="ist-status-line" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </section>

      {/* PRINT-ONLY SUMMARY SNAPSHOT */}
      <section className="ist-panel ist-print-only" aria-label="Printable summary">
        <h2>Printable Preparation Summary (User-Entered — Not Official Status)</h2>
        <p>
          <strong>Jurisdiction:</strong> {scopedSources.jurisdiction.label} ·{' '}
          <strong>Track:</strong> {scopedSources.engagementTrack.label}
        </p>
        <p>
          <strong>Organisation:</strong> {state.terms.organisationLabel || 'Not entered'} ·{' '}
          <strong>Milestones:</strong> {ledger.count} (Expected ₹{ledger.expectedTotal}, Received ₹
          {ledger.receivedTotal}, Difference ₹{ledger.variance})
        </p>
      </section>

      {/* PLAIN-LANGUAGE GLOSSARY & RELATED TOOLS */}
      <section className="ist-panel ist-no-print">
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '1.02rem' }}>
            {copy.glossaryTitle}
          </summary>
          <dl className="ist-glossary-list">
            {glossary.map((entry) => (
              <div key={entry.term} className="ist-glossary-item">
                <dt>{entry.term}</dt>
                <dd>{entry.explanation}</dd>
              </div>
            ))}
          </dl>
        </details>
        <p className="ist-muted" style={{ marginTop: 12, marginBottom: 0 }}>
          {copy.relatedToolsText}{' '}
          <Link to="/internship-stipend-followup">Internship Stipend Follow-up Planner</Link>
          {' · '}
          <Link to="/learn/apprenticeship-dispute-workspace">
            Apprenticeship Dispute Workspace
          </Link>
        </p>
      </section>
    </main>
  );
}
