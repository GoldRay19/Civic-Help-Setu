import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  COMPLAINT_GOALS,
  CONFIDENTIALITY_CONFIRMATION_LEVELS,
  CONFIDENTIALITY_MODE_OPTIONS,
  CONFIDENTIALITY_RULE_PROVISIONS,
  ESTABLISHMENT_TYPES,
  EVIDENCE_BOUNDARY_MATRIX,
  FILING_CHANNELS,
  ILLUSTRATIVE_DEMO_TRACKER_ENTRY,
  INSPECTORATE_AND_PORTAL_RECORDS,
  JURISDICTION_PROFILES,
  NO_PROMISE_GUARDRAIL,
  PROVENANCE_TYPES,
  TRACKER_PORTALS,
  TRACKER_STATUS_OPTIONS,
  URGENT_HELP_CALLOUT,
} from './catalog.js';
import {
  buildFollowupBrief,
  evaluateConfidentialityProfile,
  evaluateTrackerEntry,
  exportPortalCatalogToCsv,
  exportTrackerToCsv,
  filterAuthorityRecords,
  resolveAuthorityRecord,
  resolveEvidenceChecklist,
  routeCompetentInspectorate,
  validateFollowupBrief,
  validateTrackerEntry,
} from './guideEngine.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'router_directory', label: '1. Route Inspectorate & Jurisdiction' },
  { key: 'confidentiality_rules', label: '2. Confidentiality Rules & Limitations' },
  { key: 'evidence_checklist', label: '3. Safe Evidence Checklist' },
  { key: 'tracker_followup', label: '4. Reference-Number Tracker & Follow-Up' },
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
  URL.revokeObjectURL(url);
}

function getConfirmationBadgeClass(status) {
  if (status === CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_PROTECTION) {
    return 'lig-badge lig-badge-ok';
  }
  if (
    status === CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_RESTRICTION ||
    status === CONFIDENTIALITY_CONFIRMATION_LEVELS.CONFIRMED_NOT_APPLICABLE
  ) {
    return 'lig-badge lig-badge-bad';
  }
  return 'lig-badge lig-badge-warn';
}

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'lig-badge lig-badge-ok';
  if (status === 'aging') return 'lig-badge lig-badge-warn';
  return 'lig-badge lig-badge-bad';
}

