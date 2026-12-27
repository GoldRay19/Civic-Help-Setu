import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  APPLICABLE_LAW_FRAMEWORKS,
  CATALOG_REFERENCE_DATE,
  ELIGIBILITY_AND_BENEFIT_RULES,
  EMPLOYER_CATEGORIES,
  ILLUSTRATIVE_DEMO_SCENARIOS,
  JURISDICTION_SPHERES,
  MATERNITY_VS_POSH_BOUNDARY_MATRIX,
  NO_DETERMINATION_GUARDRAIL,
  NOTICE_AND_APPEAL_RULES,
  PREPARATION_CHECKLIST_ITEMS,
  REQUEST_TEMPLATE_MODES,
  RULE_CHANGE_ALERTS,
  URGENT_HELP_CALLOUT,
} from './catalog.js';
import {
  assessPreparationPathway,
  buildEmployerRequestTemplate,
  evaluateTimelineDates,
  exportChecklistAndRulesCsv,
  filterOfficialSources,
  validateEmployerRequestDraft,
} from './guideEngine.js';
import { isSafeAuthorityUrl } from './privacy.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'coverage_separation', label: '1. Coverage, Laws & POSH Separation' },
  { key: 'eligibility_rules', label: '2. Eligibility, Notice & Rule Changes' },
  { key: 'private_checklist', label: '3. Private Preparation Checklist' },
  { key: 'employer_template', label: '4. Employer-Request Template & Routes' },
];

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'mbg-badge mbg-badge-ok';
  if (status === 'aging') return 'mbg-badge mbg-badge-warn';
  return 'mbg-badge mbg-badge-bad';
}

