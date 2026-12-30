import { useMemo, useState } from 'react';
import './irrigation-water-user-association-service-dispute-guide.css';
import {
  AUTHORITY_ISSUE_TYPES,
  DISPUTE_CHANNELS,
  FEE_CATEGORIES,
  MAINTENANCE_MATRIX,
  NOTICE_AUTHORITY_LABELS,
  SAMPLE_NOTICE_SCENARIOS,
  STATE_WUA_SOURCES,
  WUA_MEMBERSHIP_GUIDE,
  assessAssociationCoverageGap,
  assessDocumentChecklist,
  assessFeeDisclosure,
  buildWuaDisputeDraft,
  detectConflictingScheduleNotices,
  identifyResponsibleAuthority,
  searchStateSources,
  validateOfficialSourceUrl,
} from './irrigation-wua-service-tools.js';

const TABS = [
  ['overview', 'Authority & overview'],
  ['membership', 'Membership, maintenance & fees'],
  ['schedules', 'Schedule notice checker'],
  ['coverage', 'Coverage gaps'],
  ['sources', 'State sources & checklist'],
  ['disputes', 'Disputes & draft'],
];

const INITIAL_COVERAGE = {
  wuaExists: true,
  committeeActive: true,
  electionCurrent: true,
  outletIncluded: true,
  tailEndMapped: true,
  tenantRecognised: true,
  memberRollPublished: true,
  jurisdictionClear: true,
};

const INITIAL_FEE = {
  feeType: 'wua_om_levy',
  tariffPublished: false,
  resolutionPassed: false,
  officialReceiptIssued: false,
  payeeIsOfficialAccount: false,
  accountsDisclosed: false,
  noDuplicateStateBill: false,
  paymentDateRecorded: false,
};

const INITIAL_DRAFT = {
  state: 'Maharashtra',
  district: '',
  canalAndOutlet: '',
  wuaName: '',
  issueType: 'Conflicting canal release or closure notices',
  authorityTarget: '',
  noticeSummary: '',
  feeSummary: '',
  requestedAction: '',
  referenceId: '',
};

let nextEditorKey = 1;

function makeEmptyNotice(index) {
  nextEditorKey += 1;
  return {
    _key: `editor-${nextEditorKey}`,
    id: `N-${Date.now()}-${index}`,
    canalId: '',
    outletScope: 'All outlets',
    authorityLevel: 'section_officer',
    issuerName: '',
    status: 'open',
    startDate: '',
    endDate: '',
    discharge: '',
    issuedDate: '',
    signed: true,
    cancelsNoticeId: '',
  };
}

function clonePreset(key) {
  const preset = SAMPLE_NOTICE_SCENARIOS[key];
  return preset
    ? preset.notices.map((n, idx) => ({ ...n, _key: `${key}-${idx}-${n.id}` }))
    : [];
}