export default function LabourInspectionGuide() {
  const [activeTab, setActiveTab] = useState('router_directory');
  const [hasUserMutated, setHasUserMutated] = useState(false);

  // Tab 1: Jurisdiction & Establishment Router + Directory filters
  const [jurisdictionId, setJurisdictionId] = useState('central_sphere');
  const [establishmentTypeId, setEstablishmentTypeId] = useState('factory_manufacturing');
  const [complaintGoalId, setComplaintGoalId] = useState('safety_general_inspection');
  const [principalEmployerCentralSphere, setPrincipalEmployerCentralSphere] = useState('unsure');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [recordSearch, setRecordSearch] = useState('');

  // Tab 2: Confidentiality Evaluator
  const [filingChannelId, setFilingChannelId] = useState('oshwc_inspectorate');
  const [teamSize, setTeamSize] = useState('small_shift_under_10');
  const [recentConfrontation, setRecentConfrontation] = useState('no');

  // Tab 3: Safe Evidence Checklist
  const [checkedItemIds, setCheckedItemIds] = useState(() => {
    const loaded = loadGuideState('workspace');
    return Array.isArray(loaded.state?.checkedItemIds) ? loaded.state.checkedItemIds : [];
  });

  // Tab 4: Reference-Number Tracker & Follow-Up Brief
  const [trackerEntries, setTrackerEntries] = useState(() => {
    const loaded = loadGuideState('workspace');
    return Array.isArray(loaded.state?.trackerEntries) ? loaded.state.trackerEntries : [];
  });
  const [newRefNumber, setNewRefNumber] = useState('');
  const [newPortalId, setNewPortalId] = useState('samadhan');
  const [newEstablishmentLabel, setNewEstablishmentLabel] = useState('');
  const [newSubmittedDate, setNewSubmittedDate] = useState('');
  const [newLastCheckedDate, setNewLastCheckedDate] = useState('');
  const [newConfidentialityMode, setNewConfidentialityMode] = useState(
    'source_non_disclosure_requested',
  );
  const [newTrackerStatus, setNewTrackerStatus] = useState('submitted_portal');
  const [newTrackerNotes, setNewTrackerNotes] = useState('');
  const [trackerErrors, setTrackerErrors] = useState([]);
  const [trackerStatusMsg, setTrackerStatusMsg] = useState('');

  const [workplaceContext, setWorkplaceContext] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.workplaceContext === 'string' ? loaded.state.workplaceContext : '';
  });
  const [issueSummary, setIssueSummary] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.issueSummary === 'string' ? loaded.state.issueSummary : '';
  });
  const [disclosurePreference, setDisclosurePreference] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.disclosurePreference === 'string'
      ? loaded.state.disclosurePreference
      : '';
  });
  const [briefErrors, setBriefErrors] = useState([]);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [briefStatusMsg, setBriefStatusMsg] = useState('');

  const tabRefs = useRef({});

  // Persist locally ONLY after explicit user action (zero localStorage writes on initial mount)
  useEffect(() => {
    if (!hasUserMutated) return;
    saveGuideState('workspace', {
      checkedItemIds,
      trackerEntries,
      workplaceContext,
      issueSummary,
      disclosurePreference,
    });
  }, [
    hasUserMutated,
    checkedItemIds,
    trackerEntries,
    workplaceContext,
    issueSummary,
    disclosurePreference,
  ]);

  const routingResult = useMemo(
    () =>
      routeCompetentInspectorate({
        jurisdictionId,
        establishmentTypeId,
        complaintGoalId,
        principalEmployerCentralSphere,
      }),
    [jurisdictionId, establishmentTypeId, complaintGoalId, principalEmployerCentralSphere],
  );

  const confidentialityResult = useMemo(
    () =>
      evaluateConfidentialityProfile({
        filingChannelId,
        teamSize,
        recentConfrontation,
        complaintGoalId,
      }),
    [filingChannelId, teamSize, recentConfrontation, complaintGoalId],
  );

  const resolvedRecords = useMemo(
    () =>
      INSPECTORATE_AND_PORTAL_RECORDS.map((rec) =>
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

  const checklistSummary = useMemo(
    () => resolveEvidenceChecklist(checkedItemIds),
    [checkedItemIds],
  );

  const evaluatedTrackerEntries = useMemo(
    () => trackerEntries.map((entry) => evaluateTrackerEntry(entry, CATALOG_REFERENCE_DATE)),
    [trackerEntries],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.key);
      tabRefs.current[targetTab.key]?.focus();
    }
  }

  function handleToggleChecklistItem(itemId) {
    setHasUserMutated(true);
    setCheckedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleAddTrackerEntry(event) {
    event.preventDefault();
    const candidate = {
      id: `entry-${Date.now()}`,
      isIllustrativeDemo: false,
      referenceNumber: newRefNumber.trim(),
      portalId: newPortalId,
      establishmentLabel: newEstablishmentLabel.trim(),
      submittedDate: newSubmittedDate.trim(),
      lastCheckedDate: newLastCheckedDate.trim(),
      confidentialityMode: newConfidentialityMode,
      status: newTrackerStatus,
      notes: newTrackerNotes.trim(),
    };
    const check = validateTrackerEntry(candidate);
    if (!check.valid) {
      setTrackerErrors(check.errors);
      setTrackerStatusMsg('Please fix the tracker entry issues before saving locally.');
      return;
    }
    setTrackerErrors([]);
    setHasUserMutated(true);
    setTrackerEntries((prev) => [candidate, ...prev]);
    setNewRefNumber('');
    setNewEstablishmentLabel('');
    setNewSubmittedDate('');
    setNewLastCheckedDate('');
    setNewTrackerNotes('');
    setTrackerStatusMsg(`Saved reference entry ${candidate.referenceNumber} locally.`);
  }

  function handleLoadDemoTrackerEntry() {
    setHasUserMutated(true);
    setTrackerErrors([]);
    setTrackerEntries((prev) => {
      if (prev.some((item) => item.id === ILLUSTRATIVE_DEMO_TRACKER_ENTRY.id)) {
        return prev;
      }
      return [{ ...ILLUSTRATIVE_DEMO_TRACKER_ENTRY }, ...prev];
    });
    setTrackerStatusMsg('Loaded [Illustrative Demo] sample reference entry locally.');
  }

  function handleUpdateTrackerStatus(entryId, nextStatus) {
    setHasUserMutated(true);
    setTrackerEntries((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, status: nextStatus } : item)),
    );
  }

  function handleDeleteTrackerEntry(entryId) {
    setHasUserMutated(true);
    setTrackerEntries((prev) => prev.filter((item) => item.id !== entryId));
    setTrackerStatusMsg('Removed local reference entry.');
  }

  function handleExportCatalogCsv() {
    const csv = exportPortalCatalogToCsv(filteredRecords);
    downloadFile('labour-inspectorates-and-confidentiality-rules.csv', csv, 'text/csv;charset=utf-8');
  }

  function handleExportTrackerCsv() {
    const csv = exportTrackerToCsv(trackerEntries, CATALOG_REFERENCE_DATE);
    downloadFile('labour-complaint-reference-tracker.csv', csv, 'text/csv;charset=utf-8');
  }

  function handleGenerateBrief(event) {
    event.preventDefault();
    const draft = {
      workplaceContext,
      issueSummary,
      disclosurePreference,
      checkedItemIds,
    };
    const check = validateFollowupBrief(draft);
    if (!check.valid) {
      setBriefErrors(check.errors);
      setGeneratedBrief('');
      setBriefStatusMsg('Please fix the validation issues before generating the brief.');
      return;
    }
    setBriefErrors([]);
    const brief = buildFollowupBrief(draft, routingResult, confidentialityResult, trackerEntries);
    setGeneratedBrief(brief);
    setBriefStatusMsg('Generated local PII-scrubbed preparation & follow-up brief.');
  }

  async function handleCopyBrief() {
    if (!generatedBrief) return;
    try {
      await navigator.clipboard.writeText(generatedBrief);
      setBriefStatusMsg('Brief copied to clipboard.');
    } catch {
      setBriefStatusMsg('Clipboard access unavailable; use Download .txt Brief instead.');
    }
  }

  function handleClearAllLocalData() {
    clearGuideState('workspace');
    setHasUserMutated(false);
    setCheckedItemIds([]);
    setTrackerEntries([]);
    setWorkplaceContext('');
    setIssueSummary('');
    setDisclosurePreference('');
    setTrackerErrors([]);
    setBriefErrors([]);
    setGeneratedBrief('');
    setTrackerStatusMsg('Cleared all locally stored checklist, tracker, and brief records.');
    setBriefStatusMsg('Cleared local workspace.');
  }

  return (
    <div className="lig-page">
      <Link to="/learn" className="lig-breadcrumb">
        &larr; Back to Learning Tools
      </Link>

      <header className="lig-header">
        <span className="lig-kicker">Worker Rights &amp; Inspectorate Safety Guide</span>
        <h1>Labour-Inspection Complaint Confidentiality and Follow-Up Guide</h1>
        <p className="lig-subtitle">
          Route workplace complaints by establishment type and State/Central jurisdiction, verify
          confirmed source-confidentiality vs anonymous-filing rules under Indian law (Labour Codes
          effective 21 Nov 2025 &amp; Central Rules notified 8 May 2026), prepare lawful evidence
          safely, and track docket numbers locally.
        </p>
      </header>

      <section className="lig-boundary-banner" aria-label="No promise of anonymity or enforcement outcome">
        <strong>NO PROMISE OF ANONYMITY OR ENFORCEMENT OUTCOME</strong>
        <p>{NO_PROMISE_GUARDRAIL}</p>
      </section>

      <section className="lig-urgent-banner" aria-label="Emergency and legal aid support">
        <strong>{URGENT_HELP_CALLOUT.title}</strong>
        <p>{URGENT_HELP_CALLOUT.instruction}</p>
        <div className="lig-chip-row">
          {URGENT_HELP_CALLOUT.numbers.map((item) => (
            <span key={item} className="lig-chip">
              {item}
            </span>
          ))}
        </div>
      </section>

      <div className="lig-tablist" role="tablist" aria-label="Labour inspection guide sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[tab.key] = el;
            }}
            type="button"
            role="tab"
            id={`lig-tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls={`lig-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className="lig-tab"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'router_directory' && (
        <section
          id="lig-panel-router_directory"
          role="tabpanel"
          aria-labelledby="lig-tab-router_directory"
          className="lig-stack"
        >
          <div className="lig-card">
            <h2>Route by Establishment Type &amp; State / Central Jurisdiction</h2>
            <p className="lig-muted">
              State Labour Inspectors generally do not inspect Central Sphere establishments (Mines,
              Railways, Major Ports, Banks, Insurance, Telecom, Airlines, Central PSUs), and
              Central officers do not inspect ordinary State-sphere private shops or factories.
            </p>
            <div className="lig-field-grid">
              <div className="lig-field">
                <label htmlFor="lig-jurisdiction-select">Jurisdiction / State or Central Sphere</label>
                <select
                  id="lig-jurisdiction-select"
                  className="lig-select"
                  value={jurisdictionId}
                  onChange={(e) => setJurisdictionId(e.target.value)}
                >
                  {JURISDICTION_PROFILES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-establishment-select">Establishment Type</label>
                <select
                  id="lig-establishment-select"
                  className="lig-select"
                  value={establishmentTypeId}
                  onChange={(e) => setEstablishmentTypeId(e.target.value)}
                >
                  {ESTABLISHMENT_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-goal-select">Complaint Type / Goal</label>
                <select
                  id="lig-goal-select"
                  className="lig-select"
                  value={complaintGoalId}
                  onChange={(e) => setComplaintGoalId(e.target.value)}
                >
                  {COMPLAINT_GOALS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              {establishmentTypeId === 'contract_outsourced' && (
                <div className="lig-field">
                  <label htmlFor="lig-principal-sphere-select">
                    Is the Principal Employer (Work Site) Central Sphere?
                  </label>
                  <select
                    id="lig-principal-sphere-select"
                    className="lig-select"
                    value={principalEmployerCentralSphere}
                    onChange={(e) => setPrincipalEmployerCentralSphere(e.target.value)}
                  >
                    <option value="unsure">Not sure — verify Principal Employer sector</option>
                    <option value="yes">
                      Yes (Bank, Railway, Mine, Port, Airline, Telecom, CPSU)
                    </option>
                    <option value="no">
                      No (Private factory, mall, hospital, IT park, or State PSU)
                    </option>
                  </select>
                </div>
              )}
            </div>

            <div className="lig-stack" style={{ marginTop: '1rem' }}>
              {routingResult.warnings.map((warning) => (
                <div key={warning} className="lig-alert-warn">
                  {warning}
                </div>
              ))}

              <div className="lig-card">
                <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
                  <h3>Indicative Competent Inspectorate Route (Non-Binding)</h3>
                  <span className="lig-badge lig-badge-warn">
                    Sphere: {routingResult.effectiveSphere.toUpperCase()} | NO OUTCOME PROMISE
                  </span>
                </div>
                <p>
                  <strong>Primary Authority:</strong> {routingResult.primaryAuthority}
                </p>
                <p>
                  <strong>Safety / Secondary Inspectorate:</strong>{' '}
                  {routingResult.secondaryAuthority}
                </p>
                <p>{routingResult.routingSummary}</p>
                <p className="lig-muted">
                  <strong>Establishment Rule:</strong> {routingResult.establishment.shortRule}
                </p>
                <ul>
                  {routingResult.nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
                <div className="lig-btn-row" style={{ marginTop: '0.6rem' }}>
                  {routingResult.verifiedLinks.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="lig-link"
                    >
                      {link.label}
                    </a>
                  ))}
                  <button
                    type="button"
                    className="lig-btn lig-btn-primary"
                    onClick={() => {
                      setFilingChannelId(routingResult.recommendedChannelId);
                      setActiveTab('confidentiality_rules');
                    }}
                  >
                    Check Confidentiality Limits for This Channel &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lig-card">
            <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
              <h2>Verified Official Portals &amp; Illustrative Scenarios</h2>
              <button type="button" className="lig-btn" onClick={handleExportCatalogCsv}>
                Export Filtered Catalog CSV
              </button>
            </div>
            <div className="lig-field-grid" style={{ marginTop: '0.65rem' }}>
              <div className="lig-field">
                <label htmlFor="lig-filter-provenance">Provenance Filter</label>
                <select
                  id="lig-filter-provenance"
                  className="lig-select"
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                >
                  <option value="all">All (Official Portals &amp; Illustrative Demos)</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>Official Portals Only</option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>Illustrative Demos Only</option>
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-filter-category">Category Filter</label>
                <select
                  id="lig-filter-category"
                  className="lig-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  <option value="central_claims_ir">SAMADHAN / Central Claims &amp; IR</option>
                  <option value="sector_safety">Safety Inspectorates (DGMS / DGFASLI / DISH)</option>
                  <option value="social_security">Social Security (EPFiGMS / ESIC)</option>
                  <option value="child_labour">Child Labour (PENCIL)</option>
                  <option value="unorganised_migrant">Unorganised / Migrant (e-Shram)</option>
                  <option value="follow_up_escalation">Follow-Up (CPGRAMS)</option>
                  <option value="legal_aid">Legal Aid (NALSA 15100)</option>
                  <option value="jurisdiction_routing">State Directory Routing</option>
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-filter-freshness">Verification Freshness</label>
                <select
                  id="lig-filter-freshness"
                  className="lig-select"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">All Verification Ages</option>
                  <option value="fresh">Fresh (&le; 90 days)</option>
                  <option value="aging">Aging (91–180 days)</option>
                  <option value="stale">Stale (&gt; 180 days)</option>
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-filter-search">Search Portals or Rules</label>
                <input
                  id="lig-filter-search"
                  type="search"
                  className="lig-input"
                  value={recordSearch}
                  placeholder="e.g. DGMS, PENCIL, Sec. 39(3), OTP..."
                  onChange={(e) => setRecordSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="lig-grid" style={{ marginTop: '1rem' }}>
              {filteredRecords.map((rec) => (
                <article key={rec.id} className="lig-card">
                  <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
                    <span
                      className={
                        rec.isIllustrativeDemo ? 'lig-badge lig-badge-demo' : 'lig-badge lig-badge-ok'
                      }
                    >
                      {rec.isIllustrativeDemo ? '[Illustrative Demo]' : 'Official Portal / Rule'}
                    </span>
                    <span className={getFreshnessBadgeClass(rec.freshness.status)}>
                      {rec.freshness.label}
                    </span>
                  </div>
                  <h3 style={{ marginTop: '0.5rem' }}>{rec.title}</h3>
                  <p>
                    <strong>Scope:</strong> {rec.jurisdictionScope}
                  </p>
                  <p>
                    <strong>Role:</strong> {rec.portalRole}
                  </p>
                  <p>
                    <strong>Anonymity / Confidentiality Rule:</strong> {rec.anonymousOptionRule}
                  </p>
                  <p>
                    <strong>Tracking:</strong> {rec.trackingMechanism}
                  </p>
                  {rec.officialUrl && (
                    <p>
                      <a
                        href={rec.officialUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="lig-link"
                      >
                        Verify on Official Portal ({new URL(rec.officialUrl).hostname})
                      </a>
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'confidentiality_rules' && (
        <section
          id="lig-panel-confidentiality_rules"
          role="tabpanel"
          aria-labelledby="lig-tab-confidentiality_rules"
          className="lig-stack"
        >
          <div className="lig-card">
            <h2>Evaluate Confidentiality &amp; Identity-Exposure Limitations</h2>
            <p className="lig-muted">
              Indian law distinguishes <strong>true anonymity to the authority</strong> (generally
              rejected under DoPT rules &amp; OTP portals) from{' '}
              <strong>statutory source non-disclosure to the employer</strong> (confirmed only for
              specific safety/working-condition inspections under OSHWC Code Sec. 39(3)).
            </p>
            <div className="lig-field-grid">
              <div className="lig-field">
                <label htmlFor="lig-conf-channel">Filing Channel</label>
                <select
                  id="lig-conf-channel"
                  className="lig-select"
                  value={filingChannelId}
                  onChange={(e) => setFilingChannelId(e.target.value)}
                >
                  {FILING_CHANNELS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-conf-team-size">Affected Workforce Size</label>
                <select
                  id="lig-conf-team-size"
                  className="lig-select"
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                >
                  <option value="single_worker">Single worker / Unique role (highest inference risk)</option>
                  <option value="small_shift_under_10">Small crew / Shift under 10 workers</option>
                  <option value="plant_wide_group">Large department or plant-wide workforce (10+)</option>
                </select>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-conf-confrontation">Recent Direct Complaint to HR / Manager?</label>
                <select
                  id="lig-conf-confrontation"
                  className="lig-select"
                  value={recentConfrontation}
                  onChange={(e) => setRecentConfrontation(e.target.value)}
                >
                  <option value="no">No recent direct confrontation or email</option>
                  <option value="yes">Yes — recently raised this exact issue internally</option>
                  <option value="unsure">Not sure / Co-workers know I objected</option>
                </select>
              </div>
            </div>

            <div className="lig-card" style={{ marginTop: '1rem' }}>
              <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
                <h3>{confidentialityResult.headline}</h3>
                <span className="lig-badge lig-badge-warn">
                  No Anonymity Guarantee | Assessment Only
                </span>
              </div>
              <div className="lig-grid" style={{ marginTop: '0.75rem' }}>
                <div className="lig-alert-ok">
                  <strong>What Official Rules Confirm</strong>
                  <ul>
                    {confidentialityResult.confirmedProtections.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="lig-alert-error">
                  <strong>Confirmed Limitations &amp; Exposure Risks</strong>
                  <ul>
                    {confidentialityResult.confirmedLimitations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="lig-grid">
            {CONFIDENTIALITY_RULE_PROVISIONS.map((rule) => (
              <article key={rule.id} className="lig-card">
                <span className={getConfirmationBadgeClass(rule.status)}>{rule.statusLabel}</span>
                <h3 style={{ marginTop: '0.5rem' }}>{rule.title}</h3>
                <p className="lig-muted">
                  <strong>Statutory / Official Ref:</strong> {rule.statutoryRef}
                </p>
                <p>{rule.summary}</p>
                <p>
                  <strong>Practical Limitation:</strong> {rule.limitationNote}
                </p>
                <p>
                  <a
                    href={rule.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="lig-link"
                  >
                    {rule.sourceLabel}
                  </a>
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'evidence_checklist' && (
        <section
          id="lig-panel-evidence_checklist"
          role="tabpanel"
          aria-labelledby="lig-tab-evidence_checklist"
          className="lig-stack"
        >
          <div className="lig-card">
            <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
              <h2>Safe Evidence Boundaries (What to Collect vs What Never to Take)</h2>
              <button type="button" className="lig-btn" onClick={handleClearAllLocalData}>
                Clear Local Data
              </button>
            </div>
            <div className="lig-table-wrap" style={{ marginTop: '0.75rem' }}>
              <table className="lig-table">
                <thead>
                  <tr>
                    <th>Safe &amp; Lawful to Keep</th>
                    <th>Do NOT Take or Upload</th>
                    <th>Why This Protects You</th>
                  </tr>
                </thead>
                <tbody>
                  {EVIDENCE_BOUNDARY_MATRIX.map((row) => (
                    <tr key={row.id}>
                      <td>{row.safeToCollect}</td>
                      <td>{row.avoidCollecting}</td>
                      <td>{row.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lig-card">
            <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
              <h2>12-Point Safe Pre-Filing &amp; Follow-Up Checklist (Local-Only)</h2>
              <span>
                <strong>{checklistSummary.checkedCount}</strong> / {checklistSummary.totalCount} items
                ({checklistSummary.progressPercent}%)
              </span>
            </div>
            <div className="lig-progress-track" aria-hidden="true">
              <div
                className="lig-progress-fill"
                style={{ width: `${checklistSummary.progressPercent}%` }}
              />
            </div>

            <div className="lig-stack" style={{ marginTop: '1rem' }}>
              {checklistSummary.stages.map((stageGroup) => (
                <div key={stageGroup.stage} className="lig-stack">
                  <h3>{stageGroup.stage}</h3>
                  {stageGroup.items.map((item) => (
                    <div key={item.id} className="lig-check-item">
                      <input
                        id={`lig-chk-${item.id}`}
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => handleToggleChecklistItem(item.id)}
                      />
                      <label htmlFor={`lig-chk-${item.id}`}>
                        <strong>{item.label}</strong>
                        <div className="lig-muted">
                          {item.safetyRule} ({item.statutoryRef})
                        </div>
                      </label>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'tracker_followup' && (
        <section
          id="lig-panel-tracker_followup"
          role="tabpanel"
          aria-labelledby="lig-tab-tracker_followup"
          className="lig-stack"
        >
          <div className="lig-card">
            <div className="lig-btn-row" style={{ justifyContent: 'space-between' }}>
              <h2>Local Complaint Reference-Number Tracker</h2>
              <div className="lig-btn-row">
                <button type="button" className="lig-btn" onClick={handleLoadDemoTrackerEntry}>
                  Load [Illustrative Demo] Entry
                </button>
                <button
                  type="button"
                  className="lig-btn"
                  disabled={trackerEntries.length === 0}
                  onClick={handleExportTrackerCsv}
                >
                  Export Tracker CSV
                </button>
                <button type="button" className="lig-btn lig-btn-danger" onClick={handleClearAllLocalData}>
                  Clear All Local Data
                </button>
              </div>
            </div>
            <p className="lig-muted">
              Stored strictly in your browser (`localStorage`) after you submit the form below. Do
              NOT enter phone numbers, Aadhaar, PAN, IFSC, bank accounts, or OTPs here.
            </p>

            <form className="lig-stack" onSubmit={handleAddTrackerEntry} noValidate>
              <div className="lig-field-grid">
                <div className="lig-field">
                  <label htmlFor="lig-trk-ref">Reference / Docket / Token Number</label>
                  <input
                    id="lig-trk-ref"
                    type="text"
                    className="lig-input"
                    value={newRefNumber}
                    placeholder="e.g. SAMADHAN-2026-XXXX (no phone/Aadhaar)"
                    onChange={(e) => setNewRefNumber(e.target.value)}
                  />
                </div>

                <div className="lig-field">
                  <label htmlFor="lig-trk-portal">Filing Portal / Authority</label>
                  <select
                    id="lig-trk-portal"
                    className="lig-select"
                    value={newPortalId}
                    onChange={(e) => setNewPortalId(e.target.value)}
                  >
                    {TRACKER_PORTALS.map((portal) => (
                      <option key={portal.id} value={portal.id}>
                        {portal.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lig-field">
                  <label htmlFor="lig-trk-est">Establishment / Site Label (Non-PII)</label>
                  <input
                    id="lig-trk-est"
                    type="text"
                    className="lig-input"
                    value={newEstablishmentLabel}
                    placeholder="e.g. Pune Plant Unit B (State DISH)"
                    onChange={(e) => setNewEstablishmentLabel(e.target.value)}
                  />
                </div>

                <div className="lig-field">
                  <label htmlFor="lig-trk-submitted">Submission Date (Optional, YYYY-MM-DD)</label>
                  <input
                    id="lig-trk-submitted"
                    type="date"
                    className="lig-input"
                    value={newSubmittedDate}
                    onChange={(e) => setNewSubmittedDate(e.target.value)}
                  />
                </div>

                <div className="lig-field">
                  <label htmlFor="lig-trk-checked">Last Status Check Date (Optional)</label>
                  <input
                    id="lig-trk-checked"
                    type="date"
                    className="lig-input"
                    value={newLastCheckedDate}
                    onChange={(e) => setNewLastCheckedDate(e.target.value)}
                  />
                </div>

                <div className="lig-field">
                  <label htmlFor="lig-trk-conf">Confidentiality Mode Selected</label>
                  <select
                    id="lig-trk-conf"
                    className="lig-select"
                    value={newConfidentialityMode}
                    onChange={(e) => setNewConfidentialityMode(e.target.value)}
                  >
                    {CONFIDENTIALITY_MODE_OPTIONS.map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lig-field">
                  <label htmlFor="lig-trk-status">Current Local Status</label>
                  <select
                    id="lig-trk-status"
                    className="lig-select"
                    value={newTrackerStatus}
                    onChange={(e) => setNewTrackerStatus(e.target.value)}
                  >
                    {TRACKER_STATUS_OPTIONS.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="lig-field">
                <label htmlFor="lig-trk-notes">Factual Follow-Up Notes (No PII / No Outcome Claims)</label>
                <textarea
                  id="lig-trk-notes"
                  className="lig-textarea"
                  value={newTrackerNotes}
                  placeholder="Record portal message dates, deficiency memos, or next personal check reminder."
                  onChange={(e) => setNewTrackerNotes(e.target.value)}
                />
              </div>

              {trackerErrors.length > 0 && (
                <div className="lig-alert-error" role="alert">
                  <ul>
                    {trackerErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="lig-btn-row">
                <button type="submit" className="lig-btn lig-btn-primary">
                  Save Reference Entry Locally
                </button>
              </div>
              {trackerStatusMsg && <p className="lig-muted">{trackerStatusMsg}</p>}
            </form>

            {evaluatedTrackerEntries.length > 0 && (
              <div className="lig-table-wrap" style={{ marginTop: '1rem' }}>
                <table className="lig-table">
                  <thead>
                    <tr>
                      <th>Reference Number</th>
                      <th>Portal &amp; Workplace Label</th>
                      <th>Dates &amp; Elapsed</th>
                      <th>Status &amp; Confidentiality</th>
                      <th>Non-Binding Follow-Up Note</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluatedTrackerEntries.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.referenceNumber}</strong>
                          {item.isIllustrativeDemo && (
                            <div>
                              <span className="lig-badge lig-badge-demo">[Illustrative Demo]</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <div>{item.portalLabel}</div>
                          <div className="lig-muted">{item.establishmentLabel}</div>
                        </td>
                        <td>
                          <div>Submitted: {item.submittedDate || 'Not set'}</div>
                          <div>Last Checked: {item.lastCheckedDate || 'Not set'}</div>
                          {item.daysSinceSubmitted !== null && (
                            <div className="lig-muted">{item.daysSinceSubmitted}d since filed</div>
                          )}
                        </td>
                        <td>
                          <label htmlFor={`lig-row-status-${item.id}`} className="lig-muted">
                            Update status
                          </label>
                          <select
                            id={`lig-row-status-${item.id}`}
                            className="lig-select"
                            value={item.status}
                            onChange={(e) => handleUpdateTrackerStatus(item.id, e.target.value)}
                          >
                            {TRACKER_STATUS_OPTIONS.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                          <div className="lig-muted" style={{ marginTop: '0.25rem' }}>
                            {item.confidentialityLabel}
                          </div>
                        </td>
                        <td>
                          <div>{item.followupHint}</div>
                          {item.notes && <div className="lig-muted">{item.notes}</div>}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="lig-btn lig-btn-danger"
                            onClick={() => handleDeleteTrackerEntry(item.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lig-card">
            <h2>PII-Scrubbed Complaint &amp; Follow-Up Preparation Brief Builder</h2>
            <p className="lig-muted">
              Draft a clean local preparation summary for your own portal submission or NALSA (15100)
              consultation. Automatically blocks PII and rejects claims of guaranteed anonymity or
              guaranteed enforcement outcomes.
            </p>
            <form className="lig-stack" onSubmit={handleGenerateBrief} noValidate>
              <div className="lig-field">
                <label htmlFor="lig-brief-context">Workplace &amp; Jurisdiction Context</label>
                <input
                  id="lig-brief-context"
                  type="text"
                  className="lig-input"
                  value={workplaceContext}
                  placeholder="e.g. Outsourced logistics worker at Central Sphere port warehouse, Mumbai"
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setWorkplaceContext(e.target.value);
                  }}
                />
              </div>

              <div className="lig-field">
                <label htmlFor="lig-brief-summary">Factual Dates, Hazard / Wage Facts &amp; Docket Status</label>
                <textarea
                  id="lig-brief-summary"
                  className="lig-textarea"
                  value={issueSummary}
                  placeholder="State factual dates, shift hours, hazard locations, or docket status without promising anonymity or enforcement."
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setIssueSummary(e.target.value);
                  }}
                />
              </div>

              <div className="lig-field">
                <label htmlFor="lig-brief-disclosure">Source Disclosure Preference Note (Optional)</label>
                <input
                  id="lig-brief-disclosure"
                  type="text"
                  className="lig-input"
                  value={disclosurePreference}
                  placeholder="e.g. Do not consent to source disclosure under OSHWC Sec. 39(3)"
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setDisclosurePreference(e.target.value);
                  }}
                />
              </div>

              {briefErrors.length > 0 && (
                <div className="lig-alert-error" role="alert">
                  <ul>
                    {briefErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="lig-btn-row">
                <button type="submit" className="lig-btn lig-btn-primary">
                  Generate Local Preparation Brief
                </button>
                {generatedBrief && (
                  <>
                    <button type="button" className="lig-btn" onClick={handleCopyBrief}>
                      Copy Brief
                    </button>
                    <button
                      type="button"
                      className="lig-btn"
                      onClick={() =>
                        downloadFile(
                          'labour-inspection-followup-brief.txt',
                          generatedBrief,
                          'text/plain;charset=utf-8',
                        )
                      }
                    >
                      Download .txt Brief
                    </button>
                  </>
                )}
              </div>
              {briefStatusMsg && <p className="lig-muted">{briefStatusMsg}</p>}
            </form>

            {generatedBrief && (
              <pre className="lig-pre" style={{ marginTop: '0.85rem' }}>
                {generatedBrief}
              </pre>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
