import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import '../features/unorganisedWorkerResolution/workspace.css';
import {
  DUPLICATE_SCENARIOS,
  EVIDENCE_ITEMS,
  ISSUE_TYPES,
  JOURNEY_STEPS,
  JURISDICTION_LABELS,
  JURISDICTION_SCOPES,
  MYTH_VS_FACT,
  PLAIN_LANGUAGE_GLOSSARY,
  REGISTRATION_PORTALS,
  RULE_RECORDS,
  STATE_UTS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
  WORKER_CATEGORIES,
  getLocalizedCopy,
} from '../features/unorganisedWorkerResolution/catalog';
import {
  applyRuleReviewAction,
  buildChronologyEntry,
  buildPrintableSummary,
  canPerformRoleAction,
  computeJourneyProgress,
  detectDuplicateProfiles,
  detectDuplicateRules,
  evaluateEligibilityReadiness,
  evaluateRecordFreshness,
  filterRulesByJurisdiction,
  validateProfileCandidate,
  validateRuleRecord,
} from '../features/unorganisedWorkerResolution/engine';
import { normalizeMaskedLastFour, redactSensitiveText, safeHttpUrl } from '../features/unorganisedWorkerResolution/privacy';
import {
  appendAuditEntry,
  clearDraft,
  loadAuditLog,
  loadDraft,
  loadRuleOverrides,
  saveDraft,
  saveRuleOverride,
} from '../features/unorganisedWorkerResolution/storage';

const TABS = Object.freeze([
  { id: 'overview', label: 'Overview & Readiness' },
  { id: 'duplicates', label: 'Duplicate Resolver' },
  { id: 'checklist', label: 'Checklist & Chronology' },
  { id: 'sources', label: 'Service Centres & Sources' },
  { id: 'review', label: 'Review & Audit Log' },
]);

const DEFAULT_READINESS = Object.freeze({
  stateOrUt: '',
  priorState: '',
  occupation: '',
  epfoOrEsicMember: 'unsure',
  incomeTaxPayee: 'unsure',
  hasExistingRegistration: 'unsure',
});

const EMPTY_PROFILE_FORM = Object.freeze({
  label: '',
  portal: 'eshram',
  stateOrUt: '',
  occupation: '',
  issueType: 'duplicate-profile',
  approxYear: '',
  maskedRefLast4: '',
  note: '',
});

function mergeRulesWithOverrides(baseRules, overrides) {
  return baseRules.map((rule) => (overrides && overrides[rule.id] ? overrides[rule.id] : rule));
}

