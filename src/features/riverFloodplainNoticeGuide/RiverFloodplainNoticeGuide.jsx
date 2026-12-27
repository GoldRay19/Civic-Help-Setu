import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  EMERGENCY_CALLOUT,
  FLOODPLAIN_RECORDS,
  HEARING_PREPARATION_NOTES,
  MAP_SCALE_GUIDANCE,
  MISSING_FIELD_LABEL,
  NON_DETERMINATION_GUARDRAIL,
  NOTICE_STAGES,
  OBJECTION_EVIDENCE_CHECKLIST,
  OBJECTION_GROUNDS,
  PROVENANCE_TYPES,
  STATUTORY_AND_PLANNING_CONCEPTS,
  SURVEY_UNCERTAINTY_FACTORS,
} from './catalog.js';
import {
  FRESHNESS_LABELS,
  buildRepresentationPacket,
  evaluateMapUncertainty,
  exportRecordsToCsv,
  filterFloodplainRecords,
  resolveFloodplainRecord,
  validateRepresentationDraft,
} from './guideEngine.js';
import { isSafeAuthorityUrl } from './privacy.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'notifications', label: '1. Notifications & Consultation Records' },
  { key: 'map_uncertainty', label: '2. Map Scale, Survey Date & Uncertainty' },
  { key: 'evidence_hearing', label: '3. Objection Evidence & Hearing Prep' },
  { key: 'representation', label: '4. Representation & Hearing Notes Builder' },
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
  if (status === 'fresh') return 'rfng-badge rfng-badge-fresh';
  if (status === 'aging') return 'rfng-badge rfng-badge-aging';
  return 'rfng-badge rfng-badge-stale';
}

