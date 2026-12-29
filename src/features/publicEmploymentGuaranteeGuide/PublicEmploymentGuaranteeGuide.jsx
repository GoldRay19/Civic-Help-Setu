/**
 * @file PublicEmploymentGuaranteeGuide.jsx
 * @description Main accessible, responsive, jurisdiction-aware workspace for
 * Public Employment Guarantee Job Card and Wage Delay Resolution (#7299).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEMO_SCENARIOS,
  NON_OFFICIAL_DISCLAIMER,
  PRIVACY_NOTICE,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildVerificationChecklist,
  calculateWageDelayEstimate,
  calculateWorkDemandWindow,
  getUiStateDescriptor,
  resolveEmploymentRoute,
} from './engine.js';
import {
  AdminMaintenancePanel,
  ChecklistPanel,
  EscalationPanel,
  PathwayPanel,
  SourcesPanel,
} from './GuidePanels.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  HOUSEHOLD_CATEGORIES,
  ISSUE_REASONS,
  LOCAL_BODY_TYPES,
  UI_STATES,
  WORKFLOW_TRACKS,
} from './schema.js';
import {
  clearLocalState,
  DEFAULT_LOCAL_STATE,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import { getCopy, LANGUAGE_METADATA } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['pathway', 'checklist', 'sources', 'escalation', 'maintenance'];

function formatReasonLabel(reasonId) {
  return reasonId.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function PublicEmploymentGuaranteeGuide({
  initialTab = 'pathway',
  initialUiState = 'ready',
  storageAdapter = undefined,
  referenceDate = DEFAULT_REFERENCE_DATE,
  simulateOffline = false,
}) {
  const [loaded] = useState(() => loadLocalState(storageAdapter));
  const [state, setState] = useState(loaded.state);
  const [storageWarning, setStorageWarning] = useState(loaded.warning);
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'pathway'
  );
  const [uiState, setUiState] = useState(
    UI_STATES.includes(initialUiState) ? initialUiState : 'ready'
  );
  const [announcement, setAnnouncement] = useState('');
  const [browserOffline, setBrowserOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false
  );
  const tabRefs = useRef([]);

  const isOffline = simulateOffline || browserOffline;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const persistState = useCallback(
    (updater) => {
      setState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const result = saveLocalState(next, storageAdapter);
        if (result.warning) setStorageWarning(result.warning);
        return next;
      });
    },
    [storageAdapter]
  );

  const copy = useMemo(() => getCopy(state.language), [state.language]);
  const langMeta = LANGUAGE_METADATA[state.language] || LANGUAGE_METADATA.en;

  const selection = useMemo(
    () => ({
      stateId: state.stateId,
      localBodyType: state.localBodyType,
      track: state.track,
      householdCategory: state.householdCategory,
      issueReason: state.issueReason,
    }),
    [state.stateId, state.localBodyType, state.track, state.householdCategory, state.issueReason]
  );

  const route = useMemo(
    () => resolveEmploymentRoute(selection, referenceDate),
    [selection, referenceDate]
  );

  const evidenceChecklist = useMemo(
    () => buildEvidenceChecklist(state.track, state.householdCategory, state.checkedDocIds),
    [state.track, state.householdCategory, state.checkedDocIds]
  );

  const verifyChecklist = useMemo(
    () => buildVerificationChecklist(state.track, state.checkedVerifyIds),
    [state.track, state.checkedVerifyIds]
  );

  const workDemandEval = useMemo(
    () => calculateWorkDemandWindow({ applicationDate: state.applicationDate }, referenceDate),
    [state.applicationDate, referenceDate]
  );

  const wageDelayEval = useMemo(
    () =>
      calculateWageDelayEstimate(
        {
          mrClosureDate: state.mrClosureDate,
          paymentDate: state.paymentDate,
          unpaidAmount: state.unpaidAmount,
        },
        referenceDate
      ),
    [state.mrClosureDate, state.paymentDate, state.unpaidAmount, referenceDate]
  );

  const uiDescriptor = useMemo(() => getUiStateDescriptor(uiState), [uiState]);

  const handleFieldChange = useCallback(
    (field, value) => {
      persistState((prev) => ({ ...prev, [field]: value }));
    },
    [persistState]
  );

  const handleToggleId = useCallback(
    (field, id) => {
      persistState((prev) => {
        const set = new Set(prev[field] || []);
        if (set.has(id)) set.delete(id);
        else set.add(id);
        return { ...prev, [field]: [...set] };
      });
    },
    [persistState]
  );

  const handleUpdateAdminReview = useCallback(
    (sourceId, entry) => {
      persistState((prev) => ({
        ...prev,
        adminReviewMap: {
          ...(prev.adminReviewMap || {}),
          [sourceId]: entry,
        },
      }));
    },
    [persistState]
  );

  const handleApplyDemo = useCallback(
    (demoId) => {
      const demo = DEMO_SCENARIOS.find((d) => d.id === demoId);
      if (!demo) return;
      persistState((prev) => ({
        ...prev,
        stateId: demo.stateId,
        localBodyType: demo.localBodyType,
        track: demo.track,
        householdCategory: demo.householdCategory,
        issueReason: demo.issueReason,
        applicationDate: demo.applicationDate,
        mrClosureDate: demo.mrClosureDate,
        paymentDate: demo.paymentDate,
        unpaidAmount: demo.unpaidAmount,
      }));
      setUiState('ready');
      setAnnouncement(`Loaded fictional demo scenario: ${demo.label}`);
    },
    [persistState]
  );

  const handleClearLocal = useCallback(() => {
    const result = clearLocalState(storageAdapter);
    setState({ ...DEFAULT_LOCAL_STATE, adminReviewMap: {} });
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
      const btn = tabRefs.current[nextIndex];
      if (btn && typeof btn.focus === 'function') btn.focus();
    }
  };

  return (
    <div className="peg-root">
      <a href="#peg-main" className="peg-skip-link">
        {copy.skipLink}
      </a>

      <div className="peg-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="peg-header">
        <div className="peg-header__top">
          <div className="peg-badges-row">
            <span className="peg-chip peg-chip--issue">Issue #7299</span>
            <span className="peg-chip">{copy.citizenDisclaimerBadge}</span>
            <span className="peg-chip">{copy.noLiveStatusBadge}</span>
            <span className="peg-chip">{copy.localOnlyBadge}</span>
            {isOffline && (
              <span className="peg-chip peg-chip--offline" role="status">
                Offline
              </span>
            )}
          </div>

          <div className="peg-header__controls">
            <label htmlFor="peg-lang" className="peg-sr-only">
              {copy.languageLabel}
            </label>
            <select
              id="peg-lang"
              value={state.language}
              onChange={(e) => handleFieldChange('language', e.target.value)}
            >
              {Object.values(LANGUAGE_METADATA).map((meta) => (
                <option key={meta.code} value={meta.code}>
                  {meta.label}
                </option>
              ))}
            </select>

            <label htmlFor="peg-ui-state" className="peg-sr-only">
              {copy.viewModeLabel}
            </label>
            <select
              id="peg-ui-state"
              value={uiState}
              onChange={(e) => setUiState(e.target.value)}
              aria-label={copy.viewModeLabel}
            >
              <option value="ready">View: Ready</option>
              <option value="loading">Preview: Loading</option>
              <option value="empty">Preview: Empty</option>
              <option value="error">Preview: Error</option>
            </select>

            <button type="button" className="peg-btn" onClick={handlePrint}>
              {copy.printSummary}
            </button>
            <button type="button" className="peg-btn peg-btn--danger" onClick={handleClearLocal}>
              {copy.clearLocal}
            </button>
          </div>
        </div>

        <h1>{copy.title}</h1>
        <p className="peg-subtitle">{copy.subtitle}</p>
        <p className="peg-related-nav">
          Related tools:{' '}
          <Link to="/mgnrega-evidence">Wage Delay Evidence Workspace</Link> ·{' '}
          <Link to="/learn/social-audit-finding-follow-up-corrective-action-register">
            Social Audit Follow-Up Register (#6952)
          </Link>
        </p>

        {isOffline && (
          <div className="peg-callout peg-callout--warning" role="status">
            {copy.offlineBanner}
          </div>
        )}
        {langMeta.notice && (
          <div className="peg-callout peg-callout--info" role="note">
            {langMeta.notice}
          </div>
        )}
        {storageWarning && (
          <div className="peg-callout peg-callout--warning" role="status">
            {storageWarning}
          </div>
        )}
        <div className="peg-disclaimer" role="note">
          <strong>Independent Platform Safeguard:</strong> {NON_OFFICIAL_DISCLAIMER}
          <br />
          <strong>Privacy:</strong> {PRIVACY_NOTICE}
        </div>
      </header>

      <main id="peg-main">
        <section className="peg-card peg-selector-card" aria-labelledby="peg-selector-heading">
          <div className="peg-card__header">
            <h2 id="peg-selector-heading">{copy.formHeading}</h2>
            <div className="peg-demo-select">
              <label htmlFor="peg-demo" className="peg-sr-only">
                {copy.demoLabel}
              </label>
              <select
                id="peg-demo"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handleApplyDemo(e.target.value);
                  e.target.value = '';
                }}
              >
                <option value="">{copy.demoLabel}…</option>
                {DEMO_SCENARIOS.map((demo) => (
                  <option key={demo.id} value={demo.id}>
                    {demo.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="peg-selector-grid">
            <div className="peg-field">
              <label htmlFor="peg-state">{copy.stateLabel}</label>
              <select
                id="peg-state"
                value={state.stateId}
                onChange={(e) => handleFieldChange('stateId', e.target.value)}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="peg-field">
              <label htmlFor="peg-local-body">{copy.localBodyLabel}</label>
              <select
                id="peg-local-body"
                value={state.localBodyType}
                onChange={(e) => handleFieldChange('localBodyType', e.target.value)}
              >
                {LOCAL_BODY_TYPES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="peg-field">
              <label htmlFor="peg-track">{copy.trackLabel}</label>
              <select
                id="peg-track"
                value={state.track}
                onChange={(e) => handleFieldChange('track', e.target.value)}
              >
                {WORKFLOW_TRACKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="peg-field">
              <label htmlFor="peg-household">{copy.householdLabel}</label>
              <select
                id="peg-household"
                value={state.householdCategory}
                onChange={(e) => handleFieldChange('householdCategory', e.target.value)}
              >
                {HOUSEHOLD_CATEGORIES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="peg-field">
              <label htmlFor="peg-reason">{copy.reasonLabel}</label>
              <select
                id="peg-reason"
                value={state.issueReason}
                onChange={(e) => handleFieldChange('issueReason', e.target.value)}
              >
                {ISSUE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {formatReasonLabel(r)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {uiState !== 'ready' ? (
          <section
            className={`peg-card peg-state-box peg-state-box--${uiState}`}
            role={uiState === 'error' ? 'alert' : 'status'}
            aria-busy={uiState === 'loading'}
          >
            <h2>{uiDescriptor.heading}</h2>
            <p>{uiDescriptor.body}</p>
            <button
              type="button"
              className="peg-btn peg-btn--primary"
              onClick={() => {
                setUiState('ready');
                setAnnouncement('Reloaded guide view.');
              }}
            >
              {uiState === 'error' ? 'Retry loading guide' : 'Return to guide'}
            </button>
          </section>
        ) : (
          <>
            <div role="tablist" aria-label="Guide sections" className="peg-tablist">
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={`peg-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`peg-tabpanel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`peg-tab ${selected ? 'peg-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`peg-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`peg-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'pathway' && (
                <PathwayPanel
                  route={route}
                  state={state}
                  onFieldChange={handleFieldChange}
                  workDemandEval={workDemandEval}
                  wageDelayEval={wageDelayEval}
                />
              )}
              {activeTab === 'checklist' && (
                <ChecklistPanel
                  route={route}
                  state={state}
                  evidenceChecklist={evidenceChecklist}
                  verifyChecklist={verifyChecklist}
                  workDemandResult={workDemandEval.result}
                  wageDelayResult={wageDelayEval.result}
                  onToggleDoc={(id) => handleToggleId('checkedDocIds', id)}
                  onToggleVerify={(id) => handleToggleId('checkedVerifyIds', id)}
                  onFieldChange={handleFieldChange}
                  onAnnounce={setAnnouncement}
                />
              )}
              {activeTab === 'sources' && <SourcesPanel referenceDate={referenceDate} />}
              {activeTab === 'escalation' && <EscalationPanel route={route} />}
              {activeTab === 'maintenance' && (
                <AdminMaintenancePanel
                  adminReviewMap={state.adminReviewMap}
                  onUpdateAdminReview={handleUpdateAdminReview}
                  onAnnounce={setAnnouncement}
                  referenceDate={referenceDate}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
