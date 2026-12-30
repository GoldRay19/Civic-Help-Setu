import { useMemo, useRef, useState } from 'react';
import {
  BOUNDARY_GUARDRAIL,
  CATALOG_REFERENCE_DATE,
  CONCERN_TYPES,
  CONFIDENTIAL_REPORTING_RULES,
  CONFIDENTIALITY_CHOICES,
  OFFICIAL_SOURCES,
  PRIVACY_SAFE_SAMPLE_NOTES,
  RULE_VERSION,
  SAFE_EVIDENCE_MATRIX,
  SPHERES,
  STATES,
  STATUS_MILESTONES,
  URGENT_HELP_STRIP,
} from './catalog.js';
import {
  exportNotesToCsv,
  filterInspectionNotices,
  filterStatutoryRecords,
  getAuthorityRouting,
  getMilestoneById,
  resolveSource,
  summarizeSourceHealth,
  validateLocalReferenceNote,
} from './engine.js';
import { clearLocalNotes, loadLocalNotes, saveLocalNotes } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'router', label: 'Authority Router' },
  { id: 'notices', label: 'Inspection Notices' },
  { id: 'records', label: 'Safety Records' },
  { id: 'confidential', label: 'Confidential Reporting' },
  { id: 'tracker', label: 'Milestones & Tracker' },
];

const EMPTY_FORM = {
  referenceId: '',
  stateId: 'maharashtra',
  districtName: '',
  department: 'State DISH (Safety Inspection)',
  concernLabel: '',
  statusId: 'prepared_local',
  confidentialityChoice: 'source_non_disclosure_requested',
  recordedDate: CATALOG_REFERENCE_DATE,
  lastCheckedDate: '',
  note: '',
};

function SourceCard({ source }) {
  const status = source?.freshness?.status || 'unavailable';
  const badgeClass = `dfsg-badge dfsg-badge--${status}`;
  return (
    <article className="dfsg-source-card">
      <div className="dfsg-note-meta">
        <span className={badgeClass}>{source.freshness.label}</span>
        <span className="dfsg-badge dfsg-badge--info">{source.level}</span>
      </div>
      <h3>{source.title}</h3>
      <p>
        <strong>Authority:</strong> {source.authority}
        <br />
        <strong>Jurisdiction:</strong> {source.jurisdiction}
        <br />
        <strong>Last verified:</strong>{' '}
        {source.lastVerifiedDate || 'Not recorded — check live page'}
      </p>
      <p>{source.roleSummary}</p>
      {source.freshness.warning && (
        <p className="dfsg-field-error" role="note">
          {source.freshness.warning}
        </p>
      )}
      {source.safeUrl && source.url ? (
        <a
          className="dfsg-source-link"
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official source ({new URL(source.url).hostname})
        </a>
      ) : (
        <span className="dfsg-field-error">
          Official link unavailable or suppressed for safety.
        </span>
      )}
    </article>
  );
}

