import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ASSESSMENT_FACTORS_NO_PREDICTION,
  CASE_POSTURES,
  CATALOG_REFERENCE_DATE,
  CLAIMANT_ROLES,
  COERCION_RISK_OPTIONS,
  DOCUMENT_CATEGORIES_TO_ASK,
  EXISTING_PROCEEDING_OPTIONS,
  FORUM_PRESENCE_OPTIONS,
  NO_PREDICTION_GUARDRAIL,
  PERSONAL_LAW_CONTEXTS,
  PROVENANCE_TYPES,
  URGENT_SAFETY_NOTICE,
} from './catalog.js';
import {
  buildConsultationBrief,
  evaluateMaintenanceRoutes,
  exportChecklistAndResourcesCsv,
  filterForumJurisdictions,
  filterOfficialResources,
  filterStatutoryRoutes,
  summarizeChecklist,
  validateConsultationDraft,
} from './explainerEngine.js';
import { clearExplainerState, loadExplainerState, saveExplainerState } from './storage.js';
import './explainer.css';

const TABS = [
  { key: 'routes_jurisdiction', label: '1. Statutory Routes & Forum Jurisdiction' },
  { key: 'documents_boundaries', label: '2. Documents to Ask About & Limits' },
  { key: 'checklist_sheet', label: '3. Neutral Checklist & Question Sheet' },
  { key: 'legal_aid_links', label: '4. Official Legal-Aid & Statute Links' },
];

function downloadFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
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

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'fmre-badge fmre-badge-ok';
  if (status === 'aging') return 'fmre-badge fmre-badge-warn';
  return 'fmre-badge fmre-badge-bad';
}

