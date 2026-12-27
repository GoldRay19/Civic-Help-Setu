import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_AND_LAW_RECORDS,
  CATALOG_REFERENCE_DATE,
  COVERAGE_OPTIONS,
  DISPUTE_GROUNDS,
  EMPLOYMENT_CATEGORIES,
  ESTIMATE_AND_DISPUTE_GUARDRAIL,
  JURISDICTION_PROFILES,
  PROVENANCE_TYPES,
  SEPARATION_REASONS,
  SEPARATION_REGIMES,
  SERVICE_PERIOD_CONCEPTS,
  URGENT_HELP_CALLOUT,
  WAGE_INPUT_CONCEPTS,
  WAGE_STRUCTURE_TYPES,
} from './catalog.js';
import {
  buildComplaintBrief,
  evaluateClaimTimelines,
  evaluateGratuityEstimate,
  exportAuthorityCatalogToCsv,
  filterAuthorityRecords,
  filterEscalationContacts,
  resolveAuthorityRecord,
  resolveDeadlineChecklist,
  resolveJurisdictionProfile,
  resolveStatutoryForms,
  validateClaimDraft,
} from './plannerEngine.js';
import { clearPlannerState, loadPlannerState, savePlannerState } from './storage.js';
import './planner.css';

const TABS = [
  { key: 'law_concepts', label: '1. Current Law: Service & Wage Inputs' },
  { key: 'eligibility_calc', label: '2. Eligibility & Indicative Calculator' },
  { key: 'forms_deadlines', label: '3. Forms, Authorities & Deadline Checklist' },
  { key: 'complaint_brief', label: '4. Non-Payment Complaint Brief Builder' },
];

function downloadFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function freshnessBadgeClass(status) {
  if (status === 'fresh') return 'grp-badge grp-badge-ok';
  if (status === 'aging') return 'grp-badge grp-badge-warn';
  return 'grp-badge grp-badge-bad';
}

