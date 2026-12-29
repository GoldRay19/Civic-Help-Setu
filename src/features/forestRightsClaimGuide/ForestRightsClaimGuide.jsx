/**
 * @file ForestRightsClaimGuide.jsx
 * @description Main accessible, jurisdiction-aware Forest Rights Claim Status and
 * Gram Sabha Documentation Guide workspace for Issue #7319.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NON_OFFICIAL_DISCLAIMER,
  PRIVACY_NOTICE,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildRecordChecklist,
  calculateAppealWindow,
  getUiStateDescriptor,
  resolveClaimRoute,
} from './engine.js';
import {
  AppealsPanel,
  DraftsAndCorrectionsPanel,
  OverviewPanel,
  RecordsChecklistPanel,
  SourcesRegistryPanel,
  StateDifferencesPanel,
} from './GuidePanels.jsx';
import {
  CLAIM_STAGES,
  CLAIM_TYPES,
  CLAIMANT_CATEGORIES,
  REJECTION_REASONS,
  UI_STATES,
} from './schema.js';
import {
  clearLocalState,
  DEFAULT_LOCAL_STATE,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import { getCopy, LANGUAGE_METADATA } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['overview', 'records', 'appeals', 'states', 'sources', 'drafts'];

function formatStageLabel(stageId) {
  return stageId
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatReasonLabel(reasonId) {
  return reasonId
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function ForestRightsClaimGuide({
  initialUiState = 'ready',
  storageAdapter = undefined,
}) {
  const [loaded] = useState(() => loadLocalState(storageAdapter));
  const [state, setState] = useState(loaded.state);
  const [storageWarning, setStorageWarning] = useState(loaded.warning);
  const [activeTab, setActiveTab] = useState('overview');
  const [uiState, setUiState] = useState(UI_STATES.includes(initialUiState) ? initialUiState : 'ready');
  const [announcement, setAnnouncement] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true
  );
  const tabRefs = useRef([]);

  useEffect(() => {
    const result = saveLocalState(state, storageAdapter);
    if (result.warning) setStorageWarning(result.warning);
  }, [state, storageAdapter]);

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

  const copy = useMemo(() => getCopy(state.language), [state.language]);
  const langMeta = LANGUAGE_METADATA[state.language] || LANGUAGE_METADATA.en;

  const selection = useMemo(
    () => ({
      stateId: state.stateId,
      claimType: state.claimType,
      claimantCategory: state.claimantCategory,
      stage: state.stage,
      rejectionReason: state.rejectionReason,
    }),
    [state.stateId, state.claimType, state.claimantCategory, state.stage, state.rejectionReason]
  );

  const route = useMemo(() => resolveClaimRoute(selection), [selection]);
  const recordChecklist = useMemo(
    () => buildRecordChecklist(state.claimType, state.checkedRecordIds),
    [state.claimType, state.checkedRecordIds]
  );
  const evidenceChecklist = useMemo(
    () => buildEvidenceChecklist(state.claimType, state.claimantCategory, state.checkedEvidenceIds),
    [state.claimType, state.claimantCategory, state.checkedEvidenceIds]
  );
  const appealWindow = useMemo(
    () => (state.receiptDate ? calculateAppealWindow({ stage: state.stage, receiptDate: state.receiptDate }) : null),
    [state.stage, state.receiptDate]
  );

  const uiStateDescriptor = useMemo(() => getUiStateDescriptor(uiState), [uiState]);

  const updateField = useCallback((field, value) => {
    setState((prev) => ({ ...prev, [field]: value }));
  }, []);

  const toggleId = useCallback((field, id) => {
    setState((prev) => {
      const set = new Set(prev[field] || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...prev, [field]: [...set] };
    });
  }, []);

  const handleApplyScenario = useCallback((demo) => {
    setState((prev) => ({
      ...prev,
      stateId: demo.stateId,
      claimType: demo.claimType,
      claimantCategory: demo.claimantCategory,
      stage: demo.stage,
      rejectionReason: demo.rejectionReason,
    }));
    setAnnouncement(`Loaded fictional demo scenario: ${demo.label}`);
  }, []);

  const handleClearLocal = useCallback(() => {
    const result = clearLocalState(storageAdapter);
    setState({ ...DEFAULT_LOCAL_STATE });
    setStorageWarning(result.warning);
    setUiState('ready');
    setAnnouncement(copy.localCleared);
  }, [storageAdapter, copy.localCleared]);

  const handlePrint = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }, []);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="frag-root">
      <a href="#frag-main-content" className="frag-skip-link">
        {copy.skipLink}
      </a>

      <header className="frag-header">
        <div className="frag-header__top">
          <div className="frag-badges-row">
            <span className="frag-chip frag-chip--offline">{copy.offlineBadge}</span>
            <span className="frag-chip frag-chip--issue">Issue #7319</span>
          </div>
          <div className="frag-header__controls">
            <label htmlFor="frag-lang-select" className="frag-sr-only">
              Guide language
            </label>
            <select
              id="frag-lang-select"
              value={state.language}
              onChange={(e) => updateField('language', e.target.value)}
            >
              {Object.values(LANGUAGE_METADATA).map((meta) => (
                <option key={meta.code} value={meta.code}>
                  {meta.label}
                </option>
              ))}
            </select>
            <button type="button" className="frag-btn" onClick={handlePrint}>
              {copy.printGuide}
            </button>
            <button type="button" className="frag-btn" onClick={handleClearLocal}>
              {copy.clearLocal}
            </button>
          </div>
        </div>

        <h1>{copy.title}</h1>
        <p className="frag-subtitle">{copy.subtitle}</p>

        {!langMeta.verifiedByLegalReviewer && (
          <div className="frag-callout frag-callout--warn" role="note">
            <strong>Translation review status:</strong> {langMeta.statusNote}
          </div>
        )}

        <div className="frag-callout frag-callout--disclaimer" role="note">
          <strong>Important:</strong> {NON_OFFICIAL_DISCLAIMER}
        </div>
        <div className="frag-callout frag-callout--privacy" role="note">
          {PRIVACY_NOTICE}
        </div>

        {!isOnline && (
          <div className="frag-callout frag-callout--warn" role="status" aria-live="polite">
            {copy.networkOffline}
          </div>
        )}

        {storageWarning && (
          <div className="frag-callout frag-callout--warn" role="status">
            {storageWarning}
          </div>
        )}

        <nav aria-label="Related Forest Rights tools" className="frag-related-nav">
          <span>Related Civic Help Setu guides:</span>{' '}
          <Link to="/learn/forest-rights-claim-status-navigator">Claim Status Navigator</Link> ·{' '}
          <Link to="/learn/forest-rights-hearing-workspace">Hearing Workspace</Link>
        </nav>
      </header>

      <main id="frag-main-content" className="frag-main">
        <div className="frag-live" role="status" aria-live="polite">
          {announcement}
        </div>

        <section className="frag-controls-card" aria-labelledby="frag-route-selector-h">
          <h2 id="frag-route-selector-h" className="frag-section-title">
            Configure Your Jurisdiction &amp; Claim Pathway
          </h2>
          <div className="frag-controls-grid">
            <div>
              <label htmlFor="frag-state-select">{copy.form.stateLabel}</label>
              <select
                id="frag-state-select"
                value={state.stateId}
                onChange={(e) => updateField('stateId', e.target.value)}
              >
                {STATE_PROFILES.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="frag-type-select">{copy.form.claimTypeLabel}</label>
              <select
                id="frag-type-select"
                value={state.claimType}
                onChange={(e) => updateField('claimType', e.target.value)}
              >
                {CLAIM_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label} ({type.form})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="frag-claimant-select">{copy.form.claimantLabel}</label>
              <select
                id="frag-claimant-select"
                value={state.claimantCategory}
                onChange={(e) => updateField('claimantCategory', e.target.value)}
              >
                {CLAIMANT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="frag-stage-select">{copy.form.stageLabel}</label>
              <select
                id="frag-stage-select"
                value={state.stage}
                onChange={(e) => updateField('stage', e.target.value)}
              >
                {CLAIM_STAGES.map((stageId) => (
                  <option key={stageId} value={stageId}>
                    {formatStageLabel(stageId)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="frag-reason-select">{copy.form.rejectionLabel}</label>
              <select
                id="frag-reason-select"
                value={state.rejectionReason}
                onChange={(e) => updateField('rejectionReason', e.target.value)}
              >
                {REJECTION_REASONS.map((reasonId) => (
                  <option key={reasonId} value={reasonId}>
                    {formatReasonLabel(reasonId)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="frag-ui-state-select">{copy.statePreviewLabel}</label>
              <select
                id="frag-ui-state-select"
                value={uiState}
                onChange={(e) => setUiState(e.target.value)}
              >
                <option value="ready">Ready (Normal view)</option>
                <option value="loading">Loading state</option>
                <option value="empty">Empty state</option>
                <option value="error">Error state</option>
              </select>
            </div>
          </div>
        </section>

        {uiState !== 'ready' && uiStateDescriptor ? (
          <section
            className={`frag-state-box frag-state-box--${uiState}`}
            role={uiState === 'error' ? 'alert' : 'status'}
            aria-busy={uiState === 'loading'}
          >
            <h2>{uiStateDescriptor.title}</h2>
            <p>{uiStateDescriptor.body}</p>
            <div className="frag-btn-row">
              <button
                type="button"
                className="frag-btn frag-btn--primary"
                onClick={() => setUiState('ready')}
              >
                {copy.retryAction}
              </button>
              {uiState === 'error' && (
                <button type="button" className="frag-btn" onClick={handleClearLocal}>
                  {copy.clearLocal}
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            <div className="frag-tablist" role="tablist" aria-label="Forest Rights Guide Sections">
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`frag-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`frag-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`frag-tab ${selected ? 'frag-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`frag-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`frag-tab-${activeTab}`}
              className="frag-panel"
            >
              {activeTab === 'overview' && (
                <OverviewPanel
                  route={route}
                  selection={selection}
                  onApplyScenario={handleApplyScenario}
                  onGoToTab={setActiveTab}
                  recordChecklist={recordChecklist}
                  evidenceChecklist={evidenceChecklist}
                />
              )}
              {activeTab === 'records' && (
                <RecordsChecklistPanel
                  route={route}
                  recordChecklist={recordChecklist}
                  evidenceChecklist={evidenceChecklist}
                  onToggleRecord={(id) => toggleId('checkedRecordIds', id)}
                  onToggleEvidence={(id) => toggleId('checkedEvidenceIds', id)}
                  onNotify={setAnnouncement}
                />
              )}
              {activeTab === 'appeals' && (
                <AppealsPanel
                  route={route}
                  selection={selection}
                  receiptDate={state.receiptDate}
                  onReceiptDateChange={(val) => updateField('receiptDate', val)}
                  onStageChange={(val) => updateField('stage', val)}
                  appealWindow={appealWindow}
                />
              )}
              {activeTab === 'states' && (
                <StateDifferencesPanel
                  selectedStateId={state.stateId}
                  onSelectState={(id) => {
                    updateField('stateId', id);
                    setActiveTab('overview');
                    setAnnouncement(`Switched jurisdiction route to ${id.replace(/_/g, ' ')}.`);
                  }}
                />
              )}
              {activeTab === 'sources' && <SourcesRegistryPanel />}
              {activeTab === 'drafts' && (
                <DraftsAndCorrectionsPanel
                  selection={selection}
                  route={route}
                  recordChecklist={recordChecklist}
                  evidenceChecklist={evidenceChecklist}
                  appealWindow={appealWindow}
                  maskedRefInput={state.maskedRefInput}
                  onMaskedRefChange={(val) => updateField('maskedRefInput', val)}
                  personalNotes={state.personalNotes}
                  onPersonalNotesChange={(val) => updateField('personalNotes', val)}
                  onNotify={setAnnouncement}
                  copy={copy}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
