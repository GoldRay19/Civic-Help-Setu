/**
 * @file PublicLandEncroachmentRecordLookup.jsx
 * @description Main responsive, WCAG-accessible guided workflow for Issue #6953:
 * Public Land Encroachment Record Lookup and Lawful Complaint Pathway.
 *
 * Scope: Information and navigation aid only — NOT a government service, legal
 * determination, emergency dispatch system, or guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  ISSUE_TYPES,
  LAND_CATEGORIES,
  STATE_PROFILES,
} from './catalog.js';
import { buildPathwayPlan, getInitialOnlineStatus } from './engine.js';
import { LOCAL_BODY_TYPES } from './schema.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import { getCopy, SUPPORTED_LOCALES } from './translations.js';
import {
  DocumentsAndStagesPanel,
  EscalationAndGlossaryPanel,
  LocalTrackerAndCorrectionPanel,
  SourceMetadataCard,
  SourcesDirectoryPanel,
} from './PathwayPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['pathway', 'sources', 'documents', 'tracker', 'escalation'];

export default function PublicLandEncroachmentRecordLookup({
  initialTab = 'pathway',
  initialLoadState = 'ready',
  asOfDate = DEFAULT_REFERENCE_DATE,
  simulateLoadError = false,
  simulateOffline = false,
}) {
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'pathway',
  );
  const [loadState, setLoadState] = useState(
    simulateLoadError ? 'error' : initialLoadState,
  );
  const [retryCount, setRetryCount] = useState(0);
  const [compactView, setCompactView] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    simulateOffline ? false : getInitialOnlineStatus(),
  );

  const [stateCode, setStateCode] = useState('MH');
  const [districtId, setDistrictId] = useState('mh-pune');
  const [localBodyType, setLocalBodyType] = useState('municipal_corporation');
  const [landCategoryId, setLandCategoryId] = useState('revenue_govt_land');
  const [issueTypeId, setIssueTypeId] = useState('unauthorized_structure');
  const [hasRecordMismatch, setHasRecordMismatch] = useState(false);
  const [urgentSafetyRisk, setUrgentSafetyRisk] = useState(false);
  const [preferAnonymous, setPreferAnonymous] = useState(false);

  const [workspaceData, setWorkspaceData] = useState(() => loadWorkspaceState());
  const tabRefs = useRef([]);

  useEffect(() => {
    if (simulateOffline) {
      setIsOnline(false);
      return undefined;
    }
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return undefined;
    }
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [simulateOffline]);

  const copy = getCopy(locale);

  const activeState =
    STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[0];
  const resolvedDistrictId = activeState.districts.some((d) => d.id === districtId)
    ? districtId
    : activeState.districts[0].id;

  const plan = useMemo(
    () =>
      buildPathwayPlan({
        stateCode: activeState.code,
        districtId: resolvedDistrictId,
        localBodyType,
        landCategoryId,
        issueTypeId,
        hasRecordMismatch,
        urgentSafetyRisk,
        preferAnonymous,
        asOfDate,
      }),
    [
      activeState.code,
      resolvedDistrictId,
      localBodyType,
      landCategoryId,
      issueTypeId,
      hasRecordMismatch,
      urgentSafetyRisk,
      preferAnonymous,
      asOfDate,
    ],
  );

  const handleStateChange = (nextStateCode) => {
    setStateCode(nextStateCode);
    const matched = STATE_PROFILES.find((s) => s.code === nextStateCode);
    if (matched && matched.districts.length > 0) {
      setDistrictId(matched.districts[0].id);
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TAB_KEYS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TAB_KEYS.length - 1;
    }

    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      const nextButton = tabRefs.current[nextIndex];
      if (nextButton && typeof nextButton.focus === 'function') {
        nextButton.focus();
      }
    }
  };

  const handleToggleDoc = (docId) => {
    const current = workspaceData.state.checkedDocs;
    const nextDocs = current.includes(docId)
      ? current.filter((id) => id !== docId)
      : [...current, docId];
    const saved = saveWorkspaceState({
      ...workspaceData.state,
      checkedDocs: nextDocs,
    });
    setWorkspaceData({
      state: saved.state,
      recoveredFromCorruption: false,
      usingMemoryFallback: saved.usingMemoryFallback,
    });
  };

  const handleAddNote = (note) => {
    const saved = saveWorkspaceState({
      ...workspaceData.state,
      notes: [note, ...workspaceData.state.notes],
    });
    setWorkspaceData({
      state: saved.state,
      recoveredFromCorruption: false,
      usingMemoryFallback: saved.usingMemoryFallback,
    });
  };

  const handleDeleteNote = (noteId) => {
    const saved = saveWorkspaceState({
      ...workspaceData.state,
      notes: workspaceData.state.notes.filter((n) => n.id !== noteId),
    });
    setWorkspaceData({
      state: saved.state,
      recoveredFromCorruption: false,
      usingMemoryFallback: saved.usingMemoryFallback,
    });
  };

  const handleLoadSamples = (samples) => {
    const existingIds = new Set(workspaceData.state.notes.map((n) => n.id));
    const additions = samples.filter((s) => !existingIds.has(s.id));
    const saved = saveWorkspaceState({
      ...workspaceData.state,
      notes: [...workspaceData.state.notes, ...additions],
    });
    setWorkspaceData({
      state: saved.state,
      recoveredFromCorruption: false,
      usingMemoryFallback: saved.usingMemoryFallback,
    });
  };

  const handleClearAll = () => {
    const fresh = clearWorkspaceState();
    setWorkspaceData({
      state: fresh,
      recoveredFromCorruption: false,
      usingMemoryFallback: false,
    });
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setLoadState('ready');
  };

  return (
    <main className={`plerl-shell${compactView ? ' plerl-shell--compact' : ''}`}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Public Land Encroachment Pathway' },
        ]}
      >
        <div className="plerl-toolbar">
          <div className="plerl-inline-control">
            <label htmlFor="plerl-language">{copy.languageLabel}</label>
            <select
              id="plerl-language"
              className="plerl-select"
              style={{ width: 'auto' }}
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
          <label className="plerl-checkbox-label">
            <input
              type="checkbox"
              checked={compactView}
              onChange={(e) => setCompactView(e.target.checked)}
            />
            <span>{copy.lowBandwidthLabel}</span>
          </label>
        </div>
      </StandardPageHeader>

      <aside className="plerl-notice plerl-notice--warning" role="note">
        <strong>{copy.nonImpersonationTitle}</strong>
        <span>{copy.nonImpersonationBody}</span>
      </aside>

      <aside className="plerl-notice plerl-notice--danger" role="note">
        <strong>{copy.emergencyPrefix}</strong>
        <span>{copy.emergencyBody}</span>
      </aside>

      {!isOnline && (
        <aside className="plerl-notice plerl-notice--offline" role="status" aria-live="polite">
          <strong>{copy.offlineTitle}</strong>
          <span>{copy.offlineBody}</span>
        </aside>
      )}

      {workspaceData.recoveredFromCorruption && (
        <aside className="plerl-notice plerl-notice--info" role="status" aria-live="polite">
          <span>{copy.corruptRecovered}</span>
        </aside>
      )}

      {loadState === 'loading' && (
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      )}

      {loadState === 'error' && (
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorMessage}
          errorCode="LAND_CATALOG_UNAVAILABLE"
          retryLabel={copy.retryLabel}
          retryCount={retryCount}
          onRetry={handleRetry}
        />
      )}

      {loadState === 'ready' && (
        <>
          <div className="plerl-tablist" role="tablist" aria-label="Public land workflow sections">
            {TAB_KEYS.map((key, index) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`plerl-tab-${key}`}
                type="button"
                role="tab"
                className="plerl-tab"
                aria-selected={activeTab === key}
                aria-controls={`plerl-panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          <div
            id="plerl-panel-pathway"
            role="tabpanel"
            aria-labelledby="plerl-tab-pathway"
            hidden={activeTab !== 'pathway'}
          >
            <section className="plerl-card" aria-labelledby="decision-heading">
              <h2 id="decision-heading">Step 1: Select jurisdiction & issue decision points</h2>
              <div className="plerl-grid">
                <div className="plerl-field">
                  <label htmlFor="plerl-state-select">State / UT jurisdiction</label>
                  <select
                    id="plerl-state-select"
                    className="plerl-select"
                    value={activeState.code}
                    onChange={(e) => handleStateChange(e.target.value)}
                  >
                    {STATE_PROFILES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="plerl-field">
                  <label htmlFor="plerl-district-select">District (sample coverage)</label>
                  <select
                    id="plerl-district-select"
                    className="plerl-select"
                    value={resolvedDistrictId}
                    onChange={(e) => setDistrictId(e.target.value)}
                  >
                    {activeState.districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="plerl-field">
                  <label htmlFor="plerl-local-body-select">Local-body context</label>
                  <select
                    id="plerl-local-body-select"
                    className="plerl-select"
                    value={localBodyType}
                    onChange={(e) => setLocalBodyType(e.target.value)}
                  >
                    {LOCAL_BODY_TYPES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="plerl-field">
                  <label htmlFor="plerl-land-category-select">Public land category</label>
                  <select
                    id="plerl-land-category-select"
                    className="plerl-select"
                    value={landCategoryId}
                    onChange={(e) => setLandCategoryId(e.target.value)}
                  >
                    {LAND_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="plerl-field">
                  <label htmlFor="plerl-issue-type-select">Issue / observation type</label>
                  <select
                    id="plerl-issue-type-select"
                    className="plerl-select"
                    value={issueTypeId}
                    onChange={(e) => setIssueTypeId(e.target.value)}
                  >
                    {ISSUE_TYPES.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="plerl-checkbox-row">
                <label className="plerl-checkbox-label">
                  <input
                    type="checkbox"
                    checked={hasRecordMismatch}
                    onChange={(e) => setHasRecordMismatch(e.target.checked)}
                  />
                  <span>Online record appears missing or conflicting</span>
                </label>
                <label className="plerl-checkbox-label">
                  <input
                    type="checkbox"
                    checked={urgentSafetyRisk}
                    onChange={(e) => setUrgentSafetyRisk(e.target.checked)}
                  />
                  <span>Immediate safety hazard present</span>
                </label>
                <label className="plerl-checkbox-label">
                  <input
                    type="checkbox"
                    checked={preferAnonymous}
                    onChange={(e) => setPreferAnonymous(e.target.checked)}
                  />
                  <span>Prefer low-exposure / anonymous guidance</span>
                </label>
              </div>
            </section>

            {plan.isUrgent && (
              <section className="plerl-notice plerl-notice--danger" role="alert">
                <strong>Urgent Safety Alert</strong>
                <span>{plan.safetyNotice}</span>
              </section>
            )}

            {plan.dataQualityAlerts.length > 0 && (
              <section className="plerl-notice plerl-notice--warning" role="status">
                <strong>
                  Source freshness / data-quality alert for {plan.stateProfile.name}
                </strong>
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                  {plan.dataQualityAlerts.map((alert) => (
                    <li key={alert.sourceId}>
                      <strong>{alert.title}</strong> ({alert.label}): {alert.reason} Fallback:{' '}
                      {alert.fallbackChannel}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="plerl-card" aria-labelledby="routing-result-heading">
              <h2 id="routing-result-heading">
                Recommended Primary Authority: {plan.primaryAuthority}
              </h2>
              <div className="plerl-meta-row">
                <span>
                  <strong>Geography:</strong> {plan.stateProfile.name} / {plan.district.name}
                </span>
                <span>
                  <strong>State rule version:</strong> {plan.stateProfile.ruleVersion}
                </span>
                <span>
                  <strong>Catalog snapshot:</strong> {plan.catalogRuleVersion} ({plan.asOfDate})
                </span>
              </div>
              <p>{plan.primaryReason}</p>
              <p className="plerl-muted">
                <strong>Statutory context:</strong> {plan.stateProfile.statuteSummary}
              </p>
              <p className="plerl-muted">
                <strong>Key record hint:</strong> {plan.landCategory.keyRecordHint}
              </p>
              <p className="plerl-muted">
                <strong>Privacy & safety guidance:</strong> {plan.privacyGuidance}
              </p>

              <h3>Central, State, District & Local-Body Responsibility Chain</h3>
              <ul className="plerl-tier-list">
                {plan.tierChain.map((item) => (
                  <li
                    key={item.tier}
                    className={`plerl-tier-item${item.isPrimary ? ' plerl-tier-item--primary' : ''}`}
                  >
                    <strong>
                      {item.label}
                      {item.isPrimary ? ' (Recommended primary starting point)' : ''}
                    </strong>
                    <div>{item.authority}</div>
                    <div className="plerl-muted">{item.role}</div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="plerl-card" aria-labelledby="point-of-use-sources-heading">
              <h2 id="point-of-use-sources-heading">
                Official Links & Freshness at Point of Use
              </h2>
              <div className="plerl-grid--two">
                {plan.relevantSources.map((source) => (
                  <SourceMetadataCard key={source.id} source={source} />
                ))}
              </div>
            </section>
          </div>

          <div
            id="plerl-panel-sources"
            role="tabpanel"
            aria-labelledby="plerl-tab-sources"
            hidden={activeTab !== 'sources'}
          >
            <SourcesDirectoryPanel asOfDate={asOfDate} />
          </div>

          <div
            id="plerl-panel-documents"
            role="tabpanel"
            aria-labelledby="plerl-tab-documents"
            hidden={activeTab !== 'documents'}
          >
            <DocumentsAndStagesPanel
              plan={plan}
              checkedDocs={workspaceData.state.checkedDocs}
              onToggleDoc={handleToggleDoc}
            />
          </div>

          <div
            id="plerl-panel-tracker"
            role="tabpanel"
            aria-labelledby="plerl-tab-tracker"
            hidden={activeTab !== 'tracker'}
          >
            <LocalTrackerAndCorrectionPanel
              notes={workspaceData.state.notes}
              asOfDate={asOfDate}
              defaultStateCode={activeState.code}
              defaultLandCategoryId={landCategoryId}
              onAddNote={handleAddNote}
              onDeleteNote={handleDeleteNote}
              onLoadSamples={handleLoadSamples}
              onClearAll={handleClearAll}
            />
          </div>

          <div
            id="plerl-panel-escalation"
            role="tabpanel"
            aria-labelledby="plerl-tab-escalation"
            hidden={activeTab !== 'escalation'}
          >
            <EscalationAndGlossaryPanel />
          </div>
        </>
      )}
    </main>
  );
}