export default function IrrigationWuaServiceDisputeGuide({ guide }) {
  const [tab, setTab] = useState('overview');
  const [doneIds, setDoneIds] = useState([]);
  const [message, setMessage] = useState('');

  // Authority finder state
  const [authorityInput, setAuthorityInput] = useState({
    issueType: 'missed_turn',
    scope: 'single_outlet',
    wuaStatus: 'active',
    daysUnresolved: '0',
  });

  // Coverage gap state
  const [coverage, setCoverage] = useState(INITIAL_COVERAGE);

  // Schedule notice conflict checker state
  const [notices, setNotices] = useState(() => clonePreset('conflicting_pair'));

  // Fee disclosure state
  const [feeChecks, setFeeChecks] = useState(INITIAL_FEE);

  // State sources & URL validator state
  const [sourceQuery, setSourceQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [customSourceUrl, setCustomSourceUrl] = useState('');

  // Dispute draft & local log state
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [savedLogs, setSavedLogs] = useState([]);

  const checklist = useMemo(() => (Array.isArray(guide.checklist) ? guide.checklist : []), [guide.checklist]);
  const checklistStats = useMemo(
    () => assessDocumentChecklist(checklist, doneIds),
    [checklist, doneIds]
  );

  const authorityResult = useMemo(
    () =>
      identifyResponsibleAuthority({
        issueType: authorityInput.issueType,
        scope: authorityInput.scope,
        wuaStatus: authorityInput.wuaStatus,
        daysUnresolved: Number(authorityInput.daysUnresolved),
      }),
    [authorityInput]
  );

  const coverageResult = useMemo(() => assessAssociationCoverageGap(coverage), [coverage]);
  const noticeReport = useMemo(() => detectConflictingScheduleNotices(notices), [notices]);
  const feeResult = useMemo(() => assessFeeDisclosure(feeChecks), [feeChecks]);

  const filteredSources = useMemo(
    () => searchStateSources(sourceQuery, stateFilter),
    [sourceQuery, stateFilter]
  );
  const urlCheck = useMemo(() => validateOfficialSourceUrl(customSourceUrl), [customSourceUrl]);

  const draftText = useMemo(
    () =>
      buildWuaDisputeDraft({
        ...draft,
        authorityTarget: draft.authorityTarget || authorityResult.primary.label,
      }),
    [draft, authorityResult]
  );

  function toggleChecklist(id) {
    setDoneIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function updateNotice(index, field, value) {
    setNotices((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  }

  function addNotice() {
    setNotices((prev) => [...prev, makeEmptyNotice(prev.length + 1)]);
    setMessage('Blank canal notice added for comparison.');
  }

  function removeNotice(index) {
    setNotices((prev) => prev.filter((_, idx) => idx !== index));
    setMessage('Notice removed from comparison.');
  }

  function loadPreset(key) {
    setNotices(clonePreset(key));
    setMessage(`Loaded scenario: ${SAMPLE_NOTICE_SCENARIOS[key].label}.`);
  }

  function saveLocalLog() {
    const entry = {
      id: `log-${Date.now()}`,
      createdAt: new Date().toISOString(),
      canalAndOutlet: draft.canalAndOutlet || 'Unspecified outlet',
      issueType: draft.issueType,
      target: draft.authorityTarget || authorityResult.primary.label,
      status: 'Draft (local only)',
      hasNoticeConflict: noticeReport.hasConflict,
      hasCoverageGap: coverageResult.hasGap,
    };
    setSavedLogs((prev) => [entry, ...prev]);
    setMessage('Saved locally to this browser session. Nothing was transmitted.');
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draftText);
      setMessage('Dispute/clarification draft copied.');
    } catch {
      setMessage('Clipboard unavailable. Use Export JSON instead.');
    }
  }

  function exportWorkspace() {
    const payload = {
      guide: guide.title,
      exportedAt: new Date().toISOString(),
      checklist: checklist.map((item) => ({ ...item, complete: doneIds.includes(item.id) })),
      authorityRecommendation: authorityResult,
      coverageAssessment: coverageResult,
      noticeConflictReport: noticeReport,
      feeDisclosureAssessment: feeResult,
      draftText,
      localLogs: savedLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'irrigation-wua-service-dispute-notes.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setMessage('Workspace notes exported as JSON.');
  }

  function clearWorkspace() {
    setDoneIds([]);
    setCoverage(INITIAL_COVERAGE);
    setFeeChecks(INITIAL_FEE);
    setDraft(INITIAL_DRAFT);
    setSavedLogs([]);
    setCustomSourceUrl('');
    setMessage('Local session entries cleared.');
  }

  return (
    <main className="irrigation-wua-workspace">
      <header className="wua-hero">
        <div>
          <span className="wua-eyebrow">Participatory irrigation & farmer rights workspace</span>
          <h2>{guide.title}</h2>
          <p>{guide.summary}</p>
          <div className="wua-actions">
            <button type="button" className="wua-btn" onClick={() => setTab('schedules')}>
              Check notice conflicts
            </button>
            <button type="button" className="wua-btn wua-btn-outline" onClick={() => setTab('coverage')}>
              Check WUA coverage gaps
            </button>
            <button type="button" className="wua-btn wua-btn-outline" onClick={exportWorkspace}>
              Export notes
            </button>
          </div>
        </div>
        <div className="wua-meter" aria-label="Document checklist progress">
          <strong>{checklistStats.percent}%</strong>
          <span>document readiness</span>
          <div className="wua-progress-track">
            <i style={{ width: `${checklistStats.percent}%` }} />
          </div>
          <small>
            {checklistStats.completed} / {checklistStats.total} items checked
          </small>
        </div>
      </header>

      <aside className="wua-notice" role="note">
        <strong>Jurisdiction & privacy notice:</strong> Irrigation rules, WUA elections, handover agreements, and water tariffs vary by State/UT. This guide does not submit complaints, process fees, or issue legal rulings. Keep Aadhaar, PAN, bank details, and personal phone numbers out of shared dispute notes.
      </aside>

      <nav className="wua-tabs" aria-label="Irrigation WUA guide sections">
        {TABS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={tab === id ? 'active' : ''}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <section className="wua-panel">
          <div>
            <span className="wua-kicker">01 / Responsible authority finder</span>
            <h3>Identify the right local and departmental authority</h3>
            <p>
              Select your issue, canal scope, and whether an active WUA exists. The guide recommends where to send your first written request and the departmental fallback chain if local coverage is missing.
            </p>
          </div>

          <div className="wua-grid">
            <label>
              Issue type
              <select
                value={authorityInput.issueType}
                onChange={(e) => setAuthorityInput((prev) => ({ ...prev, issueType: e.target.value }))}
              >
                {AUTHORITY_ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Canal / WUA scope
              <select
                value={authorityInput.scope}
                onChange={(e) => setAuthorityInput((prev) => ({ ...prev, scope: e.target.value }))}
              >
                <option value="single_outlet">Single outlet / field channel</option>
                <option value="multi_wua">Multiple WUAs / distributary</option>
                <option value="main_canal">Main or branch canal / headworks</option>
              </select>
            </label>
            <label>
              WUA coverage status
              <select
                value={authorityInput.wuaStatus}
                onChange={(e) => setAuthorityInput((prev) => ({ ...prev, wuaStatus: e.target.value }))}
              >
                <option value="active">Active & elected WUA</option>
                <option value="inactive">Inactive / lapsed elections</option>
                <option value="unformed">No WUA formed / outlet excluded</option>
              </select>
            </label>
            <label>
              Days unresolved
              <select
                value={authorityInput.daysUnresolved}
                onChange={(e) => setAuthorityInput((prev) => ({ ...prev, daysUnresolved: e.target.value }))}
              >
                <option value="0">New / under 14 days</option>
                <option value="14">14–29 days without action</option>
                <option value="30">30+ days without resolution</option>
              </select>
            </label>
          </div>

          <div className={`wua-status-banner ${authorityResult.bypassedWua ? 'medium' : 'ok'}`} aria-live="polite">
            <strong>Primary authority to approach: {authorityResult.primary.label}</strong>
            <p>{authorityResult.rationale}</p>
            <small>
              Departmental fallback: <strong>{authorityResult.departmentalFallback.label}</strong> ({authorityResult.departmentalFallback.scope})
            </small>
          </div>

          <div>
            <h4>Escalation chain</h4>
            <ol className="wua-chain">
              {authorityResult.escalationPath.map((tier, idx) => (
                <li key={tier.id}>
                  <span className="wua-step-num">{idx + 1}</span>
                  <div>
                    <strong>{tier.label}</strong>
                    <small> — {tier.scope}</small>
                    <p>{tier.role}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h4>How the end-to-end service journey works</h4>
            <ol className="wua-chain">
              {(guide.steps || []).map((step, idx) => (
                <li key={step.title}>
                  <span className="wua-step-num">{idx + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {tab === 'membership' && (
        <section className="wua-panel">
          <div>
            <span className="wua-kicker">02 / Membership, maintenance & fees</span>
            <h3>Membership rights, maintenance split, and fee disclosure check</h3>
          </div>

          <div>
            <h4>WUA membership & governance checks</h4>
            <div className="wua-card-grid">
              {WUA_MEMBERSHIP_GUIDE.map((item) => (
                <article key={item.id} className="wua-card">
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </article>
              ))}
            </div>
          </div>

          <div>
            <h4>Maintenance responsibility matrix (verify local handover order)</h4>
            <div className="wua-table-wrap">
              <table className="wua-table">
                <thead>
                  <tr>
                    <th>Canal / structure tier</th>
                    <th>Primary day-to-day duty</th>
                    <th>Irrigation Department role</th>
                    <th>What to verify</th>
                  </tr>
                </thead>
                <tbody>
                  {MAINTENANCE_MATRIX.map((row) => (
                    <tr key={row.asset}>
                      <td>{row.asset}</td>
                      <td>{row.primaryOwner}</td>
                      <td>{row.departmentRole}</td>
                      <td>{row.verifyNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h4>Fee & contribution categories</h4>
            <div className="wua-card-grid">
              {FEE_CATEGORIES.map((item) => (
                <article key={item.id} className="wua-card">
                  <strong>{item.label}</strong>
                  <p>
                    <em>Collected by:</em> {item.collector}
                  </p>
                  <p>
                    <em>Disclosure/proof:</em> {item.proofRequired}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div>
            <h4>Interactive fee disclosure checker</h4>
            <div className="wua-grid">
              <label>
                Type of fee or contribution demanded
                <select
                  value={feeChecks.feeType}
                  onChange={(e) => setFeeChecks((prev) => ({ ...prev, feeType: e.target.value }))}
                >
                  {FEE_CATEGORIES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="wua-checks">
              {[
                ['tariffPublished', 'Published tariff / statutory rate card shown'],
                ['resolutionPassed', 'Dated general body / committee resolution passed (for WUA levies)'],
                ['officialReceiptIssued', 'Numbered official receipt or challan offered'],
                ['payeeIsOfficialAccount', 'Payable to government treasury or registered WUA bank account'],
                ['accountsDisclosed', 'Annual income-expenditure or audit statement disclosed'],
                ['noDuplicateStateBill', 'Confirmed no duplicate billing with state water rate'],
                ['paymentDateRecorded', 'Payment date and receipt reference logged securely'],
              ].map(([key, label]) => (
                <label className="wua-check" key={key}>
                  <input
                    type="checkbox"
                    checked={feeChecks[key]}
                    onChange={(e) => setFeeChecks((prev) => ({ ...prev, [key]: e.target.checked }))}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <div className={`wua-status-banner ${feeResult.compliant ? 'ok' : 'medium'}`} aria-live="polite">
              <strong>{feeResult.status}</strong>
              {feeResult.gaps.length > 0 && (
                <ul className="wua-list">
                  {feeResult.gaps.map((gap) => (
                    <li key={gap}>{gap}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {tab === 'schedules' && (
        <section className="wua-panel">
          <div>
            <span className="wua-kicker">03 / Canal scheduling notice conflict checker</span>
            <h3>Compare posted rotation, release, and closure notices</h3>
            <p>
              Enter two or more notices for the same canal/outlet to detect contradictory open/closed windows, discharge mismatches, issuing-authority conflicts, or older notices left up without formal cancellation.
            </p>
            <div className="wua-actions">
              {Object.entries(SAMPLE_NOTICE_SCENARIOS).map(([key, preset]) => (
                <button key={key} type="button" className="wua-btn wua-btn-outline" onClick={() => loadPreset(key)}>
                  Load: {preset.label}
                </button>
              ))}
              <button type="button" className="wua-btn" onClick={addNotice}>
                Add notice
              </button>
            </div>
          </div>

          {notices.map((notice, idx) => (
            <article className="wua-notice-editor" key={notice._key || idx}>
              <div className="wua-notice-editor-head">
                <strong>Notice #{idx + 1}</strong>
                <button
                  type="button"
                  className="wua-btn wua-btn-outline"
                  onClick={() => removeNotice(idx)}
                  aria-label={`Remove notice ${idx + 1}`}
                >
                  Remove
                </button>
              </div>
              <div className="wua-grid">
                <label>
                  Notice ID
                  <input
                    value={notice.id}
                    onChange={(e) => updateNotice(idx, 'id', e.target.value)}
                  />
                </label>
                <label>
                  Canal / Minor / Outlet
                  <input
                    value={notice.canalId}
                    onChange={(e) => updateNotice(idx, 'canalId', e.target.value)}
                    placeholder="e.g. Minor-4 / Outlet-12"
                  />
                </label>
                <label>
                  Outlet scope
                  <input
                    value={notice.outletScope}
                    onChange={(e) => updateNotice(idx, 'outletScope', e.target.value)}
                  />
                </label>
                <label>
                  Issuing authority level
                  <select
                    value={notice.authorityLevel}
                    onChange={(e) => updateNotice(idx, 'authorityLevel', e.target.value)}
                  >
                    {NOTICE_AUTHORITY_LABELS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Issuer name / office
                  <input
                    value={notice.issuerName}
                    onChange={(e) => updateNotice(idx, 'issuerName', e.target.value)}
                  />
                </label>
                <label>
                  Canal status
                  <select
                    value={notice.status}
                    onChange={(e) => updateNotice(idx, 'status', e.target.value)}
                  >
                    <option value="open">Open / water release</option>
                    <option value="closed">Closed / suspension</option>
                  </select>
                </label>
                <label>
                  Start date
                  <input
                    type="date"
                    value={notice.startDate}
                    onChange={(e) => updateNotice(idx, 'startDate', e.target.value)}
                  />
                </label>
                <label>
                  End date
                  <input
                    type="date"
                    value={notice.endDate}
                    onChange={(e) => updateNotice(idx, 'endDate', e.target.value)}
                  />
                </label>
                <label>
                  Discharge / flow
                  <input
                    value={notice.discharge}
                    onChange={(e) => updateNotice(idx, 'discharge', e.target.value)}
                    placeholder="e.g. 2.5 cusec"
                  />
                </label>
                <label>
                  Issue date
                  <input
                    type="date"
                    value={notice.issuedDate}
                    onChange={(e) => updateNotice(idx, 'issuedDate', e.target.value)}
                  />
                </label>
                <label>
                  Formally cancels Notice ID (optional)
                  <input
                    value={notice.cancelsNoticeId}
                    onChange={(e) => updateNotice(idx, 'cancelsNoticeId', e.target.value)}
                    placeholder="e.g. N-101"
                  />
                </label>
              </div>
              <label className="wua-check">
                <input
                  type="checkbox"
                  checked={Boolean(notice.signed)}
                  onChange={(e) => updateNotice(idx, 'signed', e.target.checked)}
                />
                <span>Notice displays an official signature, seal, or circular reference number</span>
              </label>
            </article>
          ))}

          <div
            className={`wua-status-banner ${
              noticeReport.hasHighConflict ? 'high' : noticeReport.hasConflict || noticeReport.warnings.length ? 'medium' : 'ok'
            }`}
            aria-live="polite"
          >
            <strong>{noticeReport.summary}</strong>
            <p>{noticeReport.controllingNoticeHint}</p>
            {noticeReport.conflicts.length > 0 && (
              <ul className="wua-list">
                {noticeReport.conflicts.map((conflict) => (
                  <li key={conflict.id}>
                    <span className={`wua-badge ${conflict.severity}`}>{conflict.severity}</span>{' '}
                    {conflict.message}
                  </li>
                ))}
              </ul>
            )}
            {noticeReport.warnings.length > 0 && (
              <ul className="wua-list">
                {noticeReport.warnings.map((warning) => (
                  <li key={warning.id}>
                    <span className={`wua-badge ${warning.severity}`}>{warning.severity}</span>{' '}
                    {warning.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {tab === 'coverage' && (
        <section className="wua-panel">
          <div>
            <span className="wua-kicker">04 / Association coverage gap check</span>
            <h3>Check whether a WUA gap leaves your outlet without local representation</h3>
            <p>
              Toggle any gap observed in your command area to see the severity and the direct Irrigation Department escalation route.
            </p>
          </div>

          <div className="wua-checks">
            {[
              ['wuaExists', 'A registered Water User Association exists for this canal/minor'],
              ['committeeActive', 'The managing committee is active and holding meetings'],
              ['electionCurrent', 'Managing committee elections are current (term not lapsed)'],
              ['outletIncluded', 'Your outlet/chak appears on the notified WUA boundary map'],
              ['tailEndMapped', 'Tail-end outlets are mapped and represented in scheduling'],
              ['jurisdictionClear', 'WUA vs departmental / neighbouring WUA boundary is clear'],
              ['memberRollPublished', 'Current member/voter roll is published and inspectable'],
              ['tenantRecognised', 'Tenants, sharecroppers, or lessees can access notices/representation'],
            ].map(([key, label]) => (
              <label className="wua-check" key={key}>
                <input
                  type="checkbox"
                  checked={coverage[key]}
                  onChange={(e) => setCoverage((prev) => ({ ...prev, [key]: e.target.checked }))}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div
            className={`wua-status-banner ${
              coverageResult.hasHighSeverityGap ? 'high' : coverageResult.hasGap ? 'medium' : 'ok'
            }`}
            aria-live="polite"
          >
            <strong>{coverageResult.status}</strong>
            <p>
              Recommended escalation target: <strong>{coverageResult.recommendedAuthority}</strong>
            </p>
            {coverageResult.gaps.length > 0 && (
              <ul className="wua-list">
                {coverageResult.gaps.map((gap) => (
                  <li key={gap.id}>
                    <span className={`wua-badge ${gap.severity}`}>{gap.severity}</span>{' '}
                    <strong>{gap.title}:</strong> {gap.impact} <em>Next step:</em> {gap.fallbackAction}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h4>Common WUA & canal scenarios</h4>
            <div className="wua-card-grid">
              {(guide.scenarios || []).map((scenario) => (
                <article key={scenario.title} className="wua-card">
                  <strong>{scenario.title}</strong>
                  <p>{scenario.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === 'sources' && (
        <section className="wua-panel">
          <div>
            <span className="wua-kicker">05 / State-specific sources & document checklist</span>
            <h3>State PIM / WUA statutes and official department starting points</h3>
            <p>
              Verify current circulars, amendments, and committee election notifications directly on the state Water Resources / Irrigation Department portal.
            </p>
          </div>

          <div className="wua-grid">
            <label>
              Search Act, local WUA name, or department
              <input
                value={sourceQuery}
                onChange={(e) => setSourceQuery(e.target.value)}
                placeholder="Search Pani Panchayat, warabandi, WUCS, Maharashtra…"
              />
            </label>
            <label>
              Filter by state / UT
              <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
                <option value="All">All listed states & central</option>
                {STATE_WUA_SOURCES.map((item) => (
                  <option key={item.id} value={item.state}>
                    {item.state}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p aria-live="polite">
            Showing {filteredSources.length} of {STATE_WUA_SOURCES.length} statutory & portal references.
          </p>

          <div className="wua-card-grid">
            {filteredSources.map((source) => (
              <article key={source.id} className="wua-card">
                <span className={`wua-badge ${source.verifiedInRepo ? 'ok' : 'medium'}`}>
                  {source.verifiedInRepo ? 'Direct dept portal' : 'India.gov discovery link'}
                </span>
                <strong>{source.state}</strong>
                <p>{source.actTitle}</p>
                <p>
                  <em>Local body name:</em> {source.localWuaName}
                </p>
                <p>
                  <em>Department:</em> {source.department}
                </p>
                <p>{source.disputeAndNoticeNotes}</p>
                <p>
                  <a href={source.portalUrl} target="_blank" rel="noreferrer">
                    {source.portalLabel} ↗
                  </a>
                  {source.secondaryUrl && (
                    <>
                      {' · '}
                      <a href={source.secondaryUrl} target="_blank" rel="noreferrer">
                        {source.secondaryLabel} ↗
                      </a>
                    </>
                  )}
                </p>
              </article>
            ))}
          </div>

          <div>
            <h4>Check a state circular or notice URL before citing it</h4>
            <label className="wua-field">
              Official source URL
              <input
                type="url"
                value={customSourceUrl}
                onChange={(e) => setCustomSourceUrl(e.target.value)}
                placeholder="https://wr.maharashtra.gov.in/..."
              />
            </label>
            <p aria-live="polite">{urlCheck.message}</p>
          </div>

          <div>
            <h4>Document readiness checklist ({checklistStats.completed}/{checklistStats.total})</h4>
            <div className="wua-checks">
              {checklist.map((item) => (
                <label className="wua-check" key={item.id}>
                  <input
                    type="checkbox"
                    checked={doneIds.includes(item.id)}
                    onChange={() => toggleChecklist(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>
                      [{item.category}] {item.detail}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === 'disputes' && (
        <section className="wua-panel">
          <div>
            <span className="wua-kicker">06 / Dispute resolution channels & draft</span>
            <h3>Escalation ladder and written representation builder</h3>
          </div>

          <ol className="wua-chain">
            {DISPUTE_CHANNELS.map((item) => (
              <li key={item.step}>
                <span className="wua-step-num">{item.step}</span>
                <div>
                  <strong>{item.channel}</strong>
                  <p>
                    <em>Best for:</em> {item.bestFor}
                  </p>
                  <small>{item.note}</small>
                </div>
              </li>
            ))}
          </ol>

          <div className="wua-grid">
            <label>
              State / UT
              <input
                value={draft.state}
                onChange={(e) => setDraft((prev) => ({ ...prev, state: e.target.value }))}
              />
            </label>
            <label>
              District
              <input
                value={draft.district}
                onChange={(e) => setDraft((prev) => ({ ...prev, district: e.target.value }))}
              />
            </label>
            <label>
              Canal / distributary / outlet
              <input
                value={draft.canalAndOutlet}
                onChange={(e) => setDraft((prev) => ({ ...prev, canalAndOutlet: e.target.value }))}
                placeholder="e.g. Minor-4 / Outlet-12"
              />
            </label>
            <label>
              WUA name (or &quot;None / inactive&quot;)
              <input
                value={draft.wuaName}
                onChange={(e) => setDraft((prev) => ({ ...prev, wuaName: e.target.value }))}
              />
            </label>
            <label>
              Issue summary
              <input
                value={draft.issueType}
                onChange={(e) => setDraft((prev) => ({ ...prev, issueType: e.target.value }))}
              />
            </label>
            <label>
              Addressed to (office)
              <input
                value={draft.authorityTarget}
                onChange={(e) => setDraft((prev) => ({ ...prev, authorityTarget: e.target.value }))}
                placeholder={authorityResult.primary.label}
              />
            </label>
            <label>
              Notice dates / conflict summary
              <textarea
                value={draft.noticeSummary}
                onChange={(e) => setDraft((prev) => ({ ...prev, noticeSummary: e.target.value }))}
              />
            </label>
            <label>
              Fee / receipt summary (if applicable)
              <textarea
                value={draft.feeSummary}
                onChange={(e) => setDraft((prev) => ({ ...prev, feeSummary: e.target.value }))}
              />
            </label>
            <label>
              Requested action
              <input
                value={draft.requestedAction}
                onChange={(e) => setDraft((prev) => ({ ...prev, requestedAction: e.target.value }))}
              />
            </label>
            <label>
              Prior acknowledgement reference
              <input
                value={draft.referenceId}
                onChange={(e) => setDraft((prev) => ({ ...prev, referenceId: e.target.value }))}
              />
            </label>
          </div>

          <pre className="wua-pre">{draftText}</pre>

          <div className="wua-actions">
            <button type="button" className="wua-btn" onClick={copyDraft}>
              Copy draft
            </button>
            <button type="button" className="wua-btn wua-btn-outline" onClick={saveLocalLog}>
              Save local log
            </button>
            <button type="button" className="wua-btn wua-btn-outline" onClick={exportWorkspace}>
              Export JSON
            </button>
          </div>

          {savedLogs.length > 0 && (
            <div>
              <h4>Local session log</h4>
              <ul className="wua-list">
                {savedLogs.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.canalAndOutlet}</strong> — {entry.issueType} → {entry.target} ({entry.status})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <footer className="wua-footer">
        <p role="status" aria-live="polite">
          {message || 'Entries remain in this browser session only and are not sent to any authority.'}
        </p>
        <button type="button" className="wua-btn wua-btn-outline" onClick={clearWorkspace}>
          Clear workspace
        </button>
      </footer>
    </main>
  );
}
