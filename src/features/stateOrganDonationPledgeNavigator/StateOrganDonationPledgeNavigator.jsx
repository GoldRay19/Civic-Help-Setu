import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_METADATA,
  OFFICIAL_SOURCES,
  SAMPLE_REFERENCE_NOTES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildAuthoritySummary,
  buildFamilyChecklistState,
  buildPlainTextSummary,
  buildRedactedJsonExport,
  buildSourcesCsvExport,
  evaluateAllSources,
  filterSources,
  getOrderedRegistrationPathways,
  getUpdateRoutes,
  groupConflictingSources,
  summarizeFreshness,
} from './engine.js';
import {
  AuthorityPanel,
  FamilyPanel,
  RegistrationPanel,
  SourcesPanel,
  UpdatesPanel,
} from './NavigatorPanels.jsx';
import {
  buildSanitizedReferenceRecord,
  detectsMedicalEligibilityRequest,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  DEPARTMENT_TYPES,
  NON_CLAIM_NOTICES,
  SCHEMA_VERSION,
  SERVICE_TYPES,
  WORKFLOW_TABS,
  validateReferenceEntryInput,
} from './schema.js';
import {
  clearSavedState,
  loadSavedState,
  saveStateIfOptedIn,
} from './storage.js';
import './workspace.css';

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function StateOrganDonationPledgeNavigator({
  initialViewState = 'ready',
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [bootState] = useState(() => loadSavedState());

  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('authority');
  const [stateCode, setStateCode] = useState(bootState.stateCode);
  const [customStateName, setCustomStateName] = useState(bootState.customStateName);
  const [district, setDistrict] = useState(bootState.district);
  const [departmentId, setDepartmentId] = useState(bootState.departmentId);
  const [serviceId, setServiceId] = useState(bootState.serviceId);
  const [completedChecklistIds, setCompletedChecklistIds] = useState(
    bootState.completedChecklistIds
  );
  const [referenceNotes, setReferenceNotes] = useState(bootState.referenceNotes);
  const [persistLocally, setPersistLocally] = useState(bootState.persistLocally);

  const [sourceQuery, setSourceQuery] = useState('');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [includeEdgeCases, setIncludeEdgeCases] = useState(false);

  const [formValues, setFormValues] = useState({
    stateCode: bootState.stateCode,
    customStateName: bootState.customStateName,
    district: bootState.district,
    serviceId: bootState.serviceId,
    referenceLabel: '',
    referenceCode: '',
    note: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [eligibilityCheckText, setEligibilityCheckText] = useState('');
  const [liveMessage, setLiveMessage] = useState('');

  const tabRefs = useRef({});

  useEffect(() => {
    if (persistLocally) {
      saveStateIfOptedIn({
        persistLocally,
        stateCode,
        customStateName,
        district,
        serviceId,
        departmentId,
        completedChecklistIds,
        referenceNotes,
      });
    } else {
      clearSavedState();
    }
  }, [
    persistLocally,
    stateCode,
    customStateName,
    district,
    serviceId,
    departmentId,
    completedChecklistIds,
    referenceNotes,
  ]);

  const evaluatedSources = useMemo(
    () =>
      evaluateAllSources({
        sources: initialSources,
        includeEdgeCases,
        referenceDate,
      }),
    [initialSources, includeEdgeCases, referenceDate]
  );

  const freshnessSummary = useMemo(
    () => summarizeFreshness(evaluatedSources),
    [evaluatedSources]
  );

  const conflictGroups = useMemo(
    () => groupConflictingSources(evaluatedSources),
    [evaluatedSources]
  );

  const filteredSources = useMemo(
    () =>
      filterSources(evaluatedSources, {
        stateCode,
        departmentId,
        serviceId: activeTab === 'sources' ? 'all' : serviceId,
        freshnessFilter,
        query: sourceQuery,
      }),
    [evaluatedSources, stateCode, departmentId, serviceId, activeTab, freshnessFilter, sourceQuery]
  );

  const activeStateProfile = useMemo(
    () => STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[STATE_PROFILES.length - 1],
    [stateCode]
  );

  const authoritySummary = useMemo(
    () =>
      buildAuthoritySummary({
        stateCode,
        customStateName,
        district,
        departmentId,
        serviceId,
        evaluatedSources,
      }),
    [stateCode, customStateName, district, departmentId, serviceId, evaluatedSources]
  );

  const pathways = useMemo(
    () => getOrderedRegistrationPathways(serviceId, evaluatedSources),
    [serviceId, evaluatedSources]
  );

  const updateRoutes = useMemo(
    () => getUpdateRoutes(evaluatedSources, serviceId),
    [evaluatedSources, serviceId]
  );

  const checklistState = useMemo(
    () => buildFamilyChecklistState(completedChecklistIds),
    [completedChecklistIds]
  );

  const eligibilityCheckResult = useMemo(
    () => detectsMedicalEligibilityRequest(eligibilityCheckText),
    [eligibilityCheckText]
  );

  const handleStateChange = (nextCode) => {
    setStateCode(nextCode);
    setDistrict('');
    if (nextCode !== 'other_state_ut') setCustomStateName('');
    setFormValues((prev) => ({
      ...prev,
      stateCode: nextCode,
      district: '',
      customStateName: nextCode === 'other_state_ut' ? prev.customStateName : '',
    }));
    const label = STATE_PROFILES.find((s) => s.code === nextCode)?.name || nextCode;
    setLiveMessage(`Jurisdiction changed to ${label}.`);
  };

  const handleTabKeyDown = (event, idx) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight') targetIdx = (idx + 1) % WORKFLOW_TABS.length;
    if (event.key === 'ArrowLeft')
      targetIdx = (idx - 1 + WORKFLOW_TABS.length) % WORKFLOW_TABS.length;
    if (event.key === 'Home') targetIdx = 0;
    if (event.key === 'End') targetIdx = WORKFLOW_TABS.length - 1;
    if (targetIdx === null) return;
    event.preventDefault();
    const nextTab = WORKFLOW_TABS[targetIdx];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
    setLiveMessage(`Switched to ${nextTab.label}.`);
  };

  const handleToggleChecklistItem = (id) => {
    setCompletedChecklistIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      setLiveMessage(
        `${exists ? 'Unchecked' : 'Checked'} checklist topic. ${next.length} of ${checklistState.totalCount} completed.`
      );
      return next;
    });
  };

  const handleFormChange = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    const validation = validateReferenceEntryInput(formValues);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setLiveMessage('Please fix the highlighted reminder form errors.');
      return;
    }

    const sanitized = buildSanitizedReferenceRecord(formValues, referenceDate);
    setReferenceNotes((prev) => [sanitized, ...prev]);
    setFormErrors({});
    setFormValues((prev) => ({
      ...prev,
      referenceLabel: '',
      referenceCode: '',
      note: '',
    }));
    setLiveMessage(
      sanitized.redactedCategories.length > 0
        ? `Reminder saved locally with sensitive data redacted (${sanitized.redactedCategories.join(', ')}).`
        : 'Masked local reminder saved.'
    );
  };

  const handleRemoveNote = (id) => {
    setReferenceNotes((prev) => prev.filter((n) => n.id !== id));
    setLiveMessage('Removed local reminder.');
  };

  const handleLoadSampleNotes = () => {
    setReferenceNotes((prev) => {
      const existingIds = new Set(prev.map((n) => n.id));
      const toAdd = SAMPLE_REFERENCE_NOTES.filter((s) => !existingIds.has(s.id));
      return [...toAdd, ...prev];
    });
    setLiveMessage('Loaded illustrative non-PII sample reminders.');
  };

  const handleTogglePersist = (enabled) => {
    setPersistLocally(enabled);
    if (!enabled) {
      clearSavedState();
      setLiveMessage('Browser persistence turned off and saved local data cleared.');
    } else {
      setLiveMessage('Opt-in browser persistence enabled for masked local data only.');
    }
  };

  const handleClearAll = () => {
    clearSavedState();
    setPersistLocally(false);
    setCompletedChecklistIds([]);
    setReferenceNotes([]);
    setFormErrors({});
    setEligibilityCheckText('');
    setLiveMessage('Cleared all local checklist selections and masked reminders.');
  };

  const handleResetFilters = () => {
    setSourceQuery('');
    setFreshnessFilter('all');
    setDepartmentId('all');
    setLiveMessage('Source filters reset.');
  };

  const handleDownloadText = () => {
    const content = buildPlainTextSummary({
      authoritySummary,
      checklistState,
      referenceNotes,
      referenceDate,
    });
    triggerDownload(
      'organ-donation-family-guide-summary.txt',
      content,
      'text/plain;charset=utf-8'
    );
    setLiveMessage('Downloaded plain-text family communication summary.');
  };

  const handleDownloadJson = () => {
    const content = buildRedactedJsonExport({
      authoritySummary,
      evaluatedSources,
      checklistState,
      referenceNotes,
      referenceDate,
    });
    triggerDownload(
      'organ-donation-navigator-redacted.json',
      content,
      'application/json;charset=utf-8'
    );
    setLiveMessage('Downloaded privacy-redacted JSON export.');
  };

  const handleDownloadCsv = () => {
    const content = buildSourcesCsvExport(filteredSources);
    triggerDownload(
      'organ-donation-official-sources.csv',
      content,
      'text/csv;charset=utf-8'
    );
    setLiveMessage('Downloaded official sources CSV export.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const effectiveViewState =
    viewState === 'ready' && initialSources.length === 0 ? 'empty' : viewState;

  return (
    <div className="odp-workspace">
      <a className="odp-skip-link" href="#odp-main-content">
        Skip to navigator content
      </a>

      <header className="odp-hero">
        <div className="odp-kicker-row">
          <p className="odp-kicker">
            Independent Civic Guide · Issue #6443 · Schema v{SCHEMA_VERSION}
          </p>
          <span className="odp-pill odp-pill-verified">
            Reference Verified: {referenceDate}
          </span>
          <span className="odp-pill">
            24x7 NOTTO Helpline: {CATALOG_METADATA.nationalHelpline}
          </span>
        </div>

        <h1>State Organ Donation Pledge Registration and Family Communication Navigator</h1>
        <p className="odp-lead">
          Plain-language guide explaining official organ and tissue donation pledge registration,
          identity requirements, record updates and withdrawal, and family communication steps
          across Indian states, districts, and departments.
        </p>

        <div className="odp-boundaries">
          <aside className="odp-boundary-box" aria-label="Non-submission boundary">
            <strong>No Government Submission or Status Verification</strong>
            {NON_CLAIM_NOTICES.NO_OFFICIAL_SUBMISSION}
          </aside>
          <aside
            className="odp-boundary-box odp-boundary-medical"
            aria-label="Medical eligibility boundary"
          >
            <strong>Medical Eligibility Decided by Authorized Professionals</strong>
            {NON_CLAIM_NOTICES.NO_MEDICAL_ELIGIBILITY}
          </aside>
        </div>

        <p className="odp-meta" style={{ marginTop: '0.75rem' }}>
          <Link to="/learn">Back to Learn Tools Index</Link>
        </p>
      </header>

      <main id="odp-main-content">
        {effectiveViewState === 'loading' && (
          <section className="odp-loading-state" role="status" aria-live="polite">
            <h2>Loading organ donation navigator</h2>
            <p>Preparing jurisdiction-specific authority links and verification dates…</p>
          </section>
        )}

        {effectiveViewState === 'error' && (
          <section className="odp-error-state" role="alert">
            <h2>Unable to load organ donation source directory</h2>
            <p>
              Official source data is temporarily unavailable. Call the 24x7 toll-free NOTTO
              helpline ({CATALOG_METADATA.nationalHelpline}) or visit{' '}
              <code>https://notto.mohfw.gov.in/</code> directly.
            </p>
            <div className="odp-actions" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="odp-btn"
                onClick={() => setViewState('ready')}
              >
                Retry Loading Built-In Directory
              </button>
            </div>
          </section>
        )}

        {effectiveViewState === 'empty' && (
          <section className="odp-empty" role="status">
            <h2>No official source records loaded</h2>
            <p>
              No source records are available for this view. This never means registration rules or
              authorities do not exist. Contact NOTTO ({CATALOG_METADATA.nationalHelpline}) or
              reload the built-in verified catalog.
            </p>
            <div className="odp-actions" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="odp-btn"
                onClick={() => setViewState('ready')}
              >
                Reload Directory
              </button>
            </div>
          </section>
        )}

        {effectiveViewState === 'ready' && (
          <>
            <section className="odp-panel odp-no-print" aria-label="Jurisdiction and service selectors">
              <div className="odp-selector-grid">
                <div className="odp-field">
                  <label htmlFor="nav-state">State / Union Territory</label>
                  <select
                    id="nav-state"
                    value={stateCode}
                    onChange={(e) => handleStateChange(e.target.value)}
                  >
                    {STATE_PROFILES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {stateCode === 'other_state_ut' && (
                  <div className="odp-field">
                    <label htmlFor="nav-custom-state">Enter Your State / UT</label>
                    <input
                      id="nav-custom-state"
                      type="text"
                      value={customStateName}
                      onChange={(e) => {
                        setCustomStateName(e.target.value);
                        setFormValues((prev) => ({ ...prev, customStateName: e.target.value }));
                      }}
                      placeholder="e.g., Assam or Chandigarh"
                    />
                  </div>
                )}

                <div className="odp-field">
                  <label htmlFor="nav-district">District (optional)</label>
                  <input
                    id="nav-district"
                    type="text"
                    list="odp-district-suggestions"
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setFormValues((prev) => ({ ...prev, district: e.target.value }));
                    }}
                    placeholder={
                      activeStateProfile.sampleDistricts.length > 0
                        ? `e.g., ${activeStateProfile.sampleDistricts[0]}`
                        : 'Enter your district name'
                    }
                  />
                  <datalist id="odp-district-suggestions">
                    {activeStateProfile.sampleDistricts.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                  <span className="odp-field-hint">
                    Supports any district — not restricted to example suggestions.
                  </span>
                </div>

                <div className="odp-field">
                  <label htmlFor="nav-department">Department / Authority Tier</label>
                  <select
                    id="nav-department"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                  >
                    {DEPARTMENT_TYPES.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="odp-field">
                  <label htmlFor="nav-service">What Do You Need Help Understanding?</label>
                  <select
                    id="nav-service"
                    value={serviceId}
                    onChange={(e) => {
                      setServiceId(e.target.value);
                      setFormValues((prev) => ({ ...prev, serviceId: e.target.value }));
                    }}
                  >
                    {SERVICE_TYPES.map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <nav aria-label="Workflow sections">
              <div role="tablist" className="odp-tablist" aria-label="Organ donation navigator steps">
                {WORKFLOW_TABS.map((tab, idx) => (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    id={`tab-${tab.id}`}
                    type="button"
                    role="tab"
                    className="odp-tab"
                    aria-selected={activeTab === tab.id}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={activeTab === tab.id ? 0 : -1}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setLiveMessage(`Opened ${tab.label}.`);
                    }}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </nav>

            <p className="odp-sr-live" role="status" aria-live="polite">
              {liveMessage}
            </p>

            {activeTab === 'authority' && (
              <AuthorityPanel
                authoritySummary={authoritySummary}
                conflictGroups={conflictGroups}
              />
            )}

            {activeTab === 'registration' && (
              <RegistrationPanel pathways={pathways} />
            )}

            {activeTab === 'updates' && (
              <UpdatesPanel updateRoutes={updateRoutes} />
            )}

            {activeTab === 'family' && (
              <FamilyPanel
                checklistState={checklistState}
                onToggleItem={handleToggleChecklistItem}
                referenceNotes={referenceNotes}
                formValues={formValues}
                formErrors={formErrors}
                onFormChange={handleFormChange}
                onFormSubmit={handleFormSubmit}
                onRemoveNote={handleRemoveNote}
                onLoadSampleNotes={handleLoadSampleNotes}
                eligibilityCheckText={eligibilityCheckText}
                onEligibilityCheckChange={setEligibilityCheckText}
                eligibilityCheckResult={eligibilityCheckResult}
                persistLocally={persistLocally}
                onTogglePersist={handleTogglePersist}
                onClearAll={handleClearAll}
                onDownloadText={handleDownloadText}
                onDownloadJson={handleDownloadJson}
                onPrint={handlePrint}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesPanel
                filteredSources={filteredSources}
                freshnessSummary={freshnessSummary}
                sourceQuery={sourceQuery}
                onSourceQueryChange={setSourceQuery}
                freshnessFilter={freshnessFilter}
                onFreshnessFilterChange={setFreshnessFilter}
                includeEdgeCases={includeEdgeCases}
                onToggleEdgeCases={setIncludeEdgeCases}
                onResetFilters={handleResetFilters}
                onDownloadCsv={handleDownloadCsv}
              />
            )}
          </>
        )}
      </main>

      <footer className="odp-footer">
        <p>
          <strong>Legal &amp; Verification Notice:</strong> {NON_CLAIM_NOTICES.NO_LEGAL_VERIFICATION}
        </p>
        <p>
          Contains zero real personal information. All sample notes are illustrative non-PII
          fixtures. Reference verification date: {referenceDate}.
        </p>
      </footer>
    </div>
  );
}
