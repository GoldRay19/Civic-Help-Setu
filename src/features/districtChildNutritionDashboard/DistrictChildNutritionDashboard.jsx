import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { executeWithRetry } from '../../services/asyncRetryPolicyService.js';
import {
  CENTRE_RECORDS,
  DATA_GOVERNANCE_META,
  FOLLOW_UP_CHECKLIST_ITEMS,
  INITIAL_AUDIT_EVENTS,
  INITIAL_PUBLIC_SUBMISSIONS,
  JURISDICTIONS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
  URGENT_HELPLINES,
} from './catalog.js';
import {
  buildFollowUpBrief,
  buildJurisdictionHierarchy,
  buildSanitizedCsvExport,
  buildSanitizedJsonExport,
  computeCoverageSummary,
  enrichRecordWithFreshness,
  filterByJurisdictionBoundary,
  searchAndFacetRecords,
} from './engine.js';
import { createPublicSubmission, transitionSubmission } from './reviewEngine.js';
import {
  ALLOWED_TABS,
  DEFAULT_REFERENCE_DATE,
  validateWorkflowDraft,
} from './schema.js';
import {
  createEmptyDraft,
  loadDashboardState,
  purgeDashboardState,
  saveDashboardState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import { safeSanitizeError, scanForSensitiveContent } from './privacy.js';
import {
  DirectoryPanel,
  OverviewPanel,
  WorkflowPanel,
} from './DashboardPanels.jsx';
import {
  AdminReviewPanel,
  HistoryPanel,
  ProvenancePanel,
} from './AdminAndProvenancePanels.jsx';
import './dashboard.css';

function detectSaveData() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export default function DistrictChildNutritionDashboard({
  initialTab = 'overview',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  storageOverride = undefined,
}) {
  const safeInitialTab = ALLOWED_TABS.includes(initialTab) ? initialTab : 'overview';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactMode, setCompactMode] = useState(() => detectSaveData());

  const [loadState, setLoadState] = useState(simulateLoadError ? 'error' : initialLoadState);
  const [loadError, setLoadError] = useState(
    simulateLoadError ? 'Simulated public disclosure feed interruption.' : '',
  );
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [scopeState, setScopeState] = useState('all');
  const [scopeDistrict, setScopeDistrict] = useState('all');
  const [scopeLocalBody, setScopeLocalBody] = useState('all');

  const [filters, setFilters] = useState({
    query: '',
    capability: 'all',
    status: 'all',
    completeness: 'all',
    sortBy: 'status_priority',
    page: 1,
    pageSize: 5,
  });

  const loadedInitial = useMemo(() => loadDashboardState(storageOverride), [storageOverride]);
  const [persisted, setPersisted] = useState(loadedInitial.state);
  const [storageMode, setStorageMode] = useState(loadedInitial.mode);
  const [showResumeBanner, setShowResumeBanner] = useState(loadedInitial.hasRecoverableDraft);

  const [actorRole, setActorRole] = useState('citizen');
  const [submissions, setSubmissions] = useState(INITIAL_PUBLIC_SUBMISSIONS);
  const [announcement, setAnnouncement] = useState('');
  const [redactionAlerts, setRedactionAlerts] = useState([]);

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = getCopy(language);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const hierarchy = useMemo(() => buildJurisdictionHierarchy(JURISDICTIONS), []);
  const jurisdictionsById = useMemo(
    () => new Map(JURISDICTIONS.map((j) => [j.id, j])),
    [],
  );
  const officesById = useMemo(
    () => new Map(RESPONSIBLE_OFFICES.map((o) => [o.id, o])),
    [],
  );
  const sourcesById = useMemo(
    () => new Map(SOURCE_DOCUMENTS.map((s) => [s.id, s])),
    [],
  );

  const enrichedRecords = useMemo(
    () =>
      CENTRE_RECORDS.map((rec) =>
        enrichRecordWithFreshness(rec, referenceDate, DATA_GOVERNANCE_META.staleAfterDays),
      ),
    [referenceDate],
  );

  const boundary = useMemo(
    () =>
      filterByJurisdictionBoundary({
        records: enrichedRecords,
        stateCode: scopeState,
        districtId: scopeDistrict,
        localBodyId: scopeLocalBody,
      }),
    [enrichedRecords, scopeState, scopeDistrict, scopeLocalBody],
  );

  const summary = useMemo(
    () => computeCoverageSummary(boundary.matchedRecords),
    [boundary.matchedRecords],
  );

  const pageResult = useMemo(
    () =>
      searchAndFacetRecords({
        records: boundary.matchedRecords,
        ...filters,
      }),
    [boundary.matchedRecords, filters],
  );

  const allAuditEvents = useMemo(
    () => [...INITIAL_AUDIT_EVENTS, ...(persisted.localAuditEvents || [])],
    [persisted.localAuditEvents],
  );

  const draft = persisted.workflowDraft;
  const draftJurisdiction = useMemo(
    () =>
      JURISDICTIONS.find(
        (j) =>
          j.stateCode === draft.stateCode &&
          j.districtId === draft.districtId &&
          j.localBodyId === draft.localBodyId,
      ) || null,
    [draft.stateCode, draft.districtId, draft.localBodyId],
  );

  const workflowBoundaryCentres = useMemo(
    () =>
      filterByJurisdictionBoundary({
        records: enrichedRecords,
        stateCode: draft.stateCode,
        districtId: draft.districtId,
        localBodyId: draft.localBodyId,
      }).matchedRecords,
    [enrichedRecords, draft.stateCode, draft.districtId, draft.localBodyId],
  );

  const selectedCentre = useMemo(
    () => workflowBoundaryCentres.find((c) => c.id === draft.centreId) || null,
    [workflowBoundaryCentres, draft.centreId],
  );
  const selectedOffice = useMemo(
    () =>
      selectedCentre
        ? officesById.get(selectedCentre.officeId) || null
        : RESPONSIBLE_OFFICES.find((o) => o.jurisdictionId === draftJurisdiction?.id) || null,
    [selectedCentre, officesById, draftJurisdiction],
  );

  const workflowValidation = useMemo(() => validateWorkflowDraft(draft), [draft]);
  const citizenBrief = useMemo(
    () =>
      buildFollowUpBrief({
        draft,
        jurisdiction: draftJurisdiction,
        centre: selectedCentre,
        office: selectedOffice,
        sources: SOURCE_DOCUMENTS,
        checklistItems: FOLLOW_UP_CHECKLIST_ITEMS,
        referenceDate,
      }),
    [draft, draftJurisdiction, selectedCentre, selectedOffice, referenceDate],
  );

  const persistUpdate = (nextState, message = '') => {
    const saved = saveDashboardState(nextState, storageOverride);
    setPersisted(saved.state);
    setStorageMode(saved.mode);
    if (message) setAnnouncement(message);
  };

  const handleUpdateDraft = (patch) => {
    if (Object.prototype.hasOwnProperty.call(patch, 'notes')) {
      const scan = scanForSensitiveContent(String(patch.notes ?? ''));
      setRedactionAlerts(scan.hasSensitiveData ? scan.issues : []);
      if (scan.hasSensitiveData) {
        setAnnouncement('Privacy shield redacted sensitive content from notes.');
      }
    }
    const nextDraft = {
      ...persisted.workflowDraft,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistUpdate({ ...persisted, workflowDraft: nextDraft });
  };

  const handleToggleConsent = () => {
    const nextConsent = !persisted.storageConsent;
    if (!nextConsent) {
      const purged = purgeDashboardState(storageOverride);
      setPersisted({
        ...persisted,
        storageConsent: false,
      });
      setStorageMode(purged.mode);
      setAnnouncement('Local persistence turned off and saved browser draft cleared.');
      return;
    }
    persistUpdate(
      { ...persisted, storageConsent: true, savedAt: new Date().toISOString() },
      'Optional local draft saving enabled on this device only.',
    );
  };

  const handleFinalizeBrief = () => {
    if (!workflowValidation.valid) return;
    const timestamp = new Date().toISOString();
    const auditEvent = {
      id: `evt-brief-${Date.now().toString(36)}`,
      recordId: selectedCentre?.id || draft.localBodyId || 'local-brief',
      timestamp,
      previousStatus: null,
      status: 'draft_prepared',
      actorType: 'local_draft',
      sourceId: selectedCentre?.sourceIds?.[0] || 'src-wcd-saksham-v2',
      dataKind: 'local_draft',
      summary: 'Citizen referral follow-up brief prepared locally (never submitted externally).',
    };
    persistUpdate(
      {
        ...persisted,
        workflowDraft: { ...persisted.workflowDraft, step: 5, updatedAt: timestamp },
        localAuditEvents: [auditEvent, ...(persisted.localAuditEvents || [])],
      },
      'Printable citizen follow-up brief ready.',
    );
  };

  const handleStartFollowUpForCentre = (rec) => {
    const jur = jurisdictionsById.get(rec.jurisdictionId);
    handleUpdateDraft({
      step: 3,
      stateCode: jur?.stateCode || rec.stateCode,
      districtId: jur?.districtId || rec.districtId,
      localBodyId: jur?.localBodyId || rec.localBodyId,
      centreId: rec.id,
      centreUnlisted: false,
    });
    setActiveTab('workflow');
    setAnnouncement(`Loaded ${rec.name} into the follow-up wizard.`);
  };

  const handleClearAllLocalData = () => {
    const purged = purgeDashboardState(storageOverride);
    setPersisted(purged.state);
    setStorageMode(purged.mode);
    setShowResumeBanner(false);
    setAnnouncement('All local drafts and session audit notes cleared.');
  };

  const handleRetryLoad = async () => {
    setIsRetrying(true);
    const result = await executeWithRetry(
      async () => ({ ok: true }),
      { maxRetries: 1, baseDelayMs: 50 },
    );
    setRetryCount((c) => c + 1);
    setIsRetrying(false);
    if (result.ok) {
      setLoadError('');
      setLoadState('ready');
      setAnnouncement('Reference dataset reloaded successfully.');
    } else {
      setLoadError(safeSanitizeError(result.error));
      setLoadState('error');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % ALLOWED_TABS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + ALLOWED_TABS.length) % ALLOWED_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = ALLOWED_TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = ALLOWED_TABS[nextIndex];
    setActiveTab(nextTab);
    const node = tabRefs.current[nextTab];
    if (node && typeof node.focus === 'function') node.focus();
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? value : 1,
    }));
  };

  const handleScopeStateChange = (nextState) => {
    setScopeState(nextState);
    setScopeDistrict('all');
    setScopeLocalBody('all');
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  const handleScopeDistrictChange = (nextDistrict) => {
    setScopeDistrict(nextDistrict);
    setScopeLocalBody('all');
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  const handleSubmitPublicInfo = (form) => {
    const result = createPublicSubmission({
      input: form,
      actorRole,
      jurisdictions: JURISDICTIONS,
      existingCentres: enrichedRecords,
      existingSubmissions: submissions,
      sources: SOURCE_DOCUMENTS,
    });
    if (!result.ok) return result;
    setSubmissions((prev) => [result.submission, ...prev]);
    persistUpdate(
      {
        ...persisted,
        localAuditEvents: [result.auditEvent, ...(persisted.localAuditEvents || [])],
      },
      'Public information update added to local review queue.',
    );
    return result;
  };

  const handleTransitionSubmission = (submission, nextStatus, reviewerNote) => {
    const result = transitionSubmission({
      submission,
      nextStatus,
      actorRole,
      reviewerNote,
    });
    if (!result.ok) return result;
    setSubmissions((prev) =>
      prev.map((item) => (item.id === submission.id ? result.submission : item)),
    );
    persistUpdate(
      {
        ...persisted,
        localAuditEvents: [result.auditEvent, ...(persisted.localAuditEvents || [])],
      },
      `Updated submission ${submission.id} to ${nextStatus}.`,
    );
    return result;
  };

  const scopedDistricts = hierarchy.districts.filter(
    (d) => scopeState === 'all' || d.stateCode === scopeState,
  );
  const scopedBodies = hierarchy.localBodies.filter(
    (b) =>
      (scopeState === 'all' || b.stateCode === scopeState) &&
      (scopeDistrict === 'all' || b.districtId === scopeDistrict),
  );

  const exportCsv = () => {
    const csv = buildSanitizedCsvExport(boundary.matchedRecords, officesById, jurisdictionsById);
    triggerDownload('district-child-nutrition-disclosures.csv', csv, 'text/csv;charset=utf-8');
    setAnnouncement('Downloaded sanitized CSV export.');
  };

  const exportJson = () => {
    const json = buildSanitizedJsonExport({
      schemaVersion: DATA_GOVERNANCE_META.schemaVersion,
      referenceDate,
      notice: copy.disclaimerBody,
      authorityBoundaryCount: boundary.authorityIds.length,
      records: boundary.matchedRecords,
      sources: SOURCE_DOCUMENTS,
    });
    triggerDownload(
      'district-child-nutrition-disclosures.json',
      json,
      'application/json;charset=utf-8',
    );
    setAnnouncement('Downloaded sanitized JSON export.');
  };

  const printView = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <main className={`dcn-root${compactMode ? ' dcn-compact' : ''}`}>
      <div className="dcn-print-only">
        <strong>{copy.title}</strong>
        <p>{copy.disclaimerBody}</p>
        <p>Reference date: {referenceDate}</p>
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="accent"
        align="center"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'District Child Nutrition Dashboard' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      >
        <div className="dcn-toolbar dcn-no-print">
          <div role="group" aria-label="Language selector" style={{ display: 'flex', gap: '0.4rem' }}>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`dcn-btn${language === lang.code ? ' dcn-btn--active' : ''}`}
                aria-pressed={language === lang.code}
                onClick={() => setLanguage(lang.code)}
              >
                {lang.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`dcn-btn${compactMode ? ' dcn-btn--active' : ''}`}
            aria-pressed={compactMode}
            onClick={() => setCompactMode((v) => !v)}
          >
            {compactMode ? copy.lowBandwidthOn : copy.lowBandwidthOff}
          </button>
          <button type="button" className="dcn-btn" onClick={printView}>
            {copy.printButton}
          </button>
          <button type="button" className="dcn-btn" onClick={exportCsv}>
            {copy.exportCsv}
          </button>
          <button type="button" className="dcn-btn" onClick={exportJson}>
            {copy.exportJson}
          </button>
          <button type="button" className="dcn-btn dcn-btn--danger" onClick={handleClearAllLocalData}>
            {copy.clearDataButton}
          </button>
        </div>
      </StandardPageHeader>

      <div className="dcn-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {isOffline && (
        <section className="dcn-banner dcn-banner--offline" role="alert">
          <h2>Offline / Poor-Network Notice</h2>
          <p>{copy.offlineBanner}</p>
        </section>
      )}

      {showResumeBanner && (
        <section className="dcn-banner dcn-banner--resume dcn-no-print" role="status">
          <div>
            <h2>{copy.resumeTitle}</h2>
            <p>
              Saved at Step {persisted.workflowDraft.step} (
              {persisted.savedAt || 'local browser storage'}).
            </p>
          </div>
          <div className="dcn-row-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="dcn-btn dcn-btn--primary"
              onClick={() => {
                setActiveTab('workflow');
                setShowResumeBanner(false);
              }}
            >
              {copy.resumeAction}
            </button>
            <button
              type="button"
              className="dcn-btn"
              onClick={() => {
                handleUpdateDraft(createEmptyDraft());
                setShowResumeBanner(false);
              }}
            >
              {copy.discardAction}
            </button>
          </div>
        </section>
      )}

      <section className="dcn-banner dcn-banner--boundary" aria-label="Non-government disclaimer">
        <h2>{copy.disclaimerTitle}</h2>
        <p>{copy.disclaimerBody}</p>
        <p style={{ fontSize: '0.84rem' }}>
          <em>{copy.untranslatedNotice}</em> · Reference date: <strong>{referenceDate}</strong> ·
          Schema v{DATA_GOVERNANCE_META.schemaVersion}
        </p>
      </section>

      <section className="dcn-banner dcn-banner--emergency" aria-label="Urgent health helplines">
        <h2>{copy.emergencyHeading}</h2>
        <p>{copy.emergencyBody}</p>
        <ul className="dcn-helpline-list">
          {URGENT_HELPLINES.map((h) => (
            <li className="dcn-helpline-pill" key={h.number}>
              <strong>{h.number}</strong> — {h.label} ({h.scope})
            </li>
          ))}
        </ul>
      </section>

      {loadState === 'loading' && (
        <LoadingState
          title="Loading district nutrition disclosures"
          message="Checking authority boundaries, source freshness dates, and local draft recovery..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Unable to refresh nutrition disclosure snapshot"
          message={loadError}
          errorCode="DCN_FEED_RETRYABLE"
          onRetry={handleRetryLoad}
          retryCount={retryCount}
          maxRetries={3}
          isRetrying={isRetrying}
        />
      )}

      {loadState === 'ready' && (
        <>
          <section
            className="dcn-filter-bar dcn-no-print"
            aria-label="Jurisdiction and authority boundary selector"
          >
            <div className="dcn-field">
              <label htmlFor="scope-state">State / UT</label>
              <select
                id="scope-state"
                className="dcn-select"
                value={scopeState}
                onChange={(e) => handleScopeStateChange(e.target.value)}
              >
                <option value="all">All indexed states (overview)</option>
                {hierarchy.states.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="dcn-field">
              <label htmlFor="scope-district">District</label>
              <select
                id="scope-district"
                className="dcn-select"
                value={scopeDistrict}
                onChange={(e) => handleScopeDistrictChange(e.target.value)}
              >
                <option value="all">All districts in state</option>
                {scopedDistricts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="dcn-field">
              <label htmlFor="scope-body">Municipality / Rural Block</label>
              <select
                id="scope-body"
                className="dcn-select"
                value={scopeLocalBody}
                onChange={(e) => {
                  setScopeLocalBody(e.target.value);
                  setFilters((prev) => ({ ...prev, page: 1 }));
                }}
              >
                <option value="all">All blocks / urban bodies</option>
                {scopedBodies.map((b) => (
                  <option key={b.localBodyId} value={b.localBodyId}>
                    {b.localBodyName}
                  </option>
                ))}
              </select>
            </div>
            <div className="dcn-scope-strip">
              <span>
                <strong>Authority isolation:</strong>{' '}
                {boundary.isSingleAuthorityBoundary
                  ? `Isolated to ${boundary.authorityIds.length} authority boundary`
                  : `${boundary.authorityIds.length} distinct authorities visible (select municipality/block to isolate)`}
              </span>
              <span>
                Excluded outside selection: <strong>{boundary.excludedOtherAuthorityCount}</strong>{' '}
                record(s)
              </span>
            </div>
          </section>

          <div className="dcn-tablist dcn-no-print" role="tablist" aria-label="Dashboard sections">
            {ALLOWED_TABS.map((tabId, idx) => (
              <button
                key={tabId}
                id={`tab-${tabId}`}
                ref={(el) => {
                  tabRefs.current[tabId] = el;
                }}
                type="button"
                role="tab"
                className="dcn-tab"
                aria-selected={activeTab === tabId}
                aria-controls={`panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <OverviewPanel
              copy={copy}
              language={language}
              summary={summary}
              matchedRecords={boundary.matchedRecords}
              boundary={boundary}
              sourcesById={sourcesById}
              onNavigateTab={setActiveTab}
              dataVersion={DATA_GOVERNANCE_META.schemaVersion}
            />
          )}

          {activeTab === 'directory' && (
            <DirectoryPanel
              copy={copy}
              filters={filters}
              onFilterChange={handleFilterChange}
              onClearFilters={() =>
                setFilters({
                  query: '',
                  capability: 'all',
                  status: 'all',
                  completeness: 'all',
                  sortBy: 'status_priority',
                  page: 1,
                  pageSize: 5,
                })
              }
              pageResult={pageResult}
              officesById={officesById}
              jurisdictionsById={jurisdictionsById}
              sourcesById={sourcesById}
              onStartFollowUpForCentre={handleStartFollowUpForCentre}
              compactMode={compactMode}
            />
          )}

          {activeTab === 'workflow' && (
            <WorkflowPanel
              copy={copy}
              draft={draft}
              validation={workflowValidation}
              redactionAlerts={redactionAlerts}
              hierarchy={hierarchy}
              boundaryCentres={workflowBoundaryCentres}
              selectedCentre={selectedCentre}
              selectedJurisdiction={draftJurisdiction}
              selectedOffice={selectedOffice}
              storageConsent={persisted.storageConsent}
              storageMode={storageMode}
              brief={citizenBrief}
              onUpdateDraft={handleUpdateDraft}
              onToggleConsent={handleToggleConsent}
              onFinalizeBrief={handleFinalizeBrief}
              onPrint={printView}
              onDownloadBriefJson={() => {
                triggerDownload(
                  'child-nutrition-followup-brief.json',
                  buildSanitizedJsonExport(citizenBrief),
                  'application/json;charset=utf-8',
                );
                setAnnouncement('Downloaded citizen follow-up brief JSON.');
              }}
              onResetDraft={() => {
                setRedactionAlerts([]);
                handleUpdateDraft(createEmptyDraft());
                setAnnouncement('Follow-up draft reset.');
              }}
            />
          )}

          {activeTab === 'provenance' && (
            <ProvenancePanel copy={copy} sources={SOURCE_DOCUMENTS} />
          )}

          {activeTab === 'history' && (
            <HistoryPanel
              copy={copy}
              auditEvents={allAuditEvents}
              sourcesById={sourcesById}
            />
          )}

          {activeTab === 'review' && (
            <AdminReviewPanel
              copy={copy}
              actorRole={actorRole}
              onRoleChange={setActorRole}
              jurisdictions={JURISDICTIONS}
              centres={enrichedRecords}
              submissions={submissions}
              sources={SOURCE_DOCUMENTS}
              onSubmitPublicInfo={handleSubmitPublicInfo}
              onTransitionSubmission={handleTransitionSubmission}
            />
          )}
        </>
      )}
    </main>
  );
}
