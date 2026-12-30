/**
 * @file DistrictPublicWorksLandAcquisitionWorkspace.jsx
 * @description Main accessible workspace shell for the Public District Public Works
 * Land Acquisition Compensation Record Navigation Workspace (#5619).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { RELATED_ROUTES, createInitialCatalog } from './catalog.js';
import { getReferenceDay, resolveRecordStatus } from './engine.js';
import {
  BOUNDARY_NOTICES,
  DEFAULT_REFERENCE_DATE,
  RECORD_STATUSES,
  WORKSPACE_TABS,
} from './schemas.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import {
  BundleExportPanel,
  CompareAndIngestionPanel,
  EditorialReviewPanel,
  OverviewPanel,
  TimelinePanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

export default function DistrictPublicWorksLandAcquisitionWorkspace({
  initialTab = 'overview',
  initialJurisdiction = 'ALL',
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
}) {
  const initialCatalog = useMemo(() => createInitialCatalog(), []);
  const [documents, setDocuments] = useState(initialCatalog.documents);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [jurisdictionKey, setJurisdictionKey] = useState(initialJurisdiction);
  const [sessionOnly, setSessionOnly] = useState(false);
  const [printView, setPrintView] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const [leftDocId, setLeftDocId] = useState('doc-form-objection-guide-v1');
  const [rightDocId, setRightDocId] = useState('doc-form-objection-guide-v2');

  const [persisted, setPersisted] = useState(() =>
    loadWorkspaceState({
      initialEditorialQueue: initialCatalog.editorialQueue,
      sessionOnly: false,
    }),
  );

  const tabRefs = useRef([]);
  const referenceDate = getReferenceDay(initialReferenceDate);

  useEffect(() => {
    saveWorkspaceState(persisted, { sessionOnly });
  }, [persisted, sessionOnly]);

  const statusCounts = useMemo(() => {
    const counts = {
      [RECORD_STATUSES.VERIFIED]: 0,
      [RECORD_STATUSES.STALE]: 0,
      [RECORD_STATUSES.CONFLICTING]: 0,
      [RECORD_STATUSES.UNAVAILABLE]: 0,
      [RECORD_STATUSES.SUPERSEDED]: 0,
      [RECORD_STATUSES.WITHDRAWN]: 0,
    };
    for (const doc of documents) {
      const resolved = resolveRecordStatus(doc, referenceDate);
      counts[resolved.status] = (counts[resolved.status] || 0) + 1;
    }
    return counts;
  }, [documents, referenceDate]);

  function handleTabKeyDown(e, index) {
    const last = WORKSPACE_TABS.length - 1;
    let next = null;
    if (e.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (e.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;

    if (next !== null) {
      e.preventDefault();
      setActiveTab(WORKSPACE_TABS[next].id);
      tabRefs.current[next]?.focus();
    }
  }

  function handleSaveObservation(entry) {
    setPersisted((prev) => {
      const exists = prev.userChronology.some((o) => o.id === entry.id);
      const userChronology = exists
        ? prev.userChronology.map((o) => (o.id === entry.id ? entry : o))
        : [entry, ...prev.userChronology];
      return { ...prev, userChronology };
    });
  }

  function handleDeleteObservation(id) {
    setPersisted((prev) => ({
      ...prev,
      userChronology: prev.userChronology.filter((o) => o.id !== id),
    }));
  }

  function handleApplyIngestion(report) {
    setDocuments(report.documents);
    if (report.generatedEditorialFlags.length > 0) {
      setPersisted((prev) => {
        const ids = new Set(prev.editorialQueue.map((i) => i.id));
        const additions = report.generatedEditorialFlags.filter((f) => !ids.has(f.id));
        return additions.length
          ? { ...prev, editorialQueue: [...additions, ...prev.editorialQueue] }
          : prev;
      });
    }
  }

  function handleSubmitFlag(item) {
    setPersisted((prev) => ({
      ...prev,
      editorialQueue: [item, ...prev.editorialQueue],
    }));
  }

  function handleRecordDecision(res) {
    setPersisted((prev) => ({
      ...prev,
      editorialQueue: res.queue,
      auditTrail: res.auditTrail,
    }));
  }

  function handlePurgeLocalData() {
    const clean = clearWorkspaceState({
      initialEditorialQueue: initialCatalog.editorialQueue,
      sessionOnly,
    });
    setPersisted(clean);
    setConfirmPurge(false);
    setAnnouncement('Cleared saved local chronology and session editorial history.');
  }

  function handleInspectDocument(docId) {
    setLeftDocId(docId);
    const current = documents.find((d) => d.id === docId);
    if (current?.supersededById) setRightDocId(current.supersededById);
    else if (current?.supersedesId) setRightDocId(current.supersedesId);
    else if (current?.conflictWithId) setRightDocId(current.conflictWithId);
    else setRightDocId(docId);
    setActiveTab('compare');
    setAnnouncement(`Opened comparison and record view for ${docId}.`);
  }

  const showOffline =
    simulateOffline || (typeof navigator !== 'undefined' && navigator.onLine === false);

  return (
    <div className={`dpwla-workspace${printView ? ' dpwla-print-mode' : ''}`}>
      <a href="#dpwla-main" className="dpwla-skip-link">
        Skip to workspace content
      </a>

      <div className="dpwla-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow="Civic Records Navigation"
        badgeText="No Legal Calculation"
        badgeType="warning"
        align="left"
        maxWidth="900px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Land Acquisition Compensation Records' },
        ]}
        title="District Public Works Land Acquisition Compensation Record Navigation Workspace"
        subtitle="Connect public acquisition notices, statutory rules, responsible authorities, published forms, version diffs, and a private chronology without calculating legal compensation or collecting sensitive landholder details."
      />

      <aside className="dpwla-boundary-grid" aria-label="Scope and safety boundaries">
        <div className="dpwla-alert dpwla-alert--info">
          <strong>Independent navigation aid:</strong> {BOUNDARY_NOTICES.nonGovernment}
        </div>
        <div className="dpwla-alert dpwla-alert--warn">
          <strong>No compensation calculation:</strong> {BOUNDARY_NOTICES.noCalculation}
        </div>
      </aside>

      {showOffline && (
        <div className="dpwla-alert dpwla-alert--warn" role="alert">
          <strong>Offline / Low-Bandwidth Notice:</strong> Cached catalog records and local chronology editing remain available. Verify official government portals once connectivity resumes.
        </div>
      )}

      {persisted.lastRecoveredFromCorrupt && (
        <div className="dpwla-alert dpwla-alert--warn" role="alert">
          Saved local browser data appeared corrupted and was safely reset to protect your session.
        </div>
      )}

      <section className="dpwla-metrics" aria-label="Record status summary">
        <div className="dpwla-metric dpwla-metric--ok">
          <span className="dpwla-metric__value">{statusCounts[RECORD_STATUSES.VERIFIED]}</span>
          <span className="dpwla-metric__label">Verified</span>
        </div>
        <div className="dpwla-metric dpwla-metric--warn">
          <span className="dpwla-metric__value">{statusCounts[RECORD_STATUSES.STALE]}</span>
          <span className="dpwla-metric__label">Stale (&gt;90d)</span>
        </div>
        <div className="dpwla-metric dpwla-metric--danger">
          <span className="dpwla-metric__value">{statusCounts[RECORD_STATUSES.CONFLICTING]}</span>
          <span className="dpwla-metric__label">Conflicting</span>
        </div>
        <div className="dpwla-metric dpwla-metric--neutral">
          <span className="dpwla-metric__value">{statusCounts[RECORD_STATUSES.UNAVAILABLE]}</span>
          <span className="dpwla-metric__label">Unavailable</span>
        </div>
        <div className="dpwla-metric dpwla-metric--info">
          <span className="dpwla-metric__value">{statusCounts[RECORD_STATUSES.SUPERSEDED]}</span>
          <span className="dpwla-metric__label">Superseded</span>
        </div>
        <div className="dpwla-metric dpwla-metric--danger">
          <span className="dpwla-metric__value">{statusCounts[RECORD_STATUSES.WITHDRAWN]}</span>
          <span className="dpwla-metric__label">Withdrawn</span>
        </div>
      </section>

      <div className="dpwla-toolbar">
        <div className="dpwla-field dpwla-toolbar__scope">
          <label htmlFor="dpwla-jurisdiction-select">Jurisdiction scope</label>
          <select
            id="dpwla-jurisdiction-select"
            value={jurisdictionKey}
            onChange={(e) => {
              setJurisdictionKey(e.target.value);
              setAnnouncement(`Switched jurisdiction scope to ${e.target.value}.`);
            }}
          >
            <option value="ALL">All indexed scopes (mixed warning shown when relevant)</option>
            {initialCatalog.jurisdictions.map((j) => (
              <option key={j.key} value={j.key}>
                {j.label} ({j.key})
              </option>
            ))}
          </select>
        </div>

        <label className="dpwla-checkbox-inline">
          <input
            type="checkbox"
            checked={sessionOnly}
            onChange={(e) => {
              setSessionOnly(e.target.checked);
              setAnnouncement(
                e.target.checked ? 'Session-only mode enabled.' : 'Local browser storage enabled.',
              );
            }}
          />
          <span>Session-only mode</span>
        </label>

        <button
          type="button"
          className="dpwla-btn-secondary dpwla-btn-xs"
          onClick={() => setPrintView((prev) => !prev)}
        >
          {printView ? 'Exit Print-Friendly View' : 'Print-Friendly View'}
        </button>

        {!confirmPurge ? (
          <button
            type="button"
            className="dpwla-btn-danger dpwla-btn-xs"
            onClick={() => setConfirmPurge(true)}
          >
            Delete Local Data
          </button>
        ) : (
          <div className="dpwla-btn-row" role="alert">
            <span className="dpwla-small">Confirm delete?</span>
            <button type="button" className="dpwla-btn-danger dpwla-btn-xs" onClick={handlePurgeLocalData}>
              Confirm Delete
            </button>
            <button type="button" className="dpwla-btn-secondary dpwla-btn-xs" onClick={() => setConfirmPurge(false)}>
              Cancel
            </button>
          </div>
        )}
      </div>

      <p className="dpwla-small dpwla-muted">
        Reference review date: <strong>{referenceDate}</strong> · Out of scope: {BOUNDARY_NOTICES.outOfScope}
      </p>

      <main id="dpwla-main">
        {simulateLoadError ? (
          <ErrorState
            title="Could not load acquisition navigation records"
            message="The local record index failed to initialize safely."
            errorCode="DPWLA_LOAD_ERROR"
          />
        ) : initialLoadState === 'loading' ? (
          <LoadingState
            title="Loading acquisition record workspace"
            message="Preparing verified statutory links, status metadata, and timeline..."
          />
        ) : documents.length === 0 ? (
          <EmptyState
            title="No acquisition records available"
            message="Restore the bundled public index to continue navigating."
          />
        ) : (
          <>
            <div className="dpwla-tablist" role="tablist" aria-label="Workspace sections">
              {WORKSPACE_TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`dpwla-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`dpwla-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  className={`dpwla-tab${activeTab === tab.id ? ' dpwla-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              id={`dpwla-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`dpwla-tab-${activeTab}`}
              className="dpwla-tabpanel"
            >
              {activeTab === 'overview' && (
                <OverviewPanel
                  stages={initialCatalog.stages}
                  documents={documents}
                  authorities={initialCatalog.authorities}
                  programmes={initialCatalog.programmes}
                  facilities={initialCatalog.facilities}
                  jurisdictionKey={jurisdictionKey}
                  referenceDate={referenceDate}
                  onInspectDocument={handleInspectDocument}
                />
              )}
              {activeTab === 'timeline' && (
                <TimelinePanel
                  documents={documents}
                  authorities={initialCatalog.authorities}
                  stages={initialCatalog.stages}
                  jurisdictionKey={jurisdictionKey}
                  userObservations={persisted.userChronology}
                  onSaveObservation={handleSaveObservation}
                  onDeleteObservation={handleDeleteObservation}
                  referenceDate={referenceDate}
                  announce={setAnnouncement}
                />
              )}
              {activeTab === 'compare' && (
                <CompareAndIngestionPanel
                  documents={documents}
                  authorities={initialCatalog.authorities}
                  jurisdictions={initialCatalog.jurisdictions}
                  jurisdictionKey={jurisdictionKey}
                  referenceDate={referenceDate}
                  leftDocId={leftDocId}
                  rightDocId={rightDocId}
                  onSelectCompare={(left, right) => {
                    setLeftDocId(left);
                    setRightDocId(right);
                  }}
                  onApplyIngestion={handleApplyIngestion}
                  announce={setAnnouncement}
                />
              )}
              {activeTab === 'bundle' && (
                <BundleExportPanel
                  jurisdictionKey={jurisdictionKey}
                  documents={documents}
                  authorities={initialCatalog.authorities}
                  userObservations={persisted.userChronology}
                  editorialQueue={persisted.editorialQueue}
                  leftDocId={leftDocId}
                  rightDocId={rightDocId}
                  referenceDate={referenceDate}
                  announce={setAnnouncement}
                />
              )}
              {activeTab === 'editorial' && (
                <EditorialReviewPanel
                  documents={documents}
                  editorialQueue={persisted.editorialQueue}
                  auditTrail={persisted.auditTrail}
                  onSubmitFlag={handleSubmitFlag}
                  onRecordDecision={handleRecordDecision}
                  announce={setAnnouncement}
                />
              )}
            </div>
          </>
        )}
      </main>

      <footer className="dpwla-footer" aria-label="Related Civic Help Setu tools">
        <h2>Related Civic Help Setu Tools</h2>
        <ul className="dpwla-related-list">
          {RELATED_ROUTES.map((route) => (
            <li key={route.to}>
              <Link className="dpwla-link" to={route.to}>{route.label}</Link>
              <span className="dpwla-small dpwla-muted"> — {route.description}</span>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