export default function UnorganisedWorkerSchemeResolutionPage({
  initialLoadState = 'ready',
  simulatedOffline = null,
}) {
  const { language } = useLanguage();
  const copy = getLocalizedCopy(language);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [activeTab, setActiveTab] = useState('overview');
  const [isOffline, setIsOffline] = useState(() => (
    typeof simulatedOffline === 'boolean'
      ? simulatedOffline
      : typeof navigator !== 'undefined' && navigator.onLine === false
  ));
  const [statusMessage, setStatusMessage] = useState('');
  const [hasSavedDraft, setHasSavedDraft] = useState(() => Boolean(loadDraft()));

  const [readinessInput, setReadinessInput] = useState(DEFAULT_READINESS);
  const [profiles, setProfiles] = useState([]);
  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE_FORM);
  const [profileErrors, setProfileErrors] = useState([]);

  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState([]);
  const [chronology, setChronology] = useState([]);
  const [chronoLabel, setChronoLabel] = useState('');
  const [chronoDetail, setChronoDetail] = useState('');
  const [chronoDate, setChronoDate] = useState('');
  const [chronoError, setChronoError] = useState('');

  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [role, setRole] = useState('citizen');
  const [ruleOverrides, setRuleOverrides] = useState(() => loadRuleOverrides());
  const [auditLog, setAuditLog] = useState(() => loadAuditLog());
  const [selectedRuleId, setSelectedRuleId] = useState(RULE_RECORDS[0]?.id || '');
  const [reviewAction, setReviewAction] = useState('note');
  const [reviewNextStatus, setReviewNextStatus] = useState('unverified');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof simulatedOffline === 'boolean') {
      setIsOffline(simulatedOffline);
      return undefined;
    }
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [simulatedOffline]);

  const rules = useMemo(
    () => mergeRulesWithOverrides(RULE_RECORDS, ruleOverrides),
    [ruleOverrides]
  );

  const filteredRules = useMemo(
    () => filterRulesByJurisdiction(rules, jurisdictionFilter),
    [rules, jurisdictionFilter]
  );

  const duplicateRuleFindings = useMemo(() => detectDuplicateRules(rules), [rules]);
  const invalidRuleCount = useMemo(
    () => rules.filter((record) => !validateRuleRecord(record).valid).length,
    [rules]
  );

  const readiness = useMemo(
    () => evaluateEligibilityReadiness(readinessInput),
    [readinessInput]
  );

  const duplicateMatches = useMemo(() => detectDuplicateProfiles(profiles), [profiles]);
  const progress = useMemo(() => computeJourneyProgress(checkedEvidenceIds), [checkedEvidenceIds]);

  const selectedRule = useMemo(
    () => rules.find((record) => record.id === selectedRuleId) || rules[0],
    [rules, selectedRuleId]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSaveDraft = () => {
    const result = saveDraft({ readinessInput, profiles, checkedEvidenceIds, chronology });
    setHasSavedDraft(true);
    setStatusMessage(
      result.persisted
        ? 'Draft saved locally in this browser with sensitive patterns redacted.'
        : 'Draft saved in session memory because browser storage is unavailable.'
    );
  };

  const handleRecoverDraft = () => {
    const saved = loadDraft();
    if (!saved) {
      setStatusMessage('No saved draft was found.');
      return;
    }
    setReadinessInput(saved.readinessInput);
    setProfiles(saved.profiles);
    setCheckedEvidenceIds(saved.checkedEvidenceIds);
    setChronology(saved.chronology);
    setStatusMessage('Saved draft recovered locally. Review every item before relying on it.');
  };

  const handleClearDraft = () => {
    clearDraft();
    setHasSavedDraft(false);
    setReadinessInput(DEFAULT_READINESS);
    setProfiles([]);
    setCheckedEvidenceIds([]);
    setChronology([]);
    setStatusMessage('Local draft and session entries cleared.');
  };

  const handleAddProfile = (event) => {
    event.preventDefault();
    const validation = validateProfileCandidate(profileForm);
    if (!validation.valid) {
      setProfileErrors(validation.errors);
      return;
    }
    setProfileErrors([]);
    const newProfile = {
      id: `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      label: redactSensitiveText(profileForm.label || `Record snapshot ${profiles.length + 1}`).text,
      portal: profileForm.portal,
      stateOrUt: profileForm.stateOrUt,
      occupation: profileForm.occupation,
      issueType: profileForm.issueType,
      approxYear: profileForm.approxYear.replace(/\D/g, '').slice(0, 4),
      maskedRefLast4: normalizeMaskedLastFour(profileForm.maskedRefLast4),
      note: redactSensitiveText(profileForm.note).text,
      entryOrigin: 'user_entered',
      isOfficialStatus: false,
    };
    setProfiles((prev) => [...prev, newProfile]);
    setProfileForm({
      ...EMPTY_PROFILE_FORM,
      stateOrUt: profileForm.stateOrUt,
      occupation: profileForm.occupation,
    });
    setStatusMessage('Non-sensitive profile snapshot added for local duplicate comparison.');
  };

  const handleRemoveProfile = (id) => {
    setProfiles((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Profile snapshot removed.');
  };

  const toggleEvidence = (id) => {
    setCheckedEvidenceIds((prev) => (
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    ));
  };

  const handleAddChronology = (event) => {
    event.preventDefault();
    const built = buildChronologyEntry({
      label: chronoLabel,
      detail: chronoDetail,
      date: chronoDate,
      origin: 'user_entered',
    });
    if (!built.valid) {
      setChronoError(built.error);
      return;
    }
    setChronoError('');
    setChronology((prev) => [built.entry, ...prev]);
    setChronoLabel('');
    setChronoDetail('');
    setChronoDate('');
    setStatusMessage('User-entered chronology note added. It is not official case status.');
  };

  const handleRemoveChronology = (id) => {
    setChronology((prev) => prev.filter((item) => item.id !== id));
  };

  const handleDownloadSummary = () => {
    const text = buildPrintableSummary({
      readinessInput,
      profiles,
      duplicateMatches,
      checkedEvidenceIds,
      chronology,
      rules,
    });
    let url = '';
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'unorganised-worker-resolution-summary.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setStatusMessage('Redacted plain-text summary downloaded.');
    } catch {
      if (url) URL.revokeObjectURL(url);
      setStatusMessage('Could not download summary in this browser. Use Print Summary instead.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleReviewSubmit = (event) => {
    event.preventDefault();
    if (!selectedRule) return;
    const outcome = applyRuleReviewAction({
      record: selectedRule,
      action: reviewAction,
      nextStatus: reviewNextStatus,
      note: reviewNote,
      role,
      actorLabel: role === 'reviewer' ? 'local-reviewer' : 'citizen',
    });
    if (!outcome.ok) {
      setReviewFeedback(outcome.error);
      return;
    }
    const nextOverrides = saveRuleOverride(selectedRule.id, outcome.record);
    const nextAudit = appendAuditEntry(outcome.auditEntry);
    setRuleOverrides(nextOverrides);
    setAuditLog(nextAudit);
    setReviewNote('');
    setReviewFeedback(
      outcome.redactionCount > 0
        ? `Review action saved (v${outcome.record.version}). ${outcome.redactionCount} sensitive value(s) were automatically redacted.`
        : `Review action saved (v${outcome.record.version}) and recorded in the audit log.`
    );
  };

  return (
    <main className="uwres-page" aria-labelledby="uwres-title">
      <nav className="uwres-back-links uwres-no-print" aria-label="Related worker guidance">
        <Link to="/unorganised-worker-welfare">← Worker Welfare Gap Analyzer</Link>
        <Link to="/unorganised-worker-profile-update">Profile Update Planner</Link>
        <Link to="/eshram-profile-correction">e-Shram Correction Guide</Link>
      </nav>

      <header className="uwres-header">
        <p className="uwres-eyebrow">{copy.eyebrow}</p>
        <h1 id="uwres-title">{copy.title}</h1>
        <p className="uwres-lead">{copy.subtitle}</p>
        <p className="uwres-banner uwres-banner--info" role="note">
          {copy.disclaimer}
        </p>
        <p className="uwres-banner uwres-banner--warn" role="note">
          {copy.privacyWarning}
        </p>
        {isOffline && (
          <p className="uwres-banner uwres-banner--warn" role="status" aria-live="polite">
            {copy.offlineBanner}
          </p>
        )}
      </header>

      {loadState === 'loading' && (
        <section className="uwres-card" role="status" aria-live="polite">
          <p>{copy.loadingText}</p>
        </section>
      )}

      {loadState === 'error' && (
        <section className="uwres-card uwres-banner uwres-banner--danger" role="alert">
          <p>{copy.errorBanner}</p>
          <button type="button" className="uwres-btn" onClick={() => setLoadState('ready')}>
            {copy.retryButton}
          </button>
        </section>
      )}

      {loadState === 'ready' && (
        <>
          <div
            className="uwres-tablist uwres-no-print"
            role="tablist"
            aria-label="Unorganised worker resolution sections"
          >
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[index] = el; }}
                type="button"
                role="tab"
                id={`uwres-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`uwres-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="uwres-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <section className="uwres-card uwres-no-print" aria-label="Journey progress and draft recovery">
            <div className="uwres-actions" style={{ marginTop: 0, justifyContent: 'space-between' }}>
              <div>
                <strong>Checklist progress:</strong> {progress.requiredDone}/{progress.requiredCount} required · {progress.optionalDone}/{progress.optionalCount} optional ({progress.percent}%)
              </div>
              <div className="uwres-actions" style={{ marginTop: 0 }}>
                <button type="button" className="uwres-btn uwres-btn--secondary uwres-btn--small" onClick={handleSaveDraft}>
                  Save draft locally
                </button>
                <button
                  type="button"
                  className="uwres-btn uwres-btn--secondary uwres-btn--small"
                  onClick={handleRecoverDraft}
                  disabled={!hasSavedDraft}
                >
                  Recover draft
                </button>
                <button type="button" className="uwres-btn uwres-btn--secondary uwres-btn--small" onClick={handleClearDraft}>
                  Clear draft
                </button>
              </div>
            </div>
            <div
              className="uwres-progress-track"
              role="progressbar"
              aria-label="Evidence checklist progress"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={progress.percent}
            >
              <div className="uwres-progress-fill" style={{ width: `${progress.percent}%` }} />
            </div>
            {statusMessage && (
              <p role="status" aria-live="polite" style={{ marginBottom: 0 }}>
                {statusMessage}
              </p>
            )}
          </section>

          {activeTab === 'overview' && (
            <div role="tabpanel" id="uwres-panel-overview" aria-labelledby="uwres-tab-overview">
              <section className="uwres-card" aria-labelledby="uwres-readiness-heading">
                <h2 id="uwres-readiness-heading">Preparation check (not an eligibility decision)</h2>
                <p>Select broad details to surface jurisdiction boundaries, exclusion checks, and duplicate-prevention reminders.</p>
                <div className="uwres-grid">
                  <div className="uwres-field">
                    <label htmlFor="uwres-state">Current State / UT</label>
                    <select
                      id="uwres-state"
                      className="uwres-input"
                      value={readinessInput.stateOrUt}
                      onChange={(e) => setReadinessInput((prev) => ({ ...prev, stateOrUt: e.target.value }))}
                    >
                      <option value="">Select State / UT</option>
                      {STATE_UTS.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </div>
                  <div className="uwres-field">
                    <label htmlFor="uwres-prior-state">Prior State / UT (if moved)</label>
                    <select
                      id="uwres-prior-state"
                      className="uwres-input"
                      value={readinessInput.priorState}
                      onChange={(e) => setReadinessInput((prev) => ({ ...prev, priorState: e.target.value }))}
                    >
                      <option value="">Not applicable</option>
                      {STATE_UTS.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </div>
                  <div className="uwres-field">
                    <label htmlFor="uwres-occupation">Broad work category</label>
                    <select
                      id="uwres-occupation"
                      className="uwres-input"
                      value={readinessInput.occupation}
                      onChange={(e) => setReadinessInput((prev) => ({ ...prev, occupation: e.target.value }))}
                    >
                      <option value="">Select category</option>
                      {WORKER_CATEGORIES.map((cat) => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                    </select>
                  </div>
                  <div className="uwres-field">
                    <label htmlFor="uwres-epfo">Active EPFO / ESIC member?</label>
                    <select
                      id="uwres-epfo"
                      className="uwres-input"
                      value={readinessInput.epfoOrEsicMember}
                      onChange={(e) => setReadinessInput((prev) => ({ ...prev, epfoOrEsicMember: e.target.value }))}
                    >
                      <option value="unsure">Unsure</option>
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                  <div className="uwres-field">
                    <label htmlFor="uwres-tax">Income-tax payee?</label>
                    <select
                      id="uwres-tax"
                      className="uwres-input"
                      value={readinessInput.incomeTaxPayee}
                      onChange={(e) => setReadinessInput((prev) => ({ ...prev, incomeTaxPayee: e.target.value }))}
                    >
                      <option value="unsure">Unsure</option>
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                  <div className="uwres-field">
                    <label htmlFor="uwres-existing">Already registered before?</label>
                    <select
                      id="uwres-existing"
                      className="uwres-input"
                      value={readinessInput.hasExistingRegistration}
                      onChange={(e) => setReadinessInput((prev) => ({ ...prev, hasExistingRegistration: e.target.value }))}
                    >
                      <option value="unsure">Unsure</option>
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </div>
                </div>
                <div role="status" aria-live="polite" style={{ marginTop: '0.9rem' }}>
                  <p><strong>{readiness.disclaimer}</strong></p>
                  {readiness.checks.map((item) => (
                    <p key={item.id} className={`uwres-banner uwres-banner--${item.severity === 'danger' ? 'danger' : item.severity === 'warn' ? 'warn' : 'info'}`}>
                      {item.message}
                    </p>
                  ))}
                </div>
              </section>

              <section className="uwres-card" aria-labelledby="uwres-steps-heading">
                <h2 id="uwres-steps-heading">Plain-language citizen journey</h2>
                <ol className="uwres-steps">
                  {JOURNEY_STEPS.map((step) => (
                    <li key={step.id} className="uwres-step-item">
                      <h3>{step.title}</h3>
                      <p>{step.plainLanguage}</p>
                      <p><strong>Official next step:</strong> {step.officialNextStep}</p>
                      <span className="uwres-badge uwres-badge--muted">
                        Scope: {JURISDICTION_LABELS[step.jurisdiction]}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="uwres-card" aria-labelledby="uwres-myth-heading">
                <h2 id="uwres-myth-heading">Verified boundaries vs. common myths</h2>
                <ul className="uwres-record-list">
                  {MYTH_VS_FACT.map((entry) => (
                    <li key={entry.myth} className="uwres-record">
                      <p><strong>Common belief:</strong> {entry.myth}</p>
                      <p style={{ marginBottom: 0 }}><strong>What published sources support:</strong> {entry.fact}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {activeTab === 'duplicates' && (
            <div role="tabpanel" id="uwres-panel-duplicates" aria-labelledby="uwres-tab-duplicates">
              <section className="uwres-card" aria-labelledby="uwres-dup-form-heading">
                <h2 id="uwres-dup-form-heading">Compare non-sensitive profile snapshots</h2>
                <p>Add two or more simplified snapshots (for example, one self-registered attempt and one CSC visit) to check for duplicate risk before applying again.</p>
                <form onSubmit={handleAddProfile} noValidate>
                  <div className="uwres-grid">
                    <div className="uwres-field">
                      <label htmlFor="prof-label">Snapshot label (no real name)</label>
                      <input
                        id="prof-label"
                        className="uwres-input"
                        value={profileForm.label}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, label: e.target.value }))}
                        placeholder="e.g. Attempt 1 - CSC visit"
                      />
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="prof-portal">Portal / route</label>
                      <select
                        id="prof-portal"
                        className="uwres-input"
                        value={profileForm.portal}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, portal: e.target.value }))}
                      >
                        {REGISTRATION_PORTALS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                      </select>
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="prof-state">State / UT</label>
                      <select
                        id="prof-state"
                        className="uwres-input"
                        value={profileForm.stateOrUt}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, stateOrUt: e.target.value }))}
                      >
                        <option value="">Select State / UT</option>
                        {STATE_UTS.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="prof-occupation">Broad occupation</label>
                      <select
                        id="prof-occupation"
                        className="uwres-input"
                        value={profileForm.occupation}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, occupation: e.target.value }))}
                      >
                        <option value="">Select category</option>
                        {WORKER_CATEGORIES.map((cat) => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                      </select>
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="prof-issue">Issue type</label>
                      <select
                        id="prof-issue"
                        className="uwres-input"
                        value={profileForm.issueType}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, issueType: e.target.value }))}
                      >
                        {ISSUE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                      </select>
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="prof-year">Approximate year (optional)</label>
                      <input
                        id="prof-year"
                        className="uwres-input"
                        inputMode="numeric"
                        maxLength={4}
                        value={profileForm.approxYear}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, approxYear: e.target.value }))}
                        placeholder="e.g. 2025"
                      />
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="prof-ref">Last 4 chars of ref only (optional)</label>
                      <input
                        id="prof-ref"
                        className="uwres-input"
                        value={profileForm.maskedRefLast4}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, maskedRefLast4: e.target.value }))}
                        placeholder="e.g. 4821"
                      />
                    </div>
                  </div>
                  <div className="uwres-field" style={{ marginTop: '0.8rem' }}>
                    <label htmlFor="prof-note">Non-sensitive note (optional)</label>
                    <textarea
                      id="prof-note"
                      className="uwres-input uwres-textarea"
                      value={profileForm.note}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, note: e.target.value }))}
                      placeholder="Describe the field category mismatch without entering numbers, OTPs, or phone details."
                    />
                  </div>
                  {profileErrors.length > 0 && (
                    <div className="uwres-banner uwres-banner--danger" role="alert">
                      <ul>
                        {profileErrors.map((err) => <li key={err}>{err}</li>)}
                      </ul>
                    </div>
                  )}
                  <div className="uwres-actions">
                    <button type="submit" className="uwres-btn">Add profile snapshot</button>
                  </div>
                </form>
              </section>

              <section className="uwres-card" aria-labelledby="uwres-dup-results-heading">
                <h2 id="uwres-dup-results-heading">Saved snapshots &amp; duplicate alerts</h2>
                {profiles.length === 0 ? (
                  <p className="uwres-empty">No profile snapshots added yet. Add at least two snapshots to run a local duplicate check.</p>
                ) : (
                  <ul className="uwres-record-list">
                    {profiles.map((item) => (
                      <li key={item.id} className="uwres-record">
                        <div className="uwres-badges">
                          <span className="uwres-badge uwres-badge--muted">{copy.userNoteLabel}</span>
                          {item.maskedRefLast4 && (
                            <span className="uwres-badge uwres-badge--ok">Ref ends in: {item.maskedRefLast4}</span>
                          )}
                        </div>
                        <strong>{item.label}</strong>
                        <p>{item.portal} · {item.stateOrUt} · {item.occupation} {item.approxYear ? `· ${item.approxYear}` : ''}</p>
                        {item.note && <p>{item.note}</p>}
                        <button type="button" className="uwres-btn uwres-btn--secondary uwres-btn--small" onClick={() => handleRemoveProfile(item.id)}>
                          Remove snapshot
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
                  <h3>Duplicate check result</h3>
                  {duplicateMatches.length === 0 ? (
                    <p className="uwres-empty">No duplicate candidate alerts found from the current snapshots. Only an official authority can confirm whether a duplicate exists in government records.</p>
                  ) : (
                    <ul className="uwres-record-list">
                      {duplicateMatches.map((match) => (
                        <li key={match.id} className="uwres-record uwres-banner uwres-banner--warn">
                          <strong>{match.labels.join(' ↔ ')} ({match.confidence.replace(/_/g, ' ')})</strong>
                          <ul>
                            {match.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                          </ul>
                          <p style={{ marginBottom: 0 }}><strong>Recommended official next step:</strong> {match.nextStep}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className="uwres-card" aria-labelledby="uwres-dup-scenarios-heading">
                <h2 id="uwres-dup-scenarios-heading">Common duplicate profile scenarios</h2>
                <ul className="uwres-record-list">
                  {DUPLICATE_SCENARIOS.map((scenario) => (
                    <li key={scenario.id} className="uwres-record">
                      <h3>{scenario.title}</h3>
                      <p><strong>Why it happens:</strong> {scenario.whyItHappens}</p>
                      <p><strong>Safe next step:</strong> {scenario.safeNextStep}</p>
                      <p style={{ marginBottom: 0 }}><strong>Avoid:</strong> {scenario.avoid}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {activeTab === 'checklist' && (
            <div role="tabpanel" id="uwres-panel-checklist" aria-labelledby="uwres-tab-checklist">
              <section className="uwres-card" aria-labelledby="uwres-evidence-heading">
                <h2 id="uwres-evidence-heading">Evidence checklist (required vs. optional)</h2>
                <p>Mark categories you have checked against the official authority’s rules. Do not upload documents here.</p>
                {EVIDENCE_ITEMS.map((item) => (
                  <label key={item.id} className="uwres-check-row">
                    <input
                      type="checkbox"
                      checked={checkedEvidenceIds.includes(item.id)}
                      onChange={() => toggleEvidence(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>{' '}
                      <span className={`uwres-badge ${item.requirement === 'required' ? 'uwres-badge--warn' : 'uwres-badge--muted'}`}>
                        {item.requirement === 'required' ? 'Required' : 'Optional'}
                      </span>
                      <br />
                      <small>{item.explanation}</small>
                    </span>
                  </label>
                ))}
              </section>

              <section className="uwres-card" aria-labelledby="uwres-chronology-heading">
                <h2 id="uwres-chronology-heading">Private evidence chronology</h2>
                <p>Entries added below are clearly labelled as <strong>user-entered notes</strong> and are never displayed as official case status.</p>
                <form onSubmit={handleAddChronology} className="uwres-no-print" noValidate>
                  <div className="uwres-grid">
                    <div className="uwres-field">
                      <label htmlFor="chrono-date">Date</label>
                      <input id="chrono-date" type="date" className="uwres-input" value={chronoDate} onChange={(e) => setChronoDate(e.target.value)} />
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="chrono-label">Short milestone title</label>
                      <input
                        id="chrono-label"
                        className="uwres-input"
                        value={chronoLabel}
                        onChange={(e) => setChronoLabel(e.target.value)}
                        placeholder="e.g. Asked CSC about duplicate update route"
                      />
                    </div>
                  </div>
                  <div className="uwres-field" style={{ marginTop: '0.7rem' }}>
                    <label htmlFor="chrono-detail">Details (non-sensitive only)</label>
                    <textarea
                      id="chrono-detail"
                      className="uwres-input uwres-textarea"
                      value={chronoDetail}
                      onChange={(e) => setChronoDetail(e.target.value)}
                      placeholder="Auto-redaction removes Aadhaar, UAN, OTP, phone, email, and bank numbers."
                    />
                  </div>
                  {chronoError && <p className="uwres-banner uwres-banner--danger" role="alert">{chronoError}</p>}
                  <div className="uwres-actions">
                    <button type="submit" className="uwres-btn">Add user-entered note</button>
                    <button type="button" className="uwres-btn uwres-btn--secondary" onClick={handlePrint}>Print summary</button>
                    <button type="button" className="uwres-btn uwres-btn--secondary" onClick={handleDownloadSummary}>Download redacted summary</button>
                  </div>
                </form>

                <div style={{ marginTop: '1rem' }}>
                  {chronology.length === 0 ? (
                    <p className="uwres-empty">No chronology notes recorded yet.</p>
                  ) : (
                    <ul className="uwres-record-list">
                      {chronology.map((entry) => (
                        <li key={entry.id} className="uwres-record">
                          <div className="uwres-badges">
                            <span className="uwres-badge uwres-badge--muted">{copy.userNoteLabel}</span>
                            <span className="uwres-badge uwres-badge--ok">{entry.date}</span>
                          </div>
                          <strong>{entry.label}</strong>
                          {entry.detail && <p>{entry.detail}</p>}
                          <button type="button" className="uwres-btn uwres-btn--secondary uwres-btn--small uwres-no-print" onClick={() => handleRemoveChronology(entry.id)}>
                            Remove note
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'sources' && (
            <div role="tabpanel" id="uwres-panel-sources" aria-labelledby="uwres-tab-sources">
              <section className="uwres-card" aria-labelledby="uwres-sources-heading">
                <h2 id="uwres-sources-heading">Verified service-centre routes &amp; sources by jurisdiction</h2>
                <p>National, State/UT, District, Municipal, and Agency-specific records are kept separate so rules are never mixed.</p>
                <div className="uwres-filter-bar uwres-no-print" role="group" aria-label="Filter sources by jurisdiction tier">
                  <button
                    type="button"
                    className={`uwres-btn uwres-btn--small ${jurisdictionFilter === 'all' ? '' : 'uwres-btn--secondary'}`}
                    aria-pressed={jurisdictionFilter === 'all'}
                    onClick={() => setJurisdictionFilter('all')}
                  >
                    All tiers ({rules.length})
                  </button>
                  {JURISDICTION_SCOPES.map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      className={`uwres-btn uwres-btn--small ${jurisdictionFilter === scope ? '' : 'uwres-btn--secondary'}`}
                      aria-pressed={jurisdictionFilter === scope}
                      onClick={() => setJurisdictionFilter(scope)}
                    >
                      {JURISDICTION_LABELS[scope]}
                    </button>
                  ))}
                </div>

                {filteredRules.length === 0 ? (
                  <p className="uwres-empty">No records match the selected jurisdiction tier.</p>
                ) : (
                  <ul className="uwres-record-list">
                    {filteredRules.map((record) => {
                      const freshness = evaluateRecordFreshness(record);
                      const statusMeta = VERIFICATION_STATUS_META[freshness.status] || VERIFICATION_STATUS_META.unverified;
                      const safeUrl = safeHttpUrl(record.sourceUrl);
                      return (
                        <li key={record.id} className="uwres-record">
                          <div className="uwres-badges">
                            <span className="uwres-badge uwres-badge--muted">{JURISDICTION_LABELS[record.jurisdiction]}</span>
                            <span className={`uwres-badge uwres-badge--${statusMeta.tone}`}>{statusMeta.label}</span>
                            <span className="uwres-badge uwres-badge--muted">v{record.version}</span>
                            <span className="uwres-badge uwres-badge--muted">{copy.officialRefLabel}</span>
                          </div>
                          <h3>{record.title}</h3>
                          <p><strong>Issuing authority:</strong> {record.issuingAuthority}</p>
                          <p>
                            <strong>Publication date:</strong> {record.publicationDate || 'Not stated by source'} ·{' '}
                            <strong>Effective date:</strong> {record.effectiveDate || 'Not stated by source'} ·{' '}
                            <strong>Last verified:</strong> {record.lastVerifiedAt || 'Not verified'}
                          </p>
                          <p>{record.summary}</p>
                          <p><strong>Caveat:</strong> {record.caveat}</p>
                          <p><small>Freshness check: {freshness.reason}</small></p>
                          {safeUrl ? (
                            <p>
                              <a className="uwres-link" href={safeUrl} target="_blank" rel="noreferrer">
                                Open official source
                              </a>
                            </p>
                          ) : (
                            <p className="uwres-empty">Official local URL unavailable — confirm independently with your local authority.</p>
                          )}
                          {Array.isArray(record.amendmentHistory) && record.amendmentHistory.length > 0 && (
                            <details className="uwres-history">
                              <summary>Version &amp; amendment history ({record.amendmentHistory.length})</summary>
                              <ul>
                                {record.amendmentHistory.map((item, idx) => (
                                  <li key={`${record.id}-hist-${idx}`}>
                                    v{item.version} ({item.date}) [{item.status}]: {item.summary}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="uwres-card" aria-labelledby="uwres-glossary-heading">
                <h2 id="uwres-glossary-heading">Plain-language glossary</h2>
                <dl className="uwres-glossary">
                  {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                    <div key={item.term}>
                      <dt>{item.term}</dt>
                      <dd>{item.plainMeaning}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          )}

          {activeTab === 'review' && (
            <div role="tabpanel" id="uwres-panel-review" aria-labelledby="uwres-tab-review">
              <section className="uwres-card" aria-labelledby="uwres-qa-heading">
                <h2 id="uwres-qa-heading">Public-record quality checks</h2>
                <p>
                  <strong>Invalid records:</strong> {invalidRuleCount} ·{' '}
                  <strong>Duplicate public-record flags:</strong> {duplicateRuleFindings.length}
                </p>
                {duplicateRuleFindings.length === 0 ? (
                  <p className="uwres-empty">No duplicate active public-record entries detected.</p>
                ) : (
                  <ul>
                    {duplicateRuleFindings.map((finding, idx) => (
                      <li key={`${finding.type}-${idx}`}>{finding.recordIds.join(', ')}: {finding.reason}</li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="uwres-card" aria-labelledby="uwres-reviewer-heading">
                <h2 id="uwres-reviewer-heading">Reviewer notes &amp; permission boundary (local demo)</h2>
                <p className="uwres-banner uwres-banner--info" role="note">
                  This local role toggle demonstrates permission checks only. It does not grant real editorial access or alter live server records.
                </p>
                <div className="uwres-field" style={{ maxWidth: '18rem' }}>
                  <label htmlFor="uwres-role">Active view role</label>
                  <select id="uwres-role" className="uwres-input" value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="citizen">Citizen (read-only on public records)</option>
                    <option value="reviewer">Reviewer (can flag &amp; add notes)</option>
                  </select>
                </div>

                <form onSubmit={handleReviewSubmit} style={{ marginTop: '0.9rem' }} noValidate>
                  <div className="uwres-grid">
                    <div className="uwres-field">
                      <label htmlFor="uwres-review-record">Public record</label>
                      <select
                        id="uwres-review-record"
                        className="uwres-input"
                        value={selectedRuleId}
                        onChange={(e) => setSelectedRuleId(e.target.value)}
                      >
                        {rules.map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            [{JURISDICTION_LABELS[rec.jurisdiction]}] {rec.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="uwres-field">
                      <label htmlFor="uwres-review-action">Action</label>
                      <select
                        id="uwres-review-action"
                        className="uwres-input"
                        value={reviewAction}
                        onChange={(e) => setReviewAction(e.target.value)}
                      >
                        <option value="note">Add reviewer note</option>
                        <option value="flag">Flag as conflicting</option>
                        <option value="amend_status">Amend verification status</option>
                      </select>
                    </div>
                    {reviewAction === 'amend_status' && (
                      <div className="uwres-field">
                        <label htmlFor="uwres-review-status">New status</label>
                        <select
                          id="uwres-review-status"
                          className="uwres-input"
                          value={reviewNextStatus}
                          onChange={(e) => setReviewNextStatus(e.target.value)}
                        >
                          {VERIFICATION_STATUSES.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="uwres-field" style={{ marginTop: '0.75rem' }}>
                    <label htmlFor="uwres-review-note">Reviewer note (sensitive values auto-redacted)</label>
                    <textarea
                      id="uwres-review-note"
                      className="uwres-input uwres-textarea"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Explain the source check, conflict, or amendment reason."
                    />
                  </div>
                  <div className="uwres-actions">
                    <button type="submit" className="uwres-btn">
                      {canPerformRoleAction(role, 'add_reviewer_note') ? 'Save review entry' : 'Test permission (Citizen blocked)'}
                    </button>
                  </div>
                </form>

                {reviewFeedback && (
                  <p className="uwres-banner uwres-banner--warn" role="status" aria-live="polite">
                    {reviewFeedback}
                  </p>
                )}
              </section>

              <section className="uwres-card" aria-labelledby="uwres-audit-heading">
                <h2 id="uwres-audit-heading">Auditable change history</h2>
                {auditLog.length === 0 ? (
                  <p className="uwres-empty">No local review actions recorded yet.</p>
                ) : (
                  <ul className="uwres-record-list">
                    {auditLog.map((entry) => (
                      <li key={entry.id} className="uwres-record">
                        <div className="uwres-badges">
                          <span className="uwres-badge uwres-badge--muted">{entry.action}</span>
                          <span className="uwres-badge uwres-badge--muted">{entry.previousStatus} → {entry.nextStatus}</span>
                          {entry.redactionCount > 0 && (
                            <span className="uwres-badge uwres-badge--warn">Redacted: {entry.redactionCount}</span>
                          )}
                        </div>
                        <p><strong>{entry.recordId}</strong> · {entry.timestamp} · role: {entry.role}</p>
                        <p style={{ marginBottom: 0 }}>{entry.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