export default function RiverFloodplainNoticeGuide() {
  const [activeTab, setActiveTab] = useState('notifications');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState(FLOODPLAIN_RECORDS[0].id);
  const [announcement, setAnnouncement] = useState('');

  // Custom map metadata uncertainty checker state
  const [customScale, setCustomScale] = useState('10000');
  const [customSurveyYear, setCustomSurveyYear] = useState('2017');
  const [customDatum, setCustomDatum] = useState('');
  const [customHflBasis, setCustomHflBasis] = useState('');
  const [customPostWorksNote, setCustomPostWorksNote] = useState('');

  // Local-only persisted checklist + representation draft
  const initialStored = useMemo(() => loadGuideState('workspace').state || {}, []);
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(() =>
    Array.isArray(initialStored.checkedEvidenceIds) ? initialStored.checkedEvidenceIds : [],
  );
  const [noticeReference, setNoticeReference] = useState(() =>
    typeof initialStored.noticeReference === 'string' ? initialStored.noticeReference : '',
  );
  const [parcelReference, setParcelReference] = useState(() =>
    typeof initialStored.parcelReference === 'string' ? initialStored.parcelReference : '',
  );
  const [selectedGrounds, setSelectedGrounds] = useState(() =>
    Array.isArray(initialStored.selectedGrounds) ? initialStored.selectedGrounds : [],
  );
  const [factualSummary, setFactualSummary] = useState(() =>
    typeof initialStored.factualSummary === 'string' ? initialStored.factualSummary : '',
  );
  const [hearingQuestions, setHearingQuestions] = useState(() =>
    typeof initialStored.hearingQuestions === 'string' ? initialStored.hearingQuestions : '',
  );
  const [hasUserMutated, setHasUserMutated] = useState(false);

  const [generatedPacket, setGeneratedPacket] = useState('');
  const [validationErrors, setValidationErrors] = useState([]);
  const [builderSuccess, setBuilderSuccess] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    saveGuideState('workspace', {
      checkedEvidenceIds,
      noticeReference,
      parcelReference,
      selectedGrounds,
      factualSummary,
      hearingQuestions,
    });
  }, [
    hasUserMutated,
    checkedEvidenceIds,
    noticeReference,
    parcelReference,
    selectedGrounds,
    factualSummary,
    hearingQuestions,
  ]);

  const resolvedRecords = useMemo(
    () => FLOODPLAIN_RECORDS.map((rec) => resolveFloodplainRecord(rec, CATALOG_REFERENCE_DATE)),
    [],
  );

  const jurisdictionOptions = useMemo(
    () => Array.from(new Set(resolvedRecords.map((r) => r.jurisdiction))),
    [resolvedRecords],
  );

  const filteredRecords = useMemo(
    () =>
      filterFloodplainRecords(resolvedRecords, {
        jurisdiction: jurisdictionFilter,
        stage: stageFilter,
        freshness: freshnessFilter,
        provenanceType: provenanceFilter,
        query: searchQuery,
      }),
    [resolvedRecords, jurisdictionFilter, stageFilter, freshnessFilter, provenanceFilter, searchQuery],
  );

  const selectedRecord = useMemo(
    () =>
      filteredRecords.find((r) => r.id === selectedRecordId) ||
      filteredRecords[0] ||
      resolvedRecords[0],
    [filteredRecords, selectedRecordId, resolvedRecords],
  );

  const customUncertainty = useMemo(
    () =>
      evaluateMapUncertainty({
        scaleDenominator: customScale,
        surveyYear: customSurveyYear,
        datumOrCrs: customDatum,
        hflReturnPeriod: customHflBasis,
        fileStatus: 'available',
        postSurveyWorksOrChannelShift: customPostWorksNote,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [customScale, customSurveyYear, customDatum, customHflBasis, customPostWorksNote],
  );

  const evidenceCategories = useMemo(() => {
    const map = new Map();
    for (const item of OBJECTION_EVIDENCE_CHECKLIST) {
      const existing = map.get(item.category) || [];
      existing.push(item);
      map.set(item.category, existing);
    }
    return [...map.entries()];
  }, []);

  const sachetCheck = isSafeAuthorityUrl(EMERGENCY_CALLOUT.sachetUrl);

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const target = TABS[nextIndex];
    setActiveTab(target.key);
    setAnnouncement(`Switched to ${target.label}`);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleToggleEvidence(id) {
    setHasUserMutated(true);
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleToggleGround(id) {
    setHasUserMutated(true);
    setSelectedGrounds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handlePrepareDraftForRecord(record) {
    setHasUserMutated(true);
    setSelectedRecordId(record.id);
    setNoticeReference(record.noticeNumber || record.title);
    setActiveTab('representation');
    setValidationErrors([]);
    setBuilderSuccess('');
    setAnnouncement(`Loaded ${record.title} into the representation builder.`);
  }

  function handleGenerateRepresentation(event) {
    event.preventDefault();
    const draft = {
      targetRecordId: selectedRecord?.id || '',
      noticeReference,
      parcelReference,
      selectedGrounds,
      factualSummary,
      hearingQuestions,
      attachedEvidenceIds: checkedEvidenceIds,
    };
    const check = validateRepresentationDraft(draft);
    if (!check.valid) {
      setValidationErrors(check.errors);
      setBuilderSuccess('');
      setGeneratedPacket('');
      setAnnouncement('Representation validation found issues to fix.');
      return;
    }

    const packet = buildRepresentationPacket(draft, selectedRecord);
    setValidationErrors([]);
    setGeneratedPacket(packet);
    setBuilderSuccess(
      'Representation outline & hearing notes generated locally. Review carefully and verify filing deadlines on the official portal.',
    );
    setAnnouncement('Representation outline generated locally.');
  }

  function handleResetLocalDraft() {
    clearGuideState('workspace');
    setHasUserMutated(false);
    setCheckedEvidenceIds([]);
    setNoticeReference('');
    setParcelReference('');
    setSelectedGrounds([]);
    setFactualSummary('');
    setHearingQuestions('');
    setGeneratedPacket('');
    setValidationErrors([]);
    setBuilderSuccess('');
    setAnnouncement('Cleared local checklist and representation draft.');
  }

  const checklistPercent = Math.round(
    (checkedEvidenceIds.length / OBJECTION_EVIDENCE_CHECKLIST.length) * 100,
  );

  return (
    <div className="rfng-page">
      <Link className="rfng-breadcrumb" to="/learn">
        ← Back to Learn Civic Services &amp; Rights
      </Link>

      <header className="rfng-header">
        <span className="rfng-kicker">River Basin &amp; Urban Planning Consultation Guide</span>
        <h1>River Floodplain Development Notice &amp; Public-Objection Preparation Guide</h1>
        <p className="rfng-subtitle">
          Locate official floodplain zoning notifications and consultation records, inspect map
          scale and survey-date limitations, and organize a factual representation and hearing
          preparation brief for the competent authority.
        </p>
      </header>

      <section className="rfng-emergency-banner" aria-label="Emergency flood warning notice">
        <strong>{EMERGENCY_CALLOUT.title}</strong>
        <p>{EMERGENCY_CALLOUT.instruction}</p>
        <div className="rfng-emergency-numbers">
          {EMERGENCY_CALLOUT.numbers.map((num) => (
            <span key={num} className="rfng-chip">
              {num}
            </span>
          ))}
          {sachetCheck.valid && (
            <a
              className="rfng-link-pill"
              href={sachetCheck.normalizedUrl}
              target="_blank"
              rel="noreferrer"
            >
              NDMA SACHET Official Alerts ↗
            </a>
          )}
        </div>
      </section>

      <section className="rfng-guardrail-banner" role="note" aria-label="Scope and legal disclaimer">
        <strong>Draft Proposals Are Not Final Legal Restrictions or Flood Forecasts</strong>
        <div>{NON_DETERMINATION_GUARDRAIL}</div>
      </section>

      <p className="rfng-sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="rfng-tablist" role="tablist" aria-label="Guide sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`rfng-tab-${tab.key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`rfng-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className="rfng-tab"
            onClick={() => {
              setActiveTab(tab.key);
              setAnnouncement(`Switched to ${tab.label}`);
            }}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Notifications & Consultation Records */}
      <section
        id="rfng-panel-notifications"
        role="tabpanel"
        aria-labelledby="rfng-tab-notifications"
        hidden={activeTab !== 'notifications'}
        className="rfng-panel"
      >
        <div className="rfng-card">
          <h2>Filter Floodplain Notifications &amp; Official Consultation Portals</h2>
          <div className="rfng-filters">
            <div className="rfng-field">
              <label htmlFor="rfng-filter-jurisdiction">Jurisdiction / Authority Scope</label>
              <select
                id="rfng-filter-jurisdiction"
                className="rfng-select"
                value={jurisdictionFilter}
                onChange={(e) => setJurisdictionFilter(e.target.value)}
              >
                <option value="all">All Jurisdictions</option>
                {jurisdictionOptions.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-filter-stage">Notice / Plan Stage</label>
              <select
                id="rfng-filter-stage"
                className="rfng-select"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
              >
                <option value="all">All Stages</option>
                {NOTICE_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-filter-provenance">Record Origin</label>
              <select
                id="rfng-filter-provenance"
                className="rfng-select"
                value={provenanceFilter}
                onChange={(e) => setProvenanceFilter(e.target.value)}
              >
                <option value="all">All Entries (Official + Demos)</option>
                <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>
                  Verified Official Authority Portals Only
                </option>
                <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                  Illustrative Workflow Demos Only
                </option>
              </select>
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-filter-freshness">Verification Freshness</label>
              <select
                id="rfng-filter-freshness"
                className="rfng-select"
                value={freshnessFilter}
                onChange={(e) => setFreshnessFilter(e.target.value)}
              >
                <option value="all">All Freshness Levels</option>
                <option value="fresh">{FRESHNESS_LABELS.fresh}</option>
                <option value="aging">{FRESHNESS_LABELS.aging}</option>
                <option value="stale">{FRESHNESS_LABELS.stale}</option>
              </select>
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-filter-search">Search River, Authority, or Notice</label>
              <input
                id="rfng-filter-search"
                type="search"
                className="rfng-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g., Yamuna, Jal Shakti, corrigendum..."
              />
            </div>
          </div>

          <div className="rfng-actions">
            <button
              type="button"
              className="rfng-btn rfng-btn-secondary"
              onClick={() => {
                setJurisdictionFilter('all');
                setStageFilter('all');
                setFreshnessFilter('all');
                setProvenanceFilter('all');
                setSearchQuery('');
                setAnnouncement('Reset notification filters.');
              }}
            >
              Reset Filters
            </button>
            <button
              type="button"
              className="rfng-btn rfng-btn-secondary"
              onClick={() =>
                downloadFile(
                  'floodplain-zoning-reference-index.csv',
                  exportRecordsToCsv(filteredRecords),
                  'text/csv;charset=utf-8',
                )
              }
            >
              Export Filtered Index (CSV)
            </button>
          </div>
        </div>

        <div className="rfng-grid-two">
          <div className="rfng-card">
            <h3>
              Matching Notices &amp; Portals ({filteredRecords.length} of {resolvedRecords.length})
            </h3>
            {filteredRecords.length === 0 ? (
              <p>No records match the current filters. Reset filters to inspect official portals.</p>
            ) : (
              <div className="rfng-record-list">
                {filteredRecords.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    aria-pressed={selectedRecord?.id === rec.id}
                    className="rfng-record-item"
                    onClick={() => {
                      setSelectedRecordId(rec.id);
                      setAnnouncement(`Selected ${rec.title}`);
                    }}
                  >
                    <span className="rfng-record-title">{rec.title}</span>
                    <div className="rfng-meta-row">
                      <span
                        className={
                          rec.isIllustrativeDemo
                            ? 'rfng-badge rfng-badge-demo'
                            : 'rfng-badge rfng-badge-official'
                        }
                      >
                        {rec.isIllustrativeDemo
                          ? 'Illustrative Workflow Demo'
                          : 'Verified Official Portal'}
                      </span>
                      <span className={freshnessBadgeClass(rec.freshness.status)}>
                        {rec.freshness.status.toUpperCase()} ({rec.lastVerifiedDate || 'Unverified'})
                      </span>
                    </div>
                    <small>
                      {rec.jurisdiction} · {rec.stageLabel}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedRecord && (
            <div className="rfng-card">
              <h3>{selectedRecord.title}</h3>
              <div className="rfng-meta-row">
                <span
                  className={
                    selectedRecord.isIllustrativeDemo
                      ? 'rfng-badge rfng-badge-demo'
                      : 'rfng-badge rfng-badge-official'
                  }
                >
                  {selectedRecord.isIllustrativeDemo
                    ? 'Illustrative Workflow Demo (Not Live Legal Notice)'
                    : 'Verified Official Portal Reference'}
                </span>
                <span className={freshnessBadgeClass(selectedRecord.freshness.status)}>
                  {selectedRecord.freshness.label}
                </span>
              </div>

              <p>{selectedRecord.legalStatusNote}</p>

              <dl className="rfng-dl">
                <dt>Issuing Authority</dt>
                <dd>{selectedRecord.issuingAuthority}</dd>

                <dt>Stage &amp; Legal Force</dt>
                <dd>
                  {selectedRecord.stageLabel} — {selectedRecord.stageExplanation}
                </dd>

                <dt>Notice / Gazette Ref</dt>
                <dd>
                  {selectedRecord.noticeNumber || MISSING_FIELD_LABEL}
                  {selectedRecord.gazetteReference ? ` · ${selectedRecord.gazetteReference}` : ''}
                </dd>

                <dt>Publication / Deadline</dt>
                <dd>
                  Published: {selectedRecord.publicationDate || MISSING_FIELD_LABEL} · Deadline:{' '}
                  {selectedRecord.submissionDeadline || MISSING_FIELD_LABEL}
                </dd>

                <dt>Map Scale &amp; Survey Date</dt>
                <dd>
                  {selectedRecord.mapMetadata?.scaleLabel || MISSING_FIELD_LABEL} · Survey year:{' '}
                  {selectedRecord.mapUncertainty?.surveyYear ?? 'Unstated'}
                </dd>

                <dt>Map Uncertainty Note</dt>
                <dd>{selectedRecord.mapMetadata?.uncertaintyNote || MISSING_FIELD_LABEL}</dd>

                <dt>Submission Channel</dt>
                <dd>{selectedRecord.submissionChannel}</dd>
              </dl>

              <h4>Official Notifications &amp; Consultation Links</h4>
              <ul className="rfng-link-list">
                <li>
                  {selectedRecord.safeSourceUrl ? (
                    <a
                      className="rfng-link-pill"
                      href={selectedRecord.safeSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Primary Authority Notification Portal ↗
                    </a>
                  ) : (
                    <span>{MISSING_FIELD_LABEL}</span>
                  )}
                </li>
                <li>
                  {selectedRecord.safeConsultationRecordUrl ? (
                    <a
                      className="rfng-link-pill"
                      href={selectedRecord.safeConsultationRecordUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Consultation / Cadastral Reference ↗
                    </a>
                  ) : (
                    <span>{MISSING_FIELD_LABEL}</span>
                  )}
                </li>
                {selectedRecord.safeSecondaryLinks.map((lnk) =>
                  lnk.url ? (
                    <li key={lnk.label + lnk.url}>
                      <a
                        className="rfng-link-pill"
                        href={lnk.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {lnk.label} ↗
                      </a>
                    </li>
                  ) : null,
                )}
              </ul>

              <h4>Consultation &amp; Amendment Timeline</h4>
              <ul>
                {selectedRecord.safeConsultations.map((item) => (
                  <li key={item.id}>
                    <strong>{item.eventType}</strong>
                    {item.eventDate ? ` (${item.eventDate}` : ''}
                    {item.revisedDate ? ` -> revised to ${item.revisedDate})` : item.eventDate ? ')' : ''}
                    : {item.summary}{' '}
                    {item.safeSourceUrl && (
                      <a href={item.safeSourceUrl} target="_blank" rel="noreferrer">
                        Verify source ↗
                      </a>
                    )}
                  </li>
                ))}
              </ul>

              <div className="rfng-actions">
                <button
                  type="button"
                  className="rfng-btn"
                  onClick={() => handlePrepareDraftForRecord(selectedRecord)}
                >
                  Prepare Representation for This Notice
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rfng-card">
          <h3>How Statutory Floodplain &amp; Zoning Notifications Differ Across Authorities</h3>
          <div className="rfng-table-wrap">
            <table className="rfng-table">
              <thead>
                <tr>
                  <th>Framework / Authority</th>
                  <th>Citation</th>
                  <th>Jurisdiction Scope</th>
                  <th>What to Verify Before Treating as Binding</th>
                </tr>
              </thead>
              <tbody>
                {STATUTORY_AND_PLANNING_CONCEPTS.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title}</strong>
                    </td>
                    <td>{item.citation}</td>
                    <td>{item.authorityScope}</td>
                    <td>{item.plainMeaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* TAB 2: Map Scale, Survey Date & Uncertainty */}
      <section
        id="rfng-panel-map_uncertainty"
        role="tabpanel"
        aria-labelledby="rfng-tab-map_uncertainty"
        hidden={activeTab !== 'map_uncertainty'}
        className="rfng-panel"
      >
        <div className="rfng-card">
          <h2>Why Map Scale Limits Parcel-Level Conclusions</h2>
          <p>
            Published floodplain zoning notices frequently display regional or zonal maps rather
            than survey-accurate cadastral overlays. Even a thin 0.5 mm boundary line on a printed
            sheet spans several metres on the ground:
          </p>
          <div className="rfng-table-wrap">
            <table className="rfng-table">
              <thead>
                <tr>
                  <th>Published Scale</th>
                  <th>1 mm on Map</th>
                  <th>0.5 mm Line Width on Ground</th>
                  <th>Appropriate Planning Use</th>
                  <th>What It Cannot Establish</th>
                </tr>
              </thead>
              <tbody>
                {MAP_SCALE_GUIDANCE.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.scaleLabel}</strong>
                    </td>
                    <td>{row.groundPerMmMetres} m</td>
                    <td>{row.lineWeightBandMetres} m</td>
                    <td>{row.appropriateUse}</td>
                    <td>{row.cannotDetermine}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rfng-card">
          <h2>Survey Date, Datum &amp; Hydrological Uncertainty Factors</h2>
          <ul>
            {SURVEY_UNCERTAINTY_FACTORS.map((factor) => (
              <li key={factor.id} style={{ marginBottom: '0.75rem' }}>
                <strong>{factor.title}:</strong> {factor.riskSummary}{' '}
                <em>What to inspect:</em> {factor.whatToCheckInNotice}
              </li>
            ))}
          </ul>
        </div>

        <div className="rfng-card">
          <h2>Check Map Metadata Limitations on a Notice Sheet</h2>
          <p>
            Enter metadata printed on a published floodplain zoning map to review its cartographic
            and survey-currency limitations. This checker performs metadata checks only — it never
            forecasts flood depth or decides legal parcel status.
          </p>
          <div className="rfng-filters">
            <div className="rfng-field">
              <label htmlFor="rfng-map-scale">Map Scale Denominator (e.g., 10000 for 1:10,000)</label>
              <input
                id="rfng-map-scale"
                type="number"
                min="100"
                max="10000000"
                className="rfng-input"
                value={customScale}
                onChange={(e) => setCustomScale(e.target.value)}
              />
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-map-survey-year">Base Survey / Imagery Year</label>
              <input
                id="rfng-map-survey-year"
                type="number"
                min="1900"
                max="2026"
                className="rfng-input"
                value={customSurveyYear}
                onChange={(e) => setCustomSurveyYear(e.target.value)}
              />
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-map-datum">Projection / Datum / CRS Stated on Legend</label>
              <input
                id="rfng-map-datum"
                type="text"
                className="rfng-input"
                value={customDatum}
                onChange={(e) => setCustomDatum(e.target.value)}
                placeholder="e.g., WGS-84 UTM 44N + GTS MSL, or leave blank if unstated"
              />
            </div>

            <div className="rfng-field">
              <label htmlFor="rfng-map-hfl">HFL / Return Period Basis Stated</label>
              <input
                id="rfng-map-hfl"
                type="text"
                className="rfng-input"
                value={customHflBasis}
                onChange={(e) => setCustomHflBasis(e.target.value)}
                placeholder="e.g., 100-year HFL gauge record, or blank if omitted"
              />
            </div>
          </div>

          <div className="rfng-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="rfng-map-post-works">
              Post-Survey Embankments, Channel Shifts, or Overlay Notes
            </label>
            <input
              id="rfng-map-post-works"
              type="text"
              className="rfng-input"
              value={customPostWorksNote}
              onChange={(e) => setCustomPostWorksNote(e.target.value)}
              placeholder="e.g., Ring embankment constructed in 2022 after 2017 base survey"
            />
          </div>

          <div className="rfng-alert-ok" style={{ marginTop: '0.9rem' }}>
            <strong>Diagnostic Summary: {customUncertainty.precisionLabel}</strong>
            <ul>
              {customUncertainty.findings.map((finding) => (
                <li key={finding}>{finding}</li>
              ))}
            </ul>
            <p>
              <strong>Non-Prediction Notice:</strong> {customUncertainty.nonPredictionDisclaimer}
            </p>
          </div>
        </div>
      </section>

      {/* TAB 3: Objection Evidence & Hearing Prep */}
      <section
        id="rfng-panel-evidence_hearing"
        role="tabpanel"
        aria-labelledby="rfng-tab-evidence_hearing"
        hidden={activeTab !== 'evidence_hearing'}
        className="rfng-panel"
      >
        <div className="rfng-card">
          <h2>
            Objection Evidence Checklist ({checkedEvidenceIds.length}/
            {OBJECTION_EVIDENCE_CHECKLIST.length} · {checklistPercent}%)
          </h2>
          <p>
            Track factual records you have gathered before drafting or filing a representation. Keep
            personal identity documents private; progress stays in browser storage only and nothing
            is uploaded.
          </p>

          {evidenceCategories.map(([category, items]) => (
            <fieldset key={category} className="rfng-checklist-group">
              <legend>
                <strong>{category}</strong>
              </legend>
              {items.map((item) => (
                <label key={item.id} className="rfng-check-label">
                  <input
                    type="checkbox"
                    checked={checkedEvidenceIds.includes(item.id)}
                    onChange={() => handleToggleEvidence(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <br />
                    <small>{item.detail}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          ))}

          <div className="rfng-actions">
            <button
              type="button"
              className="rfng-btn"
              onClick={() => {
                setActiveTab('representation');
                setAnnouncement('Moved to representation and hearing notes builder.');
              }}
            >
              Use Checked Evidence in Representation Builder
            </button>
            <button
              type="button"
              className="rfng-btn rfng-btn-secondary"
              onClick={() => {
                setHasUserMutated(true);
                setCheckedEvidenceIds([]);
                setAnnouncement('Checklist cleared.');
              }}
            >
              Reset Checklist
            </button>
          </div>
        </div>

        <div className="rfng-card">
          <h2>Public Hearing Preparation Notes</h2>
          <ol>
            {HEARING_PREPARATION_NOTES.map((step) => (
              <li key={step.id} style={{ marginBottom: '0.85rem' }}>
                <strong>{step.title}:</strong> {step.note}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* TAB 4: Representation & Hearing Notes Builder */}
      <section
        id="rfng-panel-representation"
        role="tabpanel"
        aria-labelledby="rfng-tab-representation"
        hidden={activeTab !== 'representation'}
        className="rfng-panel"
      >
        <div className="rfng-card">
          <h2>Prepare Representation Outline &amp; Hearing Notes (Local Only)</h2>
          <p>
            Draft a factual, non-identifying representation outline for your records or consultation
            hearing. Personal identifiers (phone, email, Aadhaar, PAN, IFSC, UPI) and unsafe
            flood-immunity predictions are blocked automatically. Nothing is sent to any server or
            authority.
          </p>

          <form onSubmit={handleGenerateRepresentation}>
            <div className="rfng-filters">
              <div className="rfng-field">
                <label htmlFor="rfng-draft-notice">
                  Target Official Notification / Notice Number
                </label>
                <input
                  id="rfng-draft-notice"
                  type="text"
                  className="rfng-input"
                  value={noticeReference}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setNoticeReference(e.target.value);
                  }}
                  placeholder="e.g., Draft Zonal Notice No. ... dated YYYY-MM-DD"
                />
              </div>

              <div className="rfng-field">
                <label htmlFor="rfng-draft-parcel">
                  Locality &amp; Survey / Khasra Reference (No Personal IDs)
                </label>
                <input
                  id="rfng-draft-parcel"
                  type="text"
                  className="rfng-input"
                  value={parcelReference}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setParcelReference(e.target.value);
                  }}
                  placeholder="e.g., Village Rampur, Khasra 142/2, Sheet 4"
                />
              </div>
            </div>

            <fieldset className="rfng-checklist-group" style={{ marginTop: '0.9rem' }}>
              <legend>
                <strong>Select Factual Objection Grounds</strong>
              </legend>
              {OBJECTION_GROUNDS.map((ground) => (
                <label key={ground.id} className="rfng-check-label">
                  <input
                    type="checkbox"
                    checked={selectedGrounds.includes(ground.id)}
                    onChange={() => handleToggleGround(ground.id)}
                  />
                  <span>{ground.label}</span>
                </label>
              ))}
            </fieldset>

            <div className="rfng-field" style={{ marginTop: '0.8rem' }}>
              <label htmlFor="rfng-draft-summary">
                Factual Map, Survey-Date &amp; Cadastral Observations (Avoid Flood-Safety Claims)
              </label>
              <textarea
                id="rfng-draft-summary"
                rows={4}
                className="rfng-textarea"
                value={factualSummary}
                onChange={(e) => {
                  setHasUserMutated(true);
                  setFactualSummary(e.target.value);
                }}
                placeholder="State verifiable observations, e.g., published map is 1:10,000 surveyed in 2017 and omits the 2021 embankment and Bhunaksha survey boundary..."
              />
            </div>

            <div className="rfng-field" style={{ marginTop: '0.8rem' }}>
              <label htmlFor="rfng-draft-questions">
                Questions &amp; Inspection Requests for Hearing Panel
              </label>
              <textarea
                id="rfng-draft-questions"
                rows={3}
                className="rfng-textarea"
                value={hearingQuestions}
                onChange={(e) => {
                  setHasUserMutated(true);
                  setHearingQuestions(e.target.value);
                }}
                placeholder="e.g., Request inspection of the 1:4,000 village overlay, CRS/datum note, and post-2021 hydrological study before finalization..."
              />
            </div>

            {validationErrors.length > 0 && (
              <div className="rfng-alert-error" role="alert">
                <strong>Please fix the following before generating the draft:</strong>
                <ul>
                  {validationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {builderSuccess && (
              <div className="rfng-alert-ok" role="status">
                {builderSuccess}
              </div>
            )}

            <div className="rfng-actions">
              <button type="submit" className="rfng-btn">
                Generate Representation &amp; Hearing Brief
              </button>
              <button
                type="button"
                className="rfng-btn rfng-btn-secondary"
                onClick={() => {
                  if (typeof window !== 'undefined' && typeof window.print === 'function') {
                    window.print();
                  }
                }}
              >
                Print Hearing Notes
              </button>
              <button
                type="button"
                className="rfng-btn rfng-btn-secondary"
                onClick={handleResetLocalDraft}
              >
                Clear Local Draft
              </button>
            </div>
          </form>

          {generatedPacket && (
            <div style={{ marginTop: '1rem' }}>
              <h3>Generated Representation &amp; Hearing Preparation Brief</h3>
              <pre className="rfng-pre">{generatedPacket}</pre>
              <div className="rfng-actions">
                <button
                  type="button"
                  className="rfng-btn"
                  onClick={() =>
                    downloadFile('floodplain-representation-brief.txt', generatedPacket)
                  }
                >
                  Download Brief (.txt)
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
