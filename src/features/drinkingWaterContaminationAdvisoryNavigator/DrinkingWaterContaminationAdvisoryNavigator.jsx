/**
 * @file DrinkingWaterContaminationAdvisoryNavigator.jsx
 * @description Responsive, plain-language, keyboard-accessible civic navigator
 * for official drinking-water contamination advisories, public laboratories,
 * water-supply authority contacts, complaint procedures, source freshness,
 * conflicting/missing-locality/withdrawn notice handling, and privacy-safe
 * discrepancy reporting (#8094).
 */

import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GUIDE_META,
  ILLUSTRATIVE_ADVISORIES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  evaluateAdvisoryStatus,
  evaluateSourceFreshness,
} from './engine.js';
import {
  AdvisoriesPanel,
  AuthoritativeUpdatesAndGlossaryPanel,
  AuthoritiesAndComplaintsPanel,
  SourcesAndReportPanel,
  TestingLabsPanel,
} from './AdvisoryPanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'advisories', label: 'Advisories & Revisions' },
  { id: 'labs', label: 'Testing Labs' },
  { id: 'authorities', label: 'Authorities & Complaints' },
  { id: 'updates', label: 'Verify Updates & Glossary' },
  { id: 'sources', label: 'Sources & Report Issue' },
]);

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export default function DrinkingWaterContaminationAdvisoryNavigator({
  initialTab = 'advisories',
  initialViewState = 'ready',
  simulateOffline = false,
  referenceDateOverride = DEFAULT_REFERENCE_DATE,
  sourcesOverride = OFFICIAL_SOURCES,
  advisoriesOverride = ILLUSTRATIVE_ADVISORIES,
}) {
  const safeInitialTab = TABS.some((tab) => tab.id === initialTab) ? initialTab : 'advisories';
  const effectiveRefDate = isValidIsoDate(referenceDateOverride)
    ? referenceDateOverride
    : DEFAULT_REFERENCE_DATE;

  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [staleBannerDismissed, setStaleBannerDismissed] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [sessionResetKey, setSessionResetKey] = useState(0);

  const tabRefs = useRef([]);
  const browserOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true,
  );
  const isOffline = simulateOffline || !browserOnline;

  const sourceHealthSummary = useMemo(() => {
    let staleCount = 0;
    let unavailableCount = 0;
    for (const src of sourcesOverride) {
      const freshness = evaluateSourceFreshness(src, effectiveRefDate);
      if (freshness.status === 'stale') staleCount += 1;
      if (freshness.status === 'unavailable' || freshness.status === 'invalid_date') {
        unavailableCount += 1;
      }
    }
    return { staleCount, unavailableCount };
  }, [sourcesOverride, effectiveRefDate]);

  const advisoryHealthSummary = useMemo(() => {
    let conflictingCount = 0;
    let withdrawnCount = 0;
    let missingLocalityCount = 0;
    let staleCount = 0;
    let unavailableCount = 0;
    for (const adv of advisoriesOverride) {
      const ev = evaluateAdvisoryStatus(adv, advisoriesOverride, effectiveRefDate);
      if (ev.isConflicting) conflictingCount += 1;
      if (ev.isWithdrawn) withdrawnCount += 1;
      if (ev.isMissingLocality) missingLocalityCount += 1;
      if (ev.isStale) staleCount += 1;
      if (ev.isSourceUnavailable) unavailableCount += 1;
    }
    return {
      conflictingCount,
      withdrawnCount,
      missingLocalityCount,
      staleCount,
      unavailableCount,
    };
  }, [advisoriesOverride, effectiveRefDate]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
      setLiveAnnouncement(`Switched to ${targetTab.label}.`);
    }
  };

  const handleRetry = () => {
    setRetryCount((count) => {
      const next = count + 1;
      if (next >= 3) {
        setLiveAnnouncement('Retry limit reached. Use the official national portals listed below.');
      } else {
        setViewState('ready');
        setLiveAnnouncement('Reloaded verified reference data.');
      }
      return next;
    });
  };

  const handleResetSession = () => {
    setActiveTab('advisories');
    setViewState('ready');
    setRetryCount(0);
    setStaleBannerDismissed(false);
    setSessionResetKey((k) => k + 1);
    setLiveAnnouncement('Session reset. No personal data was saved.');
  };

  const totalStale = sourceHealthSummary.staleCount + advisoryHealthSummary.staleCount;
  const totalUnavailable =
    sourceHealthSummary.unavailableCount + advisoryHealthSummary.unavailableCount;

  return (
    <div className="dwca-page">
      <a href="#dwca-main-panel" className="dwca-skip-link">
        Skip to navigator content
      </a>

      <StandardPageHeader
        eyebrow="Civic Water Safety Reference"
        badgeText="Independent Informational Guide"
        badgeType="warning"
        align="left"
        maxWidth="76ch"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: GUIDE_META.shortTitle },
        ]}
        title={GUIDE_META.title}
        subtitle="Locate official drinking-water advisories, public testing laboratories, authority contacts, and complaint procedures — with transparent revision status, source freshness checks, and zero unsupported health or water-treatment instructions."
      >
        <span className="dwca-pill">Reference date: {effectiveRefDate}</span>
        <span className="dwca-pill">Data version: {GUIDE_META.ruleVersion}</span>
        <span className="dwca-pill">Session-only · Zero tracking</span>
        <button
          type="button"
          className="dwca-btn dwca-btn--secondary"
          onClick={handleResetSession}
        >
          Reset session
        </button>
      </StandardPageHeader>

      <div className="dwca-live-region" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <section className="dwca-callout dwca-callout--neutral" aria-label="Scope and safety boundary">
        <strong>Independent guide &amp; no treatment directives:</strong> {GUIDE_META.disclaimer}
      </section>

      {isOffline && (
        <div className="dwca-callout dwca-callout--offline" role="status" aria-live="polite">
          <strong>You appear offline:</strong> You can still read this lightweight static reference
          and draft a redacted issue note in session memory. External official links require an
          internet connection.
        </div>
      )}

      {!staleBannerDismissed && totalStale > 0 && (
        <section
          className="dwca-callout dwca-callout--warning dwca-banner-dismiss"
          role="status"
          aria-labelledby="dwca-stale-banner-title"
        >
          <div>
            <h2 id="dwca-stale-banner-title">Some records need re-verification (&gt;180 days)</h2>
            <p>
              {sourceHealthSummary.staleCount} official source(s) and{' '}
              {advisoryHealthSummary.staleCount} illustrative advisory scenario(s) are older than
              180 days relative to {effectiveRefDate}. Confirm current notices, contacts, and lab
              details directly with the issuing authority before relying on them.
            </p>
          </div>
          <button
            type="button"
            className="dwca-btn dwca-btn--secondary"
            onClick={() => setStaleBannerDismissed(true)}
            aria-label="Dismiss stale-data warning for this session"
          >
            Dismiss
          </button>
        </section>
      )}

      {totalUnavailable > 0 && (
        <section
          className="dwca-callout dwca-callout--danger"
          role="status"
          aria-labelledby="dwca-unavail-banner-title"
        >
          <h2 id="dwca-unavail-banner-title">Unavailable source links detected</h2>
          <p>
            {sourceHealthSummary.unavailableCount} source entry(ies) and{' '}
            {advisoryHealthSummary.unavailableCount} advisory scenario(s) lack a verified live
            HTTPS feed. Their clickable links are withheld so broken mirrors are never presented as
            authoritative. Never treat an unavailable source as confirmation that water is safe.
          </p>
        </section>
      )}

      <section className="dwca-summary-strip" aria-label="Advisory and source health summary">
        <div className="dwca-stat">
          <span className="dwca-stat__value">{sourcesOverride.length}</span>
          <span className="dwca-stat__label">Catalogued sources</span>
        </div>
        <div className="dwca-stat">
          <span className="dwca-stat__value">{advisoryHealthSummary.conflictingCount}</span>
          <span className="dwca-stat__label">Conflicting notices</span>
        </div>
        <div className="dwca-stat">
          <span className="dwca-stat__value">{advisoryHealthSummary.withdrawnCount}</span>
          <span className="dwca-stat__label">Withdrawn (visible)</span>
        </div>
        <div className="dwca-stat">
          <span className="dwca-stat__value">{advisoryHealthSummary.missingLocalityCount}</span>
          <span className="dwca-stat__label">Missing locality</span>
        </div>
        <div className="dwca-stat">
          <span className="dwca-stat__value">{totalStale}</span>
          <span className="dwca-stat__label">Stale (&gt;180d)</span>
        </div>
      </section>

      {viewState === 'loading' ? (
        <div id="dwca-main-panel">
          <LoadingState
            title="Loading water advisory reference"
            message="Checking source freshness, revision history, and conflict status..."
          />
        </div>
      ) : viewState === 'error' ? (
        <div id="dwca-main-panel">
          <ErrorState
            title="Unable to load advisory navigator data"
            errorCode="SOURCE_LOAD_ERROR"
            message="Reference data could not be loaded right now. Use the official national portals below or retry."
            onRetry={handleRetry}
            retryCount={retryCount}
            maxRetries={3}
            fallbackContent={
              <ul className="dwca-source-bullets">
                <li>
                  <a
                    href="https://www.india.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dwca-ext-link"
                  >
                    https://www.india.gov.in/ — National Portal of India
                  </a>
                </li>
                <li>
                  <a
                    href="https://ejalshakti.gov.in/WQMIS/Main/report"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dwca-ext-link"
                  >
                    https://ejalshakti.gov.in/WQMIS/Main/report — JJM-WQMIS
                  </a>
                </li>
                <li>
                  <a
                    href="https://pgportal.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dwca-ext-link"
                  >
                    https://pgportal.gov.in/ — CPGRAMS
                  </a>
                </li>
              </ul>
            }
          />
        </div>
      ) : (
        <div key={sessionResetKey}>
          <div className="dwca-tablist" role="tablist" aria-label="Water advisory navigator sections">
            {TABS.map((tab, index) => {
              const isSelected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`dwca-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`dwca-tabpanel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`dwca-tab${isSelected ? ' dwca-tab--active' : ''}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setLiveAnnouncement(`Opened ${tab.label}.`);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id="dwca-main-panel"
            tabIndex={-1}
            className="dwca-panel-region"
          >
            <div
              id={`dwca-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`dwca-tab-${activeTab}`}
            >
              {activeTab === 'advisories' && (
                <AdvisoriesPanel
                  advisories={advisoriesOverride}
                  referenceDate={effectiveRefDate}
                  onAnnounce={setLiveAnnouncement}
                />
              )}
              {activeTab === 'labs' && (
                <TestingLabsPanel
                  sources={sourcesOverride}
                  referenceDate={effectiveRefDate}
                />
              )}
              {activeTab === 'authorities' && (
                <AuthoritiesAndComplaintsPanel
                  sources={sourcesOverride}
                  referenceDate={effectiveRefDate}
                />
              )}
              {activeTab === 'updates' && <AuthoritativeUpdatesAndGlossaryPanel />}
              {activeTab === 'sources' && (
                <SourcesAndReportPanel
                  sources={sourcesOverride}
                  advisories={advisoriesOverride}
                  referenceDate={effectiveRefDate}
                  onAnnounce={setLiveAnnouncement}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
