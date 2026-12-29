/**
 * @file PortalOutageOfflineAlternatives.jsx
 * @description Main responsive, keyboard- and screen-reader-accessible workspace for
 * Issue #7308: Government Service Portal Outage and Offline Application Alternatives.
 *
 * Reuses repository components & utilities:
 * - StandardPageHeader, AsyncStatePanel (LoadingState, ErrorState)
 * - useOptionalAuth (SSR-safe auth check), fillTextPrintWindow / PETITION_PRINT_BODY_STYLE
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { useOptionalAuth } from '../../context/AuthContext.jsx';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { MODULE_META } from './catalog.js';
import {
  amendDirectoryEntry,
  buildPrintablePrepSummary,
  canManageDirectory,
  computeDirectoryMetrics,
  createFollowUpRecord,
  createLocalNote,
  exportDirectoryCsv,
  exportDirectoryJson,
  filterDirectoryRecords,
  publishDirectoryEntry,
  routeOfflineAlternatives,
} from './engine.js';
import { PRIVACY_WARNING } from './privacy.js';
import {
  clearWorkspaceState,
  loadDirectoryState,
  loadWorkspaceState,
  saveDirectoryState,
  saveWorkspaceState,
} from './storage.js';
import { getUiMessage } from './translations.js';
import {
  AdminMaintenancePanel,
  ChecklistPanel,
  DirectoryPanel,
  FollowUpPanel,
  GlossaryPanel,
  RouteFinderPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'route', msgKey: 'tabRoute' },
  { id: 'directory', msgKey: 'tabDirectory' },
  { id: 'checklist', msgKey: 'tabChecklist' },
  { id: 'followup', msgKey: 'tabFollowUp' },
  { id: 'admin', msgKey: 'tabAdmin' },
  { id: 'glossary', msgKey: 'tabGlossary' },
];

const INITIAL_FILTERS = {
  query: '',
  jurisdictionLevel: 'all',
  channelType: 'all',
  status: 'all',
  includeSuperseded: false,
};

const INITIAL_ROUTING = {
  serviceCategory: 'certificates_revenue',
  jurisdictionLevel: 'state',
  stateCode: 'TN',
  outageScenario: 'full_portal_down',
  hasUpcomingDeadline: false,
  needsAssistedAccess: false,
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export default function PortalOutageOfflineAlternatives({
  initialRecords = null,
  initialLoading = false,
  initialError = '',
  customStorage = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  actorOverride = undefined,
} = {}) {
  const auth = useOptionalAuth();
  const actor = actorOverride !== undefined ? actorOverride : auth?.user || null;
  const canAdmin = canManageDirectory(actor);

  const [lang, setLang] = useState('en');
  const t = useCallback((key) => getUiMessage(lang, key), [lang]);

  const [activeTab, setActiveTab] = useState('route');
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);

  const [dirInit] = useState(() =>
    Array.isArray(initialRecords)
      ? { records: initialRecords, auditLog: [], recoveredFromCorrupt: false }
      : loadDirectoryState(customStorage)
  );
  const [records, setRecords] = useState(dirInit.records);
  const [auditLog, setAuditLog] = useState(dirInit.auditLog);
  const [recoveredDir] = useState(dirInit.recoveredFromCorrupt);

  const [wsInit] = useState(() => loadWorkspaceState(customStorage));
  const [workspace, setWorkspace] = useState(wsInit.state);

  const [routingInput, setRoutingInput] = useState(INITIAL_ROUTING);
  const [routingResult, setRoutingResult] = useState(() =>
    routeOfflineAlternatives(INITIAL_ROUTING, dirInit.records, referenceDate)
  );
  const [routingErrors, setRoutingErrors] = useState([]);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [noteInput, setNoteInput] = useState('');
  const [noteFeedback, setNoteFeedback] = useState('');
  const [followUpForm, setFollowUpForm] = useState({
    serviceLabel: '',
    stage: 'prepared_offline',
    actionDate: referenceDate,
    nextReviewDate: '',
    summary: '',
    hasAcknowledgementSlip: false,
  });
  const [followUpFeedback, setFollowUpFeedback] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);

  const metrics = useMemo(() => computeDirectoryMetrics(records, referenceDate), [records, referenceDate]);
  const filteredItems = useMemo(
    () => filterDirectoryRecords(records, { ...filters, referenceDate }),
    [records, filters, referenceDate]
  );

  const handleRefresh = useCallback(() => {
    setIsLoading(true);
    setLoadError('');
    try {
      const next = loadDirectoryState(customStorage);
      setRecords(next.records);
      setAuditLog(next.auditLog);
      setAnnouncement(`Refreshed ${next.records.length} records.`);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load offline alternatives directory.');
      setAnnouncement('Failed to refresh directory.');
    } finally {
      setIsLoading(false);
    }
  }, [customStorage]);

  const handleTabKeyDown = (event, idx) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIdx = idx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleSubmitRoute = (event) => {
    event.preventDefault();
    const res = routeOfflineAlternatives(routingInput, records, referenceDate);
    if (!res.ok) {
      setRoutingErrors(res.errors);
      setRoutingResult(null);
      setAnnouncement(`Routing validation failed: ${res.errors.join(' ')}`);
      return;
    }
    setRoutingErrors([]);
    setRoutingResult(res);
    setAnnouncement(res.summaryText);
  };

  const persistWorkspace = (next) => {
    const { state: saved } = saveWorkspaceState(next, customStorage);
    setWorkspace(saved);
  };

  const handleToggleDoc = (docId) => {
    const exists = workspace.checkedDocIds.includes(docId);
    const checkedDocIds = exists
      ? workspace.checkedDocIds.filter((id) => id !== docId)
      : [...workspace.checkedDocIds, docId];
    persistWorkspace({ ...workspace, checkedDocIds });
  };

  const handleAddNote = (event) => {
    event.preventDefault();
    setNoteFeedback('');
    try {
      const { note, redactionCount } = createLocalNote(noteInput, referenceDate);
      persistWorkspace({ ...workspace, notes: [note, ...workspace.notes] });
      setNoteInput('');
      const msg = redactionCount > 0
        ? `Saved locally as user-entered note (${redactionCount} sensitive pattern(s) redacted).`
        : 'Saved locally as user-entered note (NOT official status).';
      setNoteFeedback(msg);
      setAnnouncement(msg);
    } catch (err) {
      setNoteFeedback(err.message);
    }
  };

  const handleAddFollowUp = (event) => {
    event.preventDefault();
    setFollowUpFeedback('');
    try {
      const { entry, redactionCount } = createFollowUpRecord(followUpForm);
      persistWorkspace({ ...workspace, followUps: [entry, ...workspace.followUps] });
      setFollowUpForm({
        serviceLabel: '',
        stage: 'prepared_offline',
        actionDate: referenceDate,
        nextReviewDate: '',
        summary: '',
        hasAcknowledgementSlip: false,
      });
      const msg = redactionCount > 0
        ? `Follow-up saved locally (${redactionCount} sensitive pattern(s) redacted).`
        : 'Follow-up saved locally.';
      setFollowUpFeedback(msg);
      setAnnouncement(msg);
    } catch (err) {
      setFollowUpFeedback(err.message);
    }
  };

  const handleClearWorkspace = () => {
    setWorkspace(clearWorkspaceState(customStorage));
    setNoteFeedback('Local checklist and notes cleared.');
    setAnnouncement('Local checklist cleared.');
  };

  const handlePublishEntry = (input) => {
    const result = publishDirectoryEntry(input, {
      actor,
      records,
      auditLog,
      referenceDate,
    });
    setRecords(result.records);
    setAuditLog(result.auditLog);
    saveDirectoryState({ records: result.records, auditLog: result.auditLog }, customStorage);
    setAnnouncement(`Published directory record ${result.record.id}.`);
    return result;
  };

  const handleAmendEntry = (targetId, updates, reason) => {
    const result = amendDirectoryEntry(targetId, updates, {
      actor,
      records,
      auditLog,
      amendmentReason: reason,
      referenceDate,
    });
    setRecords(result.records);
    setAuditLog(result.auditLog);
    saveDirectoryState({ records: result.records, auditLog: result.auditLog }, customStorage);
    setAnnouncement(`Amended record ${targetId} to version ${result.record.version}.`);
    return result;
  };

  const handlePrint = () => {
    const text = buildPrintablePrepSummary({
      routingResult,
      checkedDocIds: workspace.checkedDocIds,
      notes: workspace.notes,
      followUps: workspace.followUps,
      referenceDate,
    });
    if (typeof window === 'undefined' || typeof window.open !== 'function') {
      setAnnouncement('Printing is unavailable in this environment.');
      return;
    }
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      setAnnouncement('Please allow pop-ups to print the summary.');
      return;
    }
    fillTextPrintWindow(win, 'Civic Help Setu — Offline Alternatives Summary', text, PETITION_PRINT_BODY_STYLE);
    if (typeof win.print === 'function') win.print();
  };

  const handleExportJson = () => {
    triggerDownload(
      `civic-offline-alternatives-${referenceDate}.json`,
      exportDirectoryJson(records, referenceDate),
      'application/json'
    );
    setAnnouncement('Exported sanitized JSON directory snapshot.');
  };

  const handleExportCsv = () => {
    triggerDownload(
      `civic-offline-alternatives-${referenceDate}.csv`,
      exportDirectoryCsv(records, referenceDate),
      'text/csv;charset=utf-8'
    );
    setAnnouncement('Exported sanitized CSV directory snapshot.');
  };

  return (
    <main className="pooa-workspace" aria-label={t('title')}>
      <a href="#pooa-main" className="pooa-skip-link">Skip to main content</a>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>

      <StandardPageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
        badgeText={t('badge')}
        badgeType="warning"
        align="left"
        maxWidth="840px"
      >
        <div className="pooa-lang-switch" role="group" aria-label="Language">
          <button
            type="button"
            className={`pooa-btn ${lang === 'en' ? 'pooa-btn--primary' : 'pooa-btn--secondary'}`}
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
          >
            EN
          </button>
          <button
            type="button"
            className={`pooa-btn ${lang === 'hi' ? 'pooa-btn--primary' : 'pooa-btn--secondary'}`}
            aria-pressed={lang === 'hi'}
            onClick={() => setLang('hi')}
          >
            हिन्दी
          </button>
        </div>
        <button type="button" className="pooa-btn pooa-btn--secondary" onClick={handleRefresh} disabled={isLoading}>
          <RefreshCw size={15} aria-hidden="true" />
          {t('refresh')}
        </button>
        <button type="button" className="pooa-btn pooa-btn--secondary" onClick={handlePrint}>
          <Printer size={15} aria-hidden="true" />
          {t('printSummary')}
        </button>
      </StandardPageHeader>

      <div className="pooa-callout pooa-callout--neutral" role="note" aria-label="Independent platform safeguard">
        <ShieldCheck size={18} aria-hidden="true" />
        <div>
          <strong>{t('noLiveClaimTitle')}.</strong> {MODULE_META.disclaimer}{' '}
          Reference date: <strong>{referenceDate}</strong>. Also see{' '}
          <Link to="/portal-outage-directory">Portal Outage Notice Board</Link> for advisories.
        </div>
      </div>

      <div className="pooa-callout pooa-callout--warning" role="note" aria-label="Privacy safeguard">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>{PRIVACY_WARNING}</span>
      </div>

      {recoveredDir && (
        <div className="pooa-callout pooa-callout--warning" role="status">
          <span>Saved directory data could not be parsed; safely restored default reference entries.</span>
        </div>
      )}

      <div className="pooa-tablist" role="tablist" aria-label="Offline alternatives sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => { tabRefs.current[idx] = el; }}
            id={`pooa-tab-${tab.id}`}
            type="button"
            role="tab"
            className="pooa-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pooa-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t(tab.msgKey)}
          </button>
        ))}
      </div>

      <div id="pooa-main">
        {isLoading ? (
          <LoadingState title="Loading verified directory" message="Checking source verification and expiry dates..." />
        ) : loadError ? (
          <ErrorState title="Unable to load directory" message={loadError} onRetry={handleRefresh} />
        ) : (
          <>
            {activeTab === 'route' && (
              <section id="pooa-panel-route" role="tabpanel" aria-labelledby="pooa-tab-route">
                <RouteFinderPanel
                  routingInput={routingInput}
                  onChangeInput={setRoutingInput}
                  onSubmitRoute={handleSubmitRoute}
                  routingResult={routingResult}
                  routingErrors={routingErrors}
                />
              </section>
            )}

            {activeTab === 'directory' && (
              <section id="pooa-panel-directory" role="tabpanel" aria-labelledby="pooa-tab-directory">
                <DirectoryPanel
                  items={filteredItems}
                  metrics={metrics}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onResetFilters={() => {
                    setFilters(INITIAL_FILTERS);
                    setAnnouncement('Directory filters cleared.');
                  }}
                  onExportJson={handleExportJson}
                  onExportCsv={handleExportCsv}
                />
              </section>
            )}

            {activeTab === 'checklist' && (
              <section id="pooa-panel-checklist" role="tabpanel" aria-labelledby="pooa-tab-checklist">
                <ChecklistPanel
                  checkedDocIds={workspace.checkedDocIds}
                  notes={workspace.notes}
                  noteInput={noteInput}
                  noteFeedback={noteFeedback}
                  onToggleDoc={handleToggleDoc}
                  onChangeNoteInput={setNoteInput}
                  onAddNote={handleAddNote}
                  onClearWorkspace={handleClearWorkspace}
                />
              </section>
            )}

            {activeTab === 'followup' && (
              <section id="pooa-panel-followup" role="tabpanel" aria-labelledby="pooa-tab-followup">
                <FollowUpPanel
                  followUps={workspace.followUps}
                  followUpForm={followUpForm}
                  followUpFeedback={followUpFeedback}
                  onChangeFollowUpForm={setFollowUpForm}
                  onAddFollowUp={handleAddFollowUp}
                />
              </section>
            )}

            {activeTab === 'admin' && (
              <section id="pooa-panel-admin" role="tabpanel" aria-labelledby="pooa-tab-admin">
                <AdminMaintenancePanel
                  canAdmin={canAdmin}
                  records={records}
                  auditLog={auditLog}
                  referenceDate={referenceDate}
                  onPublishEntry={handlePublishEntry}
                  onAmendEntry={handleAmendEntry}
                />
              </section>
            )}

            {activeTab === 'glossary' && (
              <section id="pooa-panel-glossary" role="tabpanel" aria-labelledby="pooa-tab-glossary">
                <GlossaryPanel />
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
