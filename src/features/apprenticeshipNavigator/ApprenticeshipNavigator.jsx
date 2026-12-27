import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  DISCREPANCY_GROUNDS,
  FRAMEWORK_RECORDS,
  JURISDICTION_PROFILES,
  NON_APPRENTICE_AND_NON_ADJUDICATION_GUARDRAIL,
  PROVENANCE_TYPES,
  STIPEND_TIERS_GSR_610E,
  TRAINING_OBLIGATION_RULES,
  URGENT_HELP_CALLOUT,
  WORKER_STATUS_CATEGORIES,
} from './catalog.js';
import {
  buildGrievanceBrief,
  evaluateContractAndStipend,
  evaluateTraineeStatus,
  exportFrameworkCatalogToCsv,
  filterEscalationContacts,
  filterFrameworkRecords,
  resolveDiscrepancyChecklist,
  resolveFrameworkRecord,
  resolveJurisdictionProfile,
  validateGrievanceDraft,
} from './navigatorEngine.js';
import { clearNavigatorState, loadNavigatorState, saveNavigatorState } from './storage.js';
import './navigator.css';

const TABS = [
  { key: 'status_distinction', label: '1. Apprentice vs Employee & Trainee Status' },
  { key: 'portals_rules', label: '2. Official Portals, Stipend & Training Rules' },
  { key: 'checklist_escalation', label: '3. Discrepancy Checklist & Escalation Contacts' },
  { key: 'brief_builder', label: '4. Grievance & Clarification Brief Builder' },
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
  if (status === 'fresh') return 'acn-badge acn-badge-fresh';
  if (status === 'aging') return 'acn-badge acn-badge-aging';
  return 'acn-badge acn-badge-stale';
}