export default function MaternityBenefitGuide() {
  const [activeTab, setActiveTab] = useState('coverage_separation');
  const [announcement, setAnnouncement] = useState('');
  const [hasUserMutated, setHasUserMutated] = useState(false);

  // Tab 1: Law & Employer Category Separation Explorer
  const [employerCategoryId, setEmployerCategoryId] = useState('covered_private_non_esi');
  const [jurisdictionId, setJurisdictionId] = useState('central_sphere');
  const [scenarioKey, setScenarioKey] = useState('rule-first-two-children');
  const [esiDeductionStatus, setEsiDeductionStatus] = useState('no');
  const [headcountBand, setHeadcountBand] = useState('50_plus');
  const [daysWorkedBand, setDaysWorkedBand] = useState('80_plus');
  const [concurrentSexualHarassment, setConcurrentSexualHarassment] = useState('no');

  // Tab 2: Milestone & Official Source Filters
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [noticeSentDate, setNoticeSentDate] = useState('');
  const [deliveryProofDate, setDeliveryProofDate] = useState('');
  const [orderOrNoticeDate, setOrderOrNoticeDate] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceFreshnessFilter, setSourceFreshnessFilter] = useState('all');

  // Tab 3: Private Checklist (load only; write only after explicit user mutation)
  const [checkedItemIds, setCheckedItemIds] = useState(() => {
    const loaded = loadGuideState('workspace');
    return Array.isArray(loaded.state?.checkedItemIds) ? loaded.state.checkedItemIds : [];
  });
  const [checklistMsg, setChecklistMsg] = useState('');

  // Tab 4: Employer-Request Template Builder
  const [workplaceOrDepartmentLabel, setWorkplaceOrDepartmentLabel] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.workplaceOrDepartmentLabel === 'string'
      ? loaded.state.workplaceOrDepartmentLabel
      : '';
  });
  const [roleOrDepartment, setRoleOrDepartment] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.roleOrDepartment === 'string'
      ? loaded.state.roleOrDepartment
      : '';
  });
  const [requestModeId, setRequestModeId] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.requestModeId === 'string'
      ? loaded.state.requestModeId
      : 'initial_leave_and_bonus';
  });
  const [noticeDate, setNoticeDate] = useState('');
  const [expectedAbsenceStartDate, setExpectedAbsenceStartDate] = useState('');
  const [expectedDeliveryOrEventDate, setExpectedDeliveryOrEventDate] = useState('');
  const [daysOrServiceSummary, setDaysOrServiceSummary] = useState('');
  const [complianceItemsRequested, setComplianceItemsRequested] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [templateErrors, setTemplateErrors] = useState([]);
  const [templateStatusMsg, setTemplateStatusMsg] = useState('');
  const [generatedTemplate, setGeneratedTemplate] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    saveGuideState('workspace', {
      checkedItemIds,
      workplaceOrDepartmentLabel,
      roleOrDepartment,
      requestModeId,
    });
  }, [hasUserMutated, checkedItemIds, workplaceOrDepartmentLabel, roleOrDepartment, requestModeId]);

  const pathwayAssessment = useMemo(
    () =>
      assessPreparationPathway({
        employerCategoryId,
        jurisdictionId,
        scenarioKey,
        esiDeductionStatus,
        headcountBand,
        daysWorkedBand,
        concurrentSexualHarassment,
      }),
    [
      employerCategoryId,
      jurisdictionId,
      scenarioKey,
      esiDeductionStatus,
      headcountBand,
      daysWorkedBand,
      concurrentSexualHarassment,
    ],
  );

  const timelineResult = useMemo(
    () =>
      evaluateTimelineDates({
        expectedDeliveryDate,
        noticeSentDate,
        deliveryProofDate,
        orderOrNoticeDate,
      }),
    [expectedDeliveryDate, noticeSentDate, deliveryProofDate, orderOrNoticeDate],
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources({
        query: sourceQuery,
        freshness: sourceFreshnessFilter,
      }),
    [sourceQuery, sourceFreshnessFilter],
  );

  const groupedChecklist = useMemo(() => {
    const groups = new Map();
    for (const item of PREPARATION_CHECKLIST_ITEMS) {
      if (!groups.has(item.stage)) groups.set(item.stage, []);
      groups.get(item.stage).push(item);
    }
    return [...groups.entries()];
  }, []);

  const checklistCompletionPct = useMemo(
    () => Math.round((checkedItemIds.length / PREPARATION_CHECKLIST_ITEMS.length) * 100),
    [checkedItemIds.length],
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
      selectTab(TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function toggleChecklistItem(id) {
    setHasUserMutated(true);
    setCheckedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function applyDemoScenario(demo) {
    setEmployerCategoryId(demo.employerCategoryId);
    setJurisdictionId(demo.jurisdictionId);
    setScenarioKey(demo.scenarioKey);
    setRequestModeId(demo.requestModeId);
    setAnnouncement(`Loaded illustrative scenario: ${demo.title}`);
  }

  function handleGenerateTemplate(event) {
    event.preventDefault();
    const draft = {
      workplaceOrDepartmentLabel,
      roleOrDepartment,
      requestModeId,
      noticeDate,
      expectedAbsenceStartDate,
      expectedDeliveryOrEventDate,
      daysOrServiceSummary,
      complianceItemsRequested,
      customNotes,
      checkedItemIds,
    };
    const check = validateEmployerRequestDraft(draft);
    if (!check.valid) {
      setTemplateErrors(check.errors);
      setGeneratedTemplate('');
      setTemplateStatusMsg('Please resolve the validation errors before generating your template.');
      return;
    }
    setTemplateErrors([]);
    const built = buildEmployerRequestTemplate(draft, pathwayAssessment);
    setGeneratedTemplate(built);
    setTemplateStatusMsg('Generated local PII-scrubbed Employer-Request Template.');
  }

  async function handleCopyTemplate() {
    if (!generatedTemplate) return;
    try {
      await navigator.clipboard.writeText(generatedTemplate);
      setTemplateStatusMsg('Employer-request template copied to clipboard.');
    } catch {
      setTemplateStatusMsg('Clipboard access unavailable; use Download .txt Template instead.');
    }
  }

  function handleClearLocalData() {
    clearGuideState('workspace');
    setHasUserMutated(false);
    setCheckedItemIds([]);
    setWorkplaceOrDepartmentLabel('');
    setRoleOrDepartment('');
    setRequestModeId('initial_leave_and_bonus');
    setNoticeDate('');
    setExpectedAbsenceStartDate('');
    setExpectedDeliveryOrEventDate('');
    setDaysOrServiceSummary('');
    setComplianceItemsRequested('');
    setCustomNotes('');
    setTemplateErrors([]);
    setGeneratedTemplate('');
    setTemplateStatusMsg('Cleared local checklist and template notes from browser storage.');
    setChecklistMsg('Cleared local checklist state from browser storage.');
  }

  return (
    <div className="mbg-page">
      <Link to="/learn" className="mbg-breadcrumb">
        ← Back to Civic Learning Tools
      </Link>

      <header className="mbg-header">
        <span className="mbg-kicker">Labour Rights &amp; Employer-Compliance Guide</span>
        <h1>Maternity Benefit Claim and Employer-Compliance Preparation Guide</h1>
        <p className="mbg-subtitle">
          Compare statutory coverage across employer categories and applicable laws (
          <strong>Code on Social Security, 2020 Chapter VI</strong>,{' '}
          <strong>Social Security (Central) Rules, 2026</strong>, legacy{' '}
          <strong>Maternity Benefit Act, 1961</strong>, <strong>ESIC Chapter IV</strong>,{' '}
          <strong>DoPT CCS (Leave) Rules</strong>, and public welfare schemes), keep claims
          distinct from <strong>POSH sexual-harassment redressal</strong>, review flagged rule
          changes, and prepare a private checklist and employer-request template.
        </p>
      </header>

      <section className="mbg-boundary-banner" aria-label="Non-determination and scope boundary">
        <strong>{NO_DETERMINATION_GUARDRAIL.heading}</strong>
        <p>{NO_DETERMINATION_GUARDRAIL.summary}</p>
        <ul>
          {NO_DETERMINATION_GUARDRAIL.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <section className="mbg-urgent-banner" aria-label="Support helplines and scam protection">
        <strong>{URGENT_HELP_CALLOUT.title}</strong>
        <p>{URGENT_HELP_CALLOUT.instruction}</p>
        <div className="mbg-chip-row">
          {URGENT_HELP_CALLOUT.numbers.map((item) => (
            <span key={item} className="mbg-chip">
              {item}
            </span>
          ))}
        </div>
      </section>

      <div className="mbg-sr-only" aria-live="polite">
        {announcement}
      </div>

      <div className="mbg-tablist" role="tablist" aria-label="Maternity benefit preparation sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`mbg-tab-${tab.key}`}
            type="button"
            role="tab"
            className="mbg-tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`mbg-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            onClick={() => selectTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'coverage_separation' && (
        <section
          id="mbg-panel-coverage_separation"
          role="tabpanel"
          aria-labelledby="mbg-tab-coverage_separation"
        >
          <div className="mbg-card">
            <h2>Coverage &amp; Route Explorer (Indicative Preparation Mapping Only)</h2>
            <p className="mbg-muted">
              Select your employer category, jurisdiction sphere, and workplace context to see
              which laws, forms, rule changes, and complaint channels typically apply — without
              issuing a final legal eligibility determination.
            </p>

            <div className="mbg-grid-2" style={{ marginTop: '0.75rem' }}>
              <div className="mbg-field">
                <label htmlFor="mbg-employer-category">Employer Category</label>
                <select
                  id="mbg-employer-category"
                  className="mbg-select"
                  value={employerCategoryId}
                  onChange={(e) => setEmployerCategoryId(e.target.value)}
                >
                  {EMPLOYER_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mbg-field">
                <label htmlFor="mbg-jurisdiction-select">Jurisdiction Sphere (Central vs State)</label>
                <select
                  id="mbg-jurisdiction-select"
                  className="mbg-select"
                  value={jurisdictionId}
                  onChange={(e) => setJurisdictionId(e.target.value)}
                >
                  {JURISDICTION_SPHERES.map((jur) => (
                    <option key={jur.id} value={jur.id}>
                      {jur.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mbg-field">
                <label htmlFor="mbg-scenario-select">Maternity Event / Compliance Scenario</label>
                <select
                  id="mbg-scenario-select"
                  className="mbg-select"
                  value={scenarioKey}
                  onChange={(e) => setScenarioKey(e.target.value)}
                >
                  {ELIGIBILITY_AND_BENEFIT_RULES.map((rule) => (
                    <option key={rule.id} value={rule.id}>
                      {rule.scenario}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mbg-field">
                <label htmlFor="mbg-esi-status">ESI Contribution / Deduction on Payslip</label>
                <select
                  id="mbg-esi-status"
                  className="mbg-select"
                  value={esiDeductionStatus}
                  onChange={(e) => setEsiDeductionStatus(e.target.value)}
                >
                  <option value="no">No ESI deduction / above ESI ceiling</option>
                  <option value="yes">Yes — ESI deducted / ESIC IP number issued</option>
                  <option value="unsure">Not sure — need to check payslip &amp; ESIC portal</option>
                </select>
              </div>

              <div className="mbg-field">
                <label htmlFor="mbg-headcount-band">Establishment Headcount (Preceding 12 Months)</label>
                <select
                  id="mbg-headcount-band"
                  className="mbg-select"
                  value={headcountBand}
                  onChange={(e) => setHeadcountBand(e.target.value)}
                >
                  <option value="50_plus">50 or more employees (crèche threshold applies)</option>
                  <option value="10_to_49">10 to 49 employees (standard covered threshold)</option>
                  <option value="under_10">Fewer than 10 employees</option>
                  <option value="unsure">Unsure of exact headcount</option>
                </select>
              </div>

              <div className="mbg-field">
                <label htmlFor="mbg-days-worked">Days Worked in Past 12 Months / ESI Days</label>
                <select
                  id="mbg-days-worked"
                  className="mbg-select"
                  value={daysWorkedBand}
                  onChange={(e) => setDaysWorkedBand(e.target.value)}
                >
                  <option value="80_plus">80+ working days (or 70+ ESI contributory days)</option>
                  <option value="under_80">Under 80 working days</option>
                  <option value="unsure">Unsure — need attendance / ESIC verification</option>
                </select>
              </div>

              <div className="mbg-field">
                <label htmlFor="mbg-posh-overlap">
                  Are you also facing workplace sexual harassment alongside this maternity issue?
                </label>
                <select
                  id="mbg-posh-overlap"
                  className="mbg-select"
                  value={concurrentSexualHarassment}
                  onChange={(e) => setConcurrentSexualHarassment(e.target.value)}
                >
                  <option value="no">No — maternity benefit / employer compliance issue only</option>
                  <option value="yes">
                    Yes — concurrent sexual harassment is also occurring (separate POSH track)
                  </option>
                </select>
              </div>
            </div>

            <div className="mbg-alert-ok" style={{ marginTop: '1rem' }}>
              <strong>{pathwayAssessment.statusLabel}</strong>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Primary Law Track:</strong> {pathwayAssessment.primaryLaw.shortName}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Eligibility &amp; Service Basis to Verify:</strong>{' '}
                {pathwayAssessment.employerCategory.eligibilityBasis}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Notice &amp; Forms Track:</strong>{' '}
                {pathwayAssessment.employerCategory.noticeAndFormTrack}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Complaint / Escalation Route:</strong>{' '}
                {pathwayAssessment.employerCategory.complaintForum}
              </p>
              <p style={{ margin: '0.35rem 0' }}>
                <strong>Crèche &amp; Headcount Note:</strong> {pathwayAssessment.crecheObligationNote}
              </p>
            </div>

            <div
              className={
                concurrentSexualHarassment === 'yes' ? 'mbg-alert-error' : 'mbg-alert-warn'
              }
            >
              <strong>POSH Separation Guardrail:</strong>
              <p style={{ margin: '0.3rem 0 0' }}>{pathwayAssessment.poshSeparationAction}</p>
            </div>

            {pathwayAssessment.verificationQuestions.length > 0 && (
              <div className="mbg-alert-warn">
                <strong>Items Requiring Fact or Rule Verification Before Relying:</strong>
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
                  {pathwayAssessment.verificationQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            {pathwayAssessment.activeRuleChangeAlerts.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Flagged Rule Changes Relevant to This Selection</h3>
                {pathwayAssessment.activeRuleChangeAlerts.map((alert) => (
                  <div key={alert.id} className="mbg-alert-warn">
                    <strong>
                      [{alert.effectiveDate}] {alert.title}
                    </strong>
                    <p style={{ margin: '0.3rem 0' }}>{alert.impact}</p>
                    <p className="mbg-muted" style={{ margin: 0 }}>
                      Verify: {alert.verificationPrompt}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mbg-card">
            <h2>Coverage Separated Across Applicable Laws &amp; Forums</h2>
            <div className="mbg-grid-2">
              {APPLICABLE_LAW_FRAMEWORKS.map((fw) => (
                <article key={fw.id} className="mbg-card" style={{ marginBottom: 0 }}>
                  <h3>{fw.shortName}</h3>
                  <p className="mbg-muted" style={{ margin: '0 0 0.4rem' }}>
                    {fw.effectiveStatus}
                  </p>
                  <p style={{ margin: '0.35rem 0' }}>
                    <strong>Covers:</strong> {fw.whoItCovers}
                  </p>
                  <p style={{ margin: '0.35rem 0' }}>
                    <strong>Core Rules:</strong> {fw.coreBenefitsSummary}
                  </p>
                  <p style={{ margin: '0.35rem 0' }}>
                    <strong>Primary Forum:</strong> {fw.primaryForum}
                  </p>
                  <p className="mbg-muted" style={{ margin: '0.35rem 0' }}>
                    <strong>Rule-Change Watch:</strong> {fw.ruleChangeWatch}
                  </p>
                  {isSafeAuthorityUrl(fw.officialUrl) && (
                    <a
                      href={fw.officialUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mbg-link"
                    >
                      Official Portal ↗
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="mbg-card">
            <h2>
              Maternity Benefit &amp; Compliance vs Workplace Sexual-Harassment Redressal (POSH Act)
            </h2>
            <div className="mbg-table-wrap">
              <table className="mbg-table">
                <thead>
                  <tr>
                    <th scope="col">Dimension</th>
                    <th scope="col">Maternity Benefit &amp; Employer Compliance</th>
                    <th scope="col">Workplace Sexual Harassment (POSH Act, 2013)</th>
                  </tr>
                </thead>
                <tbody>
                  {MATERNITY_VS_POSH_BOUNDARY_MATRIX.map((row) => (
                    <tr key={row.dimension}>
                      <th scope="row">{row.dimension}</th>
                      <td>{row.maternityCompliance}</td>
                      <td>{row.poshSexualHarassment}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mbg-card">
            <h2>Illustrative Demo Scenarios (Invented Examples — Not Official Rulings)</h2>
            <p className="mbg-muted">
              Load an invented example into the Coverage Explorer above to inspect how laws,
              forms, rule changes, and POSH separation apply in practice.
            </p>
            <div className="mbg-grid-2" style={{ marginTop: '0.65rem' }}>
              {ILLUSTRATIVE_DEMO_SCENARIOS.map((demo) => (
                <article key={demo.id} className="mbg-card" style={{ marginBottom: 0 }}>
                  <span className="mbg-badge mbg-badge-demo">[Illustrative Demo]</span>
                  <h3 style={{ marginTop: '0.45rem' }}>{demo.title}</h3>
                  <p style={{ margin: '0.4rem 0' }}>{demo.summary}</p>
                  <button
                    type="button"
                    className="mbg-btn"
                    onClick={() => applyDemoScenario(demo)}
                  >
                    Load Example Into Explorer
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'eligibility_rules' && (
        <section
          id="mbg-panel-eligibility_rules"
          role="tabpanel"
          aria-labelledby="mbg-tab-eligibility_rules"
        >
          <div className="mbg-card">
            <h2>Eligibility, Duration &amp; Workplace-Compliance Rules Across Legal Tracks</h2>
            <p className="mbg-muted">
              Statutory rules differ significantly across private/covered establishments, ESIC
              insured employment, and Central Government CCS Leave Rules (reference date:{' '}
              {CATALOG_REFERENCE_DATE}).
            </p>
            <div className="mbg-table-wrap" style={{ marginTop: '0.75rem' }}>
              <table className="mbg-table">
                <thead>
                  <tr>
                    <th scope="col">Scenario / Right</th>
                    <th scope="col">Code on Social Security Ch. VI / MB Act</th>
                    <th scope="col">ESIC Ch. IV Route</th>
                    <th scope="col">Central Govt CCS (Leave) Rules</th>
                  </tr>
                </thead>
                <tbody>
                  {ELIGIBILITY_AND_BENEFIT_RULES.map((rule) => (
                    <tr key={rule.id}>
                      <th scope="row">{rule.scenario}</th>
                      <td>{rule.cossRule}</td>
                      <td>{rule.esicRule}</td>
                      <td>{rule.ccsGovRule}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mbg-card">
            <h2>Notice, 48-Hour Payment &amp; Complaint / Appeal Rules</h2>
            <div className="mbg-grid-2">
              {NOTICE_AND_APPEAL_RULES.map((item) => (
                <article key={item.id} className="mbg-card" style={{ marginBottom: 0 }}>
                  <h3>{item.title}</h3>
                  <p style={{ margin: '0.35rem 0' }}>
                    <strong>Timeline:</strong> {item.timeline}
                  </p>
                  <p className="mbg-muted" style={{ margin: '0.35rem 0' }}>
                    <strong>Statutory Reference:</strong> {item.ruleRef}
                  </p>
                  <p style={{ margin: '0.35rem 0 0' }}>{item.detail}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="mbg-card">
            <h2>Flagged Rule Changes &amp; Statutory Transitions (2022–2026)</h2>
            {RULE_CHANGE_ALERTS.map((chg) => (
              <div key={chg.id} className="mbg-alert-warn">
                <strong>
                  Effective / Notified {chg.effectiveDate}: {chg.title}
                </strong>
                <p style={{ margin: '0.35rem 0' }}>{chg.impact}</p>
                <p className="mbg-muted" style={{ margin: 0 }}>
                  What to Verify: {chg.verificationPrompt}
                </p>
              </div>
            ))}
          </div>

          <div className="mbg-card">
            <h2>Informational Notice, 48-Hour Payout &amp; Appeal Milestone Helper</h2>
            <p className="mbg-muted">
              Enter optional calendar dates (YYYY-MM-DD) to view indicative statutory intervals.
              These are planning references only and do not guarantee enforceable deadlines.
            </p>
            <div className="mbg-grid-2" style={{ marginTop: '0.65rem' }}>
              <div className="mbg-field">
                <label htmlFor="mbg-date-edd">Expected Delivery Date (YYYY-MM-DD)</label>
                <input
                  id="mbg-date-edd"
                  type="text"
                  className="mbg-input"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  placeholder="2026-10-15"
                />
              </div>
              <div className="mbg-field">
                <label htmlFor="mbg-date-notice">Notice Sent Date (YYYY-MM-DD)</label>
                <input
                  id="mbg-date-notice"
                  type="text"
                  className="mbg-input"
                  value={noticeSentDate}
                  onChange={(e) => setNoticeSentDate(e.target.value)}
                  placeholder="2026-08-20"
                />
              </div>
              <div className="mbg-field">
                <label htmlFor="mbg-date-proof">Delivery Proof Submitted Date (YYYY-MM-DD)</label>
                <input
                  id="mbg-date-proof"
                  type="text"
                  className="mbg-input"
                  value={deliveryProofDate}
                  onChange={(e) => setDeliveryProofDate(e.target.value)}
                  placeholder="2026-10-16"
                />
              </div>
              <div className="mbg-field">
                <label htmlFor="mbg-date-order">
                  Inspector Order / Deprivation Notice Date (YYYY-MM-DD)
                </label>
                <input
                  id="mbg-date-order"
                  type="text"
                  className="mbg-input"
                  value={orderOrNoticeDate}
                  onChange={(e) => setOrderOrNoticeDate(e.target.value)}
                  placeholder="2026-11-10"
                />
              </div>
            </div>

            {!timelineResult.valid && (
              <div className="mbg-alert-error" role="alert">
                {timelineResult.errors.map((err) => (
                  <p key={err} style={{ margin: '0.2rem 0' }}>
                    {err}
                  </p>
                ))}
              </div>
            )}

            {timelineResult.valid && timelineResult.milestones && (
              <div className="mbg-alert-ok">
                <strong>Informational Milestone Dates (Confirm Against Official Rules):</strong>
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
                  {timelineResult.milestones.earliestPreDeliveryEightWeeks && (
                    <li>
                      Earliest 8-week pre-delivery leave start (first 2 children):{' '}
                      <strong>{timelineResult.milestones.earliestPreDeliveryEightWeeks}</strong>{' '}
                      (6-week limit for 3rd+ child:{' '}
                      <strong>{timelineResult.milestones.earliestPreDeliverySixWeeks}</strong>)
                    </li>
                  )}
                  {timelineResult.milestones.postDeliveryFortyEightHourTarget && (
                    <li>
                      48-hour post-delivery settlement target (Sec. 62):{' '}
                      <strong>{timelineResult.milestones.postDeliveryFortyEightHourTarget}</strong>{' '}
                      | 6-week mandatory post-delivery rest ends:{' '}
                      <strong>{timelineResult.milestones.mandatoryPostDeliveryRestEnd}</strong>
                    </li>
                  )}
                  {timelineResult.milestones.inspectorOrderThirtyDayAppealEnd && (
                    <li>
                      30-day appeal window against Inspector-cum-Facilitator order (Sec. 72(3)):{' '}
                      <strong>{timelineResult.milestones.inspectorOrderThirtyDayAppealEnd}</strong>{' '}
                      | 60-day appeal window against gross-misconduct deprivation (Sec. 68(2)):{' '}
                      <strong>
                        {timelineResult.milestones.misconductDeprivationSixtyDayAppealEnd}
                      </strong>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>

          <div className="mbg-card">
            <h2>Verified Current Official Sources</h2>
            <div className="mbg-grid-2" style={{ marginBottom: '0.85rem' }}>
              <div className="mbg-field">
                <label htmlFor="mbg-source-search">Search Official Sources</label>
                <input
                  id="mbg-source-search"
                  type="text"
                  className="mbg-input"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="Filter by Code, ESIC, DoPT, Rules 2026, POSH, PMMVY..."
                />
              </div>
              <div className="mbg-field">
                <label htmlFor="mbg-source-freshness">Verification Freshness Filter</label>
                <select
                  id="mbg-source-freshness"
                  className="mbg-select"
                  value={sourceFreshnessFilter}
                  onChange={(e) => setSourceFreshnessFilter(e.target.value)}
                >
                  <option value="all">All verified sources</option>
                  <option value="fresh">Fresh (&le; 90 days)</option>
                  <option value="aging">Aging (91–180 days)</option>
                  <option value="stale">Stale (&gt; 180 days)</option>
                </select>
              </div>
            </div>

            <div className="mbg-grid-2">
              {filteredSources.map((src) => (
                <article key={src.id} className="mbg-card" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span className={getFreshnessBadgeClass(src.freshness.status)}>
                      {src.freshness.label}
                    </span>
                    <span className="mbg-badge mbg-badge-ok">{src.provenanceLabel}</span>
                  </div>
                  <h3 style={{ marginTop: '0.55rem' }}>{src.title}</h3>
                  <p className="mbg-muted" style={{ margin: '0.25rem 0' }}>
                    <strong>Authority:</strong> {src.authority} | <strong>Jurisdiction:</strong>{' '}
                    {src.jurisdiction}
                  </p>
                  <p className="mbg-muted" style={{ margin: '0.25rem 0' }}>
                    <strong>Published / Effective:</strong>{' '}
                    {src.publishedOrEffectiveDate || 'Not stated'} | <strong>Last Verified:</strong>{' '}
                    {src.lastVerifiedDate}
                  </p>
                  <p style={{ margin: '0.35rem 0' }}>{src.note}</p>
                  {src.safeUrl && (
                    <a
                      href={src.safeUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mbg-link"
                    >
                      Open Official Source ↗
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'private_checklist' && (
        <section
          id="mbg-panel-private_checklist"
          role="tabpanel"
          aria-labelledby="mbg-tab-private_checklist"
        >
          <div className="mbg-card">
            <h2>Private Maternity-Benefit &amp; Employer-Compliance Checklist</h2>
            <p className="mbg-muted">
              Progress is kept strictly local in this browser (stored in localStorage ONLY after
              you check an item) and is never sent to any server or employer. Avoid employer
              laptops or company Wi-Fi when preparing sensitive records.
            </p>
            <p style={{ fontWeight: 700, margin: '0.65rem 0' }}>
              Completion: {checkedItemIds.length}/{PREPARATION_CHECKLIST_ITEMS.length} items (
              {checklistCompletionPct}%)
            </p>

            {groupedChecklist.map(([stage, items]) => (
              <div key={stage} style={{ marginTop: '0.85rem' }}>
                <h3>{stage}</h3>
                {items.map((item) => (
                  <label key={item.id} htmlFor={`mbg-${item.id}`} className="mbg-check-item">
                    <input
                      id={`mbg-${item.id}`}
                      type="checkbox"
                      checked={checkedItemIds.includes(item.id)}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <br />
                      <span className="mbg-muted">{item.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            ))}

            {checklistMsg && (
              <div className="mbg-alert-ok" role="status">
                {checklistMsg}
              </div>
            )}

            <div className="mbg-btn-row">
              <button
                type="button"
                className="mbg-btn mbg-btn-primary"
                onClick={() => selectTab('employer_template')}
              >
                Continue to Employer-Request Template
              </button>
              <button
                type="button"
                className="mbg-btn"
                onClick={() => {
                  const csv = exportChecklistAndRulesCsv({
                    checkedItemIds,
                    pathwayAssessment,
                  });
                  downloadTextFile(
                    'maternity-benefit-preparation-checklist.csv',
                    csv,
                    'text/csv;charset=utf-8',
                  );
                  setChecklistMsg('Exported CWE-1236-safe local CSV checklist.');
                }}
              >
                Export Checklist CSV
              </button>
              <button type="button" className="mbg-btn" onClick={handleClearLocalData}>
                Clear Local Data
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'employer_template' && (
        <section
          id="mbg-panel-employer_template"
          role="tabpanel"
          aria-labelledby="mbg-tab-employer_template"
        >
          <div className="mbg-card">
            <h2>Employer-Request &amp; Compliance Clarification Template</h2>
            <p className="mbg-muted">
              Build a neutral, PII-scrubbed draft to request maternity leave (Form XI / CCS / ESIC
              coordination), medical bonus, 50+ crèche / nursing-break compliance, WFH mutual
              agreement, or written reasons for delay. Do NOT enter Aadhaar, PAN, bank account
              numbers, phone numbers, email addresses, UHID/MRN IDs, or OTPs.
            </p>

            <form onSubmit={handleGenerateTemplate} style={{ marginTop: '0.85rem' }}>
              <div className="mbg-grid-2">
                <div className="mbg-field">
                  <label htmlFor="mbg-tpl-workplace">
                    Employer / Department / Contractor Name or Code *
                  </label>
                  <input
                    id="mbg-tpl-workplace"
                    type="text"
                    className="mbg-input"
                    value={workplaceOrDepartmentLabel}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setWorkplaceOrDepartmentLabel(e.target.value);
                    }}
                    placeholder="e.g., Unit B Operations HR / Central Ministry Admin"
                  />
                </div>

                <div className="mbg-field">
                  <label htmlFor="mbg-tpl-role">Role / Unit (Optional)</label>
                  <input
                    id="mbg-tpl-role"
                    type="text"
                    className="mbg-input"
                    value={roleOrDepartment}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setRoleOrDepartment(e.target.value);
                    }}
                    placeholder="e.g., Quality Analyst / Store Supervisor"
                  />
                </div>

                <div className="mbg-field">
                  <label htmlFor="mbg-tpl-mode">Employer-Request Template Mode *</label>
                  <select
                    id="mbg-tpl-mode"
                    className="mbg-select"
                    value={requestModeId}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setRequestModeId(e.target.value);
                    }}
                  >
                    {REQUEST_TEMPLATE_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mbg-field">
                  <label htmlFor="mbg-tpl-notice-date">Request Date (YYYY-MM-DD, Optional)</label>
                  <input
                    id="mbg-tpl-notice-date"
                    type="text"
                    className="mbg-input"
                    value={noticeDate}
                    onChange={(e) => setNoticeDate(e.target.value)}
                    placeholder="2026-09-01"
                  />
                </div>

                <div className="mbg-field">
                  <label htmlFor="mbg-tpl-start-date">
                    Expected Leave Start Date (YYYY-MM-DD, Optional)
                  </label>
                  <input
                    id="mbg-tpl-start-date"
                    type="text"
                    className="mbg-input"
                    value={expectedAbsenceStartDate}
                    onChange={(e) => setExpectedAbsenceStartDate(e.target.value)}
                    placeholder="2026-09-15"
                  />
                </div>

                <div className="mbg-field">
                  <label htmlFor="mbg-tpl-event-date">
                    Expected Delivery / Handover / Event Date (YYYY-MM-DD, Optional)
                  </label>
                  <input
                    id="mbg-tpl-event-date"
                    type="text"
                    className="mbg-input"
                    value={expectedDeliveryOrEventDate}
                    onChange={(e) => setExpectedDeliveryOrEventDate(e.target.value)}
                    placeholder="2026-10-15"
                  />
                </div>
              </div>

              <div className="mbg-field" style={{ marginTop: '0.85rem' }}>
                <label htmlFor="mbg-tpl-service">
                  Working Days / ESI Contribution Period Reference (Optional, No IDs)
                </label>
                <input
                  id="mbg-tpl-service"
                  type="text"
                  className="mbg-input"
                  value={daysOrServiceSummary}
                  onChange={(e) => setDaysOrServiceSummary(e.target.value)}
                  placeholder="e.g., Worked over 140 days in the last 12 months; no ESI deduction on payslip."
                />
              </div>

              <div className="mbg-field" style={{ marginTop: '0.85rem' }}>
                <label htmlFor="mbg-tpl-compliance">
                  Specific Compliance / Benefit Items to Confirm (Optional)
                </label>
                <textarea
                  id="mbg-tpl-compliance"
                  className="mbg-textarea"
                  value={complianceItemsRequested}
                  onChange={(e) => setComplianceItemsRequested(e.target.value)}
                  placeholder="e.g., Confirm Form XI receipt, Sec. 2(88) wage calculation basis, ₹3,500 medical bonus, and 50+ crèche / nursing-break schedule."
                />
              </div>

              <div className="mbg-field" style={{ marginTop: '0.85rem' }}>
                <label htmlFor="mbg-tpl-notes">
                  Additional Factual Context (Optional — Strictly No PII or Legal Conclusions)
                </label>
                <textarea
                  id="mbg-tpl-notes"
                  className="mbg-textarea"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="State only factual dates, written request history, or HR replies."
                />
              </div>

              {templateErrors.length > 0 && (
                <div className="mbg-alert-error" role="alert">
                  <strong>Fix the following before generating your template:</strong>
                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                    {templateErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {templateStatusMsg && (
                <div className="mbg-alert-ok" role="status">
                  {templateStatusMsg}
                </div>
              )}

              <div className="mbg-btn-row">
                <button type="submit" className="mbg-btn mbg-btn-primary">
                  Generate Employer-Request Template
                </button>
                {generatedTemplate && (
                  <>
                    <button type="button" className="mbg-btn" onClick={handleCopyTemplate}>
                      Copy Template
                    </button>
                    <button
                      type="button"
                      className="mbg-btn"
                      onClick={() =>
                        downloadTextFile(
                          'maternity-benefit-employer-request-template.txt',
                          generatedTemplate,
                        )
                      }
                    >
                      Download .txt Template
                    </button>
                  </>
                )}
                <button type="button" className="mbg-btn" onClick={handleClearLocalData}>
                  Clear Local Draft
                </button>
              </div>
            </form>

            {generatedTemplate && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Generated Employer-Request Template</h3>
                <pre className="mbg-pre">{generatedTemplate}</pre>
              </div>
            )}
          </div>

          <div className="mbg-card">
            <h2>Official Complaint &amp; Escalation Portals (Strictly Separated by Track)</h2>
            <div className="mbg-grid-3">
              <article className="mbg-card" style={{ marginBottom: 0 }}>
                <h3>Labour / Maternity Track</h3>
                <p className="mbg-muted">
                  Chapter VI Sec. 72 Inspector-cum-Facilitator, Central Sphere SAMADHAN, or State
                  Labour Department.
                </p>
                {isSafeAuthorityUrl(pathwayAssessment.jurisdiction.portalUrl) && (
                  <p style={{ margin: '0.4rem 0' }}>
                    <a
                      href={pathwayAssessment.jurisdiction.portalUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mbg-link"
                    >
                      {pathwayAssessment.jurisdiction.portalLabel} ↗
                    </a>
                  </p>
                )}
                <p style={{ margin: '0.4rem 0' }}>
                  <a
                    href="https://clc.gov.in/state-labour-departments/"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mbg-link"
                  >
                    CLC State Labour Directory ↗
                  </a>
                </p>
              </article>

              <article className="mbg-card" style={{ marginBottom: 0 }}>
                <h3>ESIC, Service Rules &amp; Legal Aid</h3>
                <p className="mbg-muted">
                  ESIC cash claims &amp; EI Court; Central/State service grievances via CPGRAMS;
                  free legal aid via NALSA (15100).
                </p>
                <p style={{ margin: '0.4rem 0' }}>
                  <a
                    href="https://www.esic.gov.in/"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mbg-link"
                  >
                    ESIC Official Portal ↗
                  </a>
                </p>
                <p style={{ margin: '0.4rem 0' }}>
                  <a
                    href="https://pgportal.gov.in/"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mbg-link"
                  >
                    CPGRAMS Grievance Portal ↗
                  </a>
                </p>
                <p style={{ margin: '0.4rem 0' }}>
                  <a
                    href="https://nalsa.gov.in/"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mbg-link"
                  >
                    NALSA Free Legal Aid ↗
                  </a>
                </p>
              </article>

              <article className="mbg-card" style={{ marginBottom: 0 }}>
                <h3>POSH Sexual Harassment ONLY</h3>
                <p className="mbg-muted">
                  Separate statutory track under POSH Act, 2013 (IC / District LC). Do NOT use for
                  standalone maternity-benefit claims.
                </p>
                <p style={{ margin: '0.4rem 0' }}>
                  <a
                    href="https://shebox.wcd.gov.in/"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mbg-link"
                  >
                    SHe-Box (POSH Portal Only) ↗
                  </a>
                </p>
                <p style={{ margin: '0.4rem 0' }}>
                  <a
                    href="https://pmmvy.wcd.gov.in/"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mbg-link"
                  >
                    PMMVY Scheme Portal ↗
                  </a>
                </p>
              </article>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
