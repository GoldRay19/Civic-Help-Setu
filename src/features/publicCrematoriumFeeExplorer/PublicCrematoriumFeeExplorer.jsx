/**
 * @file PublicCrematoriumFeeExplorer.jsx
 * @description Main responsive, accessible workflow for the Public Crematorium and Burial
 * Ground Service Standards and Fee Disclosure Explorer (#6438).
 *
 * Reuses repository `StandardPageHeader` and `AsyncStatePanel`.
 * Auto-discovered via `src/learn/routes/public-crematorium-service-standards-fee-explorer.js`.
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBILITY_FEATURES,
  EXPLORER_META,
  FACILITY_CATALOG,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  auditSources,
  buildCatalogJsonExport,
  buildFacilitiesCsvExport,
  buildStructuredChecklistDraft,
  extractFilterOptions,
  filterFacilities,
  resolveAuthorityAndRoute,
} from './engine.js';
import { validateReportChecklistInput } from './schemas.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';
import {
  AuthorityStepsPanel,
  FacilityCard,
  GlossaryPanel,
  ReportChecklistPanel,
  SourcesHealthPanel,
} from './ExplorerPanels.jsx';
import './explorer.css';

const TABS = Object.freeze([
  { id: 'directory', label: 'Facilities & Fees' },
  { id: 'authority', label: 'Authority & Steps' },
  { id: 'checklist', label: 'Reporting Checklist' },
  { id: 'sources', label: 'Sources & Health' },
  { id: 'glossary', label: 'Plain-Language Glossary' },
]);

const DEFAULT_FILTERS = Object.freeze({
  search: '',
  state: 'all',
  district: 'all',
  departmentId: 'all',
  authorityTypeId: 'all',
  serviceType: 'all',
  freshness: 'all',
  accessibilityFeature: 'all',
  includeDemoSamples: true,
});

function createDefaultReportForm() {
  return {
    reportType: 'unofficial_charge',
    state: 'All India',
    district: '',
    authorityTypeId: 'municipal_corporation',
    departmentId: 'public_health_sanitation',
    facilityName: '',
    areaOrWardNote: '',
    incidentDate: EXPLORER_META.referenceDate,
    amountDemandedInr: '',
    amountPublishedInr: '',
    maintenanceIssues: [],
    issueSummary: '',
    optionalReferenceId: '',
    checkedChecklistIds: [],
  };
}

function triggerTextDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function PublicCrematoriumFeeExplorer({
  facilities = FACILITY_CATALOG,
  sources = OFFICIAL_SOURCES,
  referenceDate = EXPLORER_META.referenceDate,
  sourceError = null,
}) {
  const initialStorage = useMemo(() => loadExplorerState(), []);

  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS });
  const [routingInput, setRoutingInput] = useState({
    state: 'All India',
    district: '',
    authorityTypeId: 'municipal_corporation',
    departmentId: 'public_health_sanitation',
  });
  const [reportForm, setReportForm] = useState(createDefaultReportForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [activeDraft, setActiveDraft] = useState(null);
  const [consentGranted, setConsentGranted] = useState(initialStorage.consentGranted);
  const [savedDrafts, setSavedDrafts] = useState(initialStorage.drafts);
  const [storageMode, setStorageMode] = useState(initialStorage.storageMode);
  const [recoveredNotice, setRecoveredNotice] = useState(initialStorage.recoveredFromCorruption);
  const [dismissedError, setDismissedError] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const tabRefs = useRef({});

  const filterOptions = useMemo(
    () => extractFilterOptions(facilities, filters.state),
    [facilities, filters.state],
  );

  const filteredFacilities = useMemo(
    () => filterFacilities(facilities, filters, sources, referenceDate),
    [facilities, filters, sources, referenceDate],
  );

  const sourceAudit = useMemo(
    () => auditSources(sources, referenceDate, EXPLORER_META.staleAfterDays),
    [sources, referenceDate],
  );

  const routeResult = useMemo(
    () => resolveAuthorityAndRoute(routingInput, sources, referenceDate),
    [routingInput, sources, referenceDate],
  );

  const activeSourceError = !dismissedError && sourceError ? sourceError : null;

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
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const handleUpdateFilter = (patch) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      if (patch.state !== undefined && patch.state !== prev.state) {
        next.district = 'all';
      }
      return next;
    });
  };

  const handleResetFilters = () => {
    setFilters({ ...DEFAULT_FILTERS });
    setStatusMessage('All directory filters reset.');
  };

  const handleStartReportForFacility = (facility) => {
    setReportForm((prev) => ({
      ...prev,
      state: facility.state,
      district: facility.district,
      authorityTypeId: facility.authorityTypeId,
      departmentId: facility.departmentId,
      facilityName: facility.name,
    }));
    setFieldErrors({});
    setActiveTab('checklist');
    setStatusMessage(`Pre-filled reporting checklist for ${facility.name}.`);
  };

  const handleToggleConsent = (nextConsent) => {
    setConsentGranted(nextConsent);
    if (!nextConsent) {
      clearExplorerState();
      setSavedDrafts([]);
      setStatusMessage('Local storage consent withdrawn and all saved drafts deleted.');
    } else {
      const draftsToKeep = activeDraft ? [activeDraft, ...savedDrafts] : savedDrafts;
      const result = saveExplorerState({ consentGranted: true, drafts: draftsToKeep });
      setSavedDrafts(draftsToKeep);
      setStorageMode(result.storageMode);
      setStatusMessage(
        `Consent saved (${result.storageMode} storage). Redacted unsent drafts will be stored locally.`,
      );
    }
  };

  const handleGenerateDraft = () => {
    const validation = validateReportChecklistInput(reportForm, referenceDate);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setStatusMessage('Please fix validation errors before generating the draft.');
      return;
    }

    setFieldErrors({});
    const draft = buildStructuredChecklistDraft(reportForm, referenceDate, sources);
    setActiveDraft(draft);

    if (consentGranted) {
      const nextDrafts = [draft, ...savedDrafts].slice(0, 25);
      const result = saveExplorerState({ consentGranted: true, drafts: nextDrafts });
      setSavedDrafts(nextDrafts);
      setStorageMode(result.storageMode);
      setStatusMessage(
        `Generated redacted unsent draft and saved locally (${result.storageMode} storage).`,
      );
    } else {
      setStatusMessage(
        'Generated redacted unsent draft for this session only (not saved to browser storage).',
      );
    }
  };

  const handleDeleteDraft = (draftId) => {
    const nextDrafts = savedDrafts.filter((d) => d.draftId !== draftId);
    setSavedDrafts(nextDrafts);
    if (consentGranted) {
      saveExplorerState({ consentGranted: true, drafts: nextDrafts });
    }
    setStatusMessage('Removed saved local draft.');
  };

  const handleClearAllDrafts = () => {
    clearExplorerState();
    setSavedDrafts([]);
    setConsentGranted(false);
    setActiveDraft(null);
    setStatusMessage('All locally saved drafts deleted and storage consent cleared.');
  };

  const handleExportCsv = () => {
    const csv = buildFacilitiesCsvExport(filteredFacilities, sources, referenceDate);
    triggerTextDownload('crematorium-burial-standards-export.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage(`Exported ${filteredFacilities.length} facilities as formula-safe CSV.`);
  };

  const handleExportJson = () => {
    const json = buildCatalogJsonExport(filteredFacilities, sources, referenceDate);
    triggerTextDownload(
      'crematorium-burial-standards-export.json',
      json,
      'application/json;charset=utf-8',
    );
    setStatusMessage(`Exported ${filteredFacilities.length} facilities as JSON with provenance.`);
  };

  const pageTitle = 'Public Crematorium and Burial Ground Service Standards and Fee Disclosure Explorer';

  return (
    <div className="pce-shell">
      <a className="pce-skip-link" href="#pce-main-panel">
        Skip to explorer content
      </a>

      <StandardPageHeader
        eyebrow="Civic Services & Public Standards"
        badgeText="No Live Status · Unaffiliated"
        badgeType="warning"
        align="left"
        maxWidth="900px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Crematorium & Burial Standards Explorer' },
        ]}
        title={pageTitle}
        subtitle="Explore municipal and authorized cremation and burial facilities, published service hours, approved fee disclosure status, accessibility indicators, grievance routes, and official dated sources — plus prepare privacy-conscious checklists for missing facilities, unofficial charges, or maintenance failures."
      />

      <div className="pce-banner pce-banner--warn" role="note">
        <strong>Independent Informational Tool:</strong> {EXPLORER_META.disclaimer}{' '}
        <strong>Reference date:</strong> {referenceDate}.
      </div>

      {recoveredNotice && (
        <div className="pce-banner pce-banner--error" role="alert">
          <strong>Local Storage Recovery:</strong> Previously stored browser data could not be read
          and was safely reset to keep the explorer usable.{' '}
          <button
            type="button"
            className="pce-btn pce-btn--secondary"
            style={{ marginLeft: '0.5rem' }}
            onClick={() => setRecoveredNotice(false)}
          >
            Dismiss notice
          </button>
        </div>
      )}

      {statusMessage && (
        <p className="pce-hint" role="status" aria-live="polite" style={{ marginBottom: '0.75rem' }}>
          {statusMessage}
        </p>
      )}

      <div className="pce-tablist" role="tablist" aria-label="Explorer sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            className="pce-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <main
        id={`panel-${activeTab}`}
        tabIndex={-1}
        aria-labelledby={`tab-${activeTab}`}
        role="tabpanel"
      >
        <div id="pce-main-panel">
        {activeSourceError && (
          <div style={{ marginBottom: '1.25rem' }}>
            <ErrorState
              title="Source feed unavailable"
              message={activeSourceError}
              retryLabel="Load fallback verified snapshot"
              onRetry={() => {
                setDismissedError(true);
                setStatusMessage('Loaded local verified portal snapshot.');
              }}
            />
          </div>
        )}

        {activeTab === 'directory' && (
          <section className="pce-panel">
            <div className="pce-section-head">
              <h2>Authorized Facility Directory & Fee Disclosures</h2>
              <p>
                Filter by State, District, Department, Authority type, Service type, Source health,
                or Accessibility disclosure. Official portal profiles never display invented fees or
                opening hours; synthetic sample entries are clearly tagged{' '}
                <code>[DEMO SAMPLE]</code>.
              </p>
            </div>

            <div className="pce-filters" role="search" aria-label="Filter cremation and burial facilities">
              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-search">
                  Search facilities or terms
                </label>
                <input
                  id="filter-search"
                  className="pce-input"
                  value={filters.search}
                  onChange={(e) => handleUpdateFilter({ search: e.target.value })}
                  placeholder="City, ward, electric, burial..."
                />
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-state">
                  State / UT
                </label>
                <select
                  id="filter-state"
                  className="pce-select"
                  value={filters.state}
                  onChange={(e) => handleUpdateFilter({ state: e.target.value })}
                >
                  <option value="all">All States & UTs</option>
                  {filterOptions.states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-district">
                  District / Zone
                </label>
                <select
                  id="filter-district"
                  className="pce-select"
                  value={filters.district}
                  onChange={(e) => handleUpdateFilter({ district: e.target.value })}
                >
                  <option value="all">All Districts</option>
                  {filterOptions.districts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-authority">
                  Authority / Ownership
                </label>
                <select
                  id="filter-authority"
                  className="pce-select"
                  value={filters.authorityTypeId}
                  onChange={(e) => handleUpdateFilter({ authorityTypeId: e.target.value })}
                >
                  <option value="all">All Authority Types</option>
                  {filterOptions.authorityTypes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-department">
                  Department Wing
                </label>
                <select
                  id="filter-department"
                  className="pce-select"
                  value={filters.departmentId}
                  onChange={(e) => handleUpdateFilter({ departmentId: e.target.value })}
                >
                  <option value="all">All Departments</option>
                  {filterOptions.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-service">
                  Service Type
                </label>
                <select
                  id="filter-service"
                  className="pce-select"
                  value={filters.serviceType}
                  onChange={(e) => handleUpdateFilter({ serviceType: e.target.value })}
                >
                  <option value="all">All Service Types</option>
                  {filterOptions.serviceTypes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-freshness">
                  Source Health Status
                </label>
                <select
                  id="filter-freshness"
                  className="pce-select"
                  value={filters.freshness}
                  onChange={(e) => handleUpdateFilter({ freshness: e.target.value })}
                >
                  <option value="all">All Statuses</option>
                  <option value="verified">Verified portal</option>
                  <option value="stale">Stale (&gt;180 days)</option>
                  <option value="conflicting">Conflicting notices</option>
                  <option value="unavailable">Source unavailable</option>
                  <option value="incomplete">Incomplete coverage</option>
                  <option value="demo">Demo sample only</option>
                </select>
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="filter-a11y">
                  Disclosed Accessibility Feature
                </label>
                <select
                  id="filter-a11y"
                  className="pce-select"
                  value={filters.accessibilityFeature}
                  onChange={(e) => handleUpdateFilter({ accessibilityFeature: e.target.value })}
                >
                  <option value="all">Any accessibility status</option>
                  {ACCESSIBILITY_FEATURES.map((feat) => (
                    <option key={feat.id} value={feat.id}>
                      {feat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pce-field pce-field--wide">
                <label className="pce-checkbox-row" style={{ padding: 0 }}>
                  <input
                    type="checkbox"
                    className="pce-checkbox"
                    checked={filters.includeDemoSamples}
                    onChange={(e) => handleUpdateFilter({ includeDemoSamples: e.target.checked })}
                  />
                  <span>
                    Include clearly labeled <strong>[DEMO SAMPLE]</strong> records showing synthetic
                    fee-line and accessibility schemas
                  </span>
                </label>
              </div>
            </div>

            <div className="pce-toolbar">
              <p style={{ margin: 0, fontWeight: 600 }} aria-live="polite">
                Showing {filteredFacilities.length} of {facilities.length} entries
              </p>
              <div className="pce-btn-group pce-no-print">
                <button
                  type="button"
                  className="pce-btn pce-btn--secondary"
                  onClick={handleResetFilters}
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  className="pce-btn pce-btn--secondary"
                  onClick={handleExportCsv}
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  className="pce-btn pce-btn--secondary"
                  onClick={handleExportJson}
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  className="pce-btn pce-btn--secondary"
                  onClick={() => window.print()}
                >
                  Print View
                </button>
              </div>
            </div>

            {filteredFacilities.length === 0 ? (
              <EmptyState
                title="No matching facilities found"
                message="Try broadening your State, District, Department, Service, or Accessibility filter — or switch to the Authority & Steps tab to look up rules for any unlisted locality."
                actionLabel="Reset all filters"
                onAction={handleResetFilters}
                provenanceNote="Missing or unlisted facilities can also be documented in the Reporting Checklist tab."
              />
            ) : (
              <div className="pce-grid">
                {filteredFacilities.map((facility) => (
                  <FacilityCard
                    key={facility.id}
                    facility={facility}
                    onStartReport={handleStartReportForFacility}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'authority' && (
          <AuthorityStepsPanel
            routingInput={routingInput}
            onChangeRouting={(patch) => setRoutingInput((prev) => ({ ...prev, ...patch }))}
            routeResult={routeResult}
            knownStates={filterOptions.states}
          />
        )}

        {activeTab === 'checklist' && (
          <ReportChecklistPanel
            form={reportForm}
            onUpdateForm={(patch) => setReportForm((prev) => ({ ...prev, ...patch }))}
            fieldErrors={fieldErrors}
            activeDraft={activeDraft}
            savedDrafts={savedDrafts}
            consentGranted={consentGranted}
            storageMode={storageMode}
            onToggleConsent={handleToggleConsent}
            onGenerateDraft={handleGenerateDraft}
            onClearAllDrafts={handleClearAllDrafts}
            onDeleteDraft={handleDeleteDraft}
            knownStates={filterOptions.states}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesHealthPanel audit={sourceAudit} referenceDate={referenceDate} />
        )}

        {activeTab === 'glossary' && <GlossaryPanel />}
        </div>
      </main>
    </div>
  );
}