export default function GratuityPlanner() {
  const [activeTab, setActiveTab] = useState('law_concepts');
  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState(
    JURISDICTION_PROFILES[0].id,
  );
  const [announcement, setAnnouncement] = useState('');

  // Tab 1: Law & Portal Catalog Filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [recordSearch, setRecordSearch] = useState('');

  // Tab 2: Eligibility & Indicative Calculator Inputs
  const [establishmentCoverage, setEstablishmentCoverage] = useState('covered_10_plus');
  const [employmentCategory, setEmploymentCategory] = useState('regular_employee');
  const [wageStructureType, setWageStructureType] = useState('monthly_rated_standard');
  const [separationReason, setSeparationReason] = useState('resignation');
  const [separationRegime, setSeparationRegime] = useState('on_or_after_2025_11_21');
  const [completedYears, setCompletedYears] = useState('5');
  const [extraMonths, setExtraMonths] = useState('7');
  const [extraDays, setExtraDays] = useState('0');
  const [workweekPattern, setWorkweekPattern] = useState('six_day');
  const [finalYearDaysWorked, setFinalYearDaysWorked] = useState('');
  const [breakInServiceStatus, setBreakInServiceStatus] = useState('none_or_statutory_leave');
  const [basicPlusDaInr, setBasicPlusDaInr] = useState('30000');
  const [retainingAllowanceInr, setRetainingAllowanceInr] = useState('0');
  const [excludedAllowancesInr, setExcludedAllowancesInr] = useState('20000');
  const [wageDisputeStatus, setWageDisputeStatus] = useState('clear_payslip');

  // Tab 3: Timeline Helper & Authority Directory Filters
  const [separationDateInput, setSeparationDateInput] = useState('');
  const [applicationDateInput, setApplicationDateInput] = useState('');
  const [escalationCategory, setEscalationCategory] = useState('all');
  const [escalationSearch, setEscalationSearch] = useState('');

  // Local-only checklist & brief builder state (persisted ONLY after user edits)
  const initialStored = useMemo(() => loadPlannerState('workspace').state || {}, []);
  const [checkedItemIds, setCheckedItemIds] = useState(() =>
    Array.isArray(initialStored.checkedItemIds) ? initialStored.checkedItemIds : [],
  );
  const [establishmentContext, setEstablishmentContext] = useState(() =>
    typeof initialStored.establishmentContext === 'string'
      ? initialStored.establishmentContext
      : '',
  );
  const [separationPeriod, setSeparationPeriod] = useState(() =>
    typeof initialStored.separationPeriod === 'string' ? initialStored.separationPeriod : '',
  );
  const [selectedGrounds, setSelectedGrounds] = useState(() =>
    Array.isArray(initialStored.selectedGrounds) ? initialStored.selectedGrounds : [],
  );
  const [factualSummary, setFactualSummary] = useState(() =>
    typeof initialStored.factualSummary === 'string' ? initialStored.factualSummary : '',
  );
  const [requestedRelief, setRequestedRelief] = useState(() =>
    typeof initialStored.requestedRelief === 'string' ? initialStored.requestedRelief : '',
  );
  const [hasUserMutated, setHasUserMutated] = useState(false);

  const [validationErrors, setValidationErrors] = useState([]);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [builderStatusMsg, setBuilderStatusMsg] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    savePlannerState('workspace', {
      checkedItemIds,
      establishmentContext,
      separationPeriod,
      selectedGrounds,
      factualSummary,
      requestedRelief,
    });
  }, [
    hasUserMutated,
    checkedItemIds,
    establishmentContext,
    separationPeriod,
    selectedGrounds,
    factualSummary,
    requestedRelief,
  ]);

  const activeJurisdiction = useMemo(
    () => resolveJurisdictionProfile(selectedJurisdictionId),
    [selectedJurisdictionId],
  );

  const resolvedRecords = useMemo(
    () =>
      AUTHORITY_AND_LAW_RECORDS.map((rec) =>
        resolveAuthorityRecord(rec, CATALOG_REFERENCE_DATE),
      ),
    [],
  );

  const filteredRecords = useMemo(
    () =>
      filterAuthorityRecords(resolvedRecords, {
        category: categoryFilter,
        provenanceType: provenanceFilter,
        freshness: freshnessFilter,
        query: recordSearch,
      }),
    [resolvedRecords, categoryFilter, provenanceFilter, freshnessFilter, recordSearch],
  );

  const estimateResult = useMemo(
    () =>
      evaluateGratuityEstimate({
        establishmentCoverage,
        employmentCategory,
        wageStructureType,
        separationReason,
        separationRegime,
        completedYears,
        extraMonths,
        extraDays,
        workweekPattern,
        finalYearDaysWorked,
        breakInServiceStatus,
        basicPlusDaInr,
        retainingAllowanceInr,
        excludedAllowancesInr,
        wageDisputeStatus,
      }),
    [
      establishmentCoverage,
      employmentCategory,
      wageStructureType,
      separationReason,
      separationRegime,
      completedYears,
      extraMonths,
      extraDays,
      workweekPattern,
      finalYearDaysWorked,
      breakInServiceStatus,
      basicPlusDaInr,
      retainingAllowanceInr,
      excludedAllowancesInr,
      wageDisputeStatus,
    ],
  );

  const timelineEvaluation = useMemo(
    () =>
      evaluateClaimTimelines({
        separationDate: separationDateInput,
        applicationDate: applicationDateInput,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [separationDateInput, applicationDateInput],
  );

  const statutoryForms = useMemo(() => resolveStatutoryForms(), []);
  const checklistItems = useMemo(() => resolveDeadlineChecklist(), []);

  const checklistByStage = useMemo(() => {
    const groups = new Map();
    for (const item of checklistItems) {
      if (!groups.has(item.stage)) groups.set(item.stage, []);
      groups.get(item.stage).push(item);
    }
    return [...groups.entries()];
  }, [checklistItems]);

  const checklistCompletionPct = useMemo(() => {
    if (!checklistItems.length) return 0;
    return Math.round((checkedItemIds.length / checklistItems.length) * 100);
  }, [checkedItemIds.length, checklistItems.length]);

  const filteredContacts = useMemo(
    () =>
      filterEscalationContacts({
        jurisdictionId: selectedJurisdictionId,
        category: escalationCategory,
        query: escalationSearch,
      }),
    [selectedJurisdictionId, escalationCategory, escalationSearch],
  );

  function selectTab(key) {
    setActiveTab(key);
    const tab = TABS.find((t) => t.key === key);
    if (tab) setAnnouncement(`Switched to ${tab.label}`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      selectTab(targetTab.key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function toggleChecklistItem(id) {
    setHasUserMutated(true);
    setCheckedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleDisputeGround(id) {
    setHasUserMutated(true);
    setSelectedGrounds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  }

  function handleImportToBrief() {
    setHasUserMutated(true);
    if (timelineEvaluation.hasValidSeparationDate && !separationPeriod) {
      setSeparationPeriod(
        `Separation ${timelineEvaluation.milestones.separationDate} (30-day payout due ${timelineEvaluation.milestones.employerPayoutDeadline})`,
      );
    }
    selectTab('complaint_brief');
    setBuilderStatusMsg(
      `Imported ${checkedItemIds.length} checklist item(s) and your eligibility/estimate status into the brief builder.`,
    );
  }

  function handleGenerateBrief(event) {
    event.preventDefault();
    const draft = {
      establishmentContext,
      separationPeriod,
      selectedGrounds,
      factualSummary,
      requestedRelief,
      checkedItemIds,
    };
    const check = validateClaimDraft(draft);
    if (!check.valid) {
      setValidationErrors(check.errors);
      setGeneratedBrief('');
      setBuilderStatusMsg('Please fix the validation issues before generating the brief.');
      return;
    }
    setValidationErrors([]);
    const brief = buildComplaintBrief(draft, estimateResult, activeJurisdiction);
    setGeneratedBrief(brief);
    setBuilderStatusMsg('Generated local PII-scrubbed Gratuity Complaint Preparation Brief.');
  }

  async function handleCopyBrief() {
    if (!generatedBrief) return;
    try {
      await navigator.clipboard.writeText(generatedBrief);
      setBuilderStatusMsg('Brief copied to clipboard.');
    } catch {
      setBuilderStatusMsg('Clipboard access unavailable; use Download .txt Brief instead.');
    }
  }

  function handleClearLocalDraft() {
    clearPlannerState('workspace');
    setHasUserMutated(false);
    setCheckedItemIds([]);
    setEstablishmentContext('');
    setSeparationPeriod('');
    setSelectedGrounds([]);
    setFactualSummary('');
    setRequestedRelief('');
    setValidationErrors([]);
    setGeneratedBrief('');
    setBuilderStatusMsg('Cleared local planner checklist and draft from browser storage.');
  }

  return (
    <div className="grp-page">
      <Link to="/learn" className="grp-breadcrumb">
        ← Back to Civic Learning Tools
      </Link>

      <header className="grp-header">
        <span className="grp-kicker">Labour Rights &amp; Social Security Guide</span>
        <h1>Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner</h1>
        <p className="grp-subtitle">
          Understand service-period and wage-input concepts under the{' '}
          <strong>Code on Social Security, 2020</strong> (effective 21 Nov 2025) and{' '}
          <strong>Social Security (Central) Rules, 2026</strong> alongside legacy{' '}
          <strong>Payment of Gratuity Act, 1972</strong> cross-references, check whether an
          indicative calculation is supported, and prepare a Form IV / Form VI (or Form N)
          complaint plan for delayed or unpaid gratuity.
        </p>
      </header>

      <section className="grp-urgent-banner" aria-label="Urgent legal aid and scam safety notice">
        <strong>{URGENT_HELP_CALLOUT.title}</strong>
        <p>{URGENT_HELP_CALLOUT.instruction}</p>
        <div className="grp-chip-row">
          {URGENT_HELP_CALLOUT.numbers.map((item) => (
            <span key={item} className="grp-chip">
              {item}
            </span>
          ))}
        </div>
      </section>

      <section className="grp-guardrail-banner" aria-label="Estimate and competent authority notice">
        {ESTIMATE_AND_DISPUTE_GUARDRAIL}
      </section>

      <div className="grp-card" style={{ marginBottom: '1.25rem' }}>
        <div className="grp-grid-2">
          <div className="grp-field">
            <label htmlFor="grp-jurisdiction-select">
              Jurisdiction Sphere (Central vs State Labour Authority)
            </label>
            <select
              id="grp-jurisdiction-select"
              className="grp-select"
              value={selectedJurisdictionId}
              onChange={(e) => setSelectedJurisdictionId(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <strong>Competent / Controlling Authority:</strong>{' '}
            <span>{activeJurisdiction.competentAuthorityTitle}</span>
            <p className="grp-muted" style={{ margin: '0.35rem 0 0' }}>
              {activeJurisdiction.rulesNote}
            </p>
            {activeJurisdiction.isFallbackUnavailable ? (
              <p className="grp-alert-warn" style={{ margin: '0.5rem 0 0' }}>
                State-specific portal URL is not stored for Other State / UT — verify your own
                state Labour Commissioner directory via{' '}
                <a
                  href="https://labour.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grp-link"
                >
                  labour.gov.in
                </a>{' '}
                and never substitute another state&apos;s portal.
              </p>
            ) : (
              <div className="grp-chip-row">
                {activeJurisdiction.safePrimaryPortalUrl && (
                  <a
                    href={activeJurisdiction.safePrimaryPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grp-link"
                  >
                    {activeJurisdiction.primaryPortalLabel}
                  </a>
                )}
                {activeJurisdiction.safeSecondaryPortalUrl && (
                  <a
                    href={activeJurisdiction.safeSecondaryPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grp-link"
                  >
                    {activeJurisdiction.secondaryPortalLabel}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grp-tablist" role="tablist" aria-label="Gratuity planner sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`grp-tab-${tab.key}`}
            type="button"
            role="tab"
            className="grp-tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`grp-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            onClick={() => selectTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grp-sr-only" aria-live="polite">
        {announcement}
      </div>

      {/* TAB 1: Current Law — Service Period & Wage Inputs */}
      {activeTab === 'law_concepts' && (
        <section
          id="grp-panel-law_concepts"
          role="tabpanel"
          aria-labelledby="grp-tab-law_concepts"
          className="grp-panel"
        >
          <div className="grp-card">
            <h2>Service-Period &amp; Continuous-Service Rules (Current Law)</h2>
            <p className="grp-muted" style={{ marginBottom: '0.85rem' }}>
              Effective <strong>21 November 2025</strong>, gratuity is governed by{' '}
              <strong>Chapter V (Sections 53–58) of the Code on Social Security, 2020</strong>{' '}
              (with <strong>Social Security (Central) Rules, 2026</strong> notified via G.S.R.
              344(E) on 8 May 2026). Earlier separations remain cross-referenced with the{' '}
              <strong>Payment of Gratuity Act, 1972</strong>.
            </p>
            <div className="grp-grid-2">
              {SERVICE_PERIOD_CONCEPTS.map((concept) => (
                <article key={concept.id} className="grp-card">
                  <h3>{concept.title}</h3>
                  <p className="grp-muted" style={{ margin: '0 0 0.45rem' }}>
                    {concept.statutoryRef}
                  </p>
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>{concept.summary}</p>
                  <p className="grp-alert-warn" style={{ margin: 0 }}>
                    <strong>Watchout:</strong> {concept.keyWatchout}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="grp-card">
            <h2>Wage-Input Concepts &amp; the 50% Exclusion Cap</h2>
            <div className="grp-grid-2">
              {WAGE_INPUT_CONCEPTS.map((concept) => (
                <article key={concept.id} className="grp-card">
                  <h3>{concept.title}</h3>
                  <p className="grp-muted" style={{ margin: '0 0 0.45rem' }}>
                    {concept.statutoryRef}
                  </p>
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>{concept.summary}</p>
                  <p className="grp-muted" style={{ margin: 0 }}>
                    <strong>Note:</strong> {concept.ruleNote}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="grp-card">
            <div className="grp-btn-row" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <h2 style={{ margin: 0 }}>Official Statutes, Ministry Portals &amp; Illustrative Demos</h2>
              <button
                type="button"
                className="grp-btn"
                onClick={() =>
                  downloadFile(
                    'gratuity-official-sources.csv',
                    exportAuthorityCatalogToCsv(filteredRecords),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Export Filtered Catalog CSV
              </button>
            </div>
            <div className="grp-grid-3" style={{ marginBottom: '0.9rem' }}>
              <div className="grp-field">
                <label htmlFor="grp-filter-provenance">Source Provenance</label>
                <select
                  id="grp-filter-provenance"
                  className="grp-select"
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                >
                  <option value="all">All (Official Portals &amp; Illustrative Demos)</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>
                    Official Statutes &amp; Government Portals Only
                  </option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    [Illustrative Demo] Walkthroughs Only
                  </option>
                </select>
              </div>
              <div className="grp-field">
                <label htmlFor="grp-filter-category">Category</label>
                <select
                  id="grp-filter-category"
                  className="grp-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  <option value="statute_rules">Statutes &amp; Gazette Rules</option>
                  <option value="official_guidance">Ministry &amp; PIB Guidance</option>
                  <option value="filing_portal">Claim &amp; Escalation Portals</option>
                  <option value="legal_aid">Free Legal Aid</option>
                  <option value="illustrative_walkthrough">Illustrative Demos</option>
                </select>
              </div>
              <div className="grp-field">
                <label htmlFor="grp-filter-freshness">Verification Freshness</label>
                <select
                  id="grp-filter-freshness"
                  className="grp-select"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">All Freshness States</option>
                  <option value="fresh">Fresh (&le; 90 days)</option>
                  <option value="aging">Aging (91–180 days)</option>
                  <option value="stale">Stale (&gt; 180 days)</option>
                </select>
              </div>
              <div className="grp-field">
                <label htmlFor="grp-filter-search">Search Law / Portal Records</label>
                <input
                  id="grp-filter-search"
                  type="text"
                  className="grp-input"
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder="e.g. 2(88), FTE, Form VI, SAMADHAN..."
                />
              </div>
            </div>

            <div className="grp-grid-2">
              {filteredRecords.map((rec) => (
                <article key={rec.id} className="grp-card">
                  <div className="grp-chip-row" style={{ marginTop: 0, marginBottom: '0.45rem' }}>
                    {rec.isIllustrativeDemo ? (
                      <span className="grp-badge grp-badge-demo">Illustrative Demo</span>
                    ) : (
                      <span className="grp-badge grp-badge-ok">Official Source</span>
                    )}
                    <span className={freshnessBadgeClass(rec.freshness.status)}>
                      {rec.freshness.label}
                    </span>
                  </div>
                  <h3>{rec.title}</h3>
                  <p className="grp-muted" style={{ margin: '0 0 0.4rem' }}>
                    <strong>Reference:</strong> {rec.ruleReference} · <strong>Published:</strong>{' '}
                    {rec.publishedDateDisplay} · <strong>Verified:</strong> {rec.lastVerifiedDate}
                  </p>
                  <p style={{ margin: '0 0 0.55rem', fontSize: '0.9rem' }}>{rec.summary}</p>
                  {rec.safeOfficialUrl ? (
                    <a
                      href={rec.safeOfficialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grp-link"
                    >
                      Visit {rec.portalAuthority}
                    </a>
                  ) : (
                    <span className="grp-muted">Official URL unavailable</span>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: Eligibility Check & Indicative Calculator */}
      {activeTab === 'eligibility_calc' && (
        <section
          id="grp-panel-eligibility_calc"
          role="tabpanel"
          aria-labelledby="grp-tab-eligibility_calc"
          className="grp-panel"
        >
          <div className="grp-card">
            <h2>Eligibility, Supported-Rule Gate &amp; Indicative Calculation Inputs</h2>
            <p className="grp-muted" style={{ marginBottom: '0.9rem' }}>
              An indicative rupee calculation is displayed <strong>only</strong> when all required
              inputs are valid and your scenario matches a supported statutory rule. Unsupported,
              incomplete, or disputed cases suppress the rupee figure and route you to the
              Competent Authority and free legal aid.
            </p>

            <div className="grp-grid-2">
              <div className="grp-field">
                <label htmlFor="grp-calc-coverage">Establishment Headcount / Coverage</label>
                <select
                  id="grp-calc-coverage"
                  className="grp-select"
                  value={establishmentCoverage}
                  onChange={(e) => setEstablishmentCoverage(e.target.value)}
                >
                  {COVERAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-category">Employment Category</label>
                <select
                  id="grp-calc-category"
                  className="grp-select"
                  value={employmentCategory}
                  onChange={(e) => setEmploymentCategory(e.target.value)}
                >
                  {EMPLOYMENT_CATEGORIES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-wage-structure">Wage &amp; Formula Structure</label>
                <select
                  id="grp-calc-wage-structure"
                  className="grp-select"
                  value={wageStructureType}
                  onChange={(e) => setWageStructureType(e.target.value)}
                >
                  {WAGE_STRUCTURE_TYPES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-separation-reason">Reason for Separation</label>
                <select
                  id="grp-calc-separation-reason"
                  className="grp-select"
                  value={separationReason}
                  onChange={(e) => setSeparationReason(e.target.value)}
                >
                  {SEPARATION_REASONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-regime">Separation Date / Legal Regime</label>
                <select
                  id="grp-calc-regime"
                  className="grp-select"
                  value={separationRegime}
                  onChange={(e) => setSeparationRegime(e.target.value)}
                >
                  {SEPARATION_REGIMES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-workweek">Establishment Workweek (Section 54)</label>
                <select
                  id="grp-calc-workweek"
                  className="grp-select"
                  value={workweekPattern}
                  onChange={(e) => setWorkweekPattern(e.target.value)}
                >
                  <option value="six_day">6-Day Week (240 days continuous-service rule)</option>
                  <option value="five_day_or_mine">
                    5-Day Week / Underground Mine (190 days continuous-service rule)
                  </option>
                </select>
              </div>
            </div>

            <div className="grp-grid-3" style={{ marginTop: '0.9rem' }}>
              <div className="grp-field">
                <label htmlFor="grp-calc-years">Completed Years of Service</label>
                <input
                  id="grp-calc-years"
                  type="number"
                  min="0"
                  max="70"
                  className="grp-input"
                  value={completedYears}
                  onChange={(e) => setCompletedYears(e.target.value)}
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-months">Additional Completed Months (0–11)</label>
                <input
                  id="grp-calc-months"
                  type="number"
                  min="0"
                  max="11"
                  className="grp-input"
                  value={extraMonths}
                  onChange={(e) => setExtraMonths(e.target.value)}
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-days">Remaining Days Beyond Months (0–364)</label>
                <input
                  id="grp-calc-days"
                  type="number"
                  min="0"
                  max="364"
                  className="grp-input"
                  value={extraDays}
                  onChange={(e) => setExtraDays(e.target.value)}
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-final-days">
                  Days Actually Worked in Final Year (Optional; Needed for 4-Yr / 2-Yr Borderline)
                </label>
                <input
                  id="grp-calc-final-days"
                  type="number"
                  min="0"
                  max="366"
                  className="grp-input"
                  value={finalYearDaysWorked}
                  onChange={(e) => setFinalYearDaysWorked(e.target.value)}
                  placeholder="e.g. 240 or 190"
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-break">Service Continuity Status</label>
                <select
                  id="grp-calc-break"
                  className="grp-select"
                  value={breakInServiceStatus}
                  onChange={(e) => setBreakInServiceStatus(e.target.value)}
                >
                  <option value="none_or_statutory_leave">
                    Uninterrupted / Sanctioned Leave / Lay-off Only
                  </option>
                  <option value="unverified_break_in_service">
                    Disputed Break in Service / Unverified Attendance Logs
                  </option>
                </select>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-wage-dispute">Payslip &amp; Wage Component Clarity</label>
                <select
                  id="grp-calc-wage-dispute"
                  className="grp-select"
                  value={wageDisputeStatus}
                  onChange={(e) => setWageDisputeStatus(e.target.value)}
                >
                  <option value="clear_payslip">
                    Clear Payslip Breakup (Basic + DA + Allowances Verified)
                  </option>
                  <option value="disputed_components">
                    Disputed Wage Split / Contested Allowances
                  </option>
                </select>
              </div>
            </div>

            <div className="grp-grid-3" style={{ marginTop: '0.9rem' }}>
              <div className="grp-field">
                <label htmlFor="grp-calc-basic-da">
                  Last-Drawn Monthly Basic Pay + Dearness Allowance (₹)
                </label>
                <input
                  id="grp-calc-basic-da"
                  type="number"
                  min="0"
                  className="grp-input"
                  value={basicPlusDaInr}
                  onChange={(e) => setBasicPlusDaInr(e.target.value)}
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-retaining">Retaining Allowance (₹, if any)</label>
                <input
                  id="grp-calc-retaining"
                  type="number"
                  min="0"
                  className="grp-input"
                  value={retainingAllowanceInr}
                  onChange={(e) => setRetainingAllowanceInr(e.target.value)}
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-calc-excluded">
                  Monthly Excluded Allowances (HRA, Conveyance, Special Allowances, etc., ₹)
                </label>
                <input
                  id="grp-calc-excluded"
                  type="number"
                  min="0"
                  className="grp-input"
                  value={excludedAllowancesInr}
                  onChange={(e) => setExcludedAllowancesInr(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grp-card" aria-live="polite">
            {estimateResult.showIndicativeCalculation ? (
              <div className="grp-estimate-box">
                <span className="grp-badge grp-badge-ok">INDICATIVE ESTIMATE ONLY</span>
                <h2 style={{ marginTop: '0.5rem' }}>{estimateResult.headline}</h2>
                <p className="grp-muted" style={{ margin: '0.25rem 0' }}>
                  {estimateResult.estimateLabel}
                </p>
                <div className="grp-estimate-amount">
                  ₹{estimateResult.indicativeGratuityInr.toLocaleString('en-IN')}
                </div>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.92rem' }}>
                  <strong>Formula:</strong> {estimateResult.formulaSummary}
                  {estimateResult.cappedAtCeiling &&
                    ` (Unclamped ₹${estimateResult.unclampedAmountInr.toLocaleString('en-IN')} capped at ₹20,00,000 statutory ceiling)`}
                </p>
                <div className="grp-grid-2" style={{ marginTop: '0.75rem' }}>
                  <div className="grp-card">
                    <h3>Service Period Count</h3>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>
                      {estimateResult.serviceBreakdown.eligibilityBasis}
                    </p>
                    <p className="grp-muted" style={{ margin: 0 }}>
                      Input: {estimateResult.serviceBreakdown.rawYears} yr(s),{' '}
                      {estimateResult.serviceBreakdown.rawMonths} mo(s),{' '}
                      {estimateResult.serviceBreakdown.rawDays} day(s) → Counted Years:{' '}
                      <strong>{estimateResult.serviceBreakdown.countedYears}</strong>{' '}
                      {estimateResult.serviceBreakdown.roundsUpOverSixMonths
                        ? '(rounded up because remainder exceeds 6 months)'
                        : '(not rounded up)'}
                    </p>
                  </div>
                  <div className="grp-card">
                    <h3>Wage Base &amp; 50% Rule Check</h3>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>
                      Core Wages (Basic + DA + Retaining): ₹
                      {estimateResult.wageBreakdown.coreWagesInr.toLocaleString('en-IN')} · Excluded
                      Allowances: ₹
                      {estimateResult.wageBreakdown.excludedAllowancesInr.toLocaleString('en-IN')}
                    </p>
                    <p className="grp-muted" style={{ margin: 0 }}>
                      {estimateResult.wageBreakdown.addBackApplied
                        ? `50% Cap Add-Back Applied (+₹${estimateResult.wageBreakdown.excessAddedBackInr.toLocaleString('en-IN')} added back under Sec. 2(88)) → Effective Wage Base: ₹${estimateResult.wageBreakdown.effectiveMonthlyWagesInr.toLocaleString('en-IN')}`
                        : `No add-back triggered → Effective Wage Base: ₹${estimateResult.wageBreakdown.effectiveMonthlyWagesInr.toLocaleString('en-IN')}`}
                    </p>
                  </div>
                </div>
                <p className="grp-alert-warn" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                  {estimateResult.authorityGuidance}
                </p>
              </div>
            ) : (
              <div
                className={
                  estimateResult.directToAuthorityAndLegalAid
                    ? 'grp-alert-error'
                    : 'grp-alert-warn'
                }
              >
                <span className="grp-badge grp-badge-bad">
                  {estimateResult.directToAuthorityAndLegalAid
                    ? 'CALCULATION WITHHELD — AUTHORITY / LEGAL AID REVIEW'
                    : 'ESTIMATE NOT SHOWN'}
                </span>
                <h2 style={{ marginTop: '0.5rem' }}>{estimateResult.headline}</h2>
                <ul style={{ margin: '0.4rem 0 0.6rem', paddingLeft: '1.25rem' }}>
                  {estimateResult.reasons.map((reason) => (
                    <li key={reason} style={{ marginBottom: '0.35rem' }}>
                      {reason}
                    </li>
                  ))}
                </ul>
                <p style={{ margin: '0 0 0.6rem' }}>
                  <strong>Next Step:</strong> {estimateResult.authorityGuidance}
                </p>
                {estimateResult.directToAuthorityAndLegalAid && (
                  <div className="grp-chip-row">
                    <a
                      href="https://samadhan.labour.gov.in/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grp-link"
                    >
                      File / Track Claim on SAMADHAN
                    </a>
                    <a
                      href="https://nalsa.gov.in/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grp-link"
                    >
                      NALSA Free Legal Aid (15100)
                    </a>
                    {activeJurisdiction.safePrimaryPortalUrl && (
                      <a
                        href={activeJurisdiction.safePrimaryPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="grp-link"
                      >
                        {activeJurisdiction.primaryPortalLabel}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: Statutory Forms, Authority Links & Deadline Checklist */}
      {activeTab === 'forms_deadlines' && (
        <section
          id="grp-panel-forms_deadlines"
          role="tabpanel"
          aria-labelledby="grp-tab-forms_deadlines"
          className="grp-panel"
        >
          <div className="grp-card">
            <h2>Statutory Gratuity Forms (Current 2026 Rules &amp; Legacy 1972 Equivalents)</h2>
            <p className="grp-muted" style={{ marginBottom: '0.75rem' }}>
              Check your jurisdiction sphere: Central Sphere establishments follow{' '}
              <strong>Social Security (Central) Rules, 2026</strong> (Forms III–VI before the
              Competent Authority), while pre-21 Nov 2025 claims or transitioning state rules may
              refer to legacy Forms F, I–O, and T before the Controlling Authority.
            </p>
            <div className="grp-table-wrap">
              <table className="grp-table">
                <thead>
                  <tr>
                    <th>Current Central Rules Form (2026)</th>
                    <th>Legacy 1972 Rules Form</th>
                    <th>Purpose &amp; Who Files</th>
                    <th>Statutory Timeline</th>
                    <th>Official Source</th>
                  </tr>
                </thead>
                <tbody>
                  {statutoryForms.map((form) => (
                    <tr key={form.id}>
                      <td>
                        <strong>{form.currentForm}</strong>
                      </td>
                      <td>{form.legacyForm}</td>
                      <td>
                        <div>{form.purpose}</div>
                        <div className="grp-muted">{form.whoFiles}</div>
                      </td>
                      <td>{form.timeline}</td>
                      <td>
                        {form.safeAuthorityUrl ? (
                          <a
                            href={form.safeAuthorityUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="grp-link"
                          >
                            {form.authorityLabel}
                          </a>
                        ) : (
                          'Unavailable'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grp-card">
            <h2>Statutory Deadline Window Helper (Non-Binding Reference)</h2>
            <div className="grp-grid-2" style={{ marginBottom: '0.8rem' }}>
              <div className="grp-field">
                <label htmlFor="grp-tl-separation-date">
                  Separation / Payable Date (YYYY-MM-DD, Optional)
                </label>
                <input
                  id="grp-tl-separation-date"
                  type="date"
                  className="grp-input"
                  value={separationDateInput}
                  onChange={(e) => setSeparationDateInput(e.target.value)}
                />
              </div>
              <div className="grp-field">
                <label htmlFor="grp-tl-application-date">
                  Form IV / Form I Submission Date (YYYY-MM-DD, Optional)
                </label>
                <input
                  id="grp-tl-application-date"
                  type="date"
                  className="grp-input"
                  value={applicationDateInput}
                  onChange={(e) => setApplicationDateInput(e.target.value)}
                />
              </div>
            </div>
            {timelineEvaluation.hasValidSeparationDate ? (
              <div className="grp-alert-ok">
                <p style={{ margin: '0 0 0.45rem' }}>
                  <strong>30-Day Employer Payout Deadline:</strong>{' '}
                  {timelineEvaluation.milestones.employerPayoutDeadline} ·{' '}
                  <strong>Recommended Form IV Application By:</strong>{' '}
                  {timelineEvaluation.milestones.employeeApplicationRecommendedBy}
                  {timelineEvaluation.milestones.employerNoticeDeadline && (
                    <>
                      {' '}
                      · <strong>15-Day Form V Employer Notice Due:</strong>{' '}
                      {timelineEvaluation.milestones.employerNoticeDeadline}
                    </>
                  )}
                </p>
                <p style={{ margin: '0 0 0.45rem' }}>
                  <strong>If unpaid by Day 30 (Cause Date):</strong> Legacy Form N reference{' '}
                  {timelineEvaluation.milestones.legacyFormNFromDay31} (90 days) · Central Rules
                  Form VI reference {timelineEvaluation.milestones.centralRulesFormViFromDay31} (180
                  days).
                </p>
                <p style={{ margin: 0 }}>{timelineEvaluation.guidanceNote}</p>
              </div>
            ) : (
              <p className="grp-muted" style={{ margin: 0 }}>
                {timelineEvaluation.message}
              </p>
            )}
          </div>

          <div className="grp-card">
            <div
              className="grp-btn-row"
              style={{ justifyContent: 'space-between', marginBottom: '0.85rem' }}
            >
              <div>
                <h2 style={{ margin: 0 }}>
                  Non-Payment &amp; Claim Deadline Checklist ({checkedItemIds.length}/
                  {checklistItems.length} · {checklistCompletionPct}%)
                </h2>
                <p className="grp-muted" style={{ margin: '0.25rem 0 0' }}>
                  Saved locally in your browser only when you check items or edit your draft.
                </p>
              </div>
              <button
                type="button"
                className="grp-btn grp-btn-primary"
                onClick={handleImportToBrief}
              >
                Use Checked Items in Complaint Brief
              </button>
            </div>

            {checklistByStage.map(([stage, items]) => (
              <div key={stage} style={{ marginBottom: '1rem' }}>
                <h3>{stage}</h3>
                <div className="grp-panel" style={{ gap: '0.55rem' }}>
                  {items.map((item) => (
                    <label key={item.id} className="grp-check-item">
                      <input
                        type="checkbox"
                        checked={checkedItemIds.includes(item.id)}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{item.label}</div>
                        <div className="grp-muted">
                          Window: {item.deadlineWindow} · Ref: {item.documentRef}{' '}
                          {item.safeSourceUrl && (
                            <a
                              href={item.safeSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="grp-link"
                            >
                              Official Source
                            </a>
                          )}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grp-card">
            <h2>Competent Authority, SAMADHAN &amp; Legal Aid Directory</h2>
            <div className="grp-grid-2" style={{ marginBottom: '0.9rem' }}>
              <div className="grp-field">
                <label htmlFor="grp-esc-category">Filter Authority Channel</label>
                <select
                  id="grp-esc-category"
                  className="grp-select"
                  value={escalationCategory}
                  onChange={(e) => setEscalationCategory(e.target.value)}
                >
                  <option value="all">All Channels for Selected Jurisdiction</option>
                  <option value="competent_authority">Competent / Controlling Authority (SAMADHAN / CLC)</option>
                  <option value="state_labour">State Labour Commissioner Portals</option>
                  <option value="legal_aid">Free Legal Aid (NALSA 15100)</option>
                  <option value="grievance_transparency">CPGRAMS &amp; Transparency</option>
                  <option value="fraud_safety">Cyber Fraud Helpline (1930)</option>
                </select>
              </div>
              <div className="grp-field">
                <label htmlFor="grp-esc-search">Search Authority Directory</label>
                <input
                  id="grp-esc-search"
                  type="text"
                  className="grp-input"
                  value={escalationSearch}
                  onChange={(e) => setEscalationSearch(e.target.value)}
                  placeholder="Search SAMADHAN, NALSA, CLC..."
                />
              </div>
            </div>
            <div className="grp-grid-2">
              {filteredContacts.map((contact) => (
                <article key={contact.id} className="grp-card">
                  <h3>{contact.name}</h3>
                  <p className="grp-muted" style={{ margin: '0 0 0.35rem' }}>
                    {contact.authority} · {contact.helpline}
                  </p>
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>{contact.whenToUse}</p>
                  {contact.safeOfficialUrl ? (
                    <a
                      href={contact.safeOfficialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grp-link"
                    >
                      Open Official Portal
                    </a>
                  ) : (
                    <span className="grp-muted">Official URL unavailable</span>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: Non-Payment Complaint Brief Builder */}
      {activeTab === 'complaint_brief' && (
        <section
          id="grp-panel-complaint_brief"
          role="tabpanel"
          aria-labelledby="grp-tab-complaint_brief"
          className="grp-panel"
        >
          <div className="grp-card">
            <h2>Non-Payment / Disputed Gratuity Complaint Preparation Brief</h2>
            <p className="grp-muted" style={{ marginBottom: '0.85rem' }}>
              Prepare a structured factual summary for Form IV / Form VI (or Form I / Form N)
              filing on SAMADHAN or before your State Labour Authority. Never type personal
              identifiers (phone numbers, email, Aadhaar, PAN, IFSC, bank account numbers, UPI, or
              passwords) into this local draft.
            </p>

            <form onSubmit={handleGenerateBrief} className="grp-panel">
              <div className="grp-grid-2">
                <div className="grp-field">
                  <label htmlFor="grp-draft-context">
                    Role &amp; Establishment Sector / City (No Personal Names or IDs)
                  </label>
                  <input
                    id="grp-draft-context"
                    type="text"
                    className="grp-input"
                    value={establishmentContext}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setEstablishmentContext(e.target.value);
                    }}
                    placeholder="e.g. Senior Technician, Manufacturing Unit, Pune"
                  />
                </div>
                <div className="grp-field">
                  <label htmlFor="grp-draft-period">Separation &amp; Notice Dates Reference</label>
                  <input
                    id="grp-draft-period"
                    type="text"
                    className="grp-input"
                    value={separationPeriod}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setSeparationPeriod(e.target.value);
                    }}
                    placeholder="e.g. Relieved 31 Oct 2026; Form IV sent 05 Nov 2026"
                  />
                </div>
              </div>

              <div>
                <strong style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.9rem' }}>
                  Dispute / Non-Payment Grounds
                </strong>
                <div className="grp-grid-2">
                  {DISPUTE_GROUNDS.map((ground) => (
                    <label key={ground.id} className="grp-check-item">
                      <input
                        id={`grp-ground-${ground.id}`}
                        type="checkbox"
                        checked={selectedGrounds.includes(ground.id)}
                        onChange={() => toggleDisputeGround(ground.id)}
                      />
                      <span>{ground.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grp-field">
                <label htmlFor="grp-draft-summary">
                  Factual Chronology (Tenure, Payslip Wage Split, Application &amp; Employer Reply)
                </label>
                <textarea
                  id="grp-draft-summary"
                  className="grp-textarea"
                  value={factualSummary}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setFactualSummary(e.target.value);
                  }}
                  placeholder="Describe service dates, Basic+DA & allowance split, date Form IV/I was sent, and whether Form V/L-M or payout arrived within 30 days."
                />
              </div>

              <div className="grp-field">
                <label htmlFor="grp-draft-relief">
                  Relief / Competent Authority Direction Requested (Optional)
                </label>
                <textarea
                  id="grp-draft-relief"
                  className="grp-textarea"
                  value={requestedRelief}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setRequestedRelief(e.target.value);
                  }}
                  placeholder="Leave blank for standard statutory gratuity + Section 56(3) simple interest request."
                />
              </div>

              {validationErrors.length > 0 && (
                <div className="grp-alert-error" role="alert">
                  <strong>Fix the following before generating your brief:</strong>
                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                    {validationErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {builderStatusMsg && (
                <div className="grp-alert-ok" role="status">
                  {builderStatusMsg}
                </div>
              )}

              <div className="grp-btn-row">
                <button type="submit" className="grp-btn grp-btn-primary">
                  Generate Complaint Brief
                </button>
                {generatedBrief && (
                  <>
                    <button type="button" className="grp-btn" onClick={handleCopyBrief}>
                      Copy Brief
                    </button>
                    <button
                      type="button"
                      className="grp-btn"
                      onClick={() =>
                        downloadFile('gratuity-complaint-preparation-brief.txt', generatedBrief)
                      }
                    >
                      Download .txt Brief
                    </button>
                  </>
                )}
                <button type="button" className="grp-btn" onClick={handleClearLocalDraft}>
                  Clear Local Draft
                </button>
              </div>
            </form>

            {generatedBrief && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Generated Complaint Preparation Brief</h3>
                <pre className="grp-pre">{generatedBrief}</pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
