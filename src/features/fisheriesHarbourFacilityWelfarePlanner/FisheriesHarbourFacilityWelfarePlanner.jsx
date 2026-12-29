/**
 * @file FisheriesHarbourFacilityWelfarePlanner.jsx
 * @description Accessible, responsive 6-tab civic planning workspace for Fisheries
 * Harbour Facility Access and Welfare Service planning (#7493).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  HARBOUR_CATALOG,
  NON_GOVERNMENT_DISCLAIMER,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  auditCatalogHealth,
  buildCommunityReportRecord,
  buildCorrectionDraftRecord,
  buildPlanNoteRecord,
  buildPlannerWorkspace,
  exportPlannerChecklistCsv,
  exportPlannerJson,
  filterOfficialSources,
  filterServiceCatalog,
} from './engine.js';
import {
  ChecklistPrintPanel,
  CommunityReportsPanel,
  EscalationGlossaryPanel,
  FacilitiesCatalogPanel,
  ServicePlannerPanel,
  SourcesFreshnessPanel,
} from './PlannerPanels.jsx';
import { isAllowlistedOfficialUrl } from './privacy.js';
import {
  COMMUNITY_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  validateCommunityReportDraft,
  validateCorrectionDraft,
  validatePlanNoteDraft,
} from './schema.js';
import {
  clearAllPlannerData,
  loadCommunityReports,
  loadCorrectionDrafts,
  loadPlanState,
  saveCommunityReports,
  saveCorrectionDrafts,
  savePlanState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_ORDER = [
  'planner',
  'catalog',
  'checklist',
  'sources',
  'community',
  'escalation',
];

export default function FisheriesHarbourFacilityWelfarePlanner({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
  initialOffline = false,
  initialTab = 'planner',
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_ORDER.includes(initialTab) ? initialTab : 'planner'
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });
  const [liveMessage, setLiveMessage] = useState('');
  const [compactPrint, setCompactPrint] = useState(false);

  // Persisted planner state (local-only, zero PII)
  const [planState, setPlanState] = useState(() => loadPlanState());
  const [communityReports, setCommunityReports] = useState(() =>
    loadCommunityReports()
  );
  const [correctionDrafts, setCorrectionDrafts] = useState(() =>
    loadCorrectionDrafts()
  );

  // Catalogue filters
  const [domainFilter, setDomainFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [catalogQuery, setCatalogQuery] = useState('');

  // Source filters
  const [sourceQuery, setSourceQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Exports
  const [csvPreview, setCsvPreview] = useState('');
  const [jsonPreview, setJsonPreview] = useState('');

  // Local reminder form
  const [noteDraft, setNoteDraft] = useState({
    plannedDate: referenceDate,
    maskedToken: '',
    note: '',
  });
  const [noteErrors, setNoteErrors] = useState({});

  // Correction draft form
  const [corrDraft, setCorrDraft] = useState({
    sourceId: OFFICIAL_SOURCES[0].id,
    issueType: CORRECTION_ISSUE_TYPES[0].id,
    evidenceUrl: '',
    description: '',
  });
  const [corrErrors, setCorrErrors] = useState({});
  const [corrFeedback, setCorrFeedback] = useState('');

  // Community report form (strictly separated)
  const [communityDraft, setCommunityDraft] = useState({
    harbourId: HARBOUR_CATALOG[0].id,
    category: COMMUNITY_CATEGORIES[0].id,
    observedDate: referenceDate,
    maskedRef: '',
    summary: '',
  });
  const [communityErrors, setCommunityErrors] = useState({});
  const [communityFeedback, setCommunityFeedback] = useState('');

  const tabRefs = useRef([]);
  const copy = UI_COPY[lang] || UI_COPY.en;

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

  const workspace = useMemo(
    () =>
      buildPlannerWorkspace({
        jurisdictionId: planState.jurisdictionId,
        harbourId: planState.harbourId,
        roleId: planState.roleId,
        selectedServiceIds: planState.selectedServiceIds,
        checkedDocIds: planState.checkedDocIds,
        referenceDate,
      }),
    [planState, referenceDate]
  );

  const catalogHealth = useMemo(
    () => auditCatalogHealth(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        query: sourceQuery,
        tier: tierFilter,
        status: statusFilter,
        referenceDate,
      }),
    [sourceQuery, tierFilter, statusFilter, referenceDate]
  );

  const filteredServices = useMemo(
    () =>
      filterServiceCatalog({
        domain: domainFilter,
        roleId: roleFilter,
        query: catalogQuery,
      }),
    [domainFilter, roleFilter, catalogQuery]
  );

  const updatePlanState = (updater) => {
    setPlanState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      savePlanState(next);
      return next;
    });
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleJurisdictionChange = (nextJurisdictionId) => {
    const firstHarbour =
      HARBOUR_CATALOG.find((item) => item.jurisdictionId === nextJurisdictionId)?.id || '';
    updatePlanState((prev) => ({
      ...prev,
      jurisdictionId: nextJurisdictionId,
      harbourId: firstHarbour,
    }));
    setLiveMessage(`Updated jurisdiction to ${nextJurisdictionId.replaceAll('_', ' ')}.`);
  };

  const handleToggleService = (serviceId) => {
    updatePlanState((prev) => {
      const exists = prev.selectedServiceIds.includes(serviceId);
      return {
        ...prev,
        selectedServiceIds: exists
          ? prev.selectedServiceIds.filter((id) => id !== serviceId)
          : [...prev.selectedServiceIds, serviceId],
      };
    });
  };

  const handleToggleDoc = (docId) => {
    updatePlanState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      return {
        ...prev,
        checkedDocIds: exists
          ? prev.checkedDocIds.filter((id) => id !== docId)
          : [...prev.checkedDocIds, docId],
      };
    });
  };

  const handleAddNote = (event) => {
    event.preventDefault();
    const validation = validatePlanNoteDraft(noteDraft);
    setNoteErrors(validation.errors);
    if (!validation.valid) return;
    const record = buildPlanNoteRecord(noteDraft);
    updatePlanState((prev) => ({
      ...prev,
      planNotes: [record, ...prev.planNotes],
    }));
    setNoteDraft({ plannedDate: referenceDate, maskedToken: '', note: '' });
    setLiveMessage('Saved redacted local visit reminder.');
  };

  const handleDeleteNote = (noteId) => {
    updatePlanState((prev) => ({
      ...prev,
      planNotes: prev.planNotes.filter((item) => item.id !== noteId),
    }));
    setLiveMessage('Removed local visit reminder.');
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    const validation = validateCorrectionDraft(corrDraft, {
      isValidSourceId: (id) => OFFICIAL_SOURCES.some((src) => src.id === id),
      isAllowlistedUrl: isAllowlistedOfficialUrl,
    });
    setCorrErrors(validation.errors);
    if (!validation.valid) {
      setCorrFeedback('');
      return;
    }
    const record = buildCorrectionDraftRecord(corrDraft);
    const saved = saveCorrectionDrafts([record, ...correctionDrafts]);
    setCorrectionDrafts(saved);
    setCorrDraft({
      sourceId: OFFICIAL_SOURCES[0].id,
      issueType: CORRECTION_ISSUE_TYPES[0].id,
      evidenceUrl: '',
      description: '',
    });
    setCorrFeedback('Saved correction draft locally. Nothing was transmitted online.');
    setLiveMessage('Saved source correction draft locally.');
  };

  const handleSubmitCommunityReport = (event) => {
    event.preventDefault();
    const validation = validateCommunityReportDraft(communityDraft, {
      isValidHarbourId: (id) => HARBOUR_CATALOG.some((item) => item.id === id),
    });
    setCommunityErrors(validation.errors);
    if (!validation.valid) {
      setCommunityFeedback('');
      return;
    }
    const record = buildCommunityReportRecord(communityDraft);
    const saved = saveCommunityReports([record, ...communityReports]);
    setCommunityReports(saved);
    setCommunityDraft({
      harbourId: HARBOUR_CATALOG[0].id,
      category: COMMUNITY_CATEGORIES[0].id,
      observedDate: referenceDate,
      maskedRef: '',
      summary: '',
    });
    setCommunityFeedback(
      'Saved as an unverified citizen note. Official catalogue counts remain unchanged.'
    );
    setLiveMessage('Saved unverified community report separately from official records.');
  };

  const handleDeleteCommunityReport = (reportId) => {
    const next = communityReports.filter((item) => item.id !== reportId);
    setCommunityReports(saveCommunityReports(next));
    setLiveMessage('Deleted unverified community note.');
  };

  const handleClearAll = () => {
    clearAllPlannerData();
    setPlanState(loadPlanState());
    setCommunityReports([]);
    setCorrectionDrafts([]);
    setCsvPreview('');
    setJsonPreview('');
    setCommunityFeedback('');
    setCorrFeedback('');
    setLiveMessage(copy.clearedNotice);
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setErrorMessage('');
    setIsLoading(false);
    setLiveMessage('Reloaded local reference planner.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  if (isLoading) {
    return (
      <main className="fhfwp-page">
        <LoadingState
          title="Loading harbour planner"
          message="Preparing coastal jurisdiction profiles and official source freshness checks..."
        />
      </main>
    );
  }

  if (errorMessage) {
    return (
      <main className="fhfwp-page">
        <ErrorState
          title="Unable to load Fisheries Harbour Planner"
          message={errorMessage}
          onRetry={handleRetry}
          retryCount={retryCount}
        />
      </main>
    );
  }

  return (
    <main className="fhfwp-page">
      <div className="fhfwp-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Fisheries Harbour Planner' },
          ]}
        >
          <div className="fhfwp-toolbar fhfwp-no-print">
            <label className="fhfwp-lang-switch">
              <span>{copy.langLabel}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="fhfwp-segregation-chip">{copy.segregationPill}</span>
            <button
              type="button"
              className="fhfwp-btn fhfwp-btn--ghost"
              onClick={handleClearAll}
            >
              {copy.clearData}
            </button>
          </div>
        </StandardPageHeader>

        <div className="fhfwp-alert fhfwp-alert--info" role="note">
          <strong>{NON_GOVERNMENT_DISCLAIMER.heading}:</strong>{' '}
          {NON_GOVERNMENT_DISCLAIMER.body}
        </div>

        {isOffline && (
          <div className="fhfwp-alert fhfwp-alert--warning" role="status">
            {copy.offlineNotice}
          </div>
        )}

        <div
          className="fhfwp-tablist fhfwp-no-print"
          role="tablist"
          aria-label="Fisheries Harbour Planner sections"
        >
          {TAB_ORDER.map((tabId, index) => {
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                id={`fhfwp-tab-${tabId}`}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`fhfwp-panel-${tabId}`}
                tabIndex={selected ? 0 : -1}
                className={`fhfwp-tab${selected ? ' is-active' : ''}${
                  tabId === 'community' ? ' is-community' : ''
                }`}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[tabId]}
                {tabId === 'community' && communityReports.length > 0
                  ? ` (${communityReports.length})`
                  : ''}
              </button>
            );
          })}
        </div>

        <p className="fhfwp-sr-only" role="status" aria-live="polite">
          {liveMessage}
        </p>

        <section
          id={`fhfwp-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`fhfwp-tab-${activeTab}`}
          className="fhfwp-panel"
        >
          {activeTab === 'planner' && (
            <ServicePlannerPanel
              workspace={workspace}
              jurisdictionId={planState.jurisdictionId}
              onJurisdictionChange={handleJurisdictionChange}
              onHarbourChange={(id) =>
                updatePlanState((prev) => ({ ...prev, harbourId: id }))
              }
              roleId={planState.roleId}
              onRoleChange={(id) =>
                updatePlanState((prev) => ({ ...prev, roleId: id }))
              }
              selectedServiceIds={planState.selectedServiceIds}
              onToggleService={handleToggleService}
              communityCount={communityReports.length}
            />
          )}

          {activeTab === 'catalog' && (
            <FacilitiesCatalogPanel
              domainFilter={domainFilter}
              onDomainFilterChange={setDomainFilter}
              roleFilter={roleFilter}
              onRoleFilterChange={setRoleFilter}
              catalogQuery={catalogQuery}
              onCatalogQueryChange={setCatalogQuery}
              onResetFilters={() => {
                setDomainFilter('all');
                setRoleFilter('all');
                setCatalogQuery('');
              }}
              filteredServices={filteredServices}
              harbour={workspace.harbour}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistPrintPanel
              workspace={workspace}
              checkedDocIds={planState.checkedDocIds}
              onToggleDoc={handleToggleDoc}
              compactPrint={compactPrint}
              onToggleCompactPrint={setCompactPrint}
              onPrint={handlePrint}
              csvPreview={csvPreview}
              onGenerateCsv={() => {
                setCsvPreview(
                  exportPlannerChecklistCsv(workspace, planState.checkedDocIds)
                );
                setJsonPreview('');
              }}
              jsonPreview={jsonPreview}
              onGenerateJson={() => {
                setJsonPreview(
                  exportPlannerJson({
                    workspace,
                    checkedDocIds: planState.checkedDocIds,
                    communityReports,
                  })
                );
                setCsvPreview('');
              }}
              noteDraft={noteDraft}
              onNoteDraftChange={setNoteDraft}
              noteErrors={noteErrors}
              onAddNote={handleAddNote}
              planNotes={planState.planNotes}
              onDeleteNote={handleDeleteNote}
            />
          )}

          {activeTab === 'sources' && (
            <SourcesFreshnessPanel
              catalogHealth={catalogHealth}
              filteredSources={filteredSources}
              sourceQuery={sourceQuery}
              onSourceQueryChange={setSourceQuery}
              tierFilter={tierFilter}
              onTierFilterChange={setTierFilter}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onResetFilters={() => {
                setSourceQuery('');
                setTierFilter('all');
                setStatusFilter('all');
              }}
              corrDraft={corrDraft}
              onCorrDraftChange={setCorrDraft}
              corrErrors={corrErrors}
              corrFeedback={corrFeedback}
              onSubmitCorrection={handleSubmitCorrection}
              correctionDrafts={correctionDrafts}
            />
          )}

          {activeTab === 'community' && (
            <CommunityReportsPanel
              communityReports={communityReports}
              communityDraft={communityDraft}
              onCommunityDraftChange={setCommunityDraft}
              communityErrors={communityErrors}
              communityFeedback={communityFeedback}
              onSubmitCommunityReport={handleSubmitCommunityReport}
              onDeleteCommunityReport={handleDeleteCommunityReport}
            />
          )}

          {activeTab === 'escalation' && <EscalationGlossaryPanel />}
        </section>
      </div>
    </main>
  );
}
