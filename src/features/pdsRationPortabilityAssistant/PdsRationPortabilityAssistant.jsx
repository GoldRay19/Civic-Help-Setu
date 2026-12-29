/**
 * @file PdsRationPortabilityAssistant.jsx
 * @description Main responsive, keyboard-accessible citizen workspace for the
 * Public Distribution System Ration Portability and Entitlement Dispute
 * Assistant (#7274). Independent informational platform — never implies
 * government affiliation, submits applications, guarantees outcomes, or
 * stores unredacted sensitive personal data.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CorrectionReportPanel,
  EntitlementSafeguardPanel,
  EscalationPanel,
  EvidenceAndDraftPanel,
  FollowUpLogPanel,
  GlossaryPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
} from './AssistantPanels.jsx';
import {
  CENTRAL_NFSA_BASELINE,
  GUIDE_META,
  ISSUE_TYPE_META,
  STATE_PROFILES,
} from './catalog.js';
import { resolvePdsRoute } from './engine.js';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearAssistantState,
  loadAssistantState,
  saveAssistantState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'entitlement',
  'checklist',
  'followup',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

export default function PdsRationPortabilityAssistant({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const initialSaved = useMemo(() => loadAssistantState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [homeStateId, setHomeStateId] = useState(initialSaved.homeStateId);
  const [destinationStateId, setDestinationStateId] = useState(initialSaved.destinationStateId);
  const [issueType, setIssueType] = useState(initialSaved.issueType);
  const [cardCategory, setCardCategory] = useState(initialSaved.cardCategory);
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(initialSaved.checkedEvidenceIds);
  const [followUpEntries, setFollowUpEntries] = useState(initialSaved.followUpEntries);
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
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
    saveAssistantState({
      homeStateId,
      destinationStateId,
      issueType,
      cardCategory,
      checkedEvidenceIds,
      followUpEntries,
    });
  }, [
    homeStateId,
    destinationStateId,
    issueType,
    cardCategory,
    checkedEvidenceIds,
    followUpEntries,
  ]);

  const route = useMemo(
    () =>
      resolvePdsRoute({
        homeStateId,
        destinationStateId,
        issueType,
        cardCategory,
        referenceDate: effectiveRefDate,
      }),
    [homeStateId, destinationStateId, issueType, cardCategory, effectiveRefDate]
  );

  const handleToggleEvidence = (id) => {
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddFollowUp = (entry) => {
    setFollowUpEntries((prev) => [entry, ...prev]);
  };

  const handleDeleteFollowUp = (id) => {
    setFollowUpEntries((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Removed local follow-up entry.');
  };

  const handleResetLocal = () => {
    clearAssistantState();
    setHomeStateId('mh');
    setDestinationStateId('mh');
    setIssueType('portability');
    setCardCategory('unknown');
    setCheckedEvidenceIds([]);
    setFollowUpEntries([]);
    setStatusMessage('Cleared all local data saved by this assistant.');
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') targetIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TAB_KEYS.length - 1;
    if (targetIndex === null) return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[targetIndex]);
    tabRefs.current[targetIndex]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setViewState('loading');
    setTimeout(() => setViewState('ready'), 120);
  };

  return (
    <div className="pds-shell">
      <a href="#pds-main-workspace" className="pds-skip-link">
        {copy.skipToMain}
      </a>
      <div className="pds-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'PDS Ration Portability & Dispute Assistant' },
          ]}
        >
          <div className="pds-header-controls">
            <label className="pds-control-inline">
              <span>{copy.langLabel}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="pds-control-inline">
              <span>{copy.refDateLabel}</span>
              <input
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </label>
          </div>
        </StandardPageHeader>

        <div className="pds-banner pds-banner--safeguard" role="note">
          <strong>{copy.safeguardTitle}:</strong> {copy.safeguardBody}
          <p className="pds-meta-line">
            Rule version: <code>{GUIDE_META.ruleVersion}</code> · Last reviewed: <strong>{GUIDE_META.lastReviewedDate}</strong>
          </p>
        </div>

        {lang !== 'en' && (
          <div className="pds-banner" role="note">
            {copy.untranslatedNote}
          </div>
        )}

        {isOffline && (
          <div className="pds-banner pds-banner--offline" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {statusMessage && (
          <div className="pds-banner pds-banner--success" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        <main id="pds-main-workspace">
          {viewState === 'loading' && (
            <LoadingState
              title="Loading PDS reference data"
              message="Preparing bundled statutory guidelines and freshness checks..."
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title="Could not refresh live portal metadata"
              message="Bundled offline references remain available below. Retry to reload the workspace view."
              errorCode="PDS-OFFLINE-FALLBACK"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
              fallbackContent={
                <button
                  type="button"
                  className="pds-btn pds-btn--primary"
                  onClick={() => setViewState('ready')}
                >
                  Continue with bundled offline data
                </button>
              }
            />
          )}

          {viewState === 'ready' && (
            <>
              <div
                className="pds-tablist"
                role="tablist"
                aria-label="PDS assistant workflow sections"
              >
                {TAB_KEYS.map((key, index) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`pds-tab-${key}`}
                      aria-selected={selected}
                      aria-controls={`pds-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`pds-tab${selected ? ' pds-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                id={`pds-panel-${activeTab}`}
                aria-labelledby={`pds-tab-${activeTab}`}
              >
                {activeTab === 'route' && (
                  <section aria-labelledby="pds-route-heading" className="pds-panel">
                    <h2 id="pds-route-heading" className="pds-section-title">
                      {copy.authorityRouteTitle}
                    </h2>

                    <div className="pds-grid">
                      <div className="pds-field">
                        <label htmlFor="pds-issue-select">{copy.issueTypeLabel}</label>
                        <select
                          id="pds-issue-select"
                          value={issueType}
                          onChange={(e) => setIssueType(e.target.value)}
                        >
                          {Object.entries(ISSUE_TYPE_META).map(([key, meta]) => (
                            <option key={key} value={key}>
                              {meta.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="pds-field">
                        <label htmlFor="pds-card-select">{copy.cardCategoryLabel}</label>
                        <select
                          id="pds-card-select"
                          value={cardCategory}
                          onChange={(e) => setCardCategory(e.target.value)}
                        >
                          {Object.entries(CENTRAL_NFSA_BASELINE).map(([key, meta]) => (
                            <option key={key} value={key}>
                              {meta.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="pds-field">
                        <label htmlFor="pds-home-state">{copy.homeStateLabel}</label>
                        <select
                          id="pds-home-state"
                          value={homeStateId}
                          onChange={(e) => setHomeStateId(e.target.value)}
                        >
                          {STATE_PROFILES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="pds-field">
                        <label htmlFor="pds-dest-state">{copy.destStateLabel}</label>
                        <select
                          id="pds-dest-state"
                          value={destinationStateId}
                          onChange={(e) => setDestinationStateId(e.target.value)}
                        >
                          {STATE_PROFILES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="pds-card pds-card--accent">
                      <h3>{route.issueMeta.label}</h3>
                      <p className="pds-card-body">{route.issueMeta.plainSummary}</p>
                      <p className="pds-meta-line">
                        <strong>Active jurisdiction for this step:</strong>{' '}
                        {route.activeJurisdiction.name} — {route.activeJurisdiction.localOfficeLabel}
                      </p>
                      <p className="pds-meta-line">
                        <strong>Offline service counter:</strong>{' '}
                        {route.activeJurisdiction.offlineCentreLabel}
                      </p>
                      <p className="pds-meta-line">
                        <strong>{copy.stateFeeLabel}:</strong> {route.feeNotice}
                      </p>
                      <p className="pds-caveat">
                        <strong>{copy.stateCaveatLabel}:</strong> {route.entitlementCaveat}
                      </p>
                    </div>

                    {route.isInterState && (
                      <div className="pds-banner pds-banner--safeguard" role="note">
                        <strong>{copy.portabilityNoticeTitle}:</strong> {copy.portabilityNoticeBody}
                      </div>
                    )}

                    {route.warnings.length > 0 && (
                      <div className="pds-banner pds-banner--offline" role="note">
                        <strong>Important Safeguards &amp; Jurisdiction Notices</strong>
                        <ul className="pds-list">
                          {route.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {route.biometricFallbackSteps.length > 0 && (
                      <div className="pds-card">
                        <h3>Biometric / e-PoS Failure Fallback Protocol</h3>
                        <ul className="pds-list">
                          {route.biometricFallbackSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="pds-card">
                      <h3>{copy.offlineAlternativesTitle}</h3>
                      <ul className="pds-list">
                        {route.offlineSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>

                    <h3>Linked Official Sources for This Route</h3>
                    <div className="pds-stack">
                      {route.sources.map((src) => (
                        <SourceLinkCard
                          key={src.id}
                          source={src}
                          referenceDate={effectiveRefDate}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {activeTab === 'entitlement' && (
                  <EntitlementSafeguardPanel
                    cardCategory={cardCategory}
                    onCardCategoryChange={setCardCategory}
                    stateId={destinationStateId}
                    referenceDate={effectiveRefDate}
                  />
                )}

                {activeTab === 'checklist' && (
                  <EvidenceAndDraftPanel
                    issueType={issueType}
                    homeStateId={homeStateId}
                    destinationStateId={destinationStateId}
                    cardCategory={cardCategory}
                    checkedEvidenceIds={checkedEvidenceIds}
                    onToggleEvidence={handleToggleEvidence}
                  />
                )}

                {activeTab === 'followup' && (
                  <FollowUpLogPanel
                    entries={followUpEntries}
                    onAddEntry={handleAddFollowUp}
                    onDeleteEntry={handleDeleteFollowUp}
                    defaultIssueType={issueType}
                    defaultHomeStateId={homeStateId}
                    defaultDestStateId={destinationStateId}
                    defaultCardCategory={cardCategory}
                    referenceDate={effectiveRefDate}
                    emptyTitle={copy.noSavedTitle}
                    emptyBody={copy.noSavedBody}
                  />
                )}

                {activeTab === 'escalation' && (
                  <EscalationPanel referenceDate={effectiveRefDate} />
                )}

                {activeTab === 'sources' && (
                  <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
                )}

                {activeTab === 'correction' && (
                  <CorrectionReportPanel defaultStateId={destinationStateId} />
                )}

                {activeTab === 'glossary' && <GlossaryPanel />}
              </div>
            </>
          )}
        </main>

        <footer className="pds-footer">
          <div className="pds-actions">
            <button
              type="button"
              className="pds-btn"
              onClick={() => setViewState('loading')}
            >
              {copy.simulateLoading}
            </button>
            <button
              type="button"
              className="pds-btn"
              onClick={() => setViewState('error')}
            >
              {copy.simulateError}
            </button>
            <button
              type="button"
              className="pds-btn pds-btn--danger"
              onClick={handleResetLocal}
            >
              {copy.resetDemo}
            </button>
          </div>
          <p className="pds-muted">
            {GUIDE_META.reviewCadenceLabel} · Independent civic assistance guide — verify all current orders on official government portals.
          </p>
        </footer>
      </div>
    </div>
  );
}