export default function DistrictFactorySafetyGuide({
  sourceMap = OFFICIAL_SOURCES,
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState('router');
  const [role, setRole] = useState('worker');

  // Authority router state
  const [stateId, setStateId] = useState('maharashtra');
  const [districtName, setDistrictName] = useState('');
  const [sphereId, setSphereId] = useState('state_private');
  const [concernId, setConcernId] = useState('factory_safety_hazard');

  // Notices & records filter state
  const [noticeCategory, setNoticeCategory] = useState('all');
  const [noticeQuery, setNoticeQuery] = useState('');
  const [recordCategory, setRecordCategory] = useState('all');
  const [recordQuery, setRecordQuery] = useState('');

  // Local-only reference tracker state
  const [initialStorage] = useState(() => loadLocalNotes());
  const [notes, setNotes] = useState(initialStorage.notes);
  const [storageWarning, setStorageWarning] = useState(initialStorage.error);
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, recordedDate: referenceDate }));
  const [formErrors, setFormErrors] = useState({});
  const [liveMessage, setLiveMessage] = useState('');

  const tabRefs = useRef([]);

  const selectedState = useMemo(
    () => STATES.find((s) => s.id === stateId) || STATES[STATES.length - 1],
    [stateId],
  );

  const sourceHealth = useMemo(
    () => summarizeSourceHealth(sourceMap, referenceDate),
    [sourceMap, referenceDate],
  );

  const routing = useMemo(
    () =>
      getAuthorityRouting({
        stateId,
        districtName,
        sphereId,
        concernId,
        role,
        sourceMap,
        referenceDate,
      }),
    [stateId, districtName, sphereId, concernId, role, sourceMap, referenceDate],
  );

  const filteredNotices = useMemo(
    () =>
      filterInspectionNotices({
        category: noticeCategory,
        query: noticeQuery,
        sourceMap,
        referenceDate,
      }),
    [noticeCategory, noticeQuery, sourceMap, referenceDate],
  );

  const filteredRecords = useMemo(
    () =>
      filterStatutoryRecords({
        category: recordCategory,
        query: recordQuery,
        sourceMap,
        referenceDate,
      }),
    [recordCategory, recordQuery, sourceMap, referenceDate],
  );

  const confidentialRulesWithSources = useMemo(
    () =>
      CONFIDENTIAL_REPORTING_RULES.map((rule) => ({
        ...rule,
        source: resolveSource(rule.sourceId, sourceMap, referenceDate),
      })),
    [sourceMap, referenceDate],
  );

  const allSourcesList = useMemo(
    () =>
      Object.keys(sourceMap || {}).map((id) => resolveSource(id, sourceMap, referenceDate)),
    [sourceMap, referenceDate],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const target = TABS[nextIndex];
      setActiveTab(target.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleStateChange(nextStateId) {
    setStateId(nextStateId);
    setDistrictName('');
  }

  function handleFormChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function persistNotes(nextNotes, feedback) {
    setNotes(nextNotes);
    const result = saveLocalNotes(nextNotes);
    setStorageWarning(result.error);
    setLiveMessage(feedback);
  }

  function handleSaveNote(event) {
    event.preventDefault();
    const check = validateLocalReferenceNote(form, referenceDate);
    if (!check.valid) {
      setFormErrors(check.errors);
      setLiveMessage('Please fix the highlighted validation errors before saving locally.');
      return;
    }
    const entry = {
      id: `local-${Date.now()}`,
      isSample: false,
      ...check.sanitized,
    };
    const nextNotes = [entry, ...notes];
    setFormErrors({});
    setForm({ ...EMPTY_FORM, recordedDate: referenceDate });
    persistNotes(
      nextNotes,
      `Saved local reference ${entry.referenceId}. Nothing was submitted to any government portal.`,
    );
  }

  function handleLoadSamples() {
    const existingIds = new Set(notes.map((n) => n.id));
    const additions = PRIVACY_SAFE_SAMPLE_NOTES.filter((s) => !existingIds.has(s.id));
    if (additions.length === 0) {
      setLiveMessage('Privacy-safe sample entries are already loaded.');
      return;
    }
    persistNotes(
      [...additions, ...notes],
      `Loaded ${additions.length} privacy-safe sample reference(s).`,
    );
  }

  function handleDeleteNote(id) {
    const nextNotes = notes.filter((n) => n.id !== id);
    persistNotes(nextNotes, 'Removed reference note from this device.');
  }

  function handleClearAllNotes() {
    const result = clearLocalNotes();
    setNotes([]);
    setStorageWarning(result.error);
    setLiveMessage('Cleared all local reference notes.');
  }

  function handleExportCsv() {
    if (notes.length === 0) return;
    const csv = exportNotesToCsv(notes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'factory-safety-references-redacted.csv';
    link.click();
    URL.revokeObjectURL(url);
    setLiveMessage('Downloaded privacy-redacted CSV copy.');
  }

  const hasSourceAttention =
    sourceHealth.stale > 0 || sourceHealth.unverifiedDate > 0 || sourceHealth.unavailable > 0;

  return (
    <div className="dfsg-root">
      <a className="dfsg-skip-link" href="#dfsg-main">
        Skip to main content
      </a>

      <div className="dfsg-container" id="dfsg-main">
        <header className="dfsg-header">
          <p className="dfsg-eyebrow">Civic Help Setu • Workplace Safety Reference</p>
          <h1>District Factory Safety Inspection Notice and Worker Complaint Escalation Guide</h1>
          <p className="dfsg-subtitle">
            Plain-language reference for workers and establishments to understand inspection
            notices, statutory safety records, confidential reporting limits, official authority
            routing, and status milestones — without exposing complainant identities.
          </p>
          <div className="dfsg-meta-row">
            <span>Rule pack: <strong>{RULE_VERSION}</strong></span>
            <span>Reference date: <strong>{referenceDate}</strong></span>
            <span>Official sources tracked: <strong>{sourceHealth.total}</strong></span>
          </div>
        </header>

        <section className="dfsg-callout dfsg-callout--warning" aria-label="Scope and limitations">
          <strong>Important boundary:</strong> {BOUNDARY_GUARDRAIL}
        </section>

        <section className="dfsg-callout dfsg-callout--danger" aria-label={URGENT_HELP_STRIP.title}>
          <strong>{URGENT_HELP_STRIP.title}</strong>
          <div className="dfsg-urgent-grid">
            {URGENT_HELP_STRIP.items.map((item) => (
              <div className="dfsg-urgent-item" key={item.code}>
                <a href={item.tel}>{item.code}</a> — <strong>{item.label}</strong>
                <div>{item.detail}</div>
              </div>
            ))}
          </div>
          <p className="dfsg-field-help">{URGENT_HELP_STRIP.feeNote}</p>
        </section>

        <div className="dfsg-summary-strip" aria-label="Source verification summary">
          <div className="dfsg-stat-card">
            <span className="dfsg-stat-value">{sourceHealth.fresh}</span>
            <span className="dfsg-stat-label">Verified within 90 days</span>
          </div>
          <div className="dfsg-stat-card">
            <span className="dfsg-stat-value">{sourceHealth.aging}</span>
            <span className="dfsg-stat-label">Aging (90–179 days)</span>
          </div>
          <div className="dfsg-stat-card">
            <span className="dfsg-stat-value">{sourceHealth.stale}</span>
            <span className="dfsg-stat-label">Stale (180+ days — re-verify)</span>
          </div>
          <div className="dfsg-stat-card">
            <span className="dfsg-stat-value">
              {sourceHealth.unverifiedDate + sourceHealth.unavailable}
            </span>
            <span className="dfsg-stat-label">Date unrecorded / unavailable</span>
          </div>
        </div>

        {hasSourceAttention && (
          <div className="dfsg-callout dfsg-callout--info" role="note">
            <strong>Source freshness notice:</strong> Some linked portals are aging, stale, missing
            a live check date, or unavailable. Each card clearly marks its verification status and
            date — always confirm active links, forms, and office contacts directly on the official
            government domain.
          </div>
        )}

        <div className="dfsg-role-toggle" role="group" aria-label="View guidance for">
          <span className="dfsg-role-label">Tailor explanations for:</span>
          <button
            type="button"
            className="dfsg-pill-btn"
            aria-pressed={role === 'worker'}
            onClick={() => setRole('worker')}
          >
            Worker / Complainant
          </button>
          <button
            type="button"
            className="dfsg-pill-btn"
            aria-pressed={role === 'establishment'}
            onClick={() => setRole('establishment')}
          >
            Establishment / Occupier
          </button>
        </div>

        <div className="dfsg-tablist" role="tablist" aria-label="Guide sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`dfsg-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`dfsg-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="dfsg-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="dfsg-sr-only" aria-live="polite">
          {liveMessage}
        </p>

        {/* TAB 1: AUTHORITY ROUTER */}
        {activeTab === 'router' && (
          <section
            id="dfsg-panel-router"
            role="tabpanel"
            aria-labelledby="dfsg-tab-router"
            className="dfsg-panel"
          >
            <h2>Route by State, District, Sphere, and Department</h2>
            <p className="dfsg-subtitle">
              Choose your location and concern to see the likely authority, required preparation
              steps, documents, confidentiality rules, and dated official sources.
            </p>

            <div className="dfsg-form-grid">
              <div className="dfsg-field">
                <label htmlFor="dfsg-state">State / Union Territory</label>
                <select
                  id="dfsg-state"
                  value={stateId}
                  onChange={(e) => handleStateChange(e.target.value)}
                >
                  {STATES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dfsg-field">
                <label htmlFor="dfsg-district">District / Industrial Belt (optional)</label>
                <input
                  id="dfsg-district"
                  type="text"
                  list="dfsg-district-options"
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  placeholder={
                    selectedState.isFallback
                      ? 'Confirm exact State/UT first'
                      : 'e.g., Pune, Surat, Coimbatore'
                  }
                />
                <datalist id="dfsg-district-options">
                  {selectedState.districts.map((dist) => (
                    <option key={dist} value={dist} />
                  ))}
                </datalist>
                <span className="dfsg-field-help">
                  Used locally for display only — never sent anywhere.
                </span>
              </div>

              <div className="dfsg-field">
                <label htmlFor="dfsg-sphere">Establishment Sphere</label>
                <select
                  id="dfsg-sphere"
                  value={sphereId}
                  onChange={(e) => setSphereId(e.target.value)}
                >
                  {SPHERES.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dfsg-field dfsg-field--full">
                <label htmlFor="dfsg-concern">Concern or Notice Category</label>
                <select
                  id="dfsg-concern"
                  value={concernId}
                  onChange={(e) => setConcernId(e.target.value)}
                >
                  {CONCERN_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {routing.warnings.map((warn, idx) => (
              <div className="dfsg-callout dfsg-callout--warning" role="alert" key={idx}>
                {warn}
              </div>
            ))}

            <article className="dfsg-card dfsg-card--result">
              <div className="dfsg-note-meta">
                <span className="dfsg-badge dfsg-badge--info">
                  {role === 'worker' ? 'Worker view' : 'Establishment view'}
                </span>
                <span className="dfsg-badge dfsg-badge--success">{routing.districtDisplay}</span>
              </div>
              <h3>{routing.primaryAuthority}</h3>
              <p>
                <strong>Department scope:</strong> {routing.concern.departmentType}
              </p>
              <p>
                <strong>State variation:</strong> {routing.variationNote}
              </p>
              <p>
                <strong>District routing note:</strong> {routing.districtNote}
              </p>
              <p>
                <strong>Confidentiality & anonymity rule:</strong>{' '}
                {routing.confidentialitySummary}
              </p>
              <p className="dfsg-field-help">
                No official submission or eligibility check is performed by this tool. Always verify
                jurisdiction directly with the receiving authority.
              </p>
            </article>

            <div className="dfsg-grid">
              <article className="dfsg-card">
                <h3>Recommended Steps</h3>
                <ol className="dfsg-list">
                  {routing.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </article>
              <article className="dfsg-card">
                <h3>Documents & Facts to Prepare</h3>
                <ul className="dfsg-list">
                  {routing.documents.map((doc, i) => (
                    <li key={i}>{doc}</li>
                  ))}
                </ul>
              </article>
            </div>

            <h3>Official Sources for This Route</h3>
            <div className="dfsg-source-list">
              {routing.sources.map((src) => (
                <SourceCard key={src.id} source={src} />
              ))}
            </div>
          </section>
        )}

        {/* TAB 2: INSPECTION NOTICES */}
        {activeTab === 'notices' && (
          <section
            id="dfsg-panel-notices"
            role="tabpanel"
            aria-labelledby="dfsg-tab-notices"
            className="dfsg-panel"
          >
            <h2>Plain-Language Factory Inspection Notice Guide</h2>
            <p className="dfsg-subtitle">
              Understand common notice types, statutory provisions, and what{' '}
              {role === 'worker' ? 'workers should watch for' : 'establishments must prepare'}.
              Always read the exact statutory deadline printed on the official notice.
            </p>

            <div className="dfsg-form-grid">
              <div className="dfsg-field">
                <label htmlFor="dfsg-notice-category">Notice Category</label>
                <select
                  id="dfsg-notice-category"
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value)}
                >
                  <option value="all">All notice types</option>
                  <option value="routine">Routine / Risk-based</option>
                  <option value="corrective">Corrective / Equipment</option>
                  <option value="urgent">Prohibition / Stop-work</option>
                  <option value="investigation">Accident / Hazardous process</option>
                </select>
              </div>
              <div className="dfsg-field">
                <label htmlFor="dfsg-notice-search">Search Notices</label>
                <input
                  id="dfsg-notice-search"
                  type="search"
                  value={noticeQuery}
                  onChange={(e) => setNoticeQuery(e.target.value)}
                  placeholder="e.g., boiler, prohibition, MSDS, Sec. 35"
                />
              </div>
            </div>

            {filteredNotices.length === 0 ? (
              <div className="dfsg-empty" role="status">
                <p>No inspection notices matched your filter.</p>
                <button
                  type="button"
                  className="dfsg-btn dfsg-btn--primary"
                  onClick={() => {
                    setNoticeCategory('all');
                    setNoticeQuery('');
                  }}
                >
                  Reset notice filters
                </button>
              </div>
            ) : (
              <div className="dfsg-grid">
                {filteredNotices.map((item) => (
                  <article
                    key={item.id}
                    className={`dfsg-card dfsg-card--${item.severity === 'danger' ? 'danger' : item.severity === 'warning' ? 'warning' : 'result'}`}
                  >
                    <div className="dfsg-note-meta">
                      <span className={`dfsg-badge dfsg-badge--${item.severity}`}>
                        {item.shortCode}
                      </span>
                      <span className="dfsg-field-help">{item.statutoryBasis}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>
                      <strong>
                        {role === 'worker' ? 'For workers:' : 'For establishments:'}
                      </strong>{' '}
                      {role === 'worker' ? item.workerExplanation : item.establishmentExplanation}
                    </p>
                    <p>
                      <strong>Key records reviewed:</strong>
                    </p>
                    <ul className="dfsg-list">
                      {item.recordsReviewed.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                    <p className="dfsg-field-help">
                      <strong>Next step:</strong> {item.nextStepTip}
                    </p>
                    <p className="dfsg-field-help">
                      Source: {item.source.title} • {item.source.freshness.label}
                    </p>
                    {item.source.safeUrl && item.source.url && (
                      <a
                        className="dfsg-source-link"
                        href={item.source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Verify on official source
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: STATUTORY SAFETY RECORDS */}
        {activeTab === 'records' && (
          <section
            id="dfsg-panel-records"
            role="tabpanel"
            aria-labelledby="dfsg-tab-records"
            className="dfsg-panel"
          >
            <h2>Statutory Safety Records & Registers Reference</h2>
            <p className="dfsg-subtitle">
              Key safety records required under Factories Act, 1948 and OSHWC Code, 2020 rules
              (state rule formats and transition timelines vary).
            </p>

            <div className="dfsg-form-grid">
              <div className="dfsg-field">
                <label htmlFor="dfsg-record-category">Record Category</label>
                <select
                  id="dfsg-record-category"
                  value={recordCategory}
                  onChange={(e) => setRecordCategory(e.target.value)}
                >
                  <option value="all">All records</option>
                  <option value="licensing">Licensing & layout</option>
                  <option value="governance">Safety Committee</option>
                  <option value="equipment">Lifting gear & pressure vessels</option>
                  <option value="health">Medical & health</option>
                  <option value="incidents">Accidents & near-misses</option>
                  <option value="chemical">MSDS & emergency plans</option>
                </select>
              </div>
              <div className="dfsg-field">
                <label htmlFor="dfsg-record-search">Search Safety Records</label>
                <input
                  id="dfsg-record-search"
                  type="search"
                  value={recordQuery}
                  onChange={(e) => setRecordQuery(e.target.value)}
                  placeholder="e.g., medical, hoist, committee, licence"
                />
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="dfsg-empty" role="status">
                <p>No statutory safety records matched your filter.</p>
                <button
                  type="button"
                  className="dfsg-btn dfsg-btn--primary"
                  onClick={() => {
                    setRecordCategory('all');
                    setRecordQuery('');
                  }}
                >
                  Reset record filters
                </button>
              </div>
            ) : (
              <div className="dfsg-grid">
                {filteredRecords.map((rec) => (
                  <article key={rec.id} className="dfsg-card">
                    <span className="dfsg-badge dfsg-badge--info">{rec.statutoryBasis}</span>
                    <h3>{rec.title}</h3>
                    <p>
                      <strong>Maintained by:</strong> {rec.keptBy}
                    </p>
                    <p>
                      <strong>Access & privacy:</strong> {rec.workerAccess}
                    </p>
                    <p>
                      <strong>What to verify:</strong> {rec.whatToCheck}
                    </p>
                    <p className="dfsg-field-help">
                      Source: {rec.source.title} • {rec.source.freshness.label}
                    </p>
                    {rec.source.safeUrl && rec.source.url && (
                      <a
                        className="dfsg-source-link"
                        href={rec.source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open official source
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: CONFIDENTIAL REPORTING */}
        {activeTab === 'confidential' && (
          <section
            id="dfsg-panel-confidential"
            role="tabpanel"
            aria-labelledby="dfsg-tab-confidential"
            className="dfsg-panel"
          >
            <h2>Confidential Reporting Rules & Complainant Safety</h2>
            <p className="dfsg-subtitle">
              Understand what Indian law actually protects — and where anonymity cannot be
              guaranteed. Never draft or submit complaints on employer-owned devices or Wi-Fi.
            </p>

            <div className="dfsg-grid">
              {confidentialRulesWithSources.map((rule) => (
                <article key={rule.id} className={`dfsg-card dfsg-card--${rule.tone}`}>
                  <span className={`dfsg-badge dfsg-badge--${rule.tone}`}>{rule.badge}</span>
                  <h3>{rule.title}</h3>
                  <p>{rule.plainExplanation}</p>
                  <p>
                    <strong>Limit to remember:</strong> {rule.importantLimit}
                  </p>
                  <p className="dfsg-field-help">
                    Source: {rule.source.title} • {rule.source.freshness.label}
                  </p>
                  {rule.source.safeUrl && rule.source.url && (
                    <a
                      className="dfsg-source-link"
                      href={rule.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Check official source
                    </a>
                  )}
                </article>
              ))}
            </div>

            <div className="dfsg-card" style={{ marginTop: '1rem' }}>
              <h3>Safe vs Do-NOT-Collect Evidence Matrix</h3>
              <div className="dfsg-table-wrap">
                <table className="dfsg-table">
                  <thead>
                    <tr>
                      <th scope="col">Safe to keep privately</th>
                      <th scope="col">Avoid collecting or sharing</th>
                      <th scope="col">Why it matters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SAFE_EVIDENCE_MATRIX.map((row, idx) => (
                      <tr key={idx}>
                        <td>{row.safe}</td>
                        <td>{row.avoid}</td>
                        <td>{row.why}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: MILESTONES & LOCAL TRACKER */}
        {activeTab === 'tracker' && (
          <section
            id="dfsg-panel-tracker"
            role="tabpanel"
            aria-labelledby="dfsg-tab-tracker"
            className="dfsg-panel"
          >
            <h2>Status Milestones & Privacy-Safe Local Reference Tracker</h2>
            <p className="dfsg-subtitle">
              Track your own docket IDs in this browser only. Civic Help Setu does NOT transmit
              references, file complaints, or fetch live government status.
            </p>

            <ol className="dfsg-milestones" aria-label="Complaint and notice status milestones">
              {STATUS_MILESTONES.map((ms) => (
                <li key={ms.id} className="dfsg-milestone">
                  <div className="dfsg-milestone-step">Step {ms.step}</div>
                  <h3>{ms.label}</h3>
                  <p>{ms.summary}</p>
                  <p className="dfsg-field-help">
                    <strong>Controlled by:</strong> {ms.whoControls}
                  </p>
                  <p className="dfsg-field-help">
                    <strong>Next:</strong> {ms.nextAction}
                  </p>
                </li>
              ))}
            </ol>

            {storageWarning && (
              <div className="dfsg-callout dfsg-callout--warning" role="alert">
                {storageWarning}
              </div>
            )}

            <form className="dfsg-card" onSubmit={handleSaveNote} noValidate>
              <h3>Add a Local Reference Note (No Names, Phone, Aadhaar, or OTPs)</h3>
              <div className="dfsg-form-grid">
                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-id">Reference / Docket ID *</label>
                  <input
                    id="dfsg-ref-id"
                    type="text"
                    value={form.referenceId}
                    onChange={(e) => handleFormChange('referenceId', e.target.value)}
                    placeholder="e.g., LOCAL-DISH-2026-01"
                    aria-invalid={Boolean(formErrors.referenceId)}
                    aria-describedby={formErrors.referenceId ? 'dfsg-err-ref' : undefined}
                  />
                  {formErrors.referenceId && (
                    <span id="dfsg-err-ref" className="dfsg-field-error" role="alert">
                      {formErrors.referenceId}
                    </span>
                  )}
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-state">State / UT *</label>
                  <select
                    id="dfsg-ref-state"
                    value={form.stateId}
                    onChange={(e) => handleFormChange('stateId', e.target.value)}
                  >
                    {STATES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.stateId && (
                    <span className="dfsg-field-error" role="alert">
                      {formErrors.stateId}
                    </span>
                  )}
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-district">District (optional)</label>
                  <input
                    id="dfsg-ref-district"
                    type="text"
                    value={form.districtName}
                    onChange={(e) => handleFormChange('districtName', e.target.value)}
                    placeholder="e.g., Pune"
                    aria-invalid={Boolean(formErrors.districtName)}
                  />
                  {formErrors.districtName && (
                    <span className="dfsg-field-error" role="alert">
                      {formErrors.districtName}
                    </span>
                  )}
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-dept">Department / Office *</label>
                  <input
                    id="dfsg-ref-dept"
                    type="text"
                    value={form.department}
                    onChange={(e) => handleFormChange('department', e.target.value)}
                    aria-invalid={Boolean(formErrors.department)}
                  />
                  {formErrors.department && (
                    <span className="dfsg-field-error" role="alert">
                      {formErrors.department}
                    </span>
                  )}
                </div>

                <div className="dfsg-field dfsg-field--full">
                  <label htmlFor="dfsg-ref-concern">Non-Identifying Summary *</label>
                  <input
                    id="dfsg-ref-concern"
                    type="text"
                    value={form.concernLabel}
                    onChange={(e) => handleFormChange('concernLabel', e.target.value)}
                    placeholder="e.g., Blocked emergency exit on shop floor"
                    aria-invalid={Boolean(formErrors.concernLabel)}
                    aria-describedby={formErrors.concernLabel ? 'dfsg-err-concern' : undefined}
                  />
                  {formErrors.concernLabel && (
                    <span id="dfsg-err-concern" className="dfsg-field-error" role="alert">
                      {formErrors.concernLabel}
                    </span>
                  )}
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-status">Status Milestone *</label>
                  <select
                    id="dfsg-ref-status"
                    value={form.statusId}
                    onChange={(e) => handleFormChange('statusId', e.target.value)}
                  >
                    {STATUS_MILESTONES.map((ms) => (
                      <option key={ms.id} value={ms.id}>
                        {ms.step}. {ms.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-conf">Confidentiality Mode *</label>
                  <select
                    id="dfsg-ref-conf"
                    value={form.confidentialityChoice}
                    onChange={(e) => handleFormChange('confidentialityChoice', e.target.value)}
                  >
                    {CONFIDENTIALITY_CHOICES.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-date">Recorded Date (YYYY-MM-DD) *</label>
                  <input
                    id="dfsg-ref-date"
                    type="text"
                    value={form.recordedDate}
                    onChange={(e) => handleFormChange('recordedDate', e.target.value)}
                    placeholder="YYYY-MM-DD"
                    aria-invalid={Boolean(formErrors.recordedDate)}
                    aria-describedby={formErrors.recordedDate ? 'dfsg-err-date' : undefined}
                  />
                  {formErrors.recordedDate && (
                    <span id="dfsg-err-date" className="dfsg-field-error" role="alert">
                      {formErrors.recordedDate}
                    </span>
                  )}
                </div>

                <div className="dfsg-field">
                  <label htmlFor="dfsg-ref-checked">Last Checked Date (optional)</label>
                  <input
                    id="dfsg-ref-checked"
                    type="text"
                    value={form.lastCheckedDate}
                    onChange={(e) => handleFormChange('lastCheckedDate', e.target.value)}
                    placeholder="YYYY-MM-DD"
                    aria-invalid={Boolean(formErrors.lastCheckedDate)}
                    aria-describedby={formErrors.lastCheckedDate ? 'dfsg-err-checked' : undefined}
                  />
                  {formErrors.lastCheckedDate && (
                    <span id="dfsg-err-checked" className="dfsg-field-error" role="alert">
                      {formErrors.lastCheckedDate}
                    </span>
                  )}
                </div>

                <div className="dfsg-field dfsg-field--full">
                  <label htmlFor="dfsg-ref-note">Private Note (optional, redacted on export)</label>
                  <textarea
                    id="dfsg-ref-note"
                    value={form.note}
                    onChange={(e) => handleFormChange('note', e.target.value)}
                    placeholder="Factual dates and portal follow-up reminders only."
                    aria-invalid={Boolean(formErrors.note)}
                    aria-describedby={formErrors.note ? 'dfsg-err-note' : undefined}
                  />
                  {formErrors.note && (
                    <span id="dfsg-err-note" className="dfsg-field-error" role="alert">
                      {formErrors.note}
                    </span>
                  )}
                </div>
              </div>

              <div className="dfsg-actions">
                <button type="submit" className="dfsg-btn dfsg-btn--primary">
                  Save reference locally
                </button>
                <button type="button" className="dfsg-btn" onClick={handleLoadSamples}>
                  Load privacy-safe sample data
                </button>
                <button
                  type="button"
                  className="dfsg-btn"
                  onClick={handleExportCsv}
                  disabled={notes.length === 0}
                >
                  Export redacted CSV
                </button>
                <button
                  type="button"
                  className="dfsg-btn dfsg-btn--danger"
                  onClick={handleClearAllNotes}
                  disabled={notes.length === 0}
                >
                  Clear all local notes
                </button>
              </div>
            </form>

            {liveMessage && (
              <div className="dfsg-callout dfsg-callout--info" role="status">
                {liveMessage}
              </div>
            )}

            {notes.length === 0 ? (
              <div className="dfsg-empty">
                <p>No local reference notes saved yet.</p>
                <p className="dfsg-field-help">
                  Add a non-identifying docket ID above, or load the privacy-safe sample entries to
                  explore the workflow.
                </p>
              </div>
            ) : (
              <div className="dfsg-grid">
                {notes.map((item) => {
                  const ms = getMilestoneById(item.statusId);
                  const stName = STATES.find((s) => s.id === item.stateId)?.name || item.stateId;
                  return (
                    <article key={item.id} className="dfsg-card">
                      <div className="dfsg-note-meta">
                        <strong>{item.referenceId}</strong>
                        <span className="dfsg-badge dfsg-badge--info">
                          Step {ms.step}: {ms.label}
                        </span>
                        {item.isSample && (
                          <span className="dfsg-badge dfsg-badge--sample">
                            [Sample — Privacy-Safe]
                          </span>
                        )}
                      </div>
                      <p>
                        <strong>{item.concernLabel}</strong>
                      </p>
                      <p className="dfsg-field-help">
                        {stName}
                        {item.districtName ? ` • ${item.districtName}` : ''} • {item.department}
                        <br />
                        Recorded: {item.recordedDate}
                        {item.lastCheckedDate ? ` • Last checked: ${item.lastCheckedDate}` : ''}
                      </p>
                      {item.note && <p>{item.note}</p>}
                      <button
                        type="button"
                        className="dfsg-btn dfsg-btn--danger"
                        onClick={() => handleDeleteNote(item.id)}
                      >
                        Remove {item.referenceId}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <details className="dfsg-card" style={{ marginTop: '1.5rem' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700, minHeight: '44px' }}>
            All Official Government Sources & Verification Status ({allSourcesList.length})
          </summary>
          <div className="dfsg-source-list">
            {allSourcesList.map((src) => (
              <SourceCard key={src.id} source={src} />
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
