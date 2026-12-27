import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './checklist.css';
import {
  INITIAL_AUDIT_HISTORY,
  INITIAL_MIGRATION_RULES,
  TERMINOLOGY_GLOSSARY,
  TRANSITION_OPTIONS,
} from './catalog.js';
import { getChecklistCopy } from './i18n.js';
import {
  JURISDICTION_LABELS,
  JURISDICTION_LEVELS,
  ROLES,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  detectSensitiveContent,
  findDuplicateRecords,
  hasPermission,
  PERMISSIONS,
  validateEvidenceEntry,
  validateRuleRecord,
} from './schemas.js';
import { clearDraft, createEmptyDraft, loadDraft, saveDraft } from './storage.js';
import {
  applyPublicRuleAmendment,
  buildPrintableSummary,
  buildTransitionChecklist,
  evaluateCatalog,
  filterRules,
  loadReferenceFeed,
  submitReviewFlag,
} from './engine.js';
import { SUPPORTED_LANGUAGES } from '../../utils/languagePreference.js';

function downloadSummaryText(content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = 'university-migration-inter-state-checklist.txt';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function getStatusBadgeClass(status) {
  return `umc-badge status-${status || 'unverified'}`;
}

export default function InterStateRecognitionSection({ fetchImpl, initialNow } = {}) {
  const [language, setLanguage] = useState('en');
  const [plainLanguageMode, setPlainLanguageMode] = useState(true);
  const [lowBandwidthMode, setLowBandwidthMode] = useState(false);

  const [records, setRecords] = useState(() => INITIAL_MIGRATION_RULES);
  const [auditHistory, setAuditHistory] = useState(() => INITIAL_AUDIT_HISTORY);
  const [syncState, setSyncState] = useState({ status: 'ready', message: '' });
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [draftState, setDraftState] = useState(() => loadDraft());
  const draft = draftState.draft;
  const [draftNotice, setDraftNotice] = useState(() =>
    draftState.recovered ? 'Recovered your previous on-device draft.' : draftState.warning
  );

  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceTierFilter, setSourceTierFilter] = useState('all');
  const [includeSuperseded, setIncludeSuperseded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [evidenceInput, setEvidenceInput] = useState('');
  const [evidenceDate, setEvidenceDate] = useState('');
  const [evidenceFeedback, setEvidenceFeedback] = useState('');

  const [previewRole, setPreviewRole] = useState(ROLES.PUBLIC_VIEWER);
  const [flagRecordId, setFlagRecordId] = useState(INITIAL_MIGRATION_RULES[0]?.id || '');
  const [flagText, setFlagText] = useState('');
  const [flagType, setFlagType] = useState('needs_reverification');
  const [reviewFeedback, setReviewFeedback] = useState('');

  const [candidate, setCandidate] = useState({
    id: '',
    title: '',
    issuingAuthority: '',
    jurisdictionLevel: 'state',
    jurisdictionName: '',
    certificateType: 'migration_certificate',
    programmeScope: 'UG / PG inter-state admission',
    sourceUrl: '',
    sourceTier: 'verified_official',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'unverified',
    summary: '',
  });
  const [validatorResult, setValidatorResult] = useState(null);

  const copy = useMemo(() => getChecklistCopy(language), [language]);
  const evaluatedRecords = useMemo(
    () => evaluateCatalog(records, initialNow || new Date()),
    [records, initialNow]
  );

  const filteredRecords = useMemo(
    () =>
      filterRules(evaluatedRecords, {
        jurisdictionLevel: jurisdictionFilter,
        verificationStatus: statusFilter,
        sourceTier: sourceTierFilter,
        query: searchQuery,
        includeSuperseded,
      }),
    [evaluatedRecords, jurisdictionFilter, statusFilter, sourceTierFilter, searchQuery, includeSuperseded]
  );

  const checklist = useMemo(
    () =>
      buildTransitionChecklist({
        evaluatedRecords,
        transitionType: draft.transitionType,
        checkedIds: draft.checkedEvidenceIds,
        fromState: draft.fromState,
        toState: draft.toState,
      }),
    [evaluatedRecords, draft.transitionType, draft.checkedEvidenceIds, draft.fromState, draft.toState]
  );

  const notesPiiWarnings = useMemo(() => detectSensitiveContent(draft.citizenNotes), [draft.citizenNotes]);

  const printableSummary = useMemo(
    () => buildPrintableSummary({ draft, checklist, evaluatedRecords: filteredRecords }),
    [draft, checklist, filteredRecords]
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  function updateDraft(patch) {
    setDraftState((current) => {
      const next = { ...current.draft, ...patch };
      const persisted = saveDraft(next);
      if (persisted.warning) setDraftNotice(persisted.warning);
      return { draft: persisted.draft, recovered: false, warning: persisted.warning };
    });
  }

  function handleToggleEvidence(id) {
    const exists = draft.checkedEvidenceIds.includes(id);
    const nextIds = exists
      ? draft.checkedEvidenceIds.filter((x) => x !== id)
      : [...draft.checkedEvidenceIds, id];
    updateDraft({ checkedEvidenceIds: nextIds });
  }

  function handleAddEvidenceEntry() {
    const check = validateEvidenceEntry({ summary: evidenceInput, date: evidenceDate || undefined });
    if (!check.valid) {
      setEvidenceFeedback(check.errors.join(' '));
      return;
    }
    const entry = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: evidenceDate || new Date().toISOString().slice(0, 10),
      summary: check.sanitizedSummary,
      wasRedacted: check.wasRedacted,
      layer: 'citizen_entered',
      isOfficialStatus: false,
    };
    updateDraft({ evidenceChronology: [entry, ...draft.evidenceChronology] });
    setEvidenceInput('');
    setEvidenceDate('');
    setEvidenceFeedback(
      check.wasRedacted
        ? 'Entry saved as a user-entered note. Possible sensitive values were automatically redacted.'
        : 'Entry added to your on-device chronology (user-entered note — NOT official status).'
    );
  }

  function handleRemoveEvidenceEntry(id) {
    updateDraft({
      evidenceChronology: draft.evidenceChronology.filter((item) => item.id !== id),
    });
  }

  function handleClearDraft() {
    clearDraft();
    setDraftState({ draft: createEmptyDraft(), recovered: false, warning: '' });
    setDraftNotice('Saved draft cleared from this device.');
    setEvidenceFeedback('');
  }

  async function handleRefreshReferences() {
    setSyncState({ status: 'loading', message: 'Checking published reference availability…' });
    const result = await loadReferenceFeed({
      fetchImpl,
      isOnline,
      fallbackRecords: records,
    });
    if (Array.isArray(result.records) && result.records.length) {
      setRecords(result.records);
    }
    setSyncState({ status: result.status, message: result.message });
  }

  function handleSubmitReviewFlag() {
    const res = submitReviewFlag({
      role: previewRole,
      records,
      auditHistory,
      recordId: flagRecordId,
      noteText: flagText,
      flagType,
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      return;
    }
    setRecords(res.records);
    setAuditHistory(res.auditHistory);
    setFlagText('');
    setReviewFeedback(
      res.note.wasRedacted
        ? 'Review note recorded with sensitive text automatically redacted.'
        : 'Review note recorded separately from official published rule text.'
    );
  }

  function handleValidateCandidate() {
    const validation = validateRuleRecord(candidate);
    const duplicates = findDuplicateRecords(candidate, records);
    setValidatorResult({ validation, duplicates });
  }

  function handlePublishCandidate() {
    const res = applyPublicRuleAmendment({
      role: previewRole,
      records,
      auditHistory,
      candidate: {
        ...candidate,
        id: candidate.id.trim() || `custom-${Date.now()}`,
        transitionTypes: [draft.transitionType],
      },
      changeSummary: 'Submitted via client-side editorial preview',
    });
    if (!res.ok) {
      setReviewFeedback(
        [res.error, ...(res.validationErrors || [])].filter(Boolean).join(' ')
      );
      if (res.duplicates?.length) {
        setValidatorResult({
          validation: { valid: false, errors: [res.error], warnings: [] },
          duplicates: res.duplicates,
        });
      }
      return;
    }
    setRecords(res.records);
    setAuditHistory(res.auditHistory);
    setReviewFeedback(`Record ${res.mode} in this preview session and logged in change history.`);
  }

  function handleDownloadSummary() {
    downloadSummaryText(printableSummary);
  }

  function renderTierBucket(tierKey) {
    const tierRecords = filteredRecords.filter((r) => r.jurisdictionLevel === tierKey);
    if (!tierRecords.length) return null;

    return (
      <div className="umc-tier-group" key={tierKey} data-jurisdiction-tier={tierKey}>
        <h3>
          {JURISDICTION_LABELS[tierKey]} ({tierRecords.length})
        </h3>
        {tierRecords.map((record) => {
          const effectiveStatus = record.health?.effectiveStatus || record.verificationStatus;
          return (
            <article className="umc-record-card" key={record.id}>
              <div className="umc-badge-row">
                <span className="umc-badge">{JURISDICTION_LABELS[record.jurisdictionLevel]}</span>
                <span className={getStatusBadgeClass(effectiveStatus)}>
                  {effectiveStatus.toUpperCase()}
                </span>
                <span className="umc-badge">
                  {record.sourceTier === 'verified_official'
                    ? copy.officialRefBadge
                    : copy.generalGuidanceBadge}
                </span>
                <span className="umc-badge">v{record.version || '1.0'}</span>
              </div>

              <h4>{record.title}</h4>
              <p className="umc-muted">
                {plainLanguageMode ? record.plainLanguage || record.summary : record.summary}
              </p>

              <div className="umc-meta-grid">
                <div>
                  <strong>Issuing authority:</strong> {record.issuingAuthority}
                </div>
                <div>
                  <strong>Jurisdiction:</strong> {record.jurisdictionName}
                </div>
                <div>
                  <strong>Effective / published:</strong> {record.effectiveDate || 'Not recorded'}
                </div>
                <div>
                  <strong>Last verified:</strong> {record.lastVerifiedAt || 'Not recorded'}
                  {record.health?.daysSinceVerified != null
                    ? ` (${record.health.daysSinceVerified} days ago)`
                    : ''}
                </div>
                <div>
                  <strong>Status detail:</strong>{' '}
                  {VERIFICATION_STATUS_LABELS[effectiveStatus] || effectiveStatus}
                </div>
                <div>
                  <strong>Source link:</strong>{' '}
                  {record.sourceUrl ? (
                    <a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Open official portal
                    </a>
                  ) : (
                    <span>Unavailable — confirm directly</span>
                  )}
                </div>
                <div>
                  <strong>Fees:</strong> {record.feeDisclosure || 'Confirm on official portal'}
                </div>
                <div>
                  <strong>Deadlines:</strong> {record.deadlineDisclosure || 'Confirm on official portal'}
                </div>
              </div>

              {record.health?.flags?.length > 0 && (
                <div className="umc-banner is-warning" role="note">
                  <strong>Review flags:</strong> {record.health.flags.join(', ')}. Do not rely on this
                  entry without confirming the latest circular with the named authority.
                </div>
              )}

              {(record.versionHistory?.length > 0 || record.reviewerNotes?.length > 0) && (
                <details className="umc-details">
                  <summary>
                    Amendment history ({record.versionHistory?.length || 0}) &amp; reviewer notes (
                    {record.reviewerNotes?.length || 0})
                  </summary>
                  {record.versionHistory?.length > 0 && (
                    <ul>
                      {record.versionHistory.map((vh) => (
                        <li key={`${record.id}-${vh.version}-${vh.amendedAt}`}>
                          <strong>v{vh.version}</strong> ({vh.amendedAt}) — {vh.changeType}: {vh.summary}
                        </li>
                      ))}
                    </ul>
                  )}
                  {record.reviewerNotes?.length > 0 && (
                    <div>
                      <p className="umc-muted">
                        <strong>Reviewer notes (separate from official rule text):</strong>
                      </p>
                      <ul>
                        {record.reviewerNotes.map((rn) => (
                          <li key={rn.id}>
                            [{rn.statusFlag}] {rn.text} ({rn.authorLabel}, {rn.createdAt.slice(0, 10)})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </details>
              )}
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <section
      className={lowBandwidthMode ? 'umc-root is-low-bandwidth' : 'umc-root'}
      aria-labelledby="umc-main-heading"
    >
      {/* Header & accessibility / language controls */}
      <div className="umc-panel">
        <div className="umc-header-row">
          <div>
            <span className="umc-eyebrow">Inter-state recognition module · #6097</span>
            <h2 id="umc-main-heading">{copy.sectionTitle}</h2>
            <p className="umc-muted">{copy.sectionSubtitle}</p>
            <p className="umc-muted">
              Related guides:{' '}
              <Link to="/student-support/migration-transfer-certificates">
                General transfer certificate guide
              </Link>{' '}
              · <Link to="/school-transfer-guide">School transfer &amp; equivalence</Link>
            </p>
          </div>

          <div className="umc-controls-bar umc-no-print">
            <label className="umc-inline-field" htmlFor="umc-language-select">
              {copy.languageLabel}
              <select
                id="umc-language-select"
                className="umc-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native} ({lang.label})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className={plainLanguageMode ? 'umc-btn' : 'umc-btn secondary'}
              aria-pressed={plainLanguageMode}
              onClick={() => setPlainLanguageMode((v) => !v)}
            >
              {copy.plainLanguageLabel}: {plainLanguageMode ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              className={lowBandwidthMode ? 'umc-btn' : 'umc-btn secondary'}
              aria-pressed={lowBandwidthMode}
              onClick={() => setLowBandwidthMode((v) => !v)}
            >
              {copy.lowBandwidthLabel}: {lowBandwidthMode ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <div className="umc-banner is-warning" role="note" style={{ marginTop: '0.9rem' }}>
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody} {copy.noDataWarning}
        </div>

        {!isOnline && (
          <div className="umc-banner is-info" role="status" aria-live="polite" style={{ marginTop: '0.65rem' }}>
            {copy.offlineBanner}
          </div>
        )}

        {syncState.status === 'loading' && (
          <div className="umc-banner is-info" role="status" aria-live="polite" style={{ marginTop: '0.65rem' }}>
            {syncState.message}
          </div>
        )}

        {syncState.status === 'error' && (
          <div className="umc-banner is-danger" role="alert" style={{ marginTop: '0.65rem' }}>
            {syncState.message}{' '}
            <button type="button" className="umc-btn secondary umc-no-print" onClick={handleRefreshReferences}>
              Retry reference refresh
            </button>
          </div>
        )}

        {draftNotice && (
          <div className="umc-banner is-info" role="status" aria-live="polite" style={{ marginTop: '0.65rem' }}>
            {draftNotice}
          </div>
        )}
      </div>

      {/* Step 1: Guided citizen journey & Required vs Conditional vs Optional evidence */}
      <div className="umc-panel">
        <span className="umc-eyebrow">Guided transition journey</span>
        <h3>Required vs. conditional vs. optional evidence</h3>
        <div className="umc-grid-3" style={{ marginTop: '0.65rem' }}>
          <label className="umc-inline-field" htmlFor="umc-transition-select">
            Transition scenario
            <select
              id="umc-transition-select"
              className="umc-select"
              value={draft.transitionType}
              onChange={(e) => updateDraft({ transitionType: e.target.value })}
            >
              {TRANSITION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="umc-inline-field" htmlFor="umc-from-state">
            Leaving State / UT
            <input
              id="umc-from-state"
              className="umc-input"
              type="text"
              maxLength={80}
              value={draft.fromState}
              onChange={(e) => updateDraft({ fromState: e.target.value })}
              placeholder="e.g. Maharashtra"
            />
          </label>
          <label className="umc-inline-field" htmlFor="umc-to-state">
            Receiving State / UT
            <input
              id="umc-to-state"
              className="umc-input"
              type="text"
              maxLength={80}
              value={draft.toState}
              onChange={(e) => updateDraft({ toState: e.target.value })}
              placeholder="e.g. Tamil Nadu"
            />
          </label>
        </div>

        <div style={{ marginTop: '0.85rem' }}>
          <p className="umc-muted" aria-live="polite">
            Evidence readiness: <strong>{checklist.progress.completedCount}</strong> of{' '}
            <strong>{checklist.progress.totalCount}</strong> checked ({checklist.progress.percent}%) ·
            Required items: <strong>{checklist.progress.requiredCompletedCount}</strong>/
            <strong>{checklist.progress.requiredTotalCount}</strong>
          </p>
          <div
            className="umc-progress-track"
            role="progressbar"
            aria-label="Inter-state evidence readiness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={checklist.progress.percent}
          >
            <span style={{ width: `${checklist.progress.percent}%` }} />
          </div>
        </div>

        {checklist.crossState && (
          <div className="umc-banner is-info" role="note" style={{ marginTop: '0.6rem' }}>
            Inter-state move noted ({draft.fromState} to {draft.toState}). Check the leaving authority
            and receiving university separately — rules in one state never override another state’s ordinance.
          </div>
        )}

        {['required', 'conditional', 'optional'].map((tier) => {
          const items = checklist.groupedEvidence[tier] || [];
          if (!items.length) return null;
          return (
            <div key={tier} style={{ marginTop: '0.9rem' }}>
              <h4>
                {tier === 'required'
                  ? 'Required evidence (confirm exact format)'
                  : tier === 'conditional'
                    ? 'Conditional evidence (only if requested by authority)'
                    : 'Optional / situational evidence'}
              </h4>
              <div className="umc-evidence-list">
                {items.map((item) => {
                  const isChecked = draft.checkedEvidenceIds.includes(item.id);
                  return (
                    <label className="umc-evidence-item" key={item.id} htmlFor={`umc-ev-${item.id}`}>
                      <input
                        id={`umc-ev-${item.id}`}
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleEvidence(item.id)}
                      />
                      <span>
                        <strong>{item.label}</strong>
                        <br />
                        <span className="umc-muted">{item.plainExplanation}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Step 2: Jurisdiction-separated published rules & source provenance */}
      <div className="umc-panel">
        <div className="umc-header-row">
          <div>
            <span className="umc-eyebrow">Provenance &amp; freshness register</span>
            <h3>Published rules separated by jurisdiction level</h3>
            <p className="umc-muted">
              National, state, district, municipal, and university/agency rules are kept strictly separate.
            </p>
          </div>
          <button
            type="button"
            className="umc-btn secondary umc-no-print"
            onClick={handleRefreshReferences}
          >
            Refresh reference metadata
          </button>
        </div>

        <div className="umc-grid-3 umc-no-print" style={{ marginTop: '0.75rem' }}>
          <label className="umc-inline-field" htmlFor="umc-filter-jurisdiction">
            Jurisdiction tier
            <select
              id="umc-filter-jurisdiction"
              className="umc-select"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="all">All tiers (shown separately)</option>
              {JURISDICTION_LEVELS.map((tier) => (
                <option key={tier} value={tier}>
                  {JURISDICTION_LABELS[tier]}
                </option>
              ))}
            </select>
          </label>

          <label className="umc-inline-field" htmlFor="umc-filter-status">
            Verification status
            <select
              id="umc-filter-status"
              className="umc-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {VERIFICATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.toUpperCase()} — {VERIFICATION_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </label>

          <label className="umc-inline-field" htmlFor="umc-filter-tier">
            Source type
            <select
              id="umc-filter-tier"
              className="umc-select"
              value={sourceTierFilter}
              onChange={(e) => setSourceTierFilter(e.target.value)}
            >
              <option value="all">Official &amp; general guidance</option>
              <option value="verified_official">Verified official references</option>
              <option value="general_guidance">General guidance only</option>
            </select>
          </label>
        </div>

        <div className="umc-grid-2 umc-no-print" style={{ marginTop: '0.65rem' }}>
          <label className="umc-inline-field" htmlFor="umc-rule-search">
            Search authority, university, or rule
            <input
              id="umc-rule-search"
              className="umc-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. DigiLocker, Pune, Tamil Nadu, AIU"
            />
          </label>

          <label
            htmlFor="umc-include-superseded"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.35rem', fontWeight: 700 }}
          >
            <input
              id="umc-include-superseded"
              type="checkbox"
              checked={includeSuperseded}
              onChange={(e) => setIncludeSuperseded(e.target.checked)}
            />
            Show superseded historical versions
          </label>
        </div>

        {checklist.jurisdictionView.crossStateAlerts.map((alertText) => (
          <div className="umc-banner is-info" role="note" key={alertText} style={{ marginTop: '0.75rem' }}>
            {alertText}
          </div>
        ))}

        {filteredRecords.length === 0 ? (
          <div className="umc-empty" role="status" style={{ marginTop: '0.9rem' }}>
            {copy.emptyResults}
          </div>
        ) : (
          JURISDICTION_LEVELS.map((tier) => renderTierBucket(tier))
        )}
      </div>

      {/* Step 3: Citizen-entered evidence chronology & draft recovery */}
      <div className="umc-panel">
        <div className="umc-badge-row">
          <span className="umc-badge layer-user">{copy.userEnteredBadge}</span>
        </div>
        <h3>Your evidence chronology &amp; non-sensitive notes</h3>
        <p className="umc-muted">
          Entries below stay on your device only. Never enter passwords, OTPs, Aadhaar numbers, PAN,
          bank credentials, passport numbers, or personal phone/email addresses.
        </p>

        <div className="umc-grid-2 umc-no-print" style={{ marginTop: '0.65rem' }}>
          <label className="umc-inline-field" htmlFor="umc-ev-date">
            Date of step or reply
            <input
              id="umc-ev-date"
              className="umc-input"
              type="date"
              value={evidenceDate}
              onChange={(e) => setEvidenceDate(e.target.value)}
            />
          </label>
          <label className="umc-inline-field" htmlFor="umc-ev-summary">
            Short non-sensitive note (user-entered)
            <input
              id="umc-ev-summary"
              className="umc-input"
              type="text"
              maxLength={400}
              value={evidenceInput}
              onChange={(e) => setEvidenceInput(e.target.value)}
              placeholder="e.g. Asked registrar whether DigiLocker copy is accepted"
            />
          </label>
        </div>

        <div className="umc-actions umc-no-print">
          <button type="button" className="umc-btn" onClick={handleAddEvidenceEntry}>
            Add chronology note
          </button>
          <button type="button" className="umc-btn secondary" onClick={handleDownloadSummary}>
            {copy.downloadSummaryBtn}
          </button>
          <button type="button" className="umc-btn secondary" onClick={() => window.print()}>
            {copy.printSummaryBtn}
          </button>
          <button type="button" className="umc-btn secondary" onClick={handleClearDraft}>
            {copy.clearDraftBtn}
          </button>
        </div>

        {evidenceFeedback && (
          <p className="umc-muted" role="status" aria-live="polite" style={{ marginTop: '0.5rem' }}>
            {evidenceFeedback}
          </p>
        )}

        <div className="umc-audit-list" style={{ marginTop: '0.75rem' }}>
          {draft.evidenceChronology.length === 0 ? (
            <div className="umc-empty">No user-entered chronology notes added yet.</div>
          ) : (
            draft.evidenceChronology.map((entry) => (
              <div className="umc-record-card" key={entry.id}>
                <div className="umc-badge-row">
                  <span className="umc-badge layer-user">{copy.userEnteredBadge}</span>
                  <span className="umc-badge">{entry.date}</span>
                  {entry.wasRedacted && <span className="umc-badge status-incomplete">REDACTED</span>}
                </div>
                <p style={{ margin: 0 }}>{entry.summary}</p>
                <button
                  type="button"
                  className="umc-btn secondary umc-no-print"
                  style={{ width: 'fit-content' }}
                  onClick={() => handleRemoveEvidenceEntry(entry.id)}
                >
                  Remove note
                </button>
              </div>
            ))
          )}
        </div>

        <label className="umc-inline-field" htmlFor="umc-citizen-notes" style={{ marginTop: '0.85rem' }}>
          Additional personal reminders (saved locally, NOT official case status)
          <textarea
            id="umc-citizen-notes"
            className="umc-textarea"
            maxLength={1000}
            value={draft.citizenNotes}
            onChange={(e) => updateDraft({ citizenNotes: e.target.value })}
            placeholder="Questions to ask your issuing or receiving university..."
          />
        </label>
        {notesPiiWarnings.length > 0 && (
          <p className="umc-error-text" role="alert">
            Sensitive value pattern detected ({notesPiiWarnings.join(', ')}). Sensitive text is
            automatically redacted when saved locally.
          </p>
        )}
      </div>

      {/* Step 4: Plain-language glossary */}
      <div className="umc-panel">
        <span className="umc-eyebrow">Official terminology explained</span>
        <h3>Plain-language glossary</h3>
        <div className="umc-glossary-grid" style={{ marginTop: '0.65rem' }}>
          {TERMINOLOGY_GLOSSARY.map((item) => (
            <div className="umc-glossary-card" key={item.term}>
              <strong>{item.term}</strong> · <span className="umc-muted">{item.authorityLevel}</span>
              <p className="umc-muted" style={{ marginTop: '0.25rem' }}>
                {item.plain}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Step 5: Validation, duplicate detection, reviewer notes & audit history */}
      <details className="umc-panel umc-no-print">
        <summary style={{ fontWeight: 800, cursor: 'pointer' }}>
          Editorial validation, duplicate check &amp; auditable change history (preview)
        </summary>
        <p className="umc-muted" style={{ marginTop: '0.5rem' }}>
          Client-side permission-boundary preview only. Production deployments must enforce reviewer
          and editor actions with server-verified authentication.
        </p>

        <label className="umc-inline-field" htmlFor="umc-role-preview" style={{ maxWidth: '300px', marginTop: '0.6rem' }}>
          Preview role
          <select
            id="umc-role-preview"
            className="umc-select"
            value={previewRole}
            onChange={(e) => setPreviewRole(e.target.value)}
          >
            <option value={ROLES.PUBLIC_VIEWER}>Public Viewer (flag only)</option>
            <option value={ROLES.CONTRIBUTOR}>Contributor (flag + view audit)</option>
            <option value={ROLES.REVIEWER}>Reviewer (reviewer notes + audit)</option>
            <option value={ROLES.EDITOR}>Editor (validate &amp; amend preview)</option>
          </select>
        </label>

        <div className="umc-record-card" style={{ marginTop: '0.85rem' }}>
          <h4>Submit review flag or reviewer note</h4>
          <div className="umc-grid-2">
            <label className="umc-inline-field" htmlFor="umc-flag-record">
              Target record
              <select
                id="umc-flag-record"
                className="umc-select"
                value={flagRecordId}
                onChange={(e) => setFlagRecordId(e.target.value)}
              >
                {records.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="umc-inline-field" htmlFor="umc-flag-type">
              Flag category
              <select
                id="umc-flag-type"
                className="umc-select"
                value={flagType}
                onChange={(e) => setFlagType(e.target.value)}
              >
                <option value="needs_reverification">Needs re-verification</option>
                <option value="broken_link">Broken or moved source link</option>
                <option value="conflicting_circular">Conflicting official circular</option>
                <option value="missing_provenance">Missing provenance date/URL</option>
              </select>
            </label>
          </div>
          <label className="umc-inline-field" htmlFor="umc-flag-note">
            Reviewer / flag note (non-sensitive only)
            <input
              id="umc-flag-note"
              className="umc-input"
              type="text"
              maxLength={400}
              value={flagText}
              onChange={(e) => setFlagText(e.target.value)}
              placeholder="Describe what should be checked against the official portal"
            />
          </label>
          <button type="button" className="umc-btn secondary" onClick={handleSubmitReviewFlag}>
            Record review note
          </button>
        </div>

        <div className="umc-record-card" style={{ marginTop: '0.85rem' }}>
          <h4>Validate proposed public record &amp; check duplicates</h4>
          <div className="umc-grid-2">
            <label className="umc-inline-field" htmlFor="umc-cand-title">
              Rule title
              <input
                id="umc-cand-title"
                className="umc-input"
                type="text"
                value={candidate.title}
                onChange={(e) => setCandidate((c) => ({ ...c, title: e.target.value }))}
              />
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-authority">
              Issuing authority
              <input
                id="umc-cand-authority"
                className="umc-input"
                type="text"
                value={candidate.issuingAuthority}
                onChange={(e) => setCandidate((c) => ({ ...c, issuingAuthority: e.target.value }))}
              />
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-level">
              Jurisdiction level
              <select
                id="umc-cand-level"
                className="umc-select"
                value={candidate.jurisdictionLevel}
                onChange={(e) => setCandidate((c) => ({ ...c, jurisdictionLevel: e.target.value }))}
              >
                {JURISDICTION_LEVELS.map((tier) => (
                  <option key={tier} value={tier}>
                    {JURISDICTION_LABELS[tier]}
                  </option>
                ))}
              </select>
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-jur-name">
              Jurisdiction name
              <input
                id="umc-cand-jur-name"
                className="umc-input"
                type="text"
                value={candidate.jurisdictionName}
                onChange={(e) => setCandidate((c) => ({ ...c, jurisdictionName: e.target.value }))}
              />
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-url">
              Official source URL (https://)
              <input
                id="umc-cand-url"
                className="umc-input"
                type="url"
                value={candidate.sourceUrl}
                onChange={(e) => setCandidate((c) => ({ ...c, sourceUrl: e.target.value }))}
              />
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-eff">
              Effective / publication date
              <input
                id="umc-cand-eff"
                className="umc-input"
                type="date"
                value={candidate.effectiveDate}
                onChange={(e) => setCandidate((c) => ({ ...c, effectiveDate: e.target.value }))}
              />
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-ver">
              Last-verified date
              <input
                id="umc-cand-ver"
                className="umc-input"
                type="date"
                value={candidate.lastVerifiedAt}
                onChange={(e) => setCandidate((c) => ({ ...c, lastVerifiedAt: e.target.value }))}
              />
            </label>
            <label className="umc-inline-field" htmlFor="umc-cand-status">
              Verification status
              <select
                id="umc-cand-status"
                className="umc-select"
                value={candidate.verificationStatus}
                onChange={(e) => setCandidate((c) => ({ ...c, verificationStatus: e.target.value }))}
              >
                {VERIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="umc-actions">
            <button type="button" className="umc-btn secondary" onClick={handleValidateCandidate}>
              Validate &amp; detect duplicates
            </button>
            <button
              type="button"
              className="umc-btn"
              disabled={!hasPermission(previewRole, PERMISSIONS.AMEND_PUBLIC_RECORD)}
              onClick={handlePublishCandidate}
            >
              Add / amend in preview
            </button>
          </div>

          {validatorResult && (
            <div className={validatorResult.validation.valid ? 'umc-banner is-info' : 'umc-banner is-danger'} role="status">
              <strong>{validatorResult.validation.valid ? 'Provenance valid.' : 'Validation issues:'}</strong>
              {validatorResult.validation.errors.length > 0 && (
                <ul>
                  {validatorResult.validation.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}
              {validatorResult.duplicates.length > 0 && (
                <div>
                  <strong>Possible duplicates found:</strong>
                  <ul>
                    {validatorResult.duplicates.map((dup) => (
                      <li key={dup.recordId}>
                        {dup.title} ({dup.recordId}) — {dup.reasons.join('; ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {reviewFeedback && (
          <p className="umc-muted" role="status" aria-live="polite" style={{ marginTop: '0.6rem' }}>
            {reviewFeedback}
          </p>
        )}

        {hasPermission(previewRole, PERMISSIONS.VIEW_AUDIT_HISTORY) && (
          <div style={{ marginTop: '0.85rem' }}>
            <h4>Auditable change history ({auditHistory.length})</h4>
            <ul className="umc-audit-list">
              {auditHistory.map((item) => (
                <li key={item.id} className="umc-record-card">
                  <strong>
                    [{item.action}] {item.recordId}
                  </strong>
                  <span className="umc-muted">
                    {item.timestamp} · role: {item.actorRole}
                  </span>
                  <span>{item.summary}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </details>
    </section>
  );
}
