/**
 * @file GovernmentHostelSafetyGrievancePortalGuide.jsx
 * @description Main accessible, responsive, offline-ready workspace for
 * Government Hostel Safety and Grievance Escalation Portal Guide (#7304).
 *
 * Independent informational platform only — never implies government
 * affiliation, guarantees outcomes, or collects unnecessary personal data.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { PORTAL_META } from './catalog.js';
import {
  resolveWorkflowPlan,
  getMergedSources,
  computeGovernanceMetrics,
  buildRedactedTextExport,
} from './engine.js';
import {
  savePortalState,
  loadPortalState,
  clearPortalState,
} from './storage.js';
import { redactHostelText, sanitizeStateForPersistence } from './privacy.js';
import {
  RoutingPanel,
  ChecklistPanel,
  ConfidentialEscalationPanel,
  SourcesLedgerPanel,
  CorrectionReportPanel,
} from './CitizenPanels.jsx';
import { AdminPanel } from './AdminPanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'routing', label: '1. Finder & Routing' },
  { id: 'checklist', label: '2. Checklist & Prep' },
  { id: 'confidential', label: '3. Confidential & Status' },
  { id: 'sources', label: '4. Official Sources' },
  { id: 'correction', label: '5. Report Correction' },
  { id: 'admin', label: '6. Admin Console' },
];

const DEFAULT_STATE = {
  institutionVariantId: 'university_public_hostel',
  stateId: 'maharashtra',
  areaType: 'urban',
  topicId: 'admission',
  residentProfile: 'adult_student',
  statusCode: 'not_started',
  confidentialMode: false,
  retaliationRisk: false,
  immediateSafetyThreat: false,
  referenceDate: PORTAL_META.referenceDate,
  daysWaiting: '',
  checkedDocIds: [],
  completedStageIds: [],
  notes: '',
  correctionReports: [],
  adminOverrides: [],
  auditLog: [],
};

function downloadFile(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function GovernmentHostelSafetyGrievancePortalGuide({
  initialViewState = 'ready',
  initialError = '',
  initialOnline = undefined,
}) {
  const [activeTab, setActiveTab] = useState('routing');
  const [viewState, setViewState] = useState(initialViewState);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [consentToSave, setConsentToSave] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [state, setState] = useState(() => {
    const loaded = loadPortalState();
    if (loaded.found && loaded.data) {
      return { ...DEFAULT_STATE, ...loaded.data };
    }
    return DEFAULT_STATE;
  });

  const [isOnline, setIsOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOnline === 'boolean') return undefined;
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [initialOnline]);

  useEffect(() => {
    if (!consentToSave) return;
    const result = savePortalState(state, { consent: true });
    if (result.saved) {
      setStorageNotice(
        result.mode === 'memory'
          ? 'Browser storage unavailable — keeping redacted state in memory only.'
          : 'Redacted progress saved locally in this browser.',
      );
    }
  }, [state, consentToSave]);

  const plan = useMemo(
    () => resolveWorkflowPlan(state, state.adminOverrides),
    [state],
  );

  const mergedSources = useMemo(
    () => getMergedSources(state.adminOverrides, state.referenceDate),
    [state.adminOverrides, state.referenceDate],
  );

  const metrics = useMemo(
    () =>
      computeGovernanceMetrics({
        adminOverrides: state.adminOverrides,
        correctionReports: state.correctionReports,
        referenceDate: state.referenceDate,
      }),
    [state.adminOverrides, state.correctionReports, state.referenceDate],
  );

  const handleChangeField = (key, value) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleDoc = (docId) => {
    setState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      return {
        ...prev,
        checkedDocIds: exists
          ? prev.checkedDocIds.filter((id) => id !== docId)
          : [...prev.checkedDocIds, docId],
      };
    });
  };

  const handleToggleStage = (stageId) => {
    setState((prev) => {
      const exists = prev.completedStageIds.includes(stageId);
      return {
        ...prev,
        completedStageIds: exists
          ? prev.completedStageIds.filter((id) => id !== stageId)
          : [...prev.completedStageIds, stageId],
      };
    });
  };

  const handleSubmitCorrection = (report) => {
    setState((prev) => ({
      ...prev,
      correctionReports: [report, ...prev.correctionReports],
      auditLog: [
        {
          id: `log_${Date.now().toString(36)}`,
          action: 'correction_submitted',
          targetId: report.id,
          actorRole: 'Citizen',
          detail: `${report.issueType}: ${report.jurisdictionScope}`,
          timestamp: report.submittedAt,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const handleTriageReport = (reportId, nextStatus, triageNote) => {
    const nowIso = new Date().toISOString();
    const safeNote = redactHostelText(triageNote);
    setState((prev) => ({
      ...prev,
      correctionReports: prev.correctionReports.map((r) =>
        r.id === reportId
          ? { ...r, status: nextStatus, triageNote: safeNote, triagedAt: nowIso }
          : r,
      ),
      auditLog: [
        {
          id: `log_${Date.now().toString(36)}`,
          action: `report_${nextStatus}`,
          targetId: reportId,
          actorRole: 'Local Admin Sandbox',
          detail: safeNote || `Marked ${nextStatus}`,
          timestamp: nowIso,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const handleSaveOverride = (override) => {
    setState((prev) => ({
      ...prev,
      adminOverrides: [
        override,
        ...prev.adminOverrides.filter(
          (ov) => !(ov.targetType === override.targetType && ov.targetId === override.targetId),
        ),
      ],
      auditLog: [
        {
          id: `log_${Date.now().toString(36)}`,
          action: 'metadata_override_saved',
          targetId: override.targetId,
          actorRole: override.reviewerRole,
          detail: `${override.status} (verified ${override.lastVerifiedAt})`,
          timestamp: override.updatedAt,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const handleToggleConsent = (checked) => {
    setConsentToSave(checked);
    if (!checked) {
      clearPortalState();
      setStorageNotice('Consent withdrawn — locally saved data cleared.');
    }
  };

  const handleReset = () => {
    clearPortalState();
    setConsentToSave(false);
    setState(DEFAULT_STATE);
    setStorageNotice('Workspace reset and local storage cleared.');
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setErrorMsg('');
    setViewState('ready');
  };

  const handleTabKeyDown = (e, index) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      e.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="hsp-root">
      <a href="#hsp-main-content" className="hsp-skip-link">
        Skip to hostel portal guide content
      </a>

      <div className="hsp-container">
        <StandardPageHeader
          eyebrow="Civic-Service Workflow · #7304"
          title="Government Hostel Safety & Grievance Escalation Portal Guide"
          subtitle="Independent guide to hostel admission, allotment, facilities, safety complaints, fee disputes, and confidential escalation across institution variants and jurisdictions."
          badgeText="Independent Informational Aid"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Government Hostel Safety & Grievance Guide' },
          ]}
        />

        <div className="hsp-banner-row" role="status" aria-live="polite">
          <div className="hsp-disclaimer">
            <strong>Disclaimer:</strong> Civic Help Setu is <strong>not</strong> a government portal,
            does not submit applications or complaints, does not guarantee outcomes, and shows{' '}
            <strong>no live seat or complaint status</strong>.
          </div>
          <span className={`hsp-net-pill ${isOnline ? 'is-online' : 'is-offline'}`}>
            {isOnline ? 'Online' : 'Offline Mode (Local Catalog)'}
          </span>
        </div>

        <div className="hsp-controls-bar">
          <label className="hsp-check-label">
            <input
              type="checkbox"
              checked={consentToSave}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            <span>Save redacted progress locally in this browser</span>
          </label>
          <div className="hsp-ref-date">
            <label htmlFor="hsp-ref-date">Snapshot Reference Date</label>
            <input
              id="hsp-ref-date"
              type="text"
              value={state.referenceDate}
              onChange={(e) => handleChangeField('referenceDate', e.target.value)}
              placeholder="2026-12-29"
            />
          </div>
          <button type="button" className="hsp-btn" onClick={handleReset}>
            Reset &amp; Clear Data
          </button>
        </div>

        {storageNotice && (
          <p className="hsp-hint" role="status" aria-live="polite">
            {storageNotice}
          </p>
        )}

        <main id="hsp-main-content">
          <AsyncStateContainer
            status={viewState}
            loadingProps={{
              title: 'Loading hostel workflow guide',
              message: 'Preparing verified official sources and jurisdiction rules...',
            }}
            emptyProps={{
              title: 'No hostel workflow configured',
              message: 'Reset to restore the default catalog.',
              actionLabel: 'Restore Defaults',
              onAction: handleReset,
            }}
            errorProps={{
              title: 'Unable to display hostel guide',
              message: errorMsg || 'An unexpected issue prevented rendering this view.',
              onRetry: handleRetry,
              retryCount,
            }}
          >
            <div role="tablist" aria-label="Hostel guide sections" className="hsp-tablist">
              {TABS.map((tab, idx) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`hsp-tab-${tab.id}`}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`hsp-tabpanel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className={`hsp-tab ${selected ? 'is-active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {tab.label}
                    {tab.id === 'admin' && metrics.pendingReports > 0
                      ? ` (${metrics.pendingReports})`
                      : ''}
                  </button>
                );
              })}
            </div>

            <div
              id={`hsp-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`hsp-tab-${activeTab}`}
              tabIndex={0}
              className="hsp-tabpanel"
            >
              {activeTab === 'routing' && (
                <RoutingPanel
                  plan={plan}
                  formState={state}
                  onChangeField={handleChangeField}
                />
              )}
              {activeTab === 'checklist' && (
                <ChecklistPanel
                  plan={plan}
                  checkedDocIds={state.checkedDocIds}
                  completedStageIds={state.completedStageIds}
                  notes={state.notes}
                  onToggleDoc={handleToggleDoc}
                  onToggleStage={handleToggleStage}
                  onChangeNotes={(val) => handleChangeField('notes', val)}
                  onExportText={() =>
                    downloadFile(
                      buildRedactedTextExport(plan, state),
                      'hostel-grievance-redacted-summary.txt',
                      'text/plain;charset=utf-8',
                    )
                  }
                />
              )}
              {activeTab === 'confidential' && (
                <ConfidentialEscalationPanel
                  plan={plan}
                  statusCode={state.statusCode}
                  onChangeStatus={(val) => handleChangeField('statusCode', val)}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesLedgerPanel
                  sources={mergedSources}
                  metrics={metrics}
                  onDownloadCsv={(csv) =>
                    downloadFile(
                      csv,
                      'hostel-official-sources-ledger.csv',
                      'text/csv;charset=utf-8',
                    )
                  }
                />
              )}
              {activeTab === 'correction' && (
                <CorrectionReportPanel
                  onSubmitReport={handleSubmitCorrection}
                  submittedReports={state.correctionReports}
                />
              )}
              {activeTab === 'admin' && (
                <AdminPanel
                  correctionReports={state.correctionReports}
                  adminOverrides={state.adminOverrides}
                  auditLog={state.auditLog}
                  metrics={metrics}
                  onTriageReport={handleTriageReport}
                  onSaveOverride={handleSaveOverride}
                  onExportBundle={() =>
                    downloadFile(
                      JSON.stringify(
                        {
                          exportedAt: new Date().toISOString(),
                          catalogVersion: PORTAL_META.version,
                          referenceDate: state.referenceDate,
                          data: sanitizeStateForPersistence(state),
                        },
                        null,
                        2,
                      ),
                      'hostel-governance-bundle.json',
                      'application/json;charset=utf-8',
                    )
                  }
                />
              )}
            </div>
          </AsyncStateContainer>
        </main>
      </div>
    </div>
  );
}
