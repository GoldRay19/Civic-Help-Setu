import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BOUNDARY_RECORD_STATUSES,
  CATALOG_REFERENCE_DATE,
  MISSING_FIELD_LABEL,
  NON_ILLEGALITY_GUARDRAIL,
  OBJECTION_GROUNDS,
  PROVENANCE_TYPES,
  STATE_AUTHORITY_PROFILES,
  WETLAND_EMERGENCY_CALLOUT,
  WETLAND_RECORDS,
  WETLAND_RULES_CONCEPTS,
} from './catalog.js';
import {
  buildRepresentationBrief,
  evaluateBoundaryRecord,
  exportRecordsToCsv,
  filterAuthorities,
  filterWetlandRecords,
  resolveChecklistItems,
  resolveStateProfile,
  resolveWetlandRecord,
  validateRepresentationDraft,
} from './guideEngine.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'inventory_records', label: '1. Inventory, Notifications & Authorities' },
  { key: 'boundary_distinction', label: '2. Mapped Indication vs Notified Boundary' },
  { key: 'objection_checklist', label: '3. Structured Objection Checklist' },
  { key: 'representation_builder', label: '4. Representation Brief Builder' },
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
  if (status === 'fresh') return 'wbg-badge wbg-badge-fresh';
  if (status === 'aging') return 'wbg-badge wbg-badge-aging';
  return 'wbg-badge wbg-badge-stale';
}

