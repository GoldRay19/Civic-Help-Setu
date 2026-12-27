import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AGE_CARE_STAGE_OPTIONS,
  AREA_CONTEXT_OPTIONS,
  CATALOG_REFERENCE_DATE,
  HARDSHIP_SITUATION_OPTIONS,
  PRIVACY_AND_BOUNDARY_GUARDRAIL,
  PROVENANCE_TYPES,
  QUERY_TARGET_AUTHORITIES,
  SCHOOLING_STATUS_OPTIONS,
  SPONSORSHIP_VS_SCHOLARSHIP_BOUNDARY,
} from './catalog.js';
import {
  buildLocalPrepBrief,
  buildSchoolReentryPlan,
  CLASS_BAND_OPTIONS,
  evaluateCareContinuityPathway,
  exportPrepSheetCsv,
  filterDistrictAuthorities,
  filterOfficialPortals,
  filterReferralDocuments,
  filterSourceCaveats,
  getVerifiedHelplines,
  RECORD_AVAILABILITY_OPTIONS,
  summarizePrepChecklist,
  TRANSITION_TYPE_OPTIONS,
  validatePrepDraft,
} from './navigatorEngine.js';
import { clearLocalPrepState, loadLocalPrepState, saveLocalPrepState } from './storage.js';
import './navigator.css';

const TABS = [
  { key: 'sponsorship_pathways', label: '1. Sponsorship Pathways & Caveats' },
  { key: 'authorities_documents', label: '2. District Authorities & Referral Docs' },
  { key: 'school_reentry', label: '3. School Re-Entry & Record Transfer' },
  { key: 'private_checklist', label: '4. Private Checklist & Caregiver Prep' },
];

const AUTHORITY_SCOPE_OPTIONS = [
  { id: 'all', label: 'All Authority Roles' },
  { id: 'care_assessment', label: 'Intake & Care Assessment (DCPU, CWC, PO-NIC)' },
  { id: 'sanction_disbursal', label: 'District Sanction & Review (SFCAC / DM)' },
  { id: 'school_continuity', label: 'School Re-Entry & UDISE+ (BEO / DEO / SMC)' },
  { id: 'legal_emergency', label: 'Rescue & Free Legal Aid (1098, SJPU, DLSA)' },
];

const DOCUMENT_CATEGORY_OPTIONS = [
  { id: 'all', label: 'All Document Categories' },
  { id: 'statutory_referral', label: 'Statutory Referral & Assessment (SIR, ICP, CWC Order)' },
  { id: 'family_hardship_proof', label: 'Family Hardship & Income Records' },
  { id: 'child_continuity_proof', label: 'Child Age, Enrolment & Joint Bank Account' },
];

const CAVEAT_TOPIC_OPTIONS = [
  { id: 'all', label: 'All Caveats' },
  { id: 'eligibility_ceiling', label: 'Income & State Variations' },
  { id: 'duration_quota', label: '2-Child Norm, Age 18 & Renewal' },
  { id: 'sanction_timing', label: 'SIR / SFCAC & Fund Releases' },
  { id: 'school_transfer', label: 'RTE Elementary vs Classes IX–XII' },
  { id: 'closed_or_specific_window', label: 'PM CARES Window & Crisis Check' },
  { id: 'fraud_safety', label: 'Zero Fee & Anti-Fraud Guard' },
];

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'csn-badge csn-badge-ok';
  if (status === 'aging') return 'csn-badge csn-badge-warn';
  return 'csn-badge csn-badge-bad';
}

function downloadLocalFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ChildSponsorshipNavigator() {
  const [activeTab, setActiveTab] = useState('sponsorship_pathways');
  const [announcement, setAnnouncement] = useState('');

  // Tab 1: Care & Continuity Pathway Navigator + Source Caveat Filters
  const [hardshipSituation, setHardshipSituation] = useState('single_parent_hardship');
  const [ageCareStage, setAgeCareStage] = useState('elementary_rte');
  const [schoolingStatus, setSchoolingStatus] = useState('enrolled_at_risk');
  const [areaContext, setAreaContext] = useState('uncertain_verify_state');
  const [caveatTopicFilter, setCaveatTopicFilter] = useState('all');
  const [caveatQuery, setCaveatQuery] = useState('');

  // Tab 2: District Authorities, Referral Docs & Official Portals
  const [authorityScope, setAuthorityScope] = useState('all');
  const [authorityQuery, setAuthorityQuery] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState('all');
  const [docQuery, setDocQuery] = useState('');
  const [portalProvenanceFilter, setPortalProvenanceFilter] = useState('all');
  const [portalQuery, setPortalQuery] = useState('');

  // Tab 3: School Re-Entry & Record-Transfer Planner
  const [transitionType, setTransitionType] = useState('out_of_school_reentry');
  const [classBand, setClassBand] = useState('classes_6_to_8');
  const [recordAvailability, setRecordAvailability] = useState('has_pen_no_tc');

  // Tab 4: Opt-In Local-Only Checklist & Non-Identifying Preparation Notes
  // Read-only initial lookup; writes occur ONLY after explicit opt-in & user action.
  const initialStored = useMemo(() => loadLocalPrepState('prep-workspace').state || {}, []);
  const [saveLocallyEnabled, setSaveLocallyEnabled] = useState(
    () => initialStored.saveLocallyEnabled === true,
  );
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialStored.checkedIds) ? initialStored.checkedIds : [],
  );
  const [childAlias, setChildAlias] = useState(() =>
    typeof initialStored.childAlias === 'string' ? initialStored.childAlias : '',
  );
  const [districtLabel, setDistrictLabel] = useState(() =>
    typeof initialStored.districtLabel === 'string' ? initialStored.districtLabel : '',
  );
  const [targetAuthorityId, setTargetAuthorityId] = useState(() =>
    typeof initialStored.targetAuthorityId === 'string'
      ? initialStored.targetAuthorityId
      : 'dcpu_dcpo',
  );
  const [hardshipSummary, setHardshipSummary] = useState(() =>
    typeof initialStored.hardshipSummary === 'string' ? initialStored.hardshipSummary : '',
  );
  const [schoolTransferNote, setSchoolTransferNote] = useState(() =>
    typeof initialStored.schoolTransferNote === 'string'
      ? initialStored.schoolTransferNote
      : '',
  );
  const [caregiverQuestions, setCaregiverQuestions] = useState(() =>
    typeof initialStored.caregiverQuestions === 'string'
      ? initialStored.caregiverQuestions
      : '',
  );
  const [hasUserPersistedMutation, setHasUserPersistedMutation] = useState(false);
  const [draftErrors, setDraftErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [generatedBrief, setGeneratedBrief] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserPersistedMutation) return;
    if (!saveLocallyEnabled) return;

    const validation = validatePrepDraft({
      childAlias,
      districtLabel,
      targetAuthorityId,
      hardshipSummary,
      schoolTransferNote,
      caregiverQuestions,
    });
    if (!validation.valid) return;

    saveLocalPrepState('prep-workspace', {
      saveLocallyEnabled: true,
      checkedIds,
      childAlias,
      districtLabel,
      targetAuthorityId,
      hardshipSummary,
      schoolTransferNote,
      caregiverQuestions,
    });
  }, [
    hasUserPersistedMutation,
    saveLocallyEnabled,
    checkedIds,
    childAlias,
    districtLabel,
    targetAuthorityId,
    hardshipSummary,
    schoolTransferNote,
    caregiverQuestions,
  ]);

  const helplines = useMemo(() => getVerifiedHelplines(CATALOG_REFERENCE_DATE), []);

  const pathwayEvaluation = useMemo(
    () =>
      evaluateCareContinuityPathway(
        {
          hardshipSituation,
          ageCareStage,
          schoolingStatus,
          areaContext,
        },
        CATALOG_REFERENCE_DATE,
      ),
    [hardshipSituation, ageCareStage, schoolingStatus, areaContext],
  );

  const filteredCaveats = useMemo(
    () =>
      filterSourceCaveats(
        { topicFilter: caveatTopicFilter, query: caveatQuery },
        CATALOG_REFERENCE_DATE,
      ),
    [caveatTopicFilter, caveatQuery],
  );

  const filteredAuthorities = useMemo(
    () =>
      filterDistrictAuthorities(
        { roleScope: authorityScope, query: authorityQuery },
        CATALOG_REFERENCE_DATE,
      ),
    [authorityScope, authorityQuery],
  );

  const filteredDocuments = useMemo(
    () =>
      filterReferralDocuments({ categoryFilter: docCategoryFilter, query: docQuery }),
    [docCategoryFilter, docQuery],
  );

  const filteredPortals = useMemo(
    () =>
      filterOfficialPortals(
        { provenanceFilter: portalProvenanceFilter, query: portalQuery },
        CATALOG_REFERENCE_DATE,
      ),
    [portalProvenanceFilter, portalQuery],
  );

  const schoolReentryPlan = useMemo(
    () =>
      buildSchoolReentryPlan({
        transitionType,
        classBand,
        recordAvailability,
      }),
    [transitionType, classBand, recordAvailability],
  );

  const checklistSummary = useMemo(
    () => summarizePrepChecklist(checkedIds),
    [checkedIds],
  );

  const liveDraftValidation = useMemo(
    () =>
      validatePrepDraft({
        childAlias,
        districtLabel,
        targetAuthorityId,
        hardshipSummary,
        schoolTransferNote,
        caregiverQuestions,
      }),
    [
      childAlias,
      districtLabel,
      targetAuthorityId,
      hardshipSummary,
      schoolTransferNote,
      caregiverQuestions,
    ],
  );

  function selectTab(tabKey) {
    setActiveTab(tabKey);
    const label = TABS.find((t) => t.key === tabKey)?.label || tabKey;
    setAnnouncement(`Switched to ${label}`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      selectTab(TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleToggleSaveLocally(checked) {
    setSaveLocallyEnabled(checked);
    if (!checked) {
      clearLocalPrepState('prep-workspace');
      setHasUserPersistedMutation(false);
      setStatusMessage(
        'Local browser saving turned OFF and existing local preparation data cleared.',
      );
      setAnnouncement('Local browser saving turned off and data cleared.');
      return;
    }

    if (!liveDraftValidation.valid) {
      setDraftErrors(liveDraftValidation.errors);
      setSaveLocallyEnabled(false);
      setStatusMessage(
        'Cannot enable local saving while identifying child details or unsafe claims are present in draft fields.',
      );
      return;
    }

    setHasUserPersistedMutation(true);
    saveLocalPrepState('prep-workspace', {
      saveLocallyEnabled: true,
      checkedIds,
      childAlias,
      districtLabel,
      targetAuthorityId,
      hardshipSummary,
      schoolTransferNote,
      caregiverQuestions,
    });
    setStatusMessage(
      'Opt-in local browser saving enabled. Non-identifying notes stay strictly on this device.',
    );
    setAnnouncement('Opt-in local browser saving enabled.');
  }

  function toggleChecklistItem(itemId) {
    setHasUserPersistedMutation(true);
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleClearAllLocalPrep() {
    clearLocalPrepState('prep-workspace');
    setSaveLocallyEnabled(false);
    setHasUserPersistedMutation(false);
    setCheckedIds([]);
    setChildAlias('');
    setDistrictLabel('');
    setTargetAuthorityId('dcpu_dcpo');
    setHardshipSummary('');
    setSchoolTransferNote('');
    setCaregiverQuestions('');
    setDraftErrors([]);
    setGeneratedBrief('');
    setStatusMessage(
      'All local checklist selections and caregiver notes have been cleared from memory and browser storage.',
    );
    setAnnouncement('Cleared all local checklist and draft notes.');
  }

  function handleGeneratePrepBrief(event) {
    event.preventDefault();
    if (!liveDraftValidation.valid) {
      setDraftErrors(liveDraftValidation.errors);
      setGeneratedBrief('');
      setStatusMessage('Please fix the child-privacy or unsafe-claim warnings below first.');
      return;
    }
    setDraftErrors([]);
    const brief = buildLocalPrepBrief({
      childAlias,
      districtLabel,
      targetAuthorityId,
      hardshipSituation,
      ageCareStage,
      schoolingStatus,
      hardshipSummary,
      schoolTransferNote,
      caregiverQuestions,
      checkedIds,
    });
    setGeneratedBrief(brief);
    setStatusMessage(
      'Offline preparation sheet generated locally. Verify office details before visiting.',
    );
    setAnnouncement('Offline preparation sheet generated.');
  }

  function handleExportCsv() {
    if (!liveDraftValidation.valid) {
      setDraftErrors(liveDraftValidation.errors);
      setStatusMessage('Remove identifying child details or unsafe claims before exporting.');
      return;
    }
    setDraftErrors([]);
    const csv = exportPrepSheetCsv({
      checkedIds,
      childAlias,
      districtLabel,
      caregiverQuestions,
    });
    downloadLocalFile(
      'child-sponsorship-continuity-prep.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setStatusMessage('Downloaded CWE-1236-safe, PII-redacted CSV preparation summary locally.');
  }

  function handleDownloadBriefTxt() {
    if (!generatedBrief) return;
    downloadLocalFile(
      'child-sponsorship-caregiver-brief.txt',
      generatedBrief,
      'text/plain;charset=utf-8',
    );
    setStatusMessage('Downloaded offline plain-text preparation sheet locally.');
  }

  return (
    <main className="csn-page">
      <div className="csn-sr-only" aria-live="polite">
        {announcement}
      </div>

      <Link to="/learn" className="csn-breadcrumb">
        ← Back to Learn Tools
      </Link>

      <header className="csn-hero">
        <span className="csn-kicker">
          Child Protection &amp; Care Continuity · Reference Date {CATALOG_REFERENCE_DATE}
        </span>
        <h1>Child Sponsorship and Educational Continuity Support Navigator</h1>
        <p className="csn-lead">
          Helps caregivers facing bereavement, single-parent hardship, parental illness,
          kinship care, or institutional release navigate statutory child-protection
          sponsorship (Juvenile Justice Act Sec. 45 / Mission Vatsalya) and school
          re-entry / record-transfer steps (RTE Act &amp; UDISE+)—without duplicating
          general student scholarship catalogues and without storing or sending child
          identities.
        </p>
      </header>

      <section className="csn-privacy-banner" aria-label="Child data privacy and scope boundary">
        <div className="csn-banner-top">
          <div>
            <p className="csn-banner-heading">{PRIVACY_AND_BOUNDARY_GUARDRAIL.heading}</p>
            <p className="csn-muted">{PRIVACY_AND_BOUNDARY_GUARDRAIL.summary}</p>
          </div>
          <button
            type="button"
            className="csn-btn csn-btn-danger"
            onClick={handleClearAllLocalPrep}
          >
            Clear Local Notes
          </button>
        </div>
        <ul className="csn-list">
          {PRIVACY_AND_BOUNDARY_GUARDRAIL.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <section className="csn-helpline-strip" aria-label="Official child protection and legal aid helplines">
        <div className="csn-helpline-header">
          <h2>Urgent Child Protection, Caregiver Safety &amp; Free Legal Aid Helplines</h2>
          <span className="csn-badge csn-badge-ok">Zero Brokerage / Agent Fees</span>
        </div>
        <div className="csn-helpline-grid">
          {helplines.map((line) => (
            <article key={line.id} className="csn-helpline-card">
              <div className="csn-helpline-top">
                <strong>{line.name}</strong>
                {line.telHref ? (
                  <a href={line.telHref} className="csn-tel-link">
                    Call {line.number}
                  </a>
                ) : (
                  <span>{line.number}</span>
                )}
              </div>
              <p className="csn-small">{line.scope}</p>
              <div className="csn-helpline-meta">
                <span>{line.availability}</span>
                {line.safeSourceUrl && (
                  <a
                    href={line.safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="csn-ext-link"
                  >
                    Official Portal
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <div role="tablist" aria-label="Navigator sections" className="csn-tabs">
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`tab-${tab.key}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.key}`}
              tabIndex={selected ? 0 : -1}
              className={selected ? 'csn-tab csn-tab-active' : 'csn-tab'}
              onClick={() => selectTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'sponsorship_pathways' && (
        <section
          id="panel-sponsorship_pathways"
          role="tabpanel"
          aria-labelledby="tab-sponsorship_pathways"
          className="csn-panel"
        >
          <h2>1. Child-Protection Sponsorship &amp; Continuity Pathways</h2>
          <p className="csn-muted">
            Select non-identifying household and schooling characteristics to map statutory
            child-protection sponsorship pathways and official caveats—distinct from merit
            or pre/post-matric scholarship schemes.
          </p>

          <div className="csn-form-grid">
            <div className="csn-field">
              <label htmlFor="csn-hardship">Caregiver / Family Hardship Context</label>
              <select
                id="csn-hardship"
                value={hardshipSituation}
                onChange={(e) => setHardshipSituation(e.target.value)}
              >
                {HARDSHIP_SITUATION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="csn-field">
              <label htmlFor="csn-age-stage">Child Age / Care Stage (Non-Identifying)</label>
              <select
                id="csn-age-stage"
                value={ageCareStage}
                onChange={(e) => setAgeCareStage(e.target.value)}
              >
                {AGE_CARE_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="csn-field">
              <label htmlFor="csn-school-status">Current Schooling Continuity Status</label>
              <select
                id="csn-school-status"
                value={schoolingStatus}
                onChange={(e) => setSchoolingStatus(e.target.value)}
              >
                {SCHOOLING_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="csn-field">
              <label htmlFor="csn-area-context">Area Context (For Threshold Caveats)</label>
              <select
                id="csn-area-context"
                value={areaContext}
                onChange={(e) => setAreaContext(e.target.value)}
              >
                {AREA_CONTEXT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className={
              pathwayEvaluation.isGeneralScholarshipRedirect
                ? 'csn-callout csn-callout-warn'
                : 'csn-callout csn-callout-info'
            }
          >
            <strong>
              {pathwayEvaluation.isGeneralScholarshipRedirect
                ? 'Scope Boundary Alert — General Scholarship Request'
                : 'Pathway Scope Summary'}
            </strong>
            <p>{pathwayEvaluation.boundaryNotice}</p>
            <p className="csn-small">{pathwayEvaluation.areaCaveat}</p>
            <p className="csn-small">{pathwayEvaluation.ageCaveat}</p>
            {pathwayEvaluation.isGeneralScholarshipRedirect && (
              <p className="csn-small">
                For academic scholarships or school fee waivers unrelated to child-protection
                vulnerability, see{' '}
                <Link
                  to="/learn/public-school-scholarship-fee-waiver-comparison"
                  className="csn-ext-link"
                >
                  Public School Scholarship &amp; Fee Waiver Comparison
                </Link>
                .
              </p>
            )}
          </div>

          {!pathwayEvaluation.isGeneralScholarshipRedirect && (
            <>
              <h3>Relevant Child-Protection &amp; Care-Continuity Pathways</h3>
              <div className="csn-cards-grid">
                {pathwayEvaluation.recommendedPathways.map((pathway) => (
                  <article key={pathway.id} className="csn-card">
                    <div className="csn-card-header">
                      <span className="csn-pill">{pathway.categoryTag}</span>
                      <span className={getFreshnessBadgeClass(pathway.freshness.status)}>
                        {pathway.freshness.label}
                      </span>
                    </div>
                    <h4>{pathway.title}</h4>
                    <p className="csn-small">
                      <strong>Legal Basis:</strong> {pathway.legalBasis}
                    </p>
                    <p>{pathway.whoItSupports}</p>
                    <p className="csn-small">
                      <strong>Guideline Benchmark:</strong> {pathway.normativeSupportBenchmark}
                    </p>
                    <p className="csn-small">
                      <strong>Why Distinct from Scholarships:</strong>{' '}
                      {pathway.distinguishingFeature}
                    </p>
                    <p className="csn-small">
                      <strong>Primary Authorities:</strong>{' '}
                      {pathway.primaryAuthorities.join(' · ')}
                    </p>
                    <ul className="csn-list">
                      {pathway.caveats.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                    {pathway.safeUrl && (
                      <a
                        href={pathway.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="csn-ext-link"
                      >
                        Verify Official Guidance ({pathway.safeUrl})
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}

          <h3>How Child-Protection Sponsorship Differs from General Student Scholarships</h3>
          <div className="csn-table-wrap">
            <table className="csn-table">
              <thead>
                <tr>
                  <th>Comparison Dimension</th>
                  <th>Child-Protection Sponsorship (This Navigator)</th>
                  <th>General Student Scholarships (External Portals)</th>
                </tr>
              </thead>
              <tbody>
                {SPONSORSHIP_VS_SCHOLARSHIP_BOUNDARY.map((row) => (
                  <tr key={row.dimension}>
                    <td>
                      <strong>{row.dimension}</strong>
                    </td>
                    <td>{row.childProtectionSponsorship}</td>
                    <td>{row.generalStudentScholarship}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Source-Backed Eligibility Caveats &amp; Verification Rules</h3>
          <div className="csn-filter-row">
            <div className="csn-field">
              <label htmlFor="csn-caveat-topic">Filter Caveats by Topic</label>
              <select
                id="csn-caveat-topic"
                value={caveatTopicFilter}
                onChange={(e) => setCaveatTopicFilter(e.target.value)}
              >
                {CAVEAT_TOPIC_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="csn-field">
              <label htmlFor="csn-caveat-search">Search Caveats &amp; Sources</label>
              <input
                id="csn-caveat-search"
                type="search"
                placeholder="e.g. income, two-child, PM CARES, RTE"
                value={caveatQuery}
                onChange={(e) => setCaveatQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="csn-cards-grid">
            {filteredCaveats.map((caveat) => (
              <article key={caveat.id} className="csn-card">
                <div className="csn-card-header">
                  <strong>{caveat.title}</strong>
                  <span className={getFreshnessBadgeClass(caveat.freshness.status)}>
                    {caveat.freshness.label}
                  </span>
                </div>
                <p>{caveat.caveatText}</p>
                <p className="csn-small">
                  <strong>Source:</strong> {caveat.sourceAuthority}
                </p>
                {caveat.safeUrl && (
                  <a
                    href={caveat.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="csn-ext-link"
                  >
                    Official Source
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'authorities_documents' && (
        <section
          id="panel-authorities_documents"
          role="tabpanel"
          aria-labelledby="tab-authorities_documents"
          className="csn-panel"
        >
          <h2>2. District-Level Authority Roles &amp; Referral Documents</h2>
          <p className="csn-muted">
            Understand exactly what each district body handles—DCPU/DCPO, Child Welfare
            Committee (CWC), DM-chaired SFCAC, Protection Officer (NIC), BEO/DEO,
            Childline/SJPU, and DLSA—alongside required referral records and missing-document
            fallbacks.
          </p>

          <h3>District Authority Roles</h3>
          <div className="csn-filter-row">
            <div className="csn-field">
              <label htmlFor="csn-auth-scope">Filter by Authority Scope</label>
              <select
                id="csn-auth-scope"
                value={authorityScope}
                onChange={(e) => setAuthorityScope(e.target.value)}
              >
                {AUTHORITY_SCOPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="csn-field">
              <label htmlFor="csn-auth-search">Search Authority Roles</label>
              <input
                id="csn-auth-search"
                type="search"
                placeholder="e.g. DCPU, CWC, SFCAC, SIR, BEO, DLSA"
                value={authorityQuery}
                onChange={(e) => setAuthorityQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="csn-cards-grid">
            {filteredAuthorities.map((auth) => (
              <article key={auth.id} className="csn-card">
                <div className="csn-card-header">
                  <span className="csn-pill">{auth.shortRole}</span>
                  <span className={getFreshnessBadgeClass(auth.freshness.status)}>
                    {auth.freshness.label}
                  </span>
                </div>
                <h4>{auth.name}</h4>
                <p className="csn-small">
                  <strong>Statutory Basis:</strong> {auth.statutoryBasis}
                </p>
                <p className="csn-small">
                  <strong>When Caregivers Approach:</strong> {auth.whenCaregiverApproaches}
                </p>
                <p className="csn-small">
                  <strong>Handles:</strong>
                </p>
                <ul className="csn-list">
                  {auth.whatTheyDo.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className="csn-small">
                  <strong>Does Not Handle:</strong>
                </p>
                <ul className="csn-list">
                  {auth.whatTheyDoNotDo.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {auth.safeUrl && (
                  <a
                    href={auth.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="csn-ext-link"
                  >
                    Official Authority Portal
                  </a>
                )}
              </article>
            ))}
          </div>

          <h3>Referral &amp; Application Documents (With Missing-Document Fallbacks)</h3>
          <div className="csn-filter-row">
            <div className="csn-field">
              <label htmlFor="csn-doc-cat">Filter Document Category</label>
              <select
                id="csn-doc-cat"
                value={docCategoryFilter}
                onChange={(e) => setDocCategoryFilter(e.target.value)}
              >
                {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="csn-field">
              <label htmlFor="csn-doc-search">Search Documents</label>
              <input
                id="csn-doc-search"
                type="search"
                placeholder="e.g. SIR, ICP, death certificate, bank account, UDISE"
                value={docQuery}
                onChange={(e) => setDocQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="csn-cards-grid">
            {filteredDocuments.map((doc) => (
              <article key={doc.id} className="csn-card">
                <h4>{doc.title}</h4>
                <p className="csn-small">
                  <strong>Issued / Prepared By:</strong> {doc.issuedBy}
                </p>
                <p className="csn-small">
                  <strong>Stage Needed:</strong> {doc.requiredStage}
                </p>
                <p>
                  <strong>If Missing or Delayed:</strong> {doc.fallbackIfMissing}
                </p>
                <p className="csn-small">
                  <strong>Privacy Safeguard:</strong> {doc.privacyNote}
                </p>
              </article>
            ))}
          </div>

          <h3>Verified Official Portals vs. Illustrative District Example</h3>
          <div className="csn-filter-row">
            <div className="csn-field">
              <label htmlFor="csn-portal-prov">Filter Record Provenance</label>
              <select
                id="csn-portal-prov"
                value={portalProvenanceFilter}
                onChange={(e) => setPortalProvenanceFilter(e.target.value)}
              >
                <option value="all">All Records (Official + Illustrative Demo)</option>
                <option value={PROVENANCE_TYPES.OFFICIAL_SOURCE}>
                  Verified Official Portals Only
                </option>
                <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                  Illustrative Demo Workflow Only
                </option>
              </select>
            </div>
            <div className="csn-field">
              <label htmlFor="csn-portal-search">Search Official Portals</label>
              <input
                id="csn-portal-search"
                type="search"
                placeholder="e.g. Mission Vatsalya, UDISE+, RTE, NCPCR, NALSA"
                value={portalQuery}
                onChange={(e) => setPortalQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="csn-cards-grid">
            {filteredPortals.map((portal) => (
              <article key={portal.id} className="csn-card">
                <div className="csn-card-header">
                  <span
                    className={
                      portal.provenance === PROVENANCE_TYPES.ILLUSTRATIVE_DEMO
                        ? 'csn-badge csn-badge-demo'
                        : 'csn-badge csn-badge-ok'
                    }
                  >
                    {portal.provenance === PROVENANCE_TYPES.ILLUSTRATIVE_DEMO
                      ? 'Illustrative Demo'
                      : 'Verified Official Portal'}
                  </span>
                  <span className={getFreshnessBadgeClass(portal.freshness.status)}>
                    {portal.freshness.label}
                  </span>
                </div>
                <h4>{portal.name}</h4>
                <p className="csn-small">
                  <strong>Authority:</strong> {portal.authority}
                </p>
                <p>{portal.scope}</p>
                <p className="csn-small">
                  <strong>Desk / Contact Guidance:</strong> {portal.contactDetail}
                </p>
                {portal.safeUrl && (
                  <a
                    href={portal.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="csn-ext-link"
                  >
                    Open Official Portal ({portal.safeUrl})
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'school_reentry' && (
        <section
          id="panel-school_reentry"
          role="tabpanel"
          aria-labelledby="tab-school_reentry"
          className="csn-panel"
        >
          <h2>3. School Re-Entry &amp; Record-Transfer Preparation Planner</h2>
          <p className="csn-muted">
            Prepare step-by-step for school re-entry, Transfer Certificate (TC) recovery,
            UDISE+ Drop Box / 12-digit PEN transfer, Special Training bridge classes, and
            linking school enrolment back to the DCPU Individual Care Plan (ICP)—without
            sharing child identifiers online.
          </p>

          <div className="csn-form-grid">
            <div className="csn-field">
              <label htmlFor="csn-transition-type">Transition / Re-Entry Scenario</label>
              <select
                id="csn-transition-type"
                value={transitionType}
                onChange={(e) => setTransitionType(e.target.value)}
              >
                {TRANSITION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="csn-field">
              <label htmlFor="csn-class-band">Class / Grade Band</label>
              <select
                id="csn-class-band"
                value={classBand}
                onChange={(e) => setClassBand(e.target.value)}
              >
                {CLASS_BAND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="csn-field">
              <label htmlFor="csn-record-avail">Current Transfer Record Availability</label>
              <select
                id="csn-record-avail"
                value={recordAvailability}
                onChange={(e) => setRecordAvailability(e.target.value)}
              >
                {RECORD_AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="csn-callout csn-callout-info">
            <strong>
              {schoolReentryPlan.isElementaryRte
                ? 'Statutory Elementary Safeguards Active (Classes I–VIII)'
                : 'Secondary / Senior Secondary Continuity Rules (Classes IX–XII)'}
            </strong>
            <ul className="csn-list">
              {schoolReentryPlan.rteProtections.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
              {schoolReentryPlan.recordRecoveryActions.map((act) => (
                <li key={act}>{act}</li>
              ))}
            </ul>
          </div>

          <h3>Six-Step School Re-Entry &amp; Record-Transfer Preparation Sequence</h3>
          <div className="csn-steps-list">
            {schoolReentryPlan.steps.map((step) => (
              <article key={step.id} className="csn-step-card">
                <div className="csn-card-header">
                  <span className="csn-pill">Step {step.stepNumber}</span>
                  <span className="csn-badge csn-badge-ok">{step.legalCitation}</span>
                </div>
                <h4>{step.title}</h4>
                <p>{step.actionSummary}</p>
                <p className="csn-small">
                  <strong>Additional Guidance:</strong> {step.secondaryNote}
                </p>
                <p className="csn-small">
                  <strong>Child Privacy Guard:</strong> {step.privacyGuard}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'private_checklist' && (
        <section
          id="panel-private_checklist"
          role="tabpanel"
          aria-labelledby="tab-private_checklist"
          className="csn-panel"
        >
          <h2>4. Private Preparation Checklist &amp; Caregiver Question Sheet</h2>
          <p className="csn-muted">
            Everything here runs locally in your browser. Saving to{' '}
            <code>localStorage</code> stays <strong>OFF by default</strong> so shared or
            kiosk devices keep zero trace unless you explicitly opt in below.
          </p>

          <div className="csn-storage-controls">
            <label className="csn-checkbox-label">
              <input
                type="checkbox"
                checked={saveLocallyEnabled}
                onChange={(e) => handleToggleSaveLocally(e.target.checked)}
              />
              <span>
                Save checklist &amp; non-identifying preparation notes locally in this browser
                (opt-in only)
              </span>
            </label>
            <div className="csn-btn-row">
              <button type="button" className="csn-btn" onClick={handleExportCsv}>
                Export Safe CSV Summary
              </button>
              <button
                type="button"
                className="csn-btn csn-btn-danger"
                onClick={handleClearAllLocalPrep}
              >
                Clear All Local Data
              </button>
            </div>
          </div>

          {statusMessage && (
            <p className="csn-status-msg" role="status">
              {statusMessage}
            </p>
          )}

          <div className="csn-progress-bar-wrap">
            <strong>
              Preparation Checklist Progress: {checklistSummary.completedCount} of{' '}
              {checklistSummary.totalCount} items ({checklistSummary.percent}%)
            </strong>
          </div>

          <div className="csn-checklist-grid">
            {checklistSummary.stages.map((stageGroup) => (
              <fieldset key={stageGroup.stage} className="csn-stage-box">
                <legend>
                  {stageGroup.stage} ({stageGroup.completedCount}/{stageGroup.totalCount})
                </legend>
                {stageGroup.items.map((item) => (
                  <div key={item.id} className="csn-check-item">
                    <label className="csn-checkbox-label">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <span>
                        <strong>{item.title}</strong>
                      </span>
                    </label>
                    <p className="csn-small">{item.detail}</p>
                  </div>
                ))}
              </fieldset>
            ))}
          </div>

          <h3>Non-Identifying Caregiver Question Sheet Builder (Offline Only)</h3>
          <form onSubmit={handleGeneratePrepBrief} className="csn-draft-form">
            <div className="csn-form-grid">
              <div className="csn-field">
                <label htmlFor="csn-child-alias">
                  Non-Identifying Child Alias (No Real Name / DOB)
                </label>
                <input
                  id="csn-child-alias"
                  type="text"
                  placeholder='e.g. "Child A — Class 6"'
                  value={childAlias}
                  onChange={(e) => {
                    setHasUserPersistedMutation(true);
                    setChildAlias(e.target.value);
                  }}
                />
              </div>

              <div className="csn-field">
                <label htmlFor="csn-district-label">District / Block Reference</label>
                <input
                  id="csn-district-label"
                  type="text"
                  placeholder="e.g. District DCPU / Block Education Office"
                  value={districtLabel}
                  onChange={(e) => {
                    setHasUserPersistedMutation(true);
                    setDistrictLabel(e.target.value);
                  }}
                />
              </div>

              <div className="csn-field">
                <label htmlFor="csn-target-auth">Target Authority Desk</label>
                <select
                  id="csn-target-auth"
                  value={targetAuthorityId}
                  onChange={(e) => {
                    setHasUserPersistedMutation(true);
                    setTargetAuthorityId(e.target.value);
                  }}
                >
                  {QUERY_TARGET_AUTHORITIES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="csn-field">
              <label htmlFor="csn-hardship-note">
                Care Context Reminder (Do NOT paste Aadhaar, PAN, phone, or child name)
              </label>
              <textarea
                id="csn-hardship-note"
                rows={3}
                placeholder="e.g. Single-parent hardship; checking which revenue/hospital records DCPU accepts while formal certificates are pending."
                value={hardshipSummary}
                onChange={(e) => {
                  setHasUserPersistedMutation(true);
                  setHardshipSummary(e.target.value);
                }}
              />
            </div>

            <div className="csn-field">
              <label htmlFor="csn-transfer-note">
                School Re-Entry / UDISE+ Note (Do NOT paste 12-digit PEN or Admission No.)
              </label>
              <textarea
                id="csn-transfer-note"
                rows={2}
                placeholder="e.g. Seeking Class 6 provisional admission under RTE Sec. 5 while asking BEO to coordinate UDISE+ Drop Box."
                value={schoolTransferNote}
                onChange={(e) => {
                  setHasUserPersistedMutation(true);
                  setSchoolTransferNote(e.target.value);
                }}
              />
            </div>

            <div className="csn-field">
              <label htmlFor="csn-questions-note">Questions for DCPU / BEO / School Visit</label>
              <textarea
                id="csn-questions-note"
                rows={3}
                placeholder="e.g. When is the PO-NIC home visit scheduled? What Special Training bridge batch is open?"
                value={caregiverQuestions}
                onChange={(e) => {
                  setHasUserPersistedMutation(true);
                  setCaregiverQuestions(e.target.value);
                }}
              />
            </div>

            {(draftErrors.length > 0 || !liveDraftValidation.valid) && (
              <div className="csn-callout csn-callout-danger" role="alert">
                <strong>Privacy &amp; Accuracy Guardrail Triggered</strong>
                <ul className="csn-list">
                  {(draftErrors.length > 0 ? draftErrors : liveDraftValidation.errors).map(
                    (err) => (
                      <li key={err}>{err}</li>
                    ),
                  )}
                </ul>
              </div>
            )}

            <div className="csn-btn-row">
              <button type="submit" className="csn-btn csn-btn-primary">
                Generate Offline Preparation Sheet
              </button>
              {generatedBrief && (
                <button type="button" className="csn-btn" onClick={handleDownloadBriefTxt}>
                  Download .txt Sheet
                </button>
              )}
            </div>
          </form>

          {generatedBrief && (
            <div className="csn-brief-preview">
              <h4>Generated Offline Preparation Sheet (Local Preview)</h4>
              <pre>{generatedBrief}</pre>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