export default function FamilyMaintenanceExplainer() {
  const [activeTab, setActiveTab] = useState('routes_jurisdiction');
  const [announcement, setAnnouncement] = useState('');

  // Tab 1: Interactive Statutory Route & Forum Jurisdiction Explorer
  const [claimantRole, setClaimantRole] = useState('spouse_wife');
  const [personalLawContext, setPersonalLawContext] = useState('secular_any');
  const [casePosture, setCasePosture] = useState('standalone_maintenance');
  const [forumPresence, setForumPresence] = useState('family_court_exists');
  const [coercionOrUrgentRisk, setCoercionOrUrgentRisk] = useState('none_reported');
  const [existingProceeding, setExistingProceeding] = useState('none');
  const [routeSearch, setRouteSearch] = useState('');
  const [forumSearch, setForumSearch] = useState('');

  // Tab 3: Neutral Preparation Checklist & Local Question Brief Builder (localStorage only after user edit)
  const initialStored = useMemo(() => loadExplainerState('workspace').state || {}, []);
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialStored.checkedIds) ? initialStored.checkedIds : [],
  );
  const [districtLabel, setDistrictLabel] = useState(() =>
    typeof initialStored.districtLabel === 'string' ? initialStored.districtLabel : '',
  );
  const [factualContext, setFactualContext] = useState(() =>
    typeof initialStored.factualContext === 'string' ? initialStored.factualContext : '',
  );
  const [questionsForCounsel, setQuestionsForCounsel] = useState(() =>
    typeof initialStored.questionsForCounsel === 'string'
      ? initialStored.questionsForCounsel
      : '',
  );
  const [safetyNote, setSafetyNote] = useState(() =>
    typeof initialStored.safetyNote === 'string' ? initialStored.safetyNote : '',
  );
  const [hasUserMutated, setHasUserMutated] = useState(false);
  const [draftErrors, setDraftErrors] = useState([]);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Tab 4: Official Legal-Aid & Statutory Resource Filters
  const [resourceCategory, setResourceCategory] = useState('all');
  const [resourceProvenance, setResourceProvenance] = useState('all');
  const [resourceSearch, setResourceSearch] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    saveExplainerState('workspace', {
      checkedIds,
      districtLabel,
      factualContext,
      questionsForCounsel,
      safetyNote,
    });
  }, [
    hasUserMutated,
    checkedIds,
    districtLabel,
    factualContext,
    questionsForCounsel,
    safetyNote,
  ]);

  const routeEvaluation = useMemo(
    () =>
      evaluateMaintenanceRoutes({
        claimantRole,
        personalLawContext,
        casePosture,
        forumPresence,
        coercionOrUrgentRisk,
        existingProceeding,
      }),
    [
      claimantRole,
      personalLawContext,
      casePosture,
      forumPresence,
      coercionOrUrgentRisk,
      existingProceeding,
    ],
  );

  const filteredRoutes = useMemo(() => filterStatutoryRoutes(routeSearch), [routeSearch]);
  const filteredForums = useMemo(() => filterForumJurisdictions(forumSearch), [forumSearch]);

  const checklistSummary = useMemo(() => summarizeChecklist(checkedIds), [checkedIds]);
  const checklistStages = useMemo(() => {
    const groups = new Map();
    for (const item of checklistSummary.items) {
      if (!groups.has(item.stage)) groups.set(item.stage, []);
      groups.get(item.stage).push(item);
    }
    return [...groups.entries()];
  }, [checklistSummary]);

  const filteredResources = useMemo(
    () =>
      filterOfficialResources({
        category: resourceCategory,
        provenance: resourceProvenance,
        query: resourceSearch,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [resourceCategory, resourceProvenance, resourceSearch],
  );

  function selectTab(nextKey) {
    setActiveTab(nextKey);
    const label = TABS.find((t) => t.key === nextKey)?.label || nextKey;
    setAnnouncement(`Switched to ${label}`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex === null) return;
    event.preventDefault();
    const targetTab = TABS[nextIndex];
    selectTab(targetTab.key);
    tabRefs.current[nextIndex]?.focus();
  }

  function toggleChecklistItem(itemId) {
    setHasUserMutated(true);
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleClearLocalWorkspace() {
    setHasUserMutated(false);
    clearExplainerState('workspace');
    setCheckedIds([]);
    setDistrictLabel('');
    setFactualContext('');
    setQuestionsForCounsel('');
    setSafetyNote('');
    setDraftErrors([]);
    setGeneratedBrief('');
    setStatusMessage('Cleared all locally stored checklist and draft notes from this browser.');
    setAnnouncement('Local checklist and draft notes cleared.');
  }

  function handleGenerateBrief(event) {
    event.preventDefault();
    const validation = validateConsultationDraft({
      districtLabel,
      factualContext,
      questionsForCounsel,
      safetyNote,
    });
    if (!validation.valid) {
      setDraftErrors(validation.errors);
      setGeneratedBrief('');
      setStatusMessage('');
      return;
    }

    const brief = buildConsultationBrief({
      claimantRole,
      personalLawContext,
      casePosture,
      forumPresence,
      coercionOrUrgentRisk,
      existingProceeding,
      districtLabel,
      factualContext,
      questionsForCounsel,
      safetyNote,
      checkedIds,
    });
    setDraftErrors([]);
    setGeneratedBrief(brief);
    setStatusMessage('Generated non-predictive consultation question sheet locally.');
    setAnnouncement('Generated local consultation question sheet.');
  }

  return (
    <main className="fmre-page">
      <Link to="/learn" className="fmre-breadcrumb">
        ← Back to Learn civic tools
      </Link>

      <header className="fmre-header">
        <span className="fmre-kicker">Family Law & Legal-Aid Navigation · Issue #3303</span>
        <h1>Family Maintenance Application Route and Document Preparation Explainer</h1>
        <p className="fmre-subtitle">
          Compare statutory maintenance routes across spouses, children, and parents in India,
          distinguish competent courts and tribunals (Family Court, JMFC, SDM Maintenance Tribunal,
          and District/Civil Court), review neutral documents to ask about, and connect with verified
          free legal-aid services.
        </p>
      </header>

      {/* Urgent Coercion / Threats / Protection Notice */}
      <section
        className="fmre-safety-banner"
        aria-label="Safety notice for coercion, threats, or urgent protection needs"
      >
        <div className="fmre-safety-banner-head">
          <strong>{URGENT_SAFETY_NOTICE.heading}</strong>
          <button
            type="button"
            className="fmre-btn fmre-btn-danger"
            onClick={handleClearLocalWorkspace}
          >
            Quick-Clear Local Notes
          </button>
        </div>
        <p>{URGENT_SAFETY_NOTICE.summary}</p>
        <ul>
          {URGENT_SAFETY_NOTICE.guidancePoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <div className="fmre-chip-row">
          {URGENT_SAFETY_NOTICE.helplines.map((h) => (
            <a key={h.number} href={h.telHref} className="fmre-chip">
              {h.number} · {h.label}
            </a>
          ))}
        </div>
      </section>

      {/* Non-Prediction & Non-Filing Guardrail */}
      <section
        className="fmre-guardrail-banner"
        aria-label="Non-prediction and non-filing guardrail"
      >
        <strong>{NO_PREDICTION_GUARDRAIL.heading}</strong>
        <p>{NO_PREDICTION_GUARDRAIL.body}</p>
      </section>

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Accessible Tab Bar */}
      <div className="fmre-tablist" role="tablist" aria-label="Explainer sections">
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`fmre-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`fmre-panel-${tab.key}`}
              tabIndex={isSelected ? 0 : -1}
              className="fmre-tab"
              onClick={() => selectTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {statusMessage && (
        <p role="status" className="fmre-status-msg">
          {statusMessage}
        </p>
      )}

      {/* TAB 1: Statutory Routes & Forum Jurisdiction */}
      {activeTab === 'routes_jurisdiction' && (
        <section
          id="fmre-panel-routes_jurisdiction"
          role="tabpanel"
          aria-labelledby="fmre-tab-routes_jurisdiction"
          className="fmre-panel"
        >
          <article className="fmre-card">
            <h2>Route & Forum Jurisdiction Explorer</h2>
            <p className="fmre-muted">
              Select the claimant profile, personal-law context, case posture, and district forum
              setup to compare potentially relevant statutory routes and questions to ask legal-aid
              counsel. Selecting options does not determine legal eligibility or predict awards.
            </p>

            <div className="fmre-grid-3">
              <label htmlFor="fmre-claimant-role" className="fmre-field">
                Claimant Relationship
                <select
                  id="fmre-claimant-role"
                  className="fmre-select"
                  value={claimantRole}
                  onChange={(e) => setClaimantRole(e.target.value)}
                >
                  {CLAIMANT_ROLES.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="fmre-personal-law" className="fmre-field">
                Personal Law / Marriage Context
                <select
                  id="fmre-personal-law"
                  className="fmre-select"
                  value={personalLawContext}
                  onChange={(e) => setPersonalLawContext(e.target.value)}
                >
                  {PERSONAL_LAW_CONTEXTS.map((law) => (
                    <option key={law.id} value={law.id}>
                      {law.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="fmre-case-posture" className="fmre-field">
                Claim Posture / Situation
                <select
                  id="fmre-case-posture"
                  className="fmre-select"
                  value={casePosture}
                  onChange={(e) => setCasePosture(e.target.value)}
                >
                  {CASE_POSTURES.map((posture) => (
                    <option key={posture.id} value={posture.id}>
                      {posture.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="fmre-forum-presence" className="fmre-field">
                District Family Court Availability
                <select
                  id="fmre-forum-presence"
                  className="fmre-select"
                  value={forumPresence}
                  onChange={(e) => setForumPresence(e.target.value)}
                >
                  {FORUM_PRESENCE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="fmre-coercion-risk" className="fmre-field">
                Coercion, Threats, or Urgent Risk Check
                <select
                  id="fmre-coercion-risk"
                  className="fmre-select"
                  value={coercionOrUrgentRisk}
                  onChange={(e) => setCoercionOrUrgentRisk(e.target.value)}
                >
                  {COERCION_RISK_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="fmre-existing-proceeding" className="fmre-field">
                Prior / Pending Maintenance or Family Cases
                <select
                  id="fmre-existing-proceeding"
                  className="fmre-select"
                  value={existingProceeding}
                  onChange={(e) => setExistingProceeding(e.target.value)}
                >
                  {EXISTING_PROCEEDING_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {routeEvaluation.safetyPriority.isUrgent && (
              <div className="fmre-alert-box" role="region" aria-label="Urgent safety priority">
                <strong>Priority Safety Notice:</strong> {routeEvaluation.safetyPriority.headline}
              </div>
            )}

            {routeEvaluation.overlapNotices.length > 0 && (
              <div className="fmre-notice-box">
                <strong>Jurisdiction & Overlap Disclosures to Verify with Counsel:</strong>
                <ul className="fmre-list">
                  {routeEvaluation.overlapNotices.map((notice) => (
                    <li key={notice}>{notice}</li>
                  ))}
                </ul>
              </div>
            )}

            <h3>Primary Routes to Discuss for This Scenario</h3>
            {routeEvaluation.primaryRoutes.map((route) => (
              <article key={route.id} className="fmre-subcard">
                <div className="fmre-meta-row">
                  <span className="fmre-badge fmre-badge-info">Primary Route</span>
                  <span className={getFreshnessBadgeClass(route.freshness.status)}>
                    {route.freshness.label}
                  </span>
                </div>
                <h3>{route.title}</h3>
                <p className="fmre-muted">{route.formerReference}</p>
                <dl className="fmre-dl">
                  <dt>Competent Forum</dt>
                  <dd>{route.competentForum}</dd>
                  <dt>Religion / Personal-Law Scope</dt>
                  <dd>{route.religionScope}</dd>
                  <dt>Territorial Venue Rule</dt>
                  <dd>{route.territorialJurisdictionNote}</dd>
                  <dt>Nature of Relief</dt>
                  <dd>{route.natureOfRelief}</dd>
                  <dt>Overlap & Election Limits</dt>
                  <dd>{route.overlapAndLimitations}</dd>
                </dl>
                <strong>Documents to Ask About:</strong>
                <ul className="fmre-list">
                  {route.documentsToAskAbout.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
                <strong>Questions to Ask Legal-Aid Counsel / Authority:</strong>
                <ul className="fmre-list">
                  {route.questionsForAuthority.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
                {route.safeSourceUrl && (
                  <a
                    href={route.safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fmre-link-pill"
                  >
                    {route.sourceLabel} ↗
                  </a>
                )}
              </article>
            ))}

            {routeEvaluation.connectedRoutes.length > 0 && (
              <>
                <h3>Alternative or Connected Routes to Compare</h3>
                {routeEvaluation.connectedRoutes.map((route) => (
                  <article key={route.id} className="fmre-subcard">
                    <div className="fmre-meta-row">
                      <span className="fmre-badge fmre-badge-warn">Alternative / Connected</span>
                    </div>
                    <h3>{route.title}</h3>
                    <dl className="fmre-dl">
                      <dt>Competent Forum</dt>
                      <dd>{route.competentForum}</dd>
                      <dt>Overlap & Election Limits</dt>
                      <dd>{route.overlapAndLimitations}</dd>
                    </dl>
                  </article>
                ))}
              </>
            )}
          </article>

          <article className="fmre-card">
            <h2>Forum Jurisdiction Comparison (Which Authority Hears What)</h2>
            <p className="fmre-muted">
              Maintenance applications go to different courts or tribunals depending on the statute
              and whether a Family Court is notified in your district.
            </p>
            <label htmlFor="fmre-forum-search" className="fmre-field" style={{ marginBottom: '0.85rem' }}>
              Filter Forums by Route, Court, or Authority
              <input
                id="fmre-forum-search"
                type="text"
                className="fmre-input"
                value={forumSearch}
                onChange={(e) => setForumSearch(e.target.value)}
                placeholder="Search Family Court, JMFC, SDM, Tribunal, DLSA, Protection Officer..."
              />
            </label>

            {filteredForums.map((forum) => (
              <article key={forum.id} className="fmre-subcard">
                <h3>{forum.name}</h3>
                <dl className="fmre-dl">
                  <dt>Handles Routes</dt>
                  <dd>{forum.handlesRoutes}</dd>
                  <dt>Does NOT Handle</dt>
                  <dd>{forum.doesNotHandle}</dd>
                  <dt>Authority / Officer</dt>
                  <dd>{forum.authorityHead}</dd>
                  <dt>Representation & Aid</dt>
                  <dd>{forum.representationNote}</dd>
                  <dt>How to Verify</dt>
                  <dd>{forum.verifyStep}</dd>
                </dl>
              </article>
            ))}
            {filteredForums.length === 0 && (
              <p className="fmre-muted">No forums match that filter.</p>
            )}
          </article>

          <article className="fmre-card">
            <h2>All Statutory Maintenance Routes Reference</h2>
            <label htmlFor="fmre-route-search" className="fmre-field" style={{ marginBottom: '0.85rem' }}>
              Search Across Statutes (BNSS 144, CrPC 125, PWDVA, MWPSC, HMA, HAMA, SMA)
              <input
                id="fmre-route-search"
                type="text"
                className="fmre-input"
                value={routeSearch}
                onChange={(e) => setRouteSearch(e.target.value)}
                placeholder="Search Section 144, senior citizen, gift deed, husband, unmarried daughter..."
              />
            </label>
            <div className="fmre-table-wrap">
              <table className="fmre-table">
                <thead>
                  <tr>
                    <th>Statutory Route</th>
                    <th>Claimants Covered</th>
                    <th>Forum (Family Court vs Fallback)</th>
                    <th>Key Distinction / Election Rule</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoutes.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.title}</strong>
                        <div className="fmre-muted">{r.formerReference}</div>
                      </td>
                      <td>{r.applicableClaimants.join('; ')}</td>
                      <td>
                        <strong>With Family Court:</strong> {r.primaryForumWithFamilyCourt}
                        <br />
                        <strong>Fallback:</strong> {r.fallbackForumWithoutFamilyCourt}
                      </td>
                      <td>{r.overlapAndLimitations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredRoutes.length === 0 && (
              <p className="fmre-muted">No statutory routes match that search.</p>
            )}
          </article>
        </section>
      )}

      {/* TAB 2: Documents to Ask About & Non-Prediction Boundaries */}
      {activeTab === 'documents_boundaries' && (
        <section
          id="fmre-panel-documents_boundaries"
          role="tabpanel"
          aria-labelledby="fmre-tab-documents_boundaries"
          className="fmre-panel"
        >
          <article className="fmre-card">
            <h2>Documents to Ask About Before Filing or Consultation</h2>
            <p className="fmre-muted">
              Requirements differ by court, tribunal, and personal circumstances. Treat this as a
              neutral list of records to discuss with your legal-aid lawyer, Protection Officer, or
              Maintenance Officer—never upload sensitive files or full ID numbers into web forms.
            </p>
            {DOCUMENT_CATEGORIES_TO_ASK.map((doc) => (
              <article key={doc.id} className="fmre-subcard">
                <h3>{doc.category}</h3>
                <dl className="fmre-dl">
                  <dt>Relevant Routes</dt>
                  <dd>{doc.appliesTo}</dd>
                  <dt>Records to Ask About</dt>
                  <dd>{doc.examplesToAskAbout}</dd>
                  <dt>If Missing or Withheld</dt>
                  <dd>{doc.ifMissingOrWithheld}</dd>
                </dl>
              </article>
            ))}
          </article>

          <article className="fmre-card">
            <h2>Why Maintenance Amounts & Outcomes Are Not Predicted Here</h2>
            <p className="fmre-muted">
              There is no legally validated single formula or percentage calculator across Indian
              maintenance statutes. Courts and Tribunals assess each application individually on
              verified disclosures and evidence.
            </p>
            <div className="fmre-table-wrap">
              <table className="fmre-table">
                <thead>
                  <tr>
                    <th>Assessment Factor</th>
                    <th>What Authorities Typically Examine</th>
                    <th>Why No Automated Prediction Is Shown</th>
                  </tr>
                </thead>
                <tbody>
                  {ASSESSMENT_FACTORS_NO_PREDICTION.map((row) => (
                    <tr key={row.factor}>
                      <td>
                        <strong>{row.factor}</strong>
                      </td>
                      <td>{row.whatAuthoritiesExamine}</td>
                      <td>{row.whyNoFormulaHere}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>
      )}

      {/* TAB 3: Neutral Checklist & Privacy-Guarded Question Sheet */}
      {activeTab === 'checklist_sheet' && (
        <section
          id="fmre-panel-checklist_sheet"
          role="tabpanel"
          aria-labelledby="fmre-tab-checklist_sheet"
          className="fmre-panel"
        >
          <article className="fmre-card">
            <h2>
              Neutral Preparation Checklist ({checklistSummary.completed}/{checklistSummary.total}{' '}
              · {checklistSummary.percent}%)
            </h2>
            <p className="fmre-muted">
              Check items off locally to prepare for a DLSA, Tele-Law, Protection Officer, or SDM
              Tribunal enquiry. Progress is stored only in your browser after you click an item—never
              sent to any server.
            </p>
            {checklistStages.map(([stage, items]) => (
              <div key={stage} className="fmre-subcard">
                <h3>{stage}</h3>
                {items.map((item) => (
                  <label key={item.id} className="fmre-checklist-item">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <span className="fmre-checklist-title">{item.title}</span>
                      <span className="fmre-checklist-detail">{item.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </article>

          <article className="fmre-card">
            <h2>Privacy-Safe Legal-Aid Consultation Question Sheet (Local Only)</h2>
            <p className="fmre-muted">
              Draft neutral notes and questions to bring to your DLSA panel advocate or authority
              front office. Do NOT enter Aadhaar, PAN, phone numbers, emails, bank account numbers,
              IFSC/UPI details, OTPs, or rupee/percentage predictions.
            </p>

            {draftErrors.length > 0 && (
              <ul className="fmre-error-list" role="alert">
                {draftErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}

            <form onSubmit={handleGenerateBrief}>
              <div className="fmre-grid-2">
                <label htmlFor="fmre-draft-district" className="fmre-field">
                  District / State Label (Optional, No Full Home Address)
                  <input
                    id="fmre-draft-district"
                    type="text"
                    className="fmre-input"
                    value={districtLabel}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setDistrictLabel(e.target.value);
                    }}
                    placeholder="e.g., Pune District, Maharashtra"
                  />
                </label>

                <label htmlFor="fmre-draft-safety" className="fmre-field">
                  Safe-Contact / Urgency Note (Optional, Non-Sensitive)
                  <input
                    id="fmre-draft-safety"
                    type="text"
                    className="fmre-input"
                    value={safetyNote}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setSafetyNote(e.target.value);
                    }}
                    placeholder="e.g., Ask about Protection Officer and certified document copies"
                  />
                </label>
              </div>

              <label
                htmlFor="fmre-draft-facts"
                className="fmre-field"
                style={{ marginTop: '0.8rem' }}
              >
                Neutral Situation Summary (Dates & Route Context Only — No Names or IDs)
                <textarea
                  id="fmre-draft-facts"
                  className="fmre-textarea"
                  value={factualContext}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setFactualContext(e.target.value);
                  }}
                  placeholder="e.g., Separated since March 2025; caring for one school-going child; no prior case filed."
                />
              </label>

              <label
                htmlFor="fmre-draft-questions"
                className="fmre-field"
                style={{ marginTop: '0.8rem' }}
              >
                Questions to Ask Legal-Aid Counsel / Authority Office
                <textarea
                  id="fmre-draft-questions"
                  className="fmre-textarea"
                  value={questionsForCounsel}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setQuestionsForCounsel(e.target.value);
                  }}
                  placeholder="e.g., Which forum has jurisdiction here—Family Court or JMFC? Which income/expense proofs are needed for the Affidavit of Assets & Liabilities?"
                />
              </label>

              <div className="fmre-actions">
                <button type="submit" className="fmre-btn">
                  Generate Question Sheet
                </button>
                <button
                  type="button"
                  className="fmre-btn fmre-btn-secondary"
                  onClick={() =>
                    downloadFile(
                      'family-maintenance-checklist-links.csv',
                      exportChecklistAndResourcesCsv(checkedIds),
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  Export Checklist & Links (CSV)
                </button>
                {generatedBrief && (
                  <button
                    type="button"
                    className="fmre-btn fmre-btn-secondary"
                    onClick={() =>
                      downloadFile('family-maintenance-question-sheet.txt', generatedBrief)
                    }
                  >
                    Download Question Sheet (TXT)
                  </button>
                )}
                <button
                  type="button"
                  className="fmre-btn fmre-btn-danger"
                  onClick={handleClearLocalWorkspace}
                >
                  Clear Local Draft
                </button>
              </div>
            </form>

            {generatedBrief && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Generated Consultation Question Sheet (Local Preview)</h3>
                <pre className="fmre-pre">{generatedBrief}</pre>
              </div>
            )}
          </article>
        </section>
      )}

      {/* TAB 4: Official Legal-Aid & Statutory Links */}
      {activeTab === 'legal_aid_links' && (
        <section
          id="fmre-panel-legal_aid_links"
          role="tabpanel"
          aria-labelledby="fmre-tab-legal_aid_links"
          className="fmre-panel"
        >
          <article className="fmre-card">
            <h2>Official Legal-Aid, Court-Locator & Statutory Portals</h2>
            <p className="fmre-muted">
              Every external link below is verified HTTPS on official Indian government or judicial
              authority portals (`.gov.in`, `.nic.in`, and `tele-law.in`), kept strictly separate
              from illustrative educational examples.
            </p>

            <div className="fmre-grid-3" style={{ marginBottom: '1rem' }}>
              <label htmlFor="fmre-res-category" className="fmre-field">
                Resource Category
                <select
                  id="fmre-res-category"
                  className="fmre-select"
                  value={resourceCategory}
                  onChange={(e) => setResourceCategory(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  <option value="legal_aid">Free Legal Aid (NALSA / Tele-Law / LSMS)</option>
                  <option value="court_locator">eCourts & District Court Locators</option>
                  <option value="statutory_text">India Code Bare Acts</option>
                  <option value="safety_helpline">Safety, Protection & Helplines</option>
                </select>
              </label>

              <label htmlFor="fmre-res-provenance" className="fmre-field">
                Source Provenance
                <select
                  id="fmre-res-provenance"
                  className="fmre-select"
                  value={resourceProvenance}
                  onChange={(e) => setResourceProvenance(e.target.value)}
                >
                  <option value="all">All Sources</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>Official Portals Only</option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    Illustrative Demos Only
                  </option>
                </select>
              </label>

              <label htmlFor="fmre-res-search" className="fmre-field">
                Search Portals or Helplines
                <input
                  id="fmre-res-search"
                  type="text"
                  className="fmre-input"
                  value={resourceSearch}
                  onChange={(e) => setResourceSearch(e.target.value)}
                  placeholder="Search NALSA, Tele-Law, eCourts, MWPSC, Elderline..."
                />
              </label>
            </div>

            {filteredResources.map((res) => (
              <article key={res.id} className="fmre-subcard">
                <div className="fmre-meta-row">
                  <span
                    className={
                      res.isIllustrativeDemo
                        ? 'fmre-badge fmre-badge-demo'
                        : 'fmre-badge fmre-badge-info'
                    }
                  >
                    {res.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Authority'}
                  </span>
                  <span className={getFreshnessBadgeClass(res.freshness.status)}>
                    {res.freshness.label}
                  </span>
                </div>
                <h3>{res.title}</h3>
                <p className="fmre-muted">
                  <strong>Authority:</strong> {res.authority}
                </p>
                <p className="fmre-muted">{res.summary}</p>
                {res.safeUrl ? (
                  <a
                    href={res.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fmre-link-pill"
                  >
                    Open Official Portal ↗
                  </a>
                ) : (
                  <span className="fmre-badge fmre-badge-demo">
                    Educational sample only — no external filing URL
                  </span>
                )}
              </article>
            ))}

            {filteredResources.length === 0 && (
              <p className="fmre-muted">No resources match that filter.</p>
            )}
          </article>
        </section>
      )}
    </main>
  );
}
