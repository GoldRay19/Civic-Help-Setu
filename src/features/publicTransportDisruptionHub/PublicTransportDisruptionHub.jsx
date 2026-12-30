/**
 * @file PublicTransportDisruptionHub.jsx
 * @description Main accessible, responsive workspace for the Public Transport
 * Disruption and Passenger Rights Information Hub (#7484).
 *
 * Civic Help Setu never makes official determinations, certifies service
 * status, or submits government applications.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DEMO_OFFICIAL_ADVISORIES,
  SEED_PASSENGER_REPORTS,
} from './catalog.js';
import {
  applyConflictReviewTransition,
  detectConflicts,
  resolveAuthorityRoute,
} from './engine.js';
import {
  ConflictsAndAuditPanel,
  LogReportAndExportPanel,
  RecordsComparisonPanel,
  RoutingAndRightsPanel,
  SourcesAndChecklistPanel,
} from './HubPanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import { clearHubState, loadHubState, saveHubState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import EmergencyTransportNoticesPanel from './EmergencyTransportNoticesPanel.jsx';
import { CURATED_EMERGENCY_NOTICES } from './emergencyNoticeEngine.js';
import './workspace.css';

const TAB_KEYS = ['pathway', 'emergency', 'records', 'conflicts', 'log', 'sources'];

export default function PublicTransportDisruptionHub({
  initialTab = 'pathway',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  emergencyNotices = CURATED_EMERGENCY_NOTICES,
} = {}) {
  const safeRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'pathway',
  );
  const [language, setLanguage] = useState(
    SUPPORTED_LANGUAGES.includes(initialLanguage) ? initialLanguage : 'en',
  );
  const [loadState, setLoadState] = useState(
    simulateLoadError ? 'error' : initialLoadState,
  );
  const [hubState, setHubState] = useState(() => loadHubState());
  const [statusMessage, setStatusMessage] = useState('');
  const tabRefs = useRef([]);

  const copy = getCopy(language);

  useEffect(() => {
    if (loadState === 'ready') {
      saveHubState(hubState);
    }
  }, [hubState, loadState]);

  const allPassengerReports = useMemo(
    () => [...hubState.passengerReports, ...SEED_PASSENGER_REPORTS],
    [hubState.passengerReports],
  );

  const route = useMemo(
    () =>
      resolveAuthorityRoute({
        jurisdictionId: hubState.jurisdictionId,
        mode: hubState.mode,
        disruptionType: hubState.disruptionType,
        hasAccessibilityImpact: hubState.hasAccessibilityImpact,
        priorGrievanceFiled: hubState.priorGrievanceFiled,
        referenceDate: safeRefDate,
      }),
    [
      hubState.jurisdictionId,
      hubState.mode,
      hubState.disruptionType,
      hubState.hasAccessibilityImpact,
      hubState.priorGrievanceFiled,
      safeRefDate,
    ],
  );

  const conflicts = useMemo(
    () => detectConflicts(DEMO_OFFICIAL_ADVISORIES, allPassengerReports, safeRefDate),
    [allPassengerReports, safeRefDate],
  );

  const handleStatePatch = (patch) => {
    setHubState((prev) => ({ ...prev, ...patch }));
  };

  const handleAddReport = (report) => {
    setHubState((prev) => ({
      ...prev,
      passengerReports: [report, ...prev.passengerReports].slice(0, 50),
    }));
  };

  const handleToggleChecklist = (id) => {
    setHubState((prev) => {
      const exists = prev.checkedChecklistIds.includes(id);
      return {
        ...prev,
        checkedChecklistIds: exists
          ? prev.checkedChecklistIds.filter((item) => item !== id)
          : [...prev.checkedChecklistIds, id],
      };
    });
  };

  const handleConflictTransition = ({ conflictId, currentStatus, nextStatus, note }) => {
    const res = applyConflictReviewTransition({
      conflictId,
      currentStatus,
      nextStatus,
      note,
      conflictReviews: hubState.conflictReviews,
      auditLog: hubState.auditLog,
    });
    if (res.ok) {
      setHubState((prev) => ({
        ...prev,
        conflictReviews: res.conflictReviews,
        auditLog: res.auditLog,
      }));
    }
    return res;
  };

  const handleClearData = () => {
    const fresh = clearHubState();
    setHubState(fresh);
    setStatusMessage(copy.clearConfirmMsg);
  };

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

  return (
    <div className="ptd-shell">
      <a className="ptd-skip-link" href="#ptd-main-workspace">
        {copy.skipToMain}
      </a>

      <div className="ptd-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: copy.title },
          ]}
          badgeText="Informational only · Never submits filings"
          badgeType="warning"
        >
          <div className="ptd-header-actions ptd-no-print">
            <button
              type="button"
              className="ptd-btn ptd-btn--secondary"
              onClick={() => setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'))}
              aria-label={`${copy.languageLabel}: toggle English / Hindi`}
            >
              {language === 'en' ? 'हिन्दी' : 'English'}
            </button>
            <button
              type="button"
              className="ptd-btn ptd-btn--secondary"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              {copy.printSummary}
            </button>
            <button
              type="button"
              className="ptd-btn ptd-btn--danger"
              onClick={handleClearData}
            >
              {copy.clearData}
            </button>
          </div>
        </StandardPageHeader>

        <div className="ptd-banner ptd-banner--warning" role="note">
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
        </div>

        {simulateOffline && (
          <div className="ptd-banner ptd-banner--offline" role="status">
            {copy.offlineBanner}
          </div>
        )}

        {statusMessage && (
          <div className="ptd-banner ptd-banner--success" role="status">
            {statusMessage}
          </div>
        )}

        <main id="ptd-main-workspace" tabIndex={-1}>
          {loadState === 'loading' && (
            <LoadingState
              title="Loading transport disruption hub"
              message="Preparing official references and local browser records..."
            />
          )}

          {loadState === 'error' && (
            <ErrorState
              title="Could not load hub workspace"
              message="A recoverable error occurred while loading local records. Retry to continue with cached guidance."
              onRetry={() => setLoadState('ready')}
              retryLabel="Retry Loading Hub"
            />
          )}

          {loadState === 'ready' && (
            <>
              <div
                className="ptd-tablist ptd-no-print"
                role="tablist"
                aria-label="Public transport disruption hub sections"
              >
                {TAB_KEYS.map((key, idx) => {
                  const isSelected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`ptd-tab-${key}`}
                      type="button"
                      role="tab"
                      className="ptd-tab"
                      aria-selected={isSelected}
                      aria-controls={`ptd-panel-${key}`}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`ptd-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`ptd-tab-${activeTab}`}
              >
                {activeTab === 'pathway' && (
                  <RoutingAndRightsPanel
                    state={hubState}
                    onChange={handleStatePatch}
                    route={route}
                    referenceDate={safeRefDate}
                    leavesNotice={copy.leavesNotice}
                  />
                )}
                {activeTab === 'emergency' && (
                  <EmergencyTransportNoticesPanel
                    notices={emergencyNotices}
                    now={new Date().toISOString()}
                    leavesNotice={copy.leavesNotice}
                  />
                )}
                {activeTab === 'records' && (
                  <RecordsComparisonPanel
                    advisories={DEMO_OFFICIAL_ADVISORIES}
                    passengerReports={allPassengerReports}
                    referenceDate={safeRefDate}
                  />
                )}
                {activeTab === 'conflicts' && (
                  <ConflictsAndAuditPanel
                    conflicts={conflicts}
                    conflictReviews={hubState.conflictReviews}
                    auditLog={hubState.auditLog}
                    onTransition={handleConflictTransition}
                  />
                )}
                {activeTab === 'log' && (
                  <LogReportAndExportPanel
                    state={hubState}
                    advisories={DEMO_OFFICIAL_ADVISORIES}
                    allPassengerReports={allPassengerReports}
                    referenceDate={safeRefDate}
                    onAddReport={handleAddReport}
                  />
                )}
                {activeTab === 'sources' && (
                  <SourcesAndChecklistPanel
                    referenceDate={safeRefDate}
                    checkedChecklistIds={hubState.checkedChecklistIds}
                    onToggleChecklist={handleToggleChecklist}
                    leavesNotice={copy.leavesNotice}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
