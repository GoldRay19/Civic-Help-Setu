import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  ISSUE_TYPES,
  SCHEMES,
  STATE_PROFILES,
} from './catalog.js';
import {
  analyzeReferenceTracking,
  computeSourceHealth,
  evaluateDeadlines,
  getEvidenceChecklist,
  resolveAppealPathway,
} from './engine.js';
import {
  EvidencePanel,
  ExportPanel,
  GlossaryPanel,
  PathwayPanel,
  SourcesPanel,
  TrackerPanel,
} from './OrganiserPanels.jsx';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { getCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['pathway', 'evidence', 'tracker', 'export', 'sources', 'glossary'];

function detectLowBandwidth() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.onLine === false) return true;
  const conn = navigator.connection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  return ['slow-2g', '2g', '3g'].includes(String(conn.effectiveType || '').toLowerCase());
}

export default function EmergencyCompensationAppealOrganiser({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoadState = 'ready',
  initialErrorMessage = '',
  onRetryLoad = null,
}) {
  const [savedInitial] = useState(() => loadDraft());
  const [loadState, setLoadState] = useState(initialLoadState);
  const [errorMessage, setErrorMessage] = useState(initialErrorMessage);
  const [retryCount, setRetryCount] = useState(0);

  const [language, setLanguage] = useState('en');
  const [lowBandwidth, setLowBandwidth] = useState(() => detectLowBandwidth());
  const [consent, setConsent] = useState(() => Boolean(savedInitial?.consent));

  const [schemeId, setSchemeId] = useState(() => savedInitial?.schemeId || 'sdrf_ndrf_relief');
  const [stateId, setStateId] = useState(() => savedInitial?.stateId || 'all_india');
  const [issueId, setIssueId] = useState(() => savedInitial?.issueId || 'delayed');
  const [missingReference, setMissingReference] = useState(() =>
    Boolean(savedInitial?.missingReference),
  );
  const [checkedIds, setCheckedIds] = useState(() => savedInitial?.checkedIds || []);
  const [references, setReferences] = useState(() => savedInitial?.references || []);
  const [deadlineInputs, setDeadlineInputs] = useState(
    () =>
      savedInitial?.deadlineInputs || {
        applicationDate: '',
        decisionDate: '',
        appealFiledDate: '',
        statedWindowDays: '',
      },
  );
  const [activeTab, setActiveTab] = useState('pathway');
  const [storageStatus, setStorageStatus] = useState('');
  const tabRefs = useRef([]);

  const copy = getCopy(language);

  useEffect(() => {
    if (!consent) {
      return;
    }
    saveDraft(
      {
        schemeId,
        stateId,
        issueId,
        missingReference,
        checkedIds,
        references,
        deadlineInputs,
      },
      { consent: true },
    );
  }, [consent, schemeId, stateId, issueId, missingReference, checkedIds, references, deadlineInputs]);

  const health = useMemo(() => computeSourceHealth(referenceDate), [referenceDate]);
  const pathway = useMemo(
    () => resolveAppealPathway({ schemeId, stateId, issueId, referenceDate }),
    [schemeId, stateId, issueId, referenceDate],
  );
  const checklist = useMemo(
    () => getEvidenceChecklist({ schemeId, issueId, missingReference }),
    [schemeId, issueId, missingReference],
  );
  const deadlines = useMemo(
    () =>
      evaluateDeadlines({
        schemeId,
        stateId,
        issueId,
        ...deadlineInputs,
        referenceDate,
      }),
    [schemeId, stateId, issueId, deadlineInputs, referenceDate],
  );
  const tracking = useMemo(
    () => analyzeReferenceTracking(references, { missingReference }),
    [references, missingReference],
  );

  const exportParams = useMemo(
    () => ({
      schemeId,
      stateId,
      issueId,
      checkedIds,
      missingReference,
      references,
      deadlineInputs,
      referenceDate,
    }),
    [schemeId, stateId, issueId, checkedIds, missingReference, references, deadlineInputs, referenceDate],
  );

  const handleConsentChange = (nextConsent) => {
    setConsent(nextConsent);
    if (!nextConsent) {
      clearDraft();
      setStorageStatus('Local saving turned off and any saved draft cleared.');
      return;
    }
    const result = saveDraft(
      {
        schemeId,
        stateId,
        issueId,
        missingReference,
        checkedIds,
        references,
        deadlineInputs,
      },
      { consent: true },
    );
    setStorageStatus(
      result.storageMode === 'localStorage'
        ? 'Redacted draft saved locally on this device.'
        : 'Browser storage unavailable; keeping redacted draft in memory only.',
    );
  };

  const handleClearSaved = () => {
    clearDraft();
    setConsent(false);
    setCheckedIds([]);
    setReferences([]);
    setMissingReference(false);
    setDeadlineInputs({
      applicationDate: '',
      decisionDate: '',
      appealFiledDate: '',
      statedWindowDays: '',
    });
    setStorageStatus('Cleared session inputs and removed any saved local draft.');
  };

  const handleToggleEvidence = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDeadlineChange = (field, value) => {
    setDeadlineInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddReference = (entry) => {
    setReferences((prev) => [...prev, entry]);
  };

  const handleRemoveReference = (id) => {
    setReferences((prev) => prev.filter((item) => item.id !== id));
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    if (typeof onRetryLoad === 'function') {
      onRetryLoad();
    }
    setErrorMessage('');
    setLoadState('ready');
  };

  return (
    <main
      className={`ecao-page${lowBandwidth ? ' ecao-page--compact' : ''}`}
      data-low-bandwidth={lowBandwidth ? 'true' : 'false'}
    >
      <div className="container ecao-container">
        <StandardPageHeader
          align="left"
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency compensation appeal organiser' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <button
            type="button"
            className={`ecao-chip${lowBandwidth ? ' ecao-chip--active' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {copy.lowBandwidthLabel}: {lowBandwidth ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="ecao-chip"
            onClick={() => setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.languageToggle}
          </button>
        </StandardPageHeader>

        <section className="ecao-banner ecao-banner--legal" aria-label="Scope and non-adjudication notice">
          <p><strong>{copy.disclaimer}</strong></p>
          <p className="ecao-muted">{copy.privacyNote}</p>
        </section>

        {loadState === 'loading' && (
          <LoadingState
            compact={lowBandwidth}
            title="Loading appeal reference catalog"
            message="Preparing official disaster-relief pathways and verification dates..."
          />
        )}

        {loadState === 'error' && (
          <ErrorState
            compact={lowBandwidth}
            title="Unable to load appeal catalog"
            message={errorMessage || 'Reference data failed to load. Retry or consult official portals directly.'}
            retryCount={retryCount}
            retryLabel={copy.actions.retry}
            onRetry={handleRetry}
            fallbackContent={(
              <p className="ecao-muted ecao-top-gap">
                Official fallback directory:{' '}
                <a
                  className="ecao-source-link"
                  href="https://www.india.gov.in/official-website-states-and-union-territories"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  india.gov.in/official-website-states-and-union-territories
                </a>
              </p>
            )}
          />
        )}

        {loadState === 'empty' && (
          <EmptyState
            compact={lowBandwidth}
            title="No scheme pathways available"
            message="No guidance entries are loaded for this view."
            actionLabel={copy.actions.retry}
            onAction={handleRetry}
          />
        )}

        {loadState === 'ready' && (
          <>
            <section className="ecao-health-strip" aria-label="Source verification summary">
              <span><strong>{health.total}</strong> official sources</span>
              <span className="ecao-badge ecao-badge--verified">[VERIFIED] {health.verified}</span>
              <span className="ecao-badge ecao-badge--stale">[STALE] {health.stale}</span>
              <span className="ecao-badge ecao-badge--conflicting">[CONFLICT] {health.conflicting}</span>
              <span className="ecao-badge ecao-badge--unavailable">[UNAVAILABLE] {health.unavailable}</span>
              <span className="ecao-badge ecao-badge--incomplete">[INCOMPLETE] {health.incomplete}</span>
              <span className="ecao-muted">As of {referenceDate}</span>
            </section>

            <section className="ecao-card ecao-selector-card" aria-label="Case scope controls">
              <div className="ecao-form-grid">
                <label className="ecao-field">
                  <span>{copy.schemeLabel}</span>
                  <select value={schemeId} onChange={(e) => setSchemeId(e.target.value)}>
                    {SCHEMES.map((scheme) => (
                      <option key={scheme.id} value={scheme.id}>
                        {scheme.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ecao-field">
                  <span>{copy.stateLabel}</span>
                  <select value={stateId} onChange={(e) => setStateId(e.target.value)}>
                    {STATE_PROFILES.map((state) => (
                      <option key={state.id} value={state.id}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ecao-field">
                  <span>{copy.issueLabel}</span>
                  <select value={issueId} onChange={(e) => setIssueId(e.target.value)}>
                    {ISSUE_TYPES.map((issue) => (
                      <option key={issue.id} value={issue.id}>
                        {issue.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="ecao-controls-row">
                <label className="ecao-inline-check">
                  <input
                    type="checkbox"
                    checked={missingReference}
                    onChange={(e) => setMissingReference(e.target.checked)}
                  />
                  <span>{copy.missingRefLabel}</span>
                </label>

                <label className="ecao-inline-check">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => handleConsentChange(e.target.checked)}
                  />
                  <span>{copy.consentLabel}</span>
                </label>

                <button type="button" className="ecao-btn ecao-btn--ghost" onClick={handleClearSaved}>
                  {copy.clearDataLabel}
                </button>
              </div>

              {storageStatus && (
                <p className="ecao-status-line" role="status" aria-live="polite">
                  {storageStatus}
                </p>
              )}
            </section>

            <div className="ecao-tablist" role="tablist" aria-label="Appeal organiser sections">
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(node) => {
                      tabRefs.current[idx] = node;
                    }}
                    id={`ecao-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`ecao-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`ecao-tab${selected ? ' ecao-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`ecao-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`ecao-tab-${activeTab}`}
              className="ecao-tabpanel"
            >
              {activeTab === 'pathway' && <PathwayPanel pathway={pathway} />}
              {activeTab === 'evidence' && (
                <EvidencePanel
                  checklist={checklist}
                  checkedIds={checkedIds}
                  onToggleItem={handleToggleEvidence}
                  missingReference={missingReference}
                />
              )}
              {activeTab === 'tracker' && (
                <TrackerPanel
                  pathway={pathway}
                  deadlines={deadlines}
                  deadlineInputs={deadlineInputs}
                  onDeadlineChange={handleDeadlineChange}
                  tracking={tracking}
                  onAddReference={handleAddReference}
                  onRemoveReference={handleRemoveReference}
                  missingReference={missingReference}
                  onToggleMissingReference={setMissingReference}
                />
              )}
              {activeTab === 'export' && (
                <ExportPanel exportParams={exportParams} copy={copy} />
              )}
              {activeTab === 'sources' && (
                <SourcesPanel referenceDate={referenceDate} copy={copy} />
              )}
              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