export default function ApprenticeshipNavigator() {
  const [activeTab, setActiveTab] = useState('status_distinction');
  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState(
    JURISDICTION_PROFILES[0].id,
  );
  const [announcement, setAnnouncement] = useState('');

  // Tab 1: Interactive Trainee vs Statutory Apprentice Distinguisher
  const [portalRegistration, setPortalRegistration] = useState('registered_naps');
  const [roleLabel, setRoleLabel] = useState('apprentice_designated_optional');
  const [trainingStructure, setTrainingStructure] = useState('structured_curriculum_with_mentor');
  const [deductionPattern, setDeductionPattern] = useState('stipend_only_no_epf_esi');

  // Tab 2: Official Portals, Stipend & Training Checker
  const [trackFilter, setTrackFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [recordSearch, setRecordSearch] = useState('');
  const [stipendTierId, setStipendTierId] = useState('iti_certificate');
  const [monthlyStipendInr, setMonthlyStipendInr] = useState('9600');
  const [paidByDayOfNextMonth, setPaidByDayOfNextMonth] = useState('on_or_before_10');
  const [leaveDeductionApplied, setLeaveDeductionApplied] = useState('no');
  const [weeklyHours, setWeeklyHours] = useState('44');
  const [under18OutsideWindow, setUnder18OutsideWindow] = useState('no');
  const [terminationWithoutAdviser, setTerminationWithoutAdviser] = useState('no');

  // Tab 3: Escalation Contacts Filter
  const [escalationCategory, setEscalationCategory] = useState('all');
  const [escalationSearch, setEscalationSearch] = useState('');

  // Local-only checklist & brief builder state (written only after user edits)
  const initialStored = useMemo(() => loadNavigatorState('workspace').state || {}, []);
  const [checkedItemIds, setCheckedItemIds] = useState(() =>
    Array.isArray(initialStored.checkedItemIds) ? initialStored.checkedItemIds : [],
  );
  const [registrationState, setRegistrationState] = useState(() =>
    typeof initialStored.registrationState === 'string'
      ? initialStored.registrationState
      : 'Registered NAPS Contract (Apprenticeship India)',
  );
  const [establishmentContext, setEstablishmentContext] = useState(() =>
    typeof initialStored.establishmentContext === 'string'
      ? initialStored.establishmentContext
      : '',
  );
  const [affectedPeriod, setAffectedPeriod] = useState(() =>
    typeof initialStored.affectedPeriod === 'string' ? initialStored.affectedPeriod : '',
  );
  const [selectedGrounds, setSelectedGrounds] = useState(() =>
    Array.isArray(initialStored.selectedGrounds) ? initialStored.selectedGrounds : [],
  );
  const [factualSummary, setFactualSummary] = useState(() =>
    typeof initialStored.factualSummary === 'string' ? initialStored.factualSummary : '',
  );
  const [writtenQuestions, setWrittenQuestions] = useState(() =>
    typeof initialStored.writtenQuestions === 'string' ? initialStored.writtenQuestions : '',
  );
  const [hasUserMutated, setHasUserMutated] = useState(false);

  const [validationErrors, setValidationErrors] = useState([]);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [builderStatusMsg, setBuilderStatusMsg] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    saveNavigatorState('workspace', {
      checkedItemIds,
      registrationState,
      establishmentContext,
      affectedPeriod,
      selectedGrounds,
      factualSummary,
      writtenQuestions,
    });
  }, [
    hasUserMutated,
    checkedItemIds,
    registrationState,
    establishmentContext,
    affectedPeriod,
    selectedGrounds,
    factualSummary,
    writtenQuestions,
  ]);

  const activeJurisdiction = useMemo(
    () => resolveJurisdictionProfile(selectedJurisdictionId),
    [selectedJurisdictionId],
  );

  const statusEvaluation = useMemo(
    () =>
      evaluateTraineeStatus({
        portalRegistration,
        roleLabel,
        trainingStructure,
        deductionPattern,
      }),
    [portalRegistration, roleLabel, trainingStructure, deductionPattern],
  );

  const resolvedRecords = useMemo(
    () => FRAMEWORK_RECORDS.map((rec) => resolveFrameworkRecord(rec, CATALOG_REFERENCE_DATE)),
    [],
  );

  const filteredRecords = useMemo(
    () =>
      filterFrameworkRecords(resolvedRecords, {
        frameworkTrack: trackFilter,
        provenanceType: provenanceFilter,
        freshness: freshnessFilter,
        query: recordSearch,
      }),
    [resolvedRecords, trackFilter, provenanceFilter, freshnessFilter, recordSearch],
  );

  const stipendEvaluation = useMemo(
    () =>
      evaluateContractAndStipend({
        tierId: stipendTierId,
        monthlyStipendInr,
        paidByDayOfNextMonth,
        leaveDeductionApplied,
        weeklyHours,
        under18NightOrOutsideWindow: under18OutsideWindow,
        terminationWithoutAdviser,
      }),
    [
      stipendTierId,
      monthlyStipendInr,
      paidByDayOfNextMonth,
      leaveDeductionApplied,
      weeklyHours,
      under18OutsideWindow,
      terminationWithoutAdviser,
    ],
  );

  const checklistItems = useMemo(() => resolveDiscrepancyChecklist(), []);

  const checklistByStage = useMemo(() => {
    const groups = new Map();
    for (const item of checklistItems) {
      if (!groups.has(item.stage)) groups.set(item.stage, []);
      groups.get(item.stage).push(item);
    }
    return Array.from(groups.entries());
  }, [checklistItems]);

  const checklistProgressPct = Math.round(
    (checkedItemIds.length / Math.max(checklistItems.length, 1)) * 100,
  );

  const filteredEscalations = useMemo(
    () =>
      filterEscalationContacts({
        jurisdictionId:
          selectedJurisdictionId === 'other_state_ut' ? 'central' : selectedJurisdictionId,
        channelCategory: escalationCategory,
        query: escalationSearch,
      }),
    [selectedJurisdictionId, escalationCategory, escalationSearch],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function toggleChecklistItem(id) {
    setHasUserMutated(true);
    setCheckedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleGround(id) {
    setHasUserMutated(true);
    setSelectedGrounds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handlePrefillFromRecord(record) {
    setHasUserMutated(true);
    setEstablishmentContext((prev) => prev || record.title);
    setActiveTab('brief_builder');
    setAnnouncement(`Loaded ${record.title} context into Grievance Brief Builder.`);
  }

  function handleGenerateBrief(event) {
    event.preventDefault();
    const draft = {
      registrationState,
      establishmentContext,
      affectedPeriod,
      selectedGrounds,
      factualSummary,
      writtenQuestions,
      checkedItemIds,
    };
    const validation = validateGrievanceDraft(draft);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      setGeneratedBrief('');
      setBuilderStatusMsg('Please fix the flagged privacy, status, or completeness items below.');
      return;
    }
    setValidationErrors([]);
    setGeneratedBrief(buildGrievanceBrief(draft, activeJurisdiction));
    setBuilderStatusMsg(
      'Privacy-safe grievance and clarification brief generated locally in your browser.',
    );
  }

  function handleClearDraft() {
    clearNavigatorState('workspace');
    setHasUserMutated(false);
    setCheckedItemIds([]);
    setRegistrationState('Registered NAPS Contract (Apprenticeship India)');
    setEstablishmentContext('');
    setAffectedPeriod('');
    setSelectedGrounds([]);
    setFactualSummary('');
    setWrittenQuestions('');
    setValidationErrors([]);
    setGeneratedBrief('');
    setBuilderStatusMsg('Local draft cleared from browser storage.');
  }

  return (
    <div className="acn-page">
      <Link to="/learn" className="acn-breadcrumb">
        ← Back to Civic Learning Guides
      </Link>

      <header className="acn-header">
        <span className="acn-kicker">Apprentices Act, 1961 · NAPS &amp; NATS · Issue #3308</span>
        <h1>Apprenticeship Contract, Stipend and Training-Grievance Navigator</h1>
        <p className="acn-subtitle">
          Verify whether a workplace role is a registered statutory apprenticeship or another trainee
          or regular employment arrangement, cross-check current Rule 11–13 stipend and training
          obligations against official portals, and prepare a privacy-safe discrepancy checklist and
          escalation brief.
        </p>
      </header>

      <section className="acn-urgent-banner" aria-label="Safety, fee fraud, and legal aid helplines">
        <strong>{URGENT_HELP_CALLOUT.title}</strong>
        <p>{URGENT_HELP_CALLOUT.instruction}</p>
        <div className="acn-chip-row">
          {URGENT_HELP_CALLOUT.numbers.map((item) => (
            <span key={item} className="acn-chip">
              {item}
            </span>
          ))}
        </div>
      </section>

      <section className="acn-guardrail-banner" aria-label="Statutory trainee boundary notice">
        <strong>Not Every Workplace Trainee Is Legally an Apprentice:</strong>{' '}
        {NON_APPRENTICE_AND_NON_ADJUDICATION_GUARDRAIL}
      </section>

      <div className="acn-card" style={{ marginBottom: '1.15rem' }}>
        <div className="acn-grid-2">
          <div className="acn-field">
            <label htmlFor="acn-jurisdiction-select">Jurisdiction / Regional Authority Focus</label>
            <select
              id="acn-jurisdiction-select"
              className="acn-select"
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
            <p className="acn-muted" style={{ margin: '0 0 0.35rem' }}>
              <strong>NAPS / Trade Authority:</strong> {activeJurisdiction.napsAuthority}
            </p>
            <p className="acn-muted" style={{ margin: '0 0 0.35rem' }}>
              <strong>NATS / Graduate-Diploma Authority:</strong> {activeJurisdiction.natsAuthority}
            </p>
            <div className="acn-btn-row">
              {activeJurisdiction.safePortalUrl && (
                <a
                  href={activeJurisdiction.safePortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="acn-link"
                >
                  Primary Official Portal
                </a>
              )}
              {activeJurisdiction.safeSecondaryPortalUrl && (
                <a
                  href={activeJurisdiction.safeSecondaryPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="acn-link"
                >
                  Regional / Secondary Official Portal
                </a>
              )}
              {activeJurisdiction.safeNonApprenticeUrl && (
                <a
                  href={activeJurisdiction.safeNonApprenticeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="acn-link"
                >
                  Non-Apprentice Labour Route
                </a>
              )}
            </div>
          </div>
        </div>
        <p className="acn-muted" style={{ margin: '0.6rem 0 0' }}>
          {activeJurisdiction.summary}
        </p>
        {selectedJurisdictionId === 'other_state_ut' && (
          <div className="acn-alert-warn" style={{ marginTop: '0.75rem' }}>
            State-specific directory links are unavailable in this local bundle for your State/UT.
            Use the central DGT / NAPS / NATS portals above — never substitute another state&apos;s
            RDSDE or DVET address.
          </div>
        )}
      </div>

      <div role="status" aria-live="polite" className="acn-sr-only">
        {announcement}
      </div>

      <div role="tablist" aria-label="Apprenticeship navigator sections" className="acn-tablist">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`acn-tab-${tab.key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`acn-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className="acn-tab"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'status_distinction' && (
        <section
          id="acn-panel-status_distinction"
          role="tabpanel"
          aria-labelledby="acn-tab-status_distinction"
          className="acn-panel"
        >
          <div className="acn-card">
            <h2>1A. Apprentices vs Regular Employees vs Other Workplace Trainees</h2>
            <p className="acn-muted">
              Calling a worker a &ldquo;trainee&rdquo;, &ldquo;intern&rdquo;, or
              &ldquo;apprentice&rdquo; on an informal letter does NOT automatically create statutory
              apprenticeship status under the Apprentices Act, 1961. Compare the legal distinctions
              below:
            </p>
            <div className="acn-table-wrap">
              <table className="acn-table">
                <thead>
                  <tr>
                    <th scope="col">Engagement Category</th>
                    <th scope="col">Legally a Statutory Apprentice?</th>
                    <th scope="col">Contract &amp; Framework</th>
                    <th scope="col">Pay / Stipend &amp; Labour Laws</th>
                    <th scope="col">Training Obligations &amp; Grievance Route</th>
                  </tr>
                </thead>
                <tbody>
                  {WORKER_STATUS_CATEGORIES.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.title}</strong>
                      </td>
                      <td>
                        <span
                          className={`acn-badge ${row.legallyApprentice ? 'acn-badge-yes' : 'acn-badge-no'}`}
                        >
                          {row.legalLabel}
                        </span>
                      </td>
                      <td>
                        <div>{row.governingFramework}</div>
                        <div className="acn-muted" style={{ marginTop: '0.25rem' }}>
                          {row.contractRequirement}
                        </div>
                      </td>
                      <td>
                        <div>{row.wageOrStipendRule}</div>
                        <div className="acn-muted" style={{ marginTop: '0.25rem' }}>
                          {row.socialSecurityAndLabourLaw}
                        </div>
                      </td>
                      <td>
                        <div>{row.trainingObligations}</div>
                        <div className="acn-muted" style={{ marginTop: '0.25rem' }}>
                          <strong>Route:</strong> {row.grievanceChannel}{' '}
                          <a
                            href={row.portalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="acn-link"
                          >
                            {row.portalLabel}
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="acn-card">
            <h2>1B. Interactive Legal-Status &amp; Framework Screening</h2>
            <p className="acn-muted">
              Check how your contract registration, job label, training plan, and deductions align
              with statutory rules. This tool never assumes all trainees are apprentices and never
              issues binding legal verdicts.
            </p>
            <div className="acn-grid-2">
              <div className="acn-field">
                <label htmlFor="acn-status-portal">Portal Contract Registration Status</label>
                <select
                  id="acn-status-portal"
                  className="acn-select"
                  value={portalRegistration}
                  onChange={(e) => setPortalRegistration(e.target.value)}
                >
                  <option value="registered_naps">
                    Approved contract on Apprenticeship India (NAPS)
                  </option>
                  <option value="registered_nats">Approved contract on NATS 2.0 (BOAT/BOPT)</option>
                  <option value="unregistered_written_offer">
                    Written company offer/trainee letter only (NOT on NAPS/NATS)
                  </option>
                  <option value="verbal_only">Verbal promise only / No written contract</option>
                  <option value="unknown">Unsure / Not shown any portal contract ID</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-status-role">Written Role Label / Engagement</label>
                <select
                  id="acn-status-role"
                  className="acn-select"
                  value={roleLabel}
                  onChange={(e) => setRoleLabel(e.target.value)}
                >
                  <option value="apprentice_designated_optional">
                    Trade / Optional Apprentice (ITI / School / Skill)
                  </option>
                  <option value="apprentice_grad_diploma">
                    Graduate / Technician / Diploma Apprentice
                  </option>
                  <option value="company_trainee_probationer">
                    Company Trainee / GET / DET / Probationer
                  </option>
                  <option value="college_intern">College / Academic Intern</option>
                  <option value="regular_worker">Regular Staff / Contract Employee</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-status-training">Training Plan &amp; Mentor Supervision</label>
                <select
                  id="acn-status-training"
                  className="acn-select"
                  value={trainingStructure}
                  onChange={(e) => setTrainingStructure(e.target.value)}
                >
                  <option value="structured_curriculum_with_mentor">
                    Structured training plan / Basic Instruction &amp; assigned mentor
                  </option>
                  <option value="production_work_no_curriculum">
                    Routine full-shift production work without training syllabus or mentor
                  </option>
                  <option value="unclear">No written training plan shared</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-status-deductions">Pay &amp; Statutory Deduction Pattern</label>
                <select
                  id="acn-status-deductions"
                  className="acn-select"
                  value={deductionPattern}
                  onChange={(e) => setDeductionPattern(e.target.value)}
                >
                  <option value="stipend_only_no_epf_esi">
                    Monthly stipend paid (no EPF/ESI worker deductions)
                  </option>
                  <option value="epf_esi_salary_deductions">
                    EPF / ESI / regular payroll deductions applied
                  </option>
                  <option value="unpaid_or_ad_hoc">Unpaid / ad-hoc cash / erratic deductions</option>
                </select>
              </div>
            </div>

            <div
              className={
                statusEvaluation.legallyStatutoryApprenticeLikely ? 'acn-alert-ok' : 'acn-alert-warn'
              }
              style={{ marginTop: '1rem' }}
            >
              <strong>{statusEvaluation.classificationLabel}</strong>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Applicable Framework:</strong> {statusEvaluation.applicableFramework}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Recommended Verification &amp; Grievance Route:</strong>{' '}
                {statusEvaluation.recommendedChannel}{' '}
                <a
                  href={statusEvaluation.primaryPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="acn-link"
                >
                  Open Verified Official Portal
                </a>
              </p>
              {statusEvaluation.flags.length > 0 && (
                <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem' }}>
                  {statusEvaluation.flags.map((flag) => (
                    <li key={flag}>{flag}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'portals_rules' && (
        <section
          id="acn-panel-portals_rules"
          role="tabpanel"
          aria-labelledby="acn-tab-portals_rules"
          className="acn-panel"
        >
          <div className="acn-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                alignItems: 'center',
              }}
            >
              <h2 style={{ margin: 0 }}>2A. Official Portals, Rules &amp; Illustrative Demos</h2>
              <button
                type="button"
                className="acn-btn"
                onClick={() =>
                  downloadFile(
                    'apprenticeship-framework-sources.csv',
                    exportFrameworkCatalogToCsv(filteredRecords),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Export Filtered Records (CSV)
              </button>
            </div>
            <p className="acn-muted" style={{ marginTop: '0.4rem' }}>
              Official portals and gazette notifications are separated from clearly labeled{' '}
              <strong>[Illustrative Demo]</strong> case scenarios. Reference snapshot date:{' '}
              {CATALOG_REFERENCE_DATE}.
            </p>

            <div className="acn-grid-3" style={{ marginBottom: '1rem' }}>
              <div className="acn-field">
                <label htmlFor="acn-filter-track">Framework Track</label>
                <select
                  id="acn-filter-track"
                  className="acn-select"
                  value={trackFilter}
                  onChange={(e) => setTrackFilter(e.target.value)}
                >
                  <option value="all">All tracks</option>
                  <option value="naps">NAPS (Trade / Optional)</option>
                  <option value="nats">NATS (Graduate / Diploma)</option>
                  <option value="statutory_rules">Apprentices Act &amp; Gazette Rules</option>
                  <option value="non_apprentice_route">Non-Apprentice / Regular Worker Route</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-filter-provenance">Record Origin</label>
                <select
                  id="acn-filter-provenance"
                  className="acn-select"
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                >
                  <option value="all">Official &amp; Illustrative Demos</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>
                    Official Portals &amp; Statutes Only
                  </option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    Illustrative Demos Only
                  </option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-filter-freshness">Verification Freshness</label>
                <select
                  id="acn-filter-freshness"
                  className="acn-select"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">All freshness levels</option>
                  <option value="fresh">Fresh (&le; 90 days)</option>
                  <option value="aging">Aging (91–180 days)</option>
                  <option value="stale">Stale (&gt; 180 days)</option>
                </select>
              </div>
            </div>

            <div className="acn-field" style={{ marginBottom: '1rem' }}>
              <label htmlFor="acn-filter-search">Search Portals, Statutes, or Scenarios</label>
              <input
                id="acn-filter-search"
                type="search"
                className="acn-input"
                value={recordSearch}
                onChange={(e) => setRecordSearch(e.target.value)}
                placeholder="Search NAPS, NATS, G.S.R. 610(E), Section 18, SAMADHAN..."
              />
            </div>

            {filteredRecords.length === 0 ? (
              <div className="acn-alert-warn">
                No framework records matched your filters. Clear search text or reset filters.
              </div>
            ) : (
              <div className="acn-grid-2">
                {filteredRecords.map((record) => (
                  <article key={record.id} className="acn-card">
                    <div className="acn-chip-row" style={{ marginTop: 0, marginBottom: '0.5rem' }}>
                      <span className={freshnessBadgeClass(record.freshness.status)}>
                        {record.freshness.label}
                      </span>
                      {record.isIllustrativeDemo && (
                        <span className="acn-badge acn-badge-demo">Illustrative Demo</span>
                      )}
                    </div>
                    <h3>{record.title}</h3>
                    <p className="acn-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>Rule / Reference:</strong> {record.ruleReference} ·{' '}
                      <strong>Published:</strong> {record.publishedDateDisplay}
                    </p>
                    <p style={{ margin: '0.4rem 0', fontSize: '0.9rem' }}>{record.summary}</p>
                    <p className="acn-muted" style={{ margin: '0.35rem 0' }}>
                      <strong>Applies To:</strong> {record.appliesTo}
                    </p>
                    <p className="acn-muted" style={{ margin: '0.35rem 0' }}>
                      <strong>Action Note:</strong> {record.keyObligationNote}
                    </p>
                    <div className="acn-btn-row" style={{ marginTop: '0.7rem' }}>
                      {record.safeOfficialUrl && (
                        <a
                          href={record.safeOfficialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="acn-link"
                        >
                          Open Official Portal ({record.portalAuthority})
                        </a>
                      )}
                      <button
                        type="button"
                        className="acn-btn"
                        onClick={() => handlePrefillFromRecord(record)}
                      >
                        Prepare Note From Reference
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="acn-card">
            <h2>2B. Current Minimum Stipend Tiers (G.S.R. 610(E), Effective 11 Sep 2025)</h2>
            <p className="acn-muted">
              Under the Apprenticeship (Amendment) Rules, 2025 (Gazette G.S.R. 610(E) dated 03 Sep
              2025, effective 11 Sep 2025), statutory minimum monthly stipends were revised upward
              across seven qualification categories. Verify contract start/amendment dates and
              applicable NAPS/NATS circulars on official portals.
            </p>
            <div className="acn-table-wrap">
              <table className="acn-table">
                <thead>
                  <tr>
                    <th scope="col">Qualification Category</th>
                    <th scope="col">Typical Track</th>
                    <th scope="col">Prior Baseline (₹/mo)</th>
                    <th scope="col">Revised Minimum (₹/mo)</th>
                  </tr>
                </thead>
                <tbody>
                  {STIPEND_TIERS_GSR_610E.map((tier) => (
                    <tr key={tier.id}>
                      <td>{tier.qualification}</td>
                      <td>{tier.typicalTrack}</td>
                      <td>₹{tier.previousMinInr.toLocaleString('en-IN')}</td>
                      <td>
                        <strong>₹{tier.revisedMinInr.toLocaleString('en-IN')}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="acn-card">
            <h2>2C. Interactive Contract, Stipend &amp; Training Obligations Checker</h2>
            <div className="acn-grid-3">
              <div className="acn-field">
                <label htmlFor="acn-chk-tier">Qualification Tier</label>
                <select
                  id="acn-chk-tier"
                  className="acn-select"
                  value={stipendTierId}
                  onChange={(e) => setStipendTierId(e.target.value)}
                >
                  {STIPEND_TIERS_GSR_610E.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.qualification} (₹{tier.revisedMinInr}/mo)
                    </option>
                  ))}
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-chk-stipend">Monthly Stipend Offered / Paid (₹)</label>
                <input
                  id="acn-chk-stipend"
                  type="number"
                  min="0"
                  className="acn-input"
                  value={monthlyStipendInr}
                  onChange={(e) => setMonthlyStipendInr(e.target.value)}
                />
              </div>
              <div className="acn-field">
                <label htmlFor="acn-chk-payday">Stipend Payment Timing (Rule 11)</label>
                <select
                  id="acn-chk-payday"
                  className="acn-select"
                  value={paidByDayOfNextMonth}
                  onChange={(e) => setPaidByDayOfNextMonth(e.target.value)}
                >
                  <option value="on_or_before_10">Paid on or before 10th of next month</option>
                  <option value="after_10">Paid after 10th of next month</option>
                  <option value="unpaid">Unpaid / Pending beyond month</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-chk-leave-deduct">
                  Stipend Cut for Sanctioned Casual/Medical Leave?
                </label>
                <select
                  id="acn-chk-leave-deduct"
                  className="acn-select"
                  value={leaveDeductionApplied}
                  onChange={(e) => setLeaveDeductionApplied(e.target.value)}
                >
                  <option value="no">No improper leave deductions</option>
                  <option value="yes">Yes — deducted for sanctioned CL/ML</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-chk-hours">Weekly Working + Instruction Hours (Rule 12)</label>
                <input
                  id="acn-chk-hours"
                  type="number"
                  min="0"
                  max="120"
                  className="acn-input"
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(e.target.value)}
                />
              </div>
              <div className="acn-field">
                <label htmlFor="acn-chk-under18">
                  Under-18 Apprentice Scheduled Outside 8 AM–6 PM?
                </label>
                <select
                  id="acn-chk-under18"
                  className="acn-select"
                  value={under18OutsideWindow}
                  onChange={(e) => setUnder18OutsideWindow(e.target.value)}
                >
                  <option value="no">No / Apprentice is 18+</option>
                  <option value="yes">Yes (without Adviser approval)</option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-chk-termination">
                  Premature Verbal Termination Without Adviser (Rule 8)?
                </label>
                <select
                  id="acn-chk-termination"
                  className="acn-select"
                  value={terminationWithoutAdviser}
                  onChange={(e) => setTerminationWithoutAdviser(e.target.value)}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes — terminated without Rule 8 process</option>
                </select>
              </div>
            </div>

            <div
              className={stipendEvaluation.hasDiscrepancy ? 'acn-alert-warn' : 'acn-alert-ok'}
              style={{ marginTop: '1rem' }}
            >
              <strong>
                {stipendEvaluation.hasDiscrepancy
                  ? `Flagged ${stipendEvaluation.findings.length} potential contract/stipend/training discrepancy item(s)`
                  : 'Entered values align with baseline Rule 11–13 & G.S.R. 610(E) checks'}
              </strong>
              <p className="acn-muted" style={{ margin: '0.35rem 0' }}>
                {stipendEvaluation.ruleSummary}
              </p>
              {stipendEvaluation.findings.length > 0 && (
                <ul style={{ margin: '0.45rem 0 0', paddingLeft: '1.25rem' }}>
                  {stipendEvaluation.findings.map((finding) => (
                    <li key={finding}>{finding}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="acn-card">
            <h2>2D. Statutory Training, Leave, Safety &amp; Termination Obligations</h2>
            <div className="acn-grid-2">
              {TRAINING_OBLIGATION_RULES.map((rule) => (
                <article key={rule.id} className="acn-card">
                  <h3>{rule.topic}</h3>
                  <p className="acn-muted" style={{ margin: '0.2rem 0 0.45rem' }}>
                    <strong>Reference:</strong> {rule.ruleRef}
                  </p>
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>{rule.summary}</p>
                  <a
                    href={rule.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="acn-link"
                  >
                    {rule.sourceLabel}
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'checklist_escalation' && (
        <section
          id="acn-panel-checklist_escalation"
          role="tabpanel"
          aria-labelledby="acn-tab-checklist_escalation"
          className="acn-panel"
        >
          <div className="acn-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                alignItems: 'center',
              }}
            >
              <h2 style={{ margin: 0 }}>
                3A. Contract, Stipend &amp; Training Discrepancy Checklist ({checkedItemIds.length}/
                {checklistItems.length} · {checklistProgressPct}%)
              </h2>
              <button
                type="button"
                className="acn-btn acn-btn-primary"
                onClick={() => {
                  setActiveTab('brief_builder');
                  setAnnouncement('Opened Grievance Brief Builder with checked references.');
                }}
              >
                Use Checked References in Brief Builder
              </button>
            </div>
            <p className="acn-muted" style={{ marginTop: '0.4rem' }}>
              Check each discrepancy or missing verification item. Checked progress stays strictly in
              your browser and populates the Grievance &amp; Clarification Brief Builder.
            </p>

            {checklistByStage.map(([stageName, items]) => (
              <div key={stageName} style={{ marginTop: '1rem' }}>
                <h3>{stageName}</h3>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {items.map((item) => (
                    <div key={item.id} className="acn-check-item">
                      <input
                        id={`acn-item-${item.id}`}
                        type="checkbox"
                        checked={checkedItemIds.includes(item.id)}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <div>
                        <label htmlFor={`acn-item-${item.id}`} style={{ fontWeight: 600 }}>
                          {item.label}
                        </label>
                        <p className="acn-muted" style={{ margin: '0.25rem 0' }}>
                          {item.detail}
                        </p>
                        <div className="acn-muted">
                          <strong>Document Ref:</strong> {item.documentRef}{' '}
                          {item.safeSourceUrl && (
                            <a
                              href={item.safeSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="acn-link"
                            >
                              Official Reference
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="acn-card">
            <h2>3B. Official Escalation Contacts &amp; Grievance Channels</h2>
            <p className="acn-muted">
              Escalation routing depends on whether your contract is NAPS, NATS (BOAT/BOPT), State
              Directorate, or an unregistered trainee/regular worker case. Do not send bank
              credentials or OTPs to any contact.
            </p>
            <div className="acn-grid-2" style={{ marginBottom: '1rem' }}>
              <div className="acn-field">
                <label htmlFor="acn-esc-category">Filter by Escalation Channel</label>
                <select
                  id="acn-esc-category"
                  className="acn-select"
                  value={escalationCategory}
                  onChange={(e) => setEscalationCategory(e.target.value)}
                >
                  <option value="all">All escalation channels</option>
                  <option value="portal_grievance">Portal Support &amp; Fraud Help (NAPS / 1930)</option>
                  <option value="adviser_rdsde">Apprenticeship Adviser / RDSDE</option>
                  <option value="boat_bopt">BOAT / BOPT Regional Boards (NATS)</option>
                  <option value="state_directorate">State Skill / DVET Portal</option>
                  <option value="central_escalation">CPGRAMS &amp; RTI Online</option>
                  <option value="non_apprentice_labour">
                    Non-Apprentice Labour Route &amp; Legal Aid (SAMADHAN / 15100)
                  </option>
                </select>
              </div>
              <div className="acn-field">
                <label htmlFor="acn-esc-search">Search Escalation Authorities</label>
                <input
                  id="acn-esc-search"
                  type="search"
                  className="acn-input"
                  value={escalationSearch}
                  onChange={(e) => setEscalationSearch(e.target.value)}
                  placeholder="Search RDSDE, BOAT, BOPT, CPGRAMS, SAMADHAN, 15100..."
                />
              </div>
            </div>

            {filteredEscalations.length === 0 ? (
              <div className="acn-alert-warn">
                No escalation authorities matched your filter. Try selecting All channels or
                clearing your search.
              </div>
            ) : (
              <div className="acn-grid-2">
                {filteredEscalations.map((entry) => (
                  <article key={entry.id} className="acn-card">
                    <h3>{entry.name}</h3>
                    <p className="acn-muted" style={{ margin: '0.2rem 0' }}>
                      <strong>Track:</strong> {entry.track}
                    </p>
                    <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>{entry.role}</p>
                    <p className="acn-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>When to use:</strong> {entry.whenToUse}
                    </p>
                    <p className="acn-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>Helpline / Contact:</strong> {entry.phoneOrHelpline}
                    </p>
                    {entry.safeOfficialUrl && (
                      <a
                        href={entry.safeOfficialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="acn-link"
                      >
                        Open Official Portal
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'brief_builder' && (
        <section
          id="acn-panel-brief_builder"
          role="tabpanel"
          aria-labelledby="acn-tab-brief_builder"
          className="acn-panel"
        >
          <div className="acn-card">
            <h2>4. Privacy-Safe Grievance &amp; Clarification Brief Builder</h2>
            <p className="acn-muted">
              Organize a factual written enquiry or escalation summary using only non-sensitive
              contract/month facts. Personal identifiers (phone, email, Aadhaar, PAN, IFSC, bank
              account numbers, OTPs) and blanket claims that every trainee is legally an apprentice
              are blocked automatically.
            </p>

            <form onSubmit={handleGenerateBrief} style={{ display: 'grid', gap: '0.9rem' }}>
              <div className="acn-grid-2">
                <div className="acn-field">
                  <label htmlFor="acn-draft-reg">Contract / Registration Status</label>
                  <select
                    id="acn-draft-reg"
                    className="acn-select"
                    value={registrationState}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setRegistrationState(e.target.value);
                    }}
                  >
                    <option value="Registered NAPS Contract (Apprenticeship India)">
                      Registered NAPS Contract (Apprenticeship India)
                    </option>
                    <option value="Registered NATS 2.0 Contract (BOAT/BOPT)">
                      Registered NATS 2.0 Contract (BOAT/BOPT)
                    </option>
                    <option value="Unregistered Workplace Trainee / Offer Letter Only">
                      Unregistered Workplace Trainee / Offer Letter Only
                    </option>
                    <option value="Regular Employee / Contract Worker (Non-Apprentice)">
                      Regular Employee / Contract Worker (Non-Apprentice)
                    </option>
                  </select>
                </div>
                <div className="acn-field">
                  <label htmlFor="acn-draft-context">
                    Establishment &amp; Trade Context (no personal phone/ID/account numbers)
                  </label>
                  <input
                    id="acn-draft-context"
                    type="text"
                    className="acn-input"
                    value={establishmentContext}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setEstablishmentContext(e.target.value);
                    }}
                    placeholder="e.g., Electrician Trade Apprentice — Manufacturing Unit, Pune"
                  />
                </div>
              </div>

              <div className="acn-field">
                <label htmlFor="acn-draft-period">Affected Months / Dates</label>
                <input
                  id="acn-draft-period"
                  type="text"
                  className="acn-input"
                  value={affectedPeriod}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setAffectedPeriod(e.target.value);
                  }}
                  placeholder="e.g., October–November 2026 stipend cycle"
                />
              </div>

              <fieldset
                style={{
                  border: '1px solid var(--border-main, rgba(255,255,255,0.16))',
                  borderRadius: 8,
                  padding: '0.8rem',
                }}
              >
                <legend style={{ fontWeight: 600, fontSize: '0.88rem', padding: '0 0.35rem' }}>
                  Discrepancy Grounds to Include
                </legend>
                <div style={{ display: 'grid', gap: '0.45rem' }}>
                  {DISCREPANCY_GROUNDS.map((ground) => (
                    <label
                      key={ground.id}
                      htmlFor={`acn-ground-${ground.id}`}
                      style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}
                    >
                      <input
                        id={`acn-ground-${ground.id}`}
                        type="checkbox"
                        checked={selectedGrounds.includes(ground.id)}
                        onChange={() => toggleGround(ground.id)}
                      />
                      <span>{ground.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="acn-field">
                <label htmlFor="acn-draft-summary">
                  Factual Contract, Stipend &amp; Training Mismatch Summary
                </label>
                <textarea
                  id="acn-draft-summary"
                  className="acn-textarea"
                  value={factualSummary}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setFactualSummary(e.target.value);
                  }}
                  placeholder="Describe observable mismatches (e.g., approved NAPS contract shows ₹9,600/month, attendance approved, but ₹7,000 paid past the 15th with deduction for 2 days medical leave)."
                />
              </div>

              <div className="acn-field">
                <label htmlFor="acn-draft-questions">
                  Written Clarification / Action Requested From Authority or Establishment
                </label>
                <textarea
                  id="acn-draft-questions"
                  className="acn-textarea"
                  value={writtenQuestions}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setWrittenQuestions(e.target.value);
                  }}
                  placeholder="e.g., Please confirm month-wise Rule 11 stipend reconciliation, reverse unauthorized leave deductions, or provide written Adviser referral under Rule 8."
                />
              </div>

              <div className="acn-btn-row">
                <button type="submit" className="acn-btn acn-btn-primary">
                  Generate Grievance Brief
                </button>
                {generatedBrief && (
                  <button
                    type="button"
                    className="acn-btn"
                    onClick={() =>
                      downloadFile('apprenticeship-grievance-brief.txt', generatedBrief)
                    }
                  >
                    Download Brief (.txt)
                  </button>
                )}
                <button type="button" className="acn-btn" onClick={handleClearDraft}>
                  Clear Local Draft
                </button>
              </div>
            </form>

            {builderStatusMsg && (
              <p className="acn-muted" role="status" style={{ marginTop: '0.75rem' }}>
                {builderStatusMsg}
              </p>
            )}

            {validationErrors.length > 0 && (
              <div className="acn-alert-error" style={{ marginTop: '0.75rem' }}>
                <strong>Cannot generate brief yet:</strong>
                <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                  {validationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {generatedBrief && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Generated Grievance &amp; Clarification Brief</h3>
                <pre className="acn-pre">{generatedBrief}</pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