export default function WetlandBoundaryGuide() {
  const [activeTab, setActiveTab] = useState('inventory_records');
  const [selectedStateId, setSelectedStateId] = useState(STATE_AUTHORITY_PROFILES[0].id);
  const [statusFilter, setStatusFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState(WETLAND_RECORDS[0].id);
  const [authorityRoleFilter, setAuthorityRoleFilter] = useState('all');
  const [authoritySearch, setAuthoritySearch] = useState('');
  const [announcement, setAnnouncement] = useState('');

  // Interactive Mapped Indication vs Legally Notified Boundary decoder state
  const [decoderStatus, setDecoderStatus] = useState('nwia_inventory_atlas');
  const [decoderScale, setDecoderScale] = useState('50000');
  const [decoderYear, setDecoderYear] = useState('2018');
  const [decoderRevenue, setDecoderRevenue] = useState('missing');
  const [decoderCoords, setDecoderCoords] = useState('partial');
  const [decoderSeasonalNote, setDecoderSeasonalNote] = useState('');
  const [decoderOverlapNote, setDecoderOverlapNote] = useState('');

  // Local-only checklist & representation draft state (persisted only after user edits)
  const initialStored = useMemo(() => loadGuideState('workspace').state || {}, []);
  const [checkedItemIds, setCheckedItemIds] = useState(() =>
    Array.isArray(initialStored.checkedItemIds) ? initialStored.checkedItemIds : [],
  );
  const [noticeReference, setNoticeReference] = useState(() =>
    typeof initialStored.noticeReference === 'string' ? initialStored.noticeReference : '',
  );
  const [wetlandAndLocation, setWetlandAndLocation] = useState(() =>
    typeof initialStored.wetlandAndLocation === 'string' ? initialStored.wetlandAndLocation : '',
  );
  const [selectedGrounds, setSelectedGrounds] = useState(() =>
    Array.isArray(initialStored.selectedGrounds) ? initialStored.selectedGrounds : [],
  );
  const [factualObservation, setFactualObservation] = useState(() =>
    typeof initialStored.factualObservation === 'string' ? initialStored.factualObservation : '',
  );
  const [authorityQuestions, setAuthorityQuestions] = useState(() =>
    typeof initialStored.authorityQuestions === 'string' ? initialStored.authorityQuestions : '',
  );
  const [hasUserMutated, setHasUserMutated] = useState(false);

  const [generatedBrief, setGeneratedBrief] = useState('');
  const [validationErrors, setValidationErrors] = useState([]);
  const [builderStatusMsg, setBuilderStatusMsg] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    saveGuideState('workspace', {
      checkedItemIds,
      noticeReference,
      wetlandAndLocation,
      selectedGrounds,
      factualObservation,
      authorityQuestions,
    });
  }, [
    hasUserMutated,
    checkedItemIds,
    noticeReference,
    wetlandAndLocation,
    selectedGrounds,
    factualObservation,
    authorityQuestions,
  ]);

  const resolvedStates = useMemo(
    () => STATE_AUTHORITY_PROFILES.map((s) => resolveStateProfile(s, CATALOG_REFERENCE_DATE)),
    [],
  );

  const activeStateProfile = useMemo(
    () => resolvedStates.find((s) => s.id === selectedStateId) || resolvedStates[0],
    [resolvedStates, selectedStateId],
  );

  const resolvedRecords = useMemo(
    () => WETLAND_RECORDS.map((rec) => resolveWetlandRecord(rec, CATALOG_REFERENCE_DATE)),
    [],
  );

  const filteredRecords = useMemo(
    () =>
      filterWetlandRecords(resolvedRecords, {
        recordStatus: statusFilter,
        freshness: freshnessFilter,
        provenanceType: provenanceFilter,
        query: searchQuery,
      }),
    [resolvedRecords, statusFilter, freshnessFilter, provenanceFilter, searchQuery],
  );

  const activeRecord = useMemo(
    () =>
      filteredRecords.find((r) => r.id === selectedRecordId) ||
      filteredRecords[0] ||
      resolvedRecords[0],
    [filteredRecords, resolvedRecords, selectedRecordId],
  );

  const decoderEvaluation = useMemo(
    () =>
      evaluateBoundaryRecord({
        recordStatus: decoderStatus,
        scaleDenominator: decoderScale,
        imageryOrSurveyYear: decoderYear,
        hasRevenueSchedule: decoderRevenue,
        hasGeoCoordinates: decoderCoords,
        seasonalCoverage: decoderSeasonalNote,
        statutoryOverlap: decoderOverlapNote,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [
      decoderStatus,
      decoderScale,
      decoderYear,
      decoderRevenue,
      decoderCoords,
      decoderSeasonalNote,
      decoderOverlapNote,
    ],
  );

  const checklistItems = useMemo(() => resolveChecklistItems(), []);

  const checklistByStage = useMemo(() => {
    const groups = new Map();
    for (const item of checklistItems) {
      if (!groups.has(item.stage)) groups.set(item.stage, []);
      groups.get(item.stage).push(item);
    }
    return Array.from(groups.entries());
  }, [checklistItems]);

  const filteredAuthorities = useMemo(
    () => filterAuthorities({ roleCategory: authorityRoleFilter, query: authoritySearch }),
    [authorityRoleFilter, authoritySearch],
  );

  const checklistProgressPct = Math.round(
    (checkedItemIds.length / Math.max(checklistItems.length, 1)) * 100,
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

  function handlePrefillFromActiveRecord() {
    if (!activeRecord) return;
    setHasUserMutated(true);
    setNoticeReference(activeRecord.notificationNumber || activeRecord.title);
    setActiveTab('representation_builder');
    setAnnouncement('Loaded selected record reference into Representation Brief Builder.');
  }

  function handleGenerateBrief(event) {
    event.preventDefault();
    const draft = {
      noticeReference,
      wetlandAndLocation,
      selectedGrounds,
      factualObservation,
      authorityQuestions,
      attachedEvidenceIds: checkedItemIds,
    };
    const check = validateRepresentationDraft(draft);
    if (!check.valid) {
      setValidationErrors(check.errors);
      setBuilderStatusMsg('');
      setGeneratedBrief('');
      setAnnouncement('Representation brief validation failed. Review the highlighted guardrails.');
      return;
    }

    const packet = buildRepresentationBrief(draft, activeRecord);
    setValidationErrors([]);
    setGeneratedBrief(packet);
    setBuilderStatusMsg(
      'Source-backed draft generated locally (not submitted to any government portal). Review carefully and submit through the official authority channel listed in the notice.',
    );
    setAnnouncement('Generated privacy- and guardrail-checked representation brief.');
  }

  function handleClearLocalDraft() {
    clearGuideState('workspace');
    setHasUserMutated(false);
    setCheckedItemIds([]);
    setNoticeReference('');
    setWetlandAndLocation('');
    setSelectedGrounds([]);
    setFactualObservation('');
    setAuthorityQuestions('');
    setGeneratedBrief('');
    setValidationErrors([]);
    setBuilderStatusMsg('Cleared local draft and checklist from this browser.');
    setAnnouncement('Cleared local draft.');
  }

  return (
    <main className="wbg-page">
      <Link to="/learn" className="wbg-breadcrumb">
        ← Back to Civic Learning Guides
      </Link>

      <header className="wbg-header">
        <span className="wbg-kicker">
          Environment &amp; Land Governance · Wetlands Rules, 2017 · Issue #3311
        </span>
        <h1>Wetland Boundary Notification and Citizen Objection Preparation Guide</h1>
        <p className="wbg-subtitle">
          Locate official wetland inventories, Brief Documents, and State/UT Gazette notifications;
          distinguish mapped indications from legally notified boundaries; and prepare a
          source-backed factual representation without inferring illegality from map overlays or
          unverified citizen reports.
        </p>
      </header>

      <section className="wbg-emergency-banner" aria-label="Emergency and live spill alert">
        <strong>{WETLAND_EMERGENCY_CALLOUT.title}</strong>
        <p>{WETLAND_EMERGENCY_CALLOUT.instruction}</p>
        <div className="wbg-emergency-numbers">
          {WETLAND_EMERGENCY_CALLOUT.numbers.map((num) => (
            <span key={num} className="wbg-chip">
              {num}
            </span>
          ))}
        </div>
      </section>

      <section
        className="wbg-guardrail-banner"
        role="note"
        aria-label="Non-illegality and non-determination guardrail"
      >
        <strong>No Inference of Illegality From Overlays or Unverified Reports:</strong>{' '}
        {NON_ILLEGALITY_GUARDRAIL}
      </section>

      <p className="wbg-sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="wbg-tablist" role="tablist" aria-label="Wetland boundary guide sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`wbg-tab-${tab.key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`wbg-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className="wbg-tab"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'inventory_records' && (
        <section
          id="wbg-panel-inventory_records"
          role="tabpanel"
          aria-labelledby="wbg-tab-inventory_records"
          className="wbg-panel"
        >
          <article className="wbg-card">
            <h2>State / UT Wetland Authority &amp; Official Inventory Finder</h2>
            <div className="wbg-filters">
              <label className="wbg-field" htmlFor="wbg-state-select">
                Select State / UT or National Baseline
                <select
                  id="wbg-state-select"
                  className="wbg-select"
                  value={selectedStateId}
                  onChange={(e) => setSelectedStateId(e.target.value)}
                >
                  {resolvedStates.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.state}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {activeStateProfile && (
              <div style={{ marginTop: '0.9rem' }}>
                <div className="wbg-meta-row">
                  <span className="wbg-badge wbg-badge-official">Verified Authority Profile</span>
                  <span className={freshnessBadgeClass(activeStateProfile.freshness.status)}>
                    {activeStateProfile.freshness.label}
                  </span>
                </div>
                <dl className="wbg-dl">
                  <dt>Competent Authority</dt>
                  <dd>{activeStateProfile.authorityName}</dd>
                  <dt>Statutory Basis</dt>
                  <dd>{activeStateProfile.legalBasis}</dd>
                  <dt>Guidance</dt>
                  <dd>{activeStateProfile.notes}</dd>
                </dl>
                <ul className="wbg-link-list">
                  {activeStateProfile.safeInventoryUrl && (
                    <li>
                      <a
                        className="wbg-link-pill"
                        href={activeStateProfile.safeInventoryUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {activeStateProfile.inventoryPortalLabel} ↗
                      </a>
                    </li>
                  )}
                  {activeStateProfile.safeAtlasUrl && (
                    <li>
                      <a
                        className="wbg-link-pill"
                        href={activeStateProfile.safeAtlasUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {activeStateProfile.atlasPortalLabel} ↗
                      </a>
                    </li>
                  )}
                  {activeStateProfile.safeNotificationUrl && (
                    <li>
                      <a
                        className="wbg-link-pill"
                        href={activeStateProfile.safeNotificationUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {activeStateProfile.notificationPortalLabel} ↗
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </article>

          <article className="wbg-card">
            <h2>Wetland Inventory, Notification &amp; Consultation Records</h2>
            <div className="wbg-filters">
              <label className="wbg-field" htmlFor="wbg-filter-provenance">
                Source Provenance
                <select
                  id="wbg-filter-provenance"
                  className="wbg-select"
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                >
                  <option value="all">All Records (Official + Illustrative Demos)</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>
                    Official Portals &amp; Verified Records Only
                  </option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    Illustrative Workflow Demos Only
                  </option>
                </select>
              </label>

              <label className="wbg-field" htmlFor="wbg-filter-status">
                Boundary / Record Stage
                <select
                  id="wbg-filter-status"
                  className="wbg-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Stages</option>
                  {BOUNDARY_RECORD_STATUSES.filter(
                    (s) => s.id !== 'citizen_overlay_unverified',
                  ).map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wbg-field" htmlFor="wbg-filter-freshness">
                Verification Freshness
                <select
                  id="wbg-filter-freshness"
                  className="wbg-select"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">Any Freshness</option>
                  <option value="fresh">Fresh (≤ 90 days)</option>
                  <option value="aging">Aging (91–180 days)</option>
                  <option value="stale">Stale (&gt; 180 days)</option>
                </select>
              </label>

              <label className="wbg-field" htmlFor="wbg-filter-search">
                Search Wetland / Authority / Rule
                <input
                  id="wbg-filter-search"
                  className="wbg-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g., Ashtamudi, Pallikaranai, NWIA, Rule 7"
                />
              </label>
            </div>

            <div className="wbg-actions">
              <button
                type="button"
                className="wbg-btn wbg-btn-secondary"
                onClick={() => {
                  const csv = exportRecordsToCsv(filteredRecords);
                  downloadFile(
                    'wetland-records-catalog.csv',
                    csv,
                    'text/csv;charset=utf-8',
                  );
                  setAnnouncement('Exported filtered wetland records catalog to CSV.');
                }}
              >
                Export Filtered Records (.csv)
              </button>
            </div>
          </article>

          <div className="wbg-grid-two">
            <div className="wbg-record-list" aria-label="Filtered wetland records">
              {filteredRecords.length === 0 ? (
                <div className="wbg-card">
                  No records match the current filters. Reset a filter to inspect all entries.
                </div>
              ) : (
                filteredRecords.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    aria-pressed={activeRecord?.id === rec.id}
                    className="wbg-record-item"
                    onClick={() => setSelectedRecordId(rec.id)}
                  >
                    <span className="wbg-record-title">{rec.title}</span>
                    <div className="wbg-meta-row">
                      <span
                        className={
                          rec.isIllustrativeDemo
                            ? 'wbg-badge wbg-badge-demo'
                            : 'wbg-badge wbg-badge-official'
                        }
                      >
                        {rec.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Portal'}
                      </span>
                      <span
                        className={
                          rec.boundaryAssessment.legallyNotified
                            ? 'wbg-badge wbg-badge-notified'
                            : 'wbg-badge wbg-badge-indication'
                        }
                      >
                        {rec.boundaryAssessment.legallyNotified
                          ? 'Notified Record (Verify Pillars)'
                          : 'Indication / Draft Only'}
                      </span>
                      <span className={freshnessBadgeClass(rec.freshness.status)}>
                        {rec.freshness.status}
                      </span>
                    </div>
                    <small>{rec.jurisdiction}</small>
                  </button>
                ))
              )}
            </div>

            {activeRecord && (
              <article className="wbg-card" aria-label="Selected wetland record details">
                <h3>{activeRecord.title}</h3>
                <div className="wbg-meta-row">
                  <span
                    className={
                      activeRecord.isIllustrativeDemo
                        ? 'wbg-badge wbg-badge-demo'
                        : 'wbg-badge wbg-badge-official'
                    }
                  >
                    {activeRecord.isIllustrativeDemo
                      ? 'Illustrative Workflow Demo'
                      : 'Verified Official Record'}
                  </span>
                  <span className={freshnessBadgeClass(activeRecord.freshness.status)}>
                    {activeRecord.freshness.label}
                  </span>
                </div>

                <p>{activeRecord.summary}</p>

                <dl className="wbg-dl">
                  <dt>Authority</dt>
                  <dd>{activeRecord.authorityName}</dd>
                  <dt>Notification / Ref</dt>
                  <dd>{activeRecord.notificationNumber || MISSING_FIELD_LABEL}</dd>
                  <dt>Status Classification</dt>
                  <dd>{activeRecord.boundaryAssessment.statusLabel}</dd>
                  <dt>Legally Notified?</dt>
                  <dd>
                    {activeRecord.boundaryAssessment.legallyNotified
                      ? 'Yes — verify Gazette khasra schedule, 50m Mean-HFL line & physical pillars'
                      : 'No — mapped indication / technical draft / consultation stage only'}
                  </dd>
                  <dt>Objection Deadline</dt>
                  <dd>
                    {activeRecord.objectionDeadline
                      ? `${activeRecord.objectionDeadline} (${activeRecord.deadlineStatus})`
                      : MISSING_FIELD_LABEL}
                  </dd>
                  <dt>Seasonal / HFL Note</dt>
                  <dd>{activeRecord.seasonalCoverage}</dd>
                  <dt>Rule 3 Overlap Note</dt>
                  <dd>{activeRecord.statutoryOverlap}</dd>
                  <dt>Submission Channel</dt>
                  <dd>{activeRecord.submissionChannel}</dd>
                </dl>

                <ul className="wbg-link-list">
                  {activeRecord.safeSourceUrl && (
                    <li>
                      <a
                        className="wbg-link-pill"
                        href={activeRecord.safeSourceUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        Primary Inventory / Portal ↗
                      </a>
                    </li>
                  )}
                  {activeRecord.safeNotificationRecordUrl && (
                    <li>
                      <a
                        className="wbg-link-pill"
                        href={activeRecord.safeNotificationRecordUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        Notification / Map Record ↗
                      </a>
                    </li>
                  )}
                </ul>

                <p>
                  <strong>Guardrail:</strong> {activeRecord.nonIllegalityNotice}
                </p>

                <div className="wbg-actions">
                  <button
                    type="button"
                    className="wbg-btn"
                    onClick={handlePrefillFromActiveRecord}
                  >
                    Prepare Representation From This Reference
                  </button>
                </div>
              </article>
            )}
          </div>
        </section>
      )}

      {activeTab === 'boundary_distinction' && (
        <section
          id="wbg-panel-boundary_distinction"
          role="tabpanel"
          aria-labelledby="wbg-tab-boundary_distinction"
          className="wbg-panel"
        >
          <article className="wbg-card">
            <h2>Distinguishing Mapped Indications From Legally Notified Boundaries</h2>
            <p>
              Under the Wetlands (Conservation and Management) Rules, 2017 (
              <code>G.S.R. 1203(E)</code>), appearing on a satellite atlas or citizen map does NOT
              by itself establish legal notification or illegality. Compare the 5 record stages
              below:
            </p>
            <div className="wbg-table-wrap">
              <table className="wbg-table">
                <thead>
                  <tr>
                    <th>Record Type / Stage</th>
                    <th>Legally Notified?</th>
                    <th>Typical Scale / Basis</th>
                    <th>Legal Limitation</th>
                    <th>Recommended Citizen Action</th>
                  </tr>
                </thead>
                <tbody>
                  {BOUNDARY_RECORD_STATUSES.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.label}</strong>
                        <div>{row.whatItShows}</div>
                      </td>
                      <td>
                        <span
                          className={
                            row.legallyNotified
                              ? 'wbg-badge wbg-badge-notified'
                              : 'wbg-badge wbg-badge-indication'
                          }
                        >
                          {row.legallyNotified ? 'Yes (Verify Demarcation)' : 'No'}
                        </span>
                      </td>
                      <td>{row.typicalScale}</td>
                      <td>{row.legalLimitation}</td>
                      <td>{row.citizenAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="wbg-card">
            <h2>Interactive Boundary Status &amp; Map Scale Uncertainty Checker</h2>
            <div className="wbg-filters">
              <label className="wbg-field" htmlFor="wbg-dec-status">
                Source Record Type
                <select
                  id="wbg-dec-status"
                  className="wbg-select"
                  value={decoderStatus}
                  onChange={(e) => setDecoderStatus(e.target.value)}
                >
                  {BOUNDARY_RECORD_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wbg-field" htmlFor="wbg-dec-scale">
                Map Scale Denominator (e.g. 50000 for 1:50,000)
                <input
                  id="wbg-dec-scale"
                  className="wbg-input"
                  type="number"
                  min="100"
                  max="10000000"
                  value={decoderScale}
                  onChange={(e) => setDecoderScale(e.target.value)}
                />
              </label>

              <label className="wbg-field" htmlFor="wbg-dec-year">
                Satellite Imagery / Survey Year
                <input
                  id="wbg-dec-year"
                  className="wbg-input"
                  type="number"
                  min="1900"
                  max="2026"
                  value={decoderYear}
                  onChange={(e) => setDecoderYear(e.target.value)}
                />
              </label>

              <label className="wbg-field" htmlFor="wbg-dec-revenue">
                Revenue / Khasra Schedule Attached?
                <select
                  id="wbg-dec-revenue"
                  className="wbg-select"
                  value={decoderRevenue}
                  onChange={(e) => setDecoderRevenue(e.target.value)}
                >
                  <option value="available">Available &amp; Checked</option>
                  <option value="partial">Partial / Pending Reconciliation</option>
                  <option value="missing">Missing / Unverified</option>
                </select>
              </label>

              <label className="wbg-field" htmlFor="wbg-dec-coords">
                Geo-Tagged Boundary Coordinates?
                <select
                  id="wbg-dec-coords"
                  className="wbg-select"
                  value={decoderCoords}
                  onChange={(e) => setDecoderCoords(e.target.value)}
                >
                  <option value="available">Available (Official Gazette/SWA)</option>
                  <option value="partial">Partial / Screening Polygon Only</option>
                  <option value="missing">Missing / Consumer GPS Only</option>
                </select>
              </label>
            </div>

            <div className="wbg-filters" style={{ marginTop: '0.85rem' }}>
              <label className="wbg-field" htmlFor="wbg-dec-seasonal">
                Seasonal / 10-Year HFL Coverage Note (Optional)
                <input
                  id="wbg-dec-seasonal"
                  className="wbg-input"
                  type="text"
                  value={decoderSeasonalNote}
                  onChange={(e) => setDecoderSeasonalNote(e.target.value)}
                  placeholder="e.g., Pre-monsoon image omits August inundation line"
                />
              </label>

              <label className="wbg-field" htmlFor="wbg-dec-overlap">
                Rule 3 Exclusion / Overlap Note (Optional)
                <input
                  id="wbg-dec-overlap"
                  className="wbg-input"
                  type="text"
                  value={decoderOverlapNote}
                  onChange={(e) => setDecoderOverlapNote(e.target.value)}
                  placeholder="e.g., Adjacent to CRZ tidal channel or irrigation tank"
                />
              </label>
            </div>

            <dl className="wbg-dl" aria-label="Boundary uncertainty assessment output">
              <dt>Legally Notified Boundary?</dt>
              <dd>
                {decoderEvaluation.legallyNotified
                  ? 'Yes — final notified record selected (still verify cadastral survey & physical pillars)'
                  : 'No — mapped indication, pre-notification draft, or unverified overlay'}
              </dd>
              <dt>Can Infer Illegality?</dt>
              <dd>No — {decoderEvaluation.nonInferenceVerdict}</dd>
              <dt>Precision Band</dt>
              <dd>{decoderEvaluation.precisionLabel}</dd>
              <dt>0.5 mm Line Ground Width</dt>
              <dd>
                {decoderEvaluation.halfMmLineWidthMetres !== null
                  ? `${decoderEvaluation.halfMmLineWidthMetres} m (${decoderEvaluation.oneMmUncertaintyMetres} m per 1 mm)`
                  : MISSING_FIELD_LABEL}
              </dd>
            </dl>

            <ul>
              {decoderEvaluation.findings.map((finding, idx) => (
                <li key={idx}>{finding}</li>
              ))}
            </ul>
          </article>

          <article className="wbg-card">
            <h2>Wetlands Rules, 2017 — Key Statutory Provisions &amp; Exclusions</h2>
            {WETLAND_RULES_CONCEPTS.map((concept) => (
              <div key={concept.id} className="wbg-checklist-group">
                <h3>{concept.title}</h3>
                <p>
                  <strong>Citation:</strong> {concept.citation} · <strong>Authority Scope:</strong>{' '}
                  {concept.authorityScope}
                </p>
                <p>{concept.plainMeaning}</p>
              </div>
            ))}
          </article>
        </section>
      )}

      {activeTab === 'objection_checklist' && (
        <section
          id="wbg-panel-objection_checklist"
          role="tabpanel"
          aria-labelledby="wbg-tab-objection_checklist"
          className="wbg-panel"
        >
          <article className="wbg-card">
            <h2>
              Structured Citizen Objection &amp; Verification Checklist ({checkedItemIds.length}/
              {checklistItems.length} · {checklistProgressPct}%)
            </h2>
            <p>
              Complete each document check before filing a Rule 7(3) objection or requesting a
              boundary/activity verification. Checked items remain only in this browser.
            </p>

            {checklistByStage.map(([stage, items]) => (
              <div key={stage} className="wbg-checklist-group">
                <h3>{stage}</h3>
                {items.map((item) => {
                  const checkboxId = `wbg-chk-${item.id}`;
                  return (
                    <label key={item.id} htmlFor={checkboxId} className="wbg-check-label">
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={checkedItemIds.includes(item.id)}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <span>
                        <strong>{item.title}</strong>
                        <span className="wbg-check-ref">{item.whatToCheck}</span>
                        <span className="wbg-check-ref">
                          <strong>Document Ref:</strong> {item.documentReference}
                          {item.safeSourceUrl && (
                            <>
                              {' · '}
                              <a
                                href={item.safeSourceUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                              >
                                {item.sourceLabel} ↗
                              </a>
                            </>
                          )}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}

            <div className="wbg-actions">
              <button
                type="button"
                className="wbg-btn"
                onClick={() => {
                  setActiveTab('representation_builder');
                  setAnnouncement('Switched to Representation Brief Builder with checked references.');
                }}
              >
                Use Checked References in Representation Builder
              </button>
            </div>
          </article>

          <article className="wbg-card">
            <h2>Competent Authority Directory</h2>
            <div className="wbg-filters" style={{ marginBottom: '0.9rem' }}>
              <label className="wbg-field" htmlFor="wbg-auth-role">
                Filter by Authority Function
                <select
                  id="wbg-auth-role"
                  className="wbg-select"
                  value={authorityRoleFilter}
                  onChange={(e) => setAuthorityRoleFilter(e.target.value)}
                >
                  <option value="all">All Functions</option>
                  <option value="notification_demarcation">
                    Notification &amp; Boundary Demarcation
                  </option>
                  <option value="clearances_permissions">
                    Environmental Clearances &amp; Consents
                  </option>
                  <option value="inventory_reference">Remote Sensing Inventory</option>
                  <option value="grievance_transparency">NGT Orders &amp; RTI Channels</option>
                </select>
              </label>

              <label className="wbg-field" htmlFor="wbg-auth-search">
                Search Authority Directory
                <input
                  id="wbg-auth-search"
                  className="wbg-input"
                  type="search"
                  value={authoritySearch}
                  onChange={(e) => setAuthoritySearch(e.target.value)}
                  placeholder="e.g., SWA, Collector, PARIVESH, SPCB, RTI"
                />
              </label>
            </div>

            <div className="wbg-table-wrap">
              <table className="wbg-table">
                <thead>
                  <tr>
                    <th>Authority</th>
                    <th>Role &amp; Mandate</th>
                    <th>When to Contact</th>
                    <th>Official Link</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAuthorities.map((auth) => (
                    <tr key={auth.id}>
                      <td>
                        <strong>{auth.name}</strong>
                        <div>{auth.jurisdiction}</div>
                      </td>
                      <td>{auth.roleSummary}</td>
                      <td>{auth.whenToContact}</td>
                      <td>
                        {auth.safeOfficialUrl ? (
                          <a
                            href={auth.safeOfficialUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            Official Portal ↗
                          </a>
                        ) : (
                          MISSING_FIELD_LABEL
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>
      )}

      {activeTab === 'representation_builder' && (
        <section
          id="wbg-panel-representation_builder"
          role="tabpanel"
          aria-labelledby="wbg-tab-representation_builder"
          className="wbg-panel"
        >
          <article className="wbg-card">
            <h2>Prepare a Source-Backed Representation or Boundary Verification Request</h2>
            <p>
              Keep personal details (phone, email, Aadhaar, PAN, home address) out of this template.
              Frame observations factually around official Gazette schedules, Brief Documents, map
              scales, and permission checks — never assert illegality solely from a map overlay or
              unverified citizen report.
            </p>

            <form onSubmit={handleGenerateBrief}>
              <div className="wbg-filters">
                <label className="wbg-field" htmlFor="wbg-draft-notice">
                  Target Notification / Inventory Reference
                  <input
                    id="wbg-draft-notice"
                    className="wbg-input"
                    type="text"
                    value={noticeReference}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setNoticeReference(e.target.value);
                    }}
                    placeholder="e.g., DEMO-SWA-2026-014 or NWIA Sheet 45F"
                  />
                </label>

                <label className="wbg-field" htmlFor="wbg-draft-location">
                  Wetland Name &amp; Non-Identifying Survey / Locality Ref
                  <input
                    id="wbg-draft-location"
                    className="wbg-input"
                    type="text"
                    value={wetlandAndLocation}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setWetlandAndLocation(e.target.value);
                    }}
                    placeholder="e.g., Lake XYZ, Village Rampur, Khasra 142/2 (no home address)"
                  />
                </label>
              </div>

              <fieldset className="wbg-checklist-group" style={{ marginTop: '0.9rem' }}>
                <legend>Select Factual Grounds &amp; Document References</legend>
                {OBJECTION_GROUNDS.map((ground) => {
                  const gid = `wbg-ground-${ground.id}`;
                  return (
                    <label key={ground.id} htmlFor={gid} className="wbg-check-label">
                      <input
                        id={gid}
                        type="checkbox"
                        checked={selectedGrounds.includes(ground.id)}
                        onChange={() => toggleGround(ground.id)}
                      />
                      <span>
                        <strong>{ground.label}</strong>
                        <span className="wbg-check-ref">Ref: {ground.documentRef}</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              <label className="wbg-field" htmlFor="wbg-draft-observation">
                Factual Boundary / Document Discrepancy Observation
                <textarea
                  id="wbg-draft-observation"
                  className="wbg-textarea"
                  rows="4"
                  value={factualObservation}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setFactualObservation(e.target.value);
                  }}
                  placeholder="Describe only factual discrepancies between the Brief Document, 1:50,000 atlas, Gazette survey schedule, or seasonal margin — do not claim illegality from overlays."
                />
              </label>

              <label
                className="wbg-field"
                htmlFor="wbg-draft-questions"
                style={{ marginTop: '0.85rem' }}
              >
                Clarifications or Certified Records Requested from Authority
                <textarea
                  id="wbg-draft-questions"
                  className="wbg-textarea"
                  rows="3"
                  value={authorityQuestions}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setAuthorityQuestions(e.target.value);
                  }}
                  placeholder="e.g., Please share the certified 1:4,000 cadastral map, 10-year Mean HFL datum, and confirm whether PARIVESH/SPCB permissions apply."
                />
              </label>

              {validationErrors.length > 0 && (
                <div className="wbg-alert-error" role="alert">
                  <strong>Please fix before generating:</strong>
                  <ul>
                    {validationErrors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {builderStatusMsg && (
                <div className="wbg-alert-ok" role="status">
                  {builderStatusMsg}
                </div>
              )}

              <div className="wbg-actions">
                <button type="submit" className="wbg-btn">
                  Generate Representation Brief
                </button>
                {generatedBrief && (
                  <button
                    type="button"
                    className="wbg-btn wbg-btn-secondary"
                    onClick={() =>
                      downloadFile(
                        'wetland-representation-brief.txt',
                        generatedBrief,
                        'text/plain;charset=utf-8',
                      )
                    }
                  >
                    Download Brief (.txt)
                  </button>
                )}
                <button
                  type="button"
                  className="wbg-btn wbg-btn-secondary"
                  onClick={handleClearLocalDraft}
                >
                  Clear Local Draft
                </button>
              </div>
            </form>

            {generatedBrief && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Generated Representation Brief Preview</h3>
                <pre className="wbg-pre">{generatedBrief}</pre>
              </div>
            )}
          </article>
        </section>
      )}
    </main>
  );
}
