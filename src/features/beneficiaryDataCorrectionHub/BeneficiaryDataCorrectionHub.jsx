/**
 * @file BeneficiaryDataCorrectionHub.jsx
 * @description Responsive, accessible, jurisdiction-aware workflow for the
 * Government Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334).
 *
 * Independent informational platform only — no government affiliation, no live
 * portal integration, no outcome guarantee, and zero unnecessary personal data
 * collection.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  HUB_META,
  JURISDICTIONS,
  MISMATCH_TYPES,
  SCHEMES,
} from './catalog.js';
import {
  buildExportJson,
  buildExportText,
  resolveCorrectionPlan,
  validateNotesPrivacy,
} from './engine.js';
import {
  ChecklistPanel,
  EscalationPanel,
  FollowUpPanel,
  GlossaryPanel,
  ProvenanceBox,
  RoutingPanel,
  SafetyPanel,
  SourcesPanel,
} from './HubPanels.jsx';
import { clearHubState, loadHubState, saveHubState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'followup',
  'safety',
  'escalation',
  'sources',
  'glossary',
];

const CHANNEL_OPTIONS = [
  { id: 'online_self_service', label: 'Online self-service portal' },
  { id: 'aadhaar_seva_kendra', label: 'Aadhaar Seva Kendra (ASK)' },
  { id: 'bank_branch', label: 'Home bank branch' },
  { id: 'csc_assisted', label: 'Authorised CSC / State kiosk' },
  { id: 'scheme_nodal_office', label: 'Block / District scheme nodal office' },
];

const CONDITION_OPTIONS = [
  { id: 'conflicting', label: 'Conflicting values across documents' },
  { id: 'missing', label: 'Missing document or record' },
  { id: 'expired', label: 'Expired proof or fee window' },
  { id: 'unavailable', label: 'State rule / live status unavailable' },
  { id: 'unknown', label: 'Unsure what caused the mismatch' },
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function BeneficiaryDataCorrectionHub({
  initialViewState = 'ready',
  asOfDate = HUB_META.lastReviewed,
}) {
  const savedInitial = useMemo(() => loadHubState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedInitial?.jurisdictionId || 'central_all_india'
  );
  const [schemeId, setSchemeId] = useState(savedInitial?.schemeId || 'pm_kisan');
  const [mismatchType, setMismatchType] = useState(savedInitial?.mismatchType || 'name');
  const [channelId, setChannelId] = useState(
    savedInitial?.channelId || 'online_self_service'
  );
  const [dataCondition, setDataCondition] = useState(
    savedInitial?.dataCondition || 'conflicting'
  );
  const [submissionDate, setSubmissionDate] = useState(savedInitial?.submissionDate || '');
  const [priorUpdatesCount, setPriorUpdatesCount] = useState(
    savedInitial?.priorUpdatesCount ?? ''
  );

  const [checkedDocIds, setCheckedDocIds] = useState(savedInitial?.checkedDocIds || []);
  const [checkedStepIds, setCheckedStepIds] = useState(savedInitial?.checkedStepIds || []);
  const [consentGiven, setConsentGiven] = useState(savedInitial?.consentGiven === true);
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusKind, setStatusKind] = useState('info');

  const tabRefs = useRef([]);
  const copy = useMemo(() => getCopy(lang), [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const plan = useMemo(
    () =>
      resolveCorrectionPlan(
        {
          jurisdictionId,
          schemeId,
          mismatchType,
          channelId,
          dataCondition,
          submissionDate,
          priorUpdatesCount,
        },
        { asOfDate }
      ),
    [
      jurisdictionId,
      schemeId,
      mismatchType,
      channelId,
      dataCondition,
      submissionDate,
      priorUpdatesCount,
      asOfDate,
    ]
  );

  const privacyCheck = useMemo(() => validateNotesPrivacy(notes), [notes]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const toggleId = (list, setter, id) => {
    setter((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSaveDraft = () => {
    if (!consentGiven) {
      setStatusKind('warning');
      setStatusMessage('Please tick the local-storage consent box before saving a draft.');
      return;
    }
    const result = saveHubState(
      {
        jurisdictionId,
        schemeId,
        mismatchType,
        channelId,
        dataCondition,
        submissionDate,
        priorUpdatesCount,
        checkedDocIds,
        checkedStepIds,
        notes,
      },
      { consentGiven }
    );
    if (result.saved) {
      setStatusKind('success');
      const redactNote =
        result.redactedFields.length > 0
          ? ` Sensitive fields automatically redacted: ${result.redactedFields.join(', ')}.`
          : '';
      setStatusMessage(
        `Draft saved locally (${result.storageMode}). Nothing was sent to any server.${redactNote}`
      );
    } else {
      setStatusKind('alert');
      setStatusMessage('Could not save draft without consent.');
    }
  };

  const handleClearDraft = () => {
    clearHubState();
    setCheckedDocIds([]);
    setCheckedStepIds([]);
    setNotes('');
    setSubmissionDate('');
    setPriorUpdatesCount('');
    setConsentGiven(false);
    setStatusKind('success');
    setStatusMessage('Saved local draft cleared from this browser.');
  };

  const handleExportTxt = () => {
    const content = buildExportText(plan, { notes, checkedDocIds, checkedStepIds });
    downloadTextFile('beneficiary-data-correction-plan.txt', content, 'text/plain;charset=utf-8');
    setStatusKind('success');
    setStatusMessage('Exported redacted TXT summary locally.');
  };

  const handleExportJson = () => {
    const content = buildExportJson(plan, { notes, checkedDocIds, checkedStepIds });
    downloadTextFile(
      'beneficiary-data-correction-plan.json',
      content,
      'application/json;charset=utf-8'
    );
    setStatusKind('success');
    setStatusMessage('Exported redacted JSON summary locally.');
  };

  const handleResetFilters = () => {
    setJurisdictionId('central_all_india');
    setSchemeId('pm_kisan');
    setMismatchType('name');
    setChannelId('online_self_service');
    setDataCondition('conflicting');
    setSubmissionDate('');
    setPriorUpdatesCount('');
    setViewState('ready');
  };

  return (
    <div className="bdc-shell">
      <a href="#bdc-main" className="bdc-skip-link">
        {copy.skipToMain}
      </a>
      <div className="bdc-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.noLiveBadge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Beneficiary Data Correction Hub' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="bdc-header-controls">
            <label htmlFor="bdc-lang" className="bdc-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="bdc-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </StandardPageHeader>

        <div className="bdc-banner bdc-banner--disclaimer" role="note">
          <strong>Independent Information Aid:</strong> {HUB_META.disclaimer}
        </div>

        <div className="bdc-banner bdc-banner--alert" role="alert">
          <strong>Do Not Share Credentials:</strong> {HUB_META.credentialWarning}
        </div>

        {!isOnline && (
          <div className="bdc-banner bdc-banner--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        <main id="bdc-main">
          {viewState === 'loading' && (
            <LoadingState
              title="Loading correction guide"
              message="Preparing verified agency routing and official source metadata..."
            />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title="No matching correction pathway"
              message="No verified pathway matched the current filter selection. Reset to the Central baseline to view official sources."
              actionLabel="Reset selections"
              onAction={handleResetFilters}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title="Unable to display correction workflow"
              message="A local view error occurred while rendering this guide. Retry or verify rules directly on official government portals."
              onRetry={() => setViewState('ready')}
              retryLabel="Reload workflow"
            />
          )}

          {viewState === 'ready' && (
            <>
              <section className="bdc-panel" aria-labelledby="bdc-inputs-heading">
                <h2 id="bdc-inputs-heading">Configure Your Mismatch Scenario</h2>
                <p className="bdc-meta-line">
                  Select only non-sensitive categories. Do NOT enter your name, Aadhaar, PAN,
                  bank account number, mobile number, or date of birth.
                </p>

                <div className="bdc-form-grid">
                  <div className="bdc-field">
                    <label htmlFor="bdc-jurisdiction">Jurisdiction (State / UT)</label>
                    <select
                      id="bdc-jurisdiction"
                      value={jurisdictionId}
                      onChange={(e) => setJurisdictionId(e.target.value)}
                    >
                      {JURISDICTIONS.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bdc-field">
                    <label htmlFor="bdc-scheme">Government Scheme</label>
                    <select
                      id="bdc-scheme"
                      value={schemeId}
                      onChange={(e) => setSchemeId(e.target.value)}
                    >
                      {SCHEMES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bdc-field">
                    <label htmlFor="bdc-mismatch">Mismatch Type</label>
                    <select
                      id="bdc-mismatch"
                      value={mismatchType}
                      onChange={(e) => setMismatchType(e.target.value)}
                    >
                      {MISMATCH_TYPES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bdc-field">
                    <label htmlFor="bdc-channel">Preferred Submission Channel</label>
                    <select
                      id="bdc-channel"
                      value={channelId}
                      onChange={(e) => setChannelId(e.target.value)}
                    >
                      {CHANNEL_OPTIONS.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bdc-field">
                    <label htmlFor="bdc-condition">Record / Information State</label>
                    <select
                      id="bdc-condition"
                      value={dataCondition}
                      onChange={(e) => setDataCondition(e.target.value)}
                    >
                      {CONDITION_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bdc-field">
                    <label htmlFor="bdc-prior-updates">
                      Prior Aadhaar updates for this field (optional)
                    </label>
                    <input
                      id="bdc-prior-updates"
                      type="text"
                      inputMode="numeric"
                      placeholder="0, 1, 2..."
                      value={priorUpdatesCount}
                      onChange={(e) => setPriorUpdatesCount(e.target.value)}
                      aria-invalid={Boolean(plan.fieldErrors?.priorUpdatesCount)}
                      aria-describedby="bdc-prior-updates-desc"
                    />
                    <span id="bdc-prior-updates-desc" className="bdc-field__hint">
                      Used only to warn about UIDAI lifetime limits (Name: 2, DoB: 1).
                    </span>
                    {plan.fieldErrors?.priorUpdatesCount && (
                      <span className="bdc-field__error" role="alert">
                        {plan.fieldErrors.priorUpdatesCount}
                      </span>
                    )}
                  </div>

                  <div className="bdc-field">
                    <label htmlFor="bdc-submission-date">
                      Complaint / request date (optional, YYYY-MM-DD)
                    </label>
                    <input
                      id="bdc-submission-date"
                      type="text"
                      placeholder="2026-12-01"
                      value={submissionDate}
                      onChange={(e) => setSubmissionDate(e.target.value)}
                      aria-invalid={Boolean(plan.fieldErrors?.submissionDate)}
                      aria-describedby="bdc-submission-date-desc"
                    />
                    <span id="bdc-submission-date-desc" className="bdc-field__hint">
                      Calculates elapsed days only (e.g., 30-day bank Ombudsman window).
                    </span>
                    {plan.fieldErrors?.submissionDate && (
                      <span className="bdc-field__error" role="alert">
                        {plan.fieldErrors.submissionDate}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {!plan.ok && (
                <div className="bdc-banner bdc-banner--alert" role="alert">
                  <strong>Validation Error:</strong> {plan.summary}
                </div>
              )}

              {plan.ok && (
                <>
                  <ProvenanceBox
                    jurisdiction={plan.jurisdiction}
                    lastReviewed={plan.lastReviewed}
                    sources={plan.sources}
                  />

                  <div className="bdc-tablist" role="tablist" aria-label="Correction workflow sections">
                    {TAB_KEYS.map((key, idx) => {
                      const selected = activeTab === key;
                      return (
                        <button
                          key={key}
                          id={`bdc-tab-${key}`}
                          ref={(el) => {
                            tabRefs.current[idx] = el;
                          }}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          aria-controls={`bdc-tabpanel-${key}`}
                          tabIndex={selected ? 0 : -1}
                          className={`bdc-tab${selected ? ' bdc-tab--active' : ''}`}
                          onClick={() => setActiveTab(key)}
                          onKeyDown={(e) => handleTabKeyDown(e, idx)}
                        >
                          {copy.tabs[key]}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    id={`bdc-tabpanel-${activeTab}`}
                    role="tabpanel"
                    aria-labelledby={`bdc-tab-${activeTab}`}
                  >
                    {activeTab === 'route' && <RoutingPanel plan={plan} />}
                    {activeTab === 'checklist' && (
                      <ChecklistPanel
                        checklist={plan.checklist}
                        checkedDocIds={checkedDocIds}
                        onToggleDoc={(id) => toggleId(checkedDocIds, setCheckedDocIds, id)}
                      />
                    )}
                    {activeTab === 'followup' && (
                      <FollowUpPanel
                        followUpSteps={plan.followUpSteps}
                        checkedStepIds={checkedStepIds}
                        onToggleStep={(id) => toggleId(checkedStepIds, setCheckedStepIds, id)}
                      />
                    )}
                    {activeTab === 'safety' && (
                      <SafetyPanel rules={plan.credentialSafetyRules} />
                    )}
                    {activeTab === 'escalation' && (
                      <EscalationPanel escalation={plan.escalation} />
                    )}
                    {activeTab === 'sources' && (
                      <SourcesPanel sources={plan.sources} lastReviewed={plan.lastReviewed} />
                    )}
                    {activeTab === 'glossary' && <GlossaryPanel />}
                  </div>

                  <section className="bdc-panel" aria-labelledby="bdc-save-heading">
                    <h2 id="bdc-save-heading">Optional Local Draft &amp; Redacted Export</h2>
                    <div className="bdc-field">
                      <label htmlFor="bdc-notes">{copy.notesLabel}</label>
                      <textarea
                        id="bdc-notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={copy.notesPlaceholder}
                      />
                      {!privacyCheck.safe && (
                        <div className="bdc-banner bdc-banner--warning" role="alert">
                          <strong>Sensitive data detected ({privacyCheck.categories.join(', ')}).</strong>{' '}
                          It will be automatically redacted before saving or exporting.
                          <div className="bdc-meta-line">
                            Redacted preview: {privacyCheck.redactedPreview}
                          </div>
                        </div>
                      )}
                    </div>

                    <label className="bdc-check" style={{ marginTop: '0.75rem' }}>
                      <input
                        type="checkbox"
                        checked={consentGiven}
                        onChange={(e) => setConsentGiven(e.target.checked)}
                      />
                      <span>{copy.consentLabel}</span>
                    </label>

                    <div className="bdc-actions">
                      <button type="button" className="bdc-btn" onClick={handleSaveDraft}>
                        {copy.saveDraft}
                      </button>
                      <button
                        type="button"
                        className="bdc-btn bdc-btn--secondary"
                        onClick={handleExportTxt}
                      >
                        {copy.exportTxt}
                      </button>
                      <button
                        type="button"
                        className="bdc-btn bdc-btn--secondary"
                        onClick={handleExportJson}
                      >
                        {copy.exportJson}
                      </button>
                      <button
                        type="button"
                        className="bdc-btn bdc-btn--danger"
                        onClick={handleClearDraft}
                      >
                        {copy.clearDraft}
                      </button>
                    </div>

                    {statusMessage && (
                      <div
                        className={`bdc-banner bdc-banner--${statusKind}`}
                        role="status"
                        aria-live="polite"
                        style={{ marginTop: '0.85rem' }}
                      >
                        {statusMessage}
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
