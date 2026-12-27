import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  COASTAL_EMERGENCY_CALLOUT,
  CRZ_CATEGORIES,
  DOCUMENT_STAGES,
  LOCATION_PROFILES,
  MAP_SCALE_REFERENCE,
  MISSING_FIELD_LABEL,
  NON_DETERMINATION_GUARDRAIL,
  NOTICE_EXAMPLES,
  PROVENANCE_TYPES,
  PUBLIC_NOTICE_RESPONSE_CHECKLIST,
} from './catalog.js';
import {
  buildNoticeResponsePacket,
  classifyNoticeDocumentSignals,
  evaluateMapReadingLimits,
  exportChecklistAndSourcesCsv,
  filterAuthorityDirectory,
  filterCrzCategories,
  filterNoticeExamples,
  resolveLocationSources,
  resolveNoticeExample,
  resolveOfficialNotifications,
  summarizeChecklistProgress,
  validateNoticeResponseDraft,
} from './explainerEngine.js';
import { clearExplainerState, loadExplainerState, saveExplainerState } from './storage.js';
import './explainer.css';

const TABS = [
  { key: 'categories_maps', label: '1. CRZ Categories & Maps' },
  { key: 'location_sources', label: '2. Location & Official Sources' },
  { key: 'stages_notices', label: '3. Draft vs Approved vs Final' },
  { key: 'checklist_brief', label: '4. Notice Response Checklist' },
  { key: 'authority_directory', label: '5. Authority Directory' },
];

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function freshnessClass(status) {
  if (status === 'fresh') return 'crze-badge crze-badge-fresh';
  if (status === 'aging') return 'crze-badge crze-badge-aging';
  return 'crze-badge crze-badge-stale';
}

function stageBadgeClass(stageId) {
  if (stageId === 'final_permission') return 'crze-badge crze-badge-final';
  if (stageId === 'approved_plan') return 'crze-badge crze-badge-approved';
  return 'crze-badge crze-badge-draft';
}

export default function CrzClassificationExplainer() {
  const [activeTab, setActiveTab] = useState('categories_maps');
  const [announcement, setAnnouncement] = useState('');

  // Tab 1: CRZ categories & map scale literacy
  const [categoryQuery, setCategoryQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(CRZ_CATEGORIES[0].id);
  const [mapScaleInput, setMapScaleInput] = useState('25000');
  const [czmpEdition, setCzmpEdition] = useState('approved_2019');
  const [surveyYearInput, setSurveyYearInput] = useState('2019');
  const [hasCadastralOverlay, setHasCadastralOverlay] = useState(false);

  // Tab 2: Location-sensitive source finder
  const [selectedStateId, setSelectedStateId] = useState(LOCATION_PROFILES[0].id);
  const [selectedDistrict, setSelectedDistrict] = useState(LOCATION_PROFILES[0].districts[0]);
  const [localityNote, setLocalityNote] = useState('');

  // Tab 3: Draft vs Approved Plan vs Final Permission
  const [sigDraftDeadline, setSigDraftDeadline] = useState(false);
  const [sigProponentForm, setSigProponentForm] = useState(false);
  const [sigCzmpApproval, setSigCzmpApproval] = useState(false);
  const [sigCrzClearance, setSigCrzClearance] = useState(false);
  const [sigLocalSanction, setSigLocalSanction] = useState(false);
  const [sigCorrigendum, setSigCorrigendum] = useState(false);
  const [noticeStageFilter, setNoticeStageFilter] = useState('all');
  const [noticeProvenanceFilter, setNoticeProvenanceFilter] = useState('all');
  const [noticeQuery, setNoticeQuery] = useState('');
  const [selectedNoticeId, setSelectedNoticeId] = useState(NOTICE_EXAMPLES[0].id);

  // Tab 4: Checklist & response brief builder (local-only after user edit)
  const initialStored = useMemo(() => loadExplainerState('workspace').state || {}, []);
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialStored.checkedIds) ? initialStored.checkedIds : [],
  );
  const [noticeReference, setNoticeReference] = useState(() =>
    typeof initialStored.noticeReference === 'string' ? initialStored.noticeReference : '',
  );
  const [parcelReference, setParcelReference] = useState(() =>
    typeof initialStored.parcelReference === 'string' ? initialStored.parcelReference : '',
  );
  const [documentStage, setDocumentStage] = useState(() =>
    typeof initialStored.documentStage === 'string' ? initialStored.documentStage : 'draft_proposal',
  );
  const [factualObservations, setFactualObservations] = useState(() =>
    typeof initialStored.factualObservations === 'string'
      ? initialStored.factualObservations
      : '',
  );
  const [questionsForAuthority, setQuestionsForAuthority] = useState(() =>
    typeof initialStored.questionsForAuthority === 'string'
      ? initialStored.questionsForAuthority
      : '',
  );
  const [hasUserMutated, setHasUserMutated] = useState(false);
  const [draftErrors, setDraftErrors] = useState([]);
  const [briefSuccess, setBriefSuccess] = useState('');
  const [generatedBrief, setGeneratedBrief] = useState('');

  // Tab 5: Authority Directory
  const [authorityTierFilter, setAuthorityTierFilter] = useState('all');
  const [authoritySearch, setAuthoritySearch] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutated) return;
    saveExplainerState('workspace', {
      checkedIds,
      noticeReference,
      parcelReference,
      documentStage,
      factualObservations,
      questionsForAuthority,
    });
  }, [
    hasUserMutated,
    checkedIds,
    noticeReference,
    parcelReference,
    documentStage,
    factualObservations,
    questionsForAuthority,
  ]);

  const officialNotifications = useMemo(
    () => resolveOfficialNotifications(CATALOG_REFERENCE_DATE),
    [],
  );

  const filteredCategories = useMemo(
    () => filterCrzCategories(categoryQuery),
    [categoryQuery],
  );

  const selectedCategory = useMemo(
    () =>
      filteredCategories.find((c) => c.id === selectedCategoryId) ||
      filteredCategories[0] ||
      CRZ_CATEGORIES[0],
    [filteredCategories, selectedCategoryId],
  );

  const mapLimits = useMemo(
    () =>
      evaluateMapReadingLimits({
        scaleDenominator: mapScaleInput,
        czmpEdition,
        surveyYear: surveyYearInput,
        hasCadastralOverlay,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [mapScaleInput, czmpEdition, surveyYearInput, hasCadastralOverlay],
  );

  const locationResult = useMemo(
    () =>
      resolveLocationSources({
        stateId: selectedStateId,
        districtName: selectedDistrict,
        localityNote,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [selectedStateId, selectedDistrict, localityNote],
  );

  const decodedStage = useMemo(
    () =>
      classifyNoticeDocumentSignals({
        hasDraftObjectionDeadline: sigDraftDeadline,
        isProponentFormOnly: sigProponentForm,
        hasMoefccCzmpApproval: sigCzmpApproval,
        hasPriorCrzClearanceOrder: sigCrzClearance,
        hasLocalBuildingSanction: sigLocalSanction,
        isCorrigendumOrSuperseded: sigCorrigendum,
      }),
    [
      sigDraftDeadline,
      sigProponentForm,
      sigCzmpApproval,
      sigCrzClearance,
      sigLocalSanction,
      sigCorrigendum,
    ],
  );

  const resolvedNotices = useMemo(
    () => NOTICE_EXAMPLES.map((item) => resolveNoticeExample(item, CATALOG_REFERENCE_DATE)),
    [],
  );

  const filteredNotices = useMemo(
    () =>
      filterNoticeExamples(resolvedNotices, {
        stage: noticeStageFilter,
        provenanceType: noticeProvenanceFilter,
        query: noticeQuery,
      }),
    [resolvedNotices, noticeStageFilter, noticeProvenanceFilter, noticeQuery],
  );

  const selectedNotice = useMemo(
    () =>
      filteredNotices.find((n) => n.id === selectedNoticeId) ||
      filteredNotices[0] ||
      resolvedNotices[0],
    [filteredNotices, selectedNoticeId, resolvedNotices],
  );

  const checklistProgress = useMemo(
    () => summarizeChecklistProgress(checkedIds),
    [checkedIds],
  );

  const groupedChecklist = useMemo(() => {
    const groups = new Map();
    for (const item of PUBLIC_NOTICE_RESPONSE_CHECKLIST) {
      if (!groups.has(item.stepGroup)) groups.set(item.stepGroup, []);
      groups.get(item.stepGroup).push(item);
    }
    return [...groups.entries()];
  }, []);

  const filteredAuthorities = useMemo(
    () =>
      filterAuthorityDirectory({
        tier: authorityTierFilter,
        query: authoritySearch,
      }),
    [authorityTierFilter, authoritySearch],
  );

  const authorityTierOptions = useMemo(
    () => Array.from(new Set(filterAuthorityDirectory().map((a) => a.tier))),
    [],
  );

  const handleStateChange = (nextStateId) => {
    setSelectedStateId(nextStateId);
    const nextProfile =
      LOCATION_PROFILES.find((item) => item.id === nextStateId) || LOCATION_PROFILES[0];
    setSelectedDistrict(nextProfile.districts[0] || '');
    setAnnouncement(`Loaded official sources for ${nextProfile.stateOrUt}.`);
  };

  const handleToggleChecklistItem = (itemId) => {
    setHasUserMutated(true);
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const handleTabKeyDown = (index, event) => {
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
  };

  const handleGenerateBrief = (event) => {
    event.preventDefault();
    setDraftErrors([]);
    setBriefSuccess('');

    const draft = {
      noticeReference,
      parcelReference,
      documentStage,
      factualObservations,
      questionsForAuthority,
      checkedIds,
    };

    const validation = validateNoticeResponseDraft(draft);
    if (!validation.valid) {
      setDraftErrors(validation.errors);
      setAnnouncement('Please fix the privacy or safety validation warnings before generating.');
      return;
    }

    const packet = buildNoticeResponsePacket(draft, locationResult);
    setGeneratedBrief(packet);
    setBriefSuccess(
      'Generated your private CRZ public-notice response brief locally. Review before filing through official SCZMA/SPCB/PARIVESH channels.',
    );
    setAnnouncement('Generated public-notice response brief.');
  };

  const handleClearLocalDraft = () => {
    clearExplainerState('workspace');
    setHasUserMutated(false);
    setCheckedIds([]);
    setNoticeReference('');
    setParcelReference('');
    setDocumentStage('draft_proposal');
    setFactualObservations('');
    setQuestionsForAuthority('');
    setGeneratedBrief('');
    setDraftErrors([]);
    setBriefSuccess('');
    setAnnouncement('Cleared local draft and checklist state.');
  };

  return (
    <main className="crze-page">
      <Link to="/learn" className="crze-breadcrumb">
        ← Back to Learn Tools
      </Link>

      <header className="crze-header">
        <span className="crze-kicker">Coastal Governance · Issue #3312</span>
        <h1>Coastal Regulation Zone Classification and Development-Notice Explainer</h1>
        <p className="crze-subtitle">
          Understand CRZ-IA, CRZ-IB, CRZ-II, CRZ-IIIA/IIIB, and CRZ-IVA/IVB categories from
          official notifications and approved CZMPs, open location-sensitive State/UT portals
          without parcel-level legal determinations, distinguish draft proposals from approved plans
          and final permissions, and prepare a public-notice response checklist and authority
          routing plan.
        </p>
      </header>

      <section className="crze-emergency-banner" aria-label="Coastal emergency alert guidance">
        <strong>{COASTAL_EMERGENCY_CALLOUT.title}</strong>
        <p>{COASTAL_EMERGENCY_CALLOUT.instruction}</p>
        <div className="crze-emergency-numbers">
          {COASTAL_EMERGENCY_CALLOUT.numbers.map((num) => (
            <span key={num} className="crze-chip">
              {num}
            </span>
          ))}
        </div>
      </section>

      <section className="crze-guardrail-banner" aria-label="Non-determination guardrail">
        <strong>No Parcel-Level Legal Determinations:</strong> {NON_DETERMINATION_GUARDRAIL}
      </section>

      <div className="crze-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="crze-tablist" role="tablist" aria-label="CRZ explainer sections">
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              id={`crze-tab-${tab.key}`}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`crze-panel-${tab.key}`}
              tabIndex={isSelected ? 0 : -1}
              className="crze-tab"
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(idx, e)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'categories_maps' && (
        <section
          id="crze-panel-categories_maps"
          role="tabpanel"
          aria-labelledby="crze-tab-categories_maps"
          className="crze-panel"
        >
          <article className="crze-card">
            <h2>Current Official CRZ Notifications &amp; Mapping Portals</h2>
            <div className="crze-grid-three">
              {officialNotifications.map((notif) => (
                <div key={notif.id} className="crze-checklist-group">
                  <div className="crze-meta-row">
                    <span className="crze-badge crze-badge-official">Official Source</span>
                    <span className={freshnessClass(notif.freshness.status)}>
                      {notif.freshness.label}
                    </span>
                  </div>
                  <h3>{notif.title}</h3>
                  <p className="crze-muted">{notif.issuedBy}</p>
                  <p>{notif.summary}</p>
                  <p className="crze-muted">
                    Effective date: {notif.effectiveDate || 'Standing portal'} · Verified:{' '}
                    {notif.lastVerifiedDate}
                  </p>
                  <div className="crze-link-list">
                    {notif.safeSourceUrl && (
                      <a
                        href={notif.safeSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crze-link-pill"
                      >
                        Open Official Source ↗
                      </a>
                    )}
                    {notif.safeFallbackUrl && (
                      <a
                        href={notif.safeFallbackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crze-link-pill"
                      >
                        Authority Portal ↗
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="crze-card">
            <h2>CRZ Categories Explorer (CRZ Notification, 2019)</h2>
            <div className="crze-filters" style={{ marginBottom: '1rem' }}>
              <label htmlFor="crze-category-search" className="crze-field">
                Filter CRZ categories or keywords (e.g. mangrove, 50 m, intertidal, 5 ppt)
                <input
                  id="crze-category-search"
                  type="text"
                  className="crze-input"
                  value={categoryQuery}
                  onChange={(e) => setCategoryQuery(e.target.value)}
                  placeholder="Search CRZ-IA, CRZ-IIIA, NDZ, tidal creek..."
                />
              </label>
            </div>

            <div className="crze-grid-two">
              <div className="crze-record-list" role="region" aria-label="CRZ categories list">
                {filteredCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={selectedCategory.id === cat.id}
                    className="crze-record-item"
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      setAnnouncement(`Selected ${cat.code}: ${cat.title}`);
                    }}
                  >
                    <span className="crze-record-title">
                      {cat.code} — {cat.title}
                    </span>
                    <span className="crze-muted">{cat.zoneType}</span>
                  </button>
                ))}
                {filteredCategories.length === 0 && (
                  <p className="crze-muted">No CRZ categories match that search filter.</p>
                )}
              </div>

              <div className="crze-card" aria-live="polite">
                <h3>
                  {selectedCategory.code}: {selectedCategory.title}
                </h3>
                <dl className="crze-dl">
                  <dt>Notification Basis</dt>
                  <dd>{selectedCategory.notificationBasis}</dd>
                  <dt>Zone Classification</dt>
                  <dd>{selectedCategory.zoneType}</dd>
                  <dt>Setback / NDZ Rule</dt>
                  <dd>{selectedCategory.ndzOrSetbackRule}</dd>
                  <dt>What to Check on Map</dt>
                  <dd>{selectedCategory.mapLegendHints}</dd>
                  <dt>Regulated Activities</dt>
                  <dd>{selectedCategory.highLevelActivityNote}</dd>
                  <dt>Common Misconception</dt>
                  <dd>{selectedCategory.commonMisconceptions}</dd>
                </dl>
                {selectedCategory.safeSourceUrl && (
                  <a
                    href={selectedCategory.safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="crze-link-pill"
                  >
                    Read Official Notification / CZMP Reference ↗
                  </a>
                )}
              </div>
            </div>
          </article>

          <article className="crze-card">
            <h2>Approved CZMP Map Scale &amp; 2011 vs 2019 Transition Checker</h2>
            <p className="crze-muted">
              Check why a regional CZMP map sheet cannot confirm whether an individual plot lies
              inside or outside a No Development Zone.
            </p>
            <div className="crze-filters" style={{ marginBottom: '1rem' }}>
              <label htmlFor="crze-map-scale" className="crze-field">
                Map Scale (1 : X)
                <select
                  id="crze-map-scale"
                  className="crze-select"
                  value={mapScaleInput}
                  onChange={(e) => setMapScaleInput(e.target.value)}
                >
                  {MAP_SCALE_REFERENCE.map((item) => (
                    <option key={item.id} value={String(item.scaleDenominator)}>
                      {item.scaleLabel}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="crze-czmp-edition" className="crze-field">
                CZMP Plan Approval Status
                <select
                  id="crze-czmp-edition"
                  className="crze-select"
                  value={czmpEdition}
                  onChange={(e) => setCzmpEdition(e.target.value)}
                >
                  <option value="approved_2019">Approved 2019 CZMP (MoEF&amp;CC approved)</option>
                  <option value="interim_2011">Interim 2011 CZMP (2019 CZMP pending)</option>
                  <option value="draft_2019">Draft 2019 CZMP (Under consultation)</option>
                </select>
              </label>

              <label htmlFor="crze-survey-year" className="crze-field">
                HTL / Base Survey Year
                <input
                  id="crze-survey-year"
                  type="number"
                  min="1980"
                  max="2026"
                  className="crze-input"
                  value={surveyYearInput}
                  onChange={(e) => setSurveyYearInput(e.target.value)}
                />
              </label>

              <label htmlFor="crze-cadastral-overlay" className="crze-check-label">
                <input
                  id="crze-cadastral-overlay"
                  type="checkbox"
                  checked={hasCadastralOverlay}
                  onChange={(e) => setHasCadastralOverlay(e.target.checked)}
                />
                <span>1:4,000 cadastral survey overlay verified by authorised agency</span>
              </label>
            </div>

            <div className="crze-alert-warn" aria-live="polite">
              <strong>{mapLimits.scaleBandLabel}</strong>
              <ul>
                {mapLimits.findings.map((finding) => (
                  <li key={finding}>{finding}</li>
                ))}
              </ul>
              <p className="crze-muted" style={{ marginBottom: 0 }}>
                Parcel-level determination supported: No — {mapLimits.nonDeterminationDisclaimer}
              </p>
            </div>
          </article>
        </section>
      )}

      {activeTab === 'location_sources' && (
        <section
          id="crze-panel-location_sources"
          role="tabpanel"
          aria-labelledby="crze-tab-location_sources"
          className="crze-panel"
        >
          <article className="crze-card">
            <h2>Location-Sensitive Official Source Finder (Non-Determining)</h2>
            <p className="crze-muted">
              Select your coastal State/UT and district to open verified SCZMA, CZMP viewer,
              public-hearing, and PARIVESH clearance portals.
            </p>
            <div className="crze-filters" style={{ marginBottom: '1rem' }}>
              <label htmlFor="crze-state-select" className="crze-field">
                Coastal State / Union Territory
                <select
                  id="crze-state-select"
                  className="crze-select"
                  value={selectedStateId}
                  onChange={(e) => handleStateChange(e.target.value)}
                >
                  {LOCATION_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.stateOrUt}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="crze-district-select" className="crze-field">
                Coastal District / Stretch
                <select
                  id="crze-district-select"
                  className="crze-select"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                >
                  {locationResult.districts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="crze-locality-note" className="crze-field">
                Optional Taluk / Harbour / Ward Context (no phone/Aadhaar/GPS)
                <input
                  id="crze-locality-note"
                  type="text"
                  className="crze-input"
                  value={localityNote}
                  onChange={(e) => setLocalityNote(e.target.value)}
                  placeholder="e.g. Mirkarwada fishing harbour stretch"
                />
              </label>
            </div>

            {locationResult.localityHadPii && (
              <div className="crze-alert-error" role="alert">
                Sensitive identifiers ({locationResult.localityPiiCategories.join(', ')}) detected in
                locality context and automatically redacted in local previews.
              </div>
            )}

            <div className="crze-card">
              <div className="crze-meta-row">
                <span className="crze-badge crze-badge-official">Verified Official Portals</span>
                <span className={freshnessClass(locationResult.freshness.status)}>
                  {locationResult.freshness.label}
                </span>
              </div>
              <h3>
                {locationResult.stateOrUt} — {locationResult.selectedDistrict || 'Coastal Stretch'}
              </h3>
              <dl className="crze-dl">
                <dt>Competent SCZMA</dt>
                <dd>{locationResult.sczmaName}</dd>
                <dt>CZMP &amp; Approval Context</dt>
                <dd>{locationResult.czmpStatusNote}</dd>
                <dt>Sources Checked On</dt>
                <dd>{locationResult.lastVerifiedDate}</dd>
                {locationResult.safeLocalityNote && (
                  <>
                    <dt>Local Context Note</dt>
                    <dd>{locationResult.safeLocalityNote}</dd>
                  </>
                )}
              </dl>

              <h4>Official Portal &amp; CZMP Sheet Links</h4>
              <div className="crze-link-list">
                {locationResult.verifiedSources.map((src) =>
                  src.url ? (
                    <a
                      key={src.label}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="crze-link-pill"
                    >
                      {src.label} ({src.role}) ↗
                    </a>
                  ) : null,
                )}
              </div>

              <div className="crze-alert-warn" style={{ marginTop: '0.85rem' }}>
                <strong>Why This Is Not a Parcel-Level Legal Determination:</strong>{' '}
                {locationResult.determinationWarning}
              </div>
            </div>
          </article>
        </section>
      )}

      {activeTab === 'stages_notices' && (
        <section
          id="crze-panel-stages_notices"
          role="tabpanel"
          aria-labelledby="crze-tab-stages_notices"
          className="crze-panel"
        >
          <article className="crze-card">
            <h2>Distinguishing Draft Proposals, Approved Plans &amp; Final Permissions</h2>
            <div className="crze-table-wrap">
              <table className="crze-table">
                <thead>
                  <tr>
                    <th>Document Stage</th>
                    <th>Approved Plan?</th>
                    <th>Final Permission?</th>
                    <th>What It Means for Residents</th>
                    <th>Key Verification Steps</th>
                  </tr>
                </thead>
                <tbody>
                  {DOCUMENT_STAGES.map((stage) => (
                    <tr key={stage.id}>
                      <td>
                        <strong>{stage.label}</strong>
                        <div className="crze-meta-row">
                          <span className={stageBadgeClass(stage.id)}>{stage.legalEffectBadge}</span>
                        </div>
                      </td>
                      <td>{stage.isApprovedPlan ? 'Yes' : 'No'}</td>
                      <td>{stage.isFinalPermission ? 'Yes (verify conditions)' : 'No'}</td>
                      <td>{stage.whatItMeansForResidents}</td>
                      <td>
                        <ul>
                          {stage.verifyBeforeActing.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="crze-card">
            <h2>Interactive Notice-Stage Decoder</h2>
            <p className="crze-muted">
              Tick what appears in the notice or document you received to separate draft proposals,
              approved plans, and final permissions.
            </p>
            <div className="crze-checklist-group">
              <label htmlFor="crze-sig-deadline" className="crze-check-label">
                <input
                  id="crze-sig-deadline"
                  type="checkbox"
                  checked={sigDraftDeadline}
                  onChange={(e) => setSigDraftDeadline(e.target.checked)}
                />
                <span>Document invites public objections/suggestions with a closing deadline or hearing date</span>
              </label>
              <label htmlFor="crze-sig-proponent" className="crze-check-label">
                <input
                  id="crze-sig-proponent"
                  type="checkbox"
                  checked={sigProponentForm}
                  onChange={(e) => setSigProponentForm(e.target.checked)}
                />
                <span>Document is an applicant Form-I CRZ application, EIA draft, or proponent map</span>
              </label>
              <label htmlFor="crze-sig-czmp" className="crze-check-label">
                <input
                  id="crze-sig-czmp"
                  type="checkbox"
                  checked={sigCzmpApproval}
                  onChange={(e) => setSigCzmpApproval(e.target.checked)}
                />
                <span>Document carries a formal MoEF&amp;CC CZMP approval letter / gazetted plan status</span>
              </label>
              <label htmlFor="crze-sig-clearance" className="crze-check-label">
                <input
                  id="crze-sig-clearance"
                  type="checkbox"
                  checked={sigCrzClearance}
                  onChange={(e) => setSigCrzClearance(e.target.checked)}
                />
                <span>Document is a signed Prior CRZ Clearance order by MoEF&amp;CC or SCZMA with stipulated conditions</span>
              </label>
              <label htmlFor="crze-sig-local" className="crze-check-label">
                <input
                  id="crze-sig-local"
                  type="checkbox"
                  checked={sigLocalSanction}
                  onChange={(e) => setSigLocalSanction(e.target.checked)}
                />
                <span>Separate Municipal/Panchayat building sanction &amp; SPCB Consent are also confirmed</span>
              </label>
              <label htmlFor="crze-sig-corrigendum" className="crze-check-label">
                <input
                  id="crze-sig-corrigendum"
                  type="checkbox"
                  checked={sigCorrigendum}
                  onChange={(e) => setSigCorrigendum(e.target.checked)}
                />
                <span>Document is a corrigendum, withdrawal, or replaced by a newer notice</span>
              </label>
            </div>

            <div className="crze-alert-warn" aria-live="polite">
              <strong>{decodedStage.stageLabel}</strong>
              <div className="crze-meta-row">
                <span className={stageBadgeClass(decodedStage.detectedStageId)}>
                  {decodedStage.legalEffectBadge}
                </span>
              </div>
              <p>{decodedStage.guidance}</p>
              <ul>
                {decodedStage.missingChecks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            </div>
          </article>

          <article className="crze-card">
            <h2>Reference Plans &amp; Illustrative Notice Examples</h2>
            <div className="crze-filters" style={{ marginBottom: '1rem' }}>
              <label htmlFor="crze-notice-provenance" className="crze-field">
                Provenance Filter
                <select
                  id="crze-notice-provenance"
                  className="crze-select"
                  value={noticeProvenanceFilter}
                  onChange={(e) => setNoticeProvenanceFilter(e.target.value)}
                >
                  <option value="all">All (Official References + Illustrative Demos)</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>
                    Official Portal References Only
                  </option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    Illustrative Workflow Demos Only
                  </option>
                </select>
              </label>

              <label htmlFor="crze-notice-stage-filter" className="crze-field">
                Document Stage Filter
                <select
                  id="crze-notice-stage-filter"
                  className="crze-select"
                  value={noticeStageFilter}
                  onChange={(e) => setNoticeStageFilter(e.target.value)}
                >
                  <option value="all">All Stages</option>
                  {DOCUMENT_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="crze-notice-search" className="crze-field">
                Search Notice Examples
                <input
                  id="crze-notice-search"
                  type="text"
                  className="crze-input"
                  value={noticeQuery}
                  onChange={(e) => setNoticeQuery(e.target.value)}
                  placeholder="Search Maharashtra, Kerala, draft, clearance..."
                />
              </label>
            </div>

            <div className="crze-grid-two">
              <div className="crze-record-list">
                {filteredNotices.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    aria-pressed={selectedNotice.id === rec.id}
                    className="crze-record-item"
                    onClick={() => setSelectedNoticeId(rec.id)}
                  >
                    <span className="crze-record-title">{rec.title}</span>
                    <div className="crze-meta-row">
                      <span
                        className={
                          rec.isIllustrativeDemo
                            ? 'crze-badge crze-badge-demo'
                            : 'crze-badge crze-badge-official'
                        }
                      >
                        {rec.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Reference'}
                      </span>
                      <span className={stageBadgeClass(rec.stage)}>{rec.stageLabel}</span>
                    </div>
                  </button>
                ))}
                {filteredNotices.length === 0 && (
                  <p className="crze-muted">No notice examples match the selected filters.</p>
                )}
              </div>

              <div className="crze-card">
                <h3>{selectedNotice.title}</h3>
                <dl className="crze-dl">
                  <dt>Provenance</dt>
                  <dd>
                    {selectedNotice.isIllustrativeDemo
                      ? 'Illustrative Workflow Demo (Synthetic Example)'
                      : 'Verified Official Portal / Gazette Reference'}
                  </dd>
                  <dt>Stage Classification</dt>
                  <dd>{selectedNotice.stageLabel}</dd>
                  <dt>Issuing Authority</dt>
                  <dd>{selectedNotice.issuingAuthority}</dd>
                  <dt>Jurisdiction</dt>
                  <dd>{selectedNotice.jurisdiction}</dd>
                  <dt>Publication Date</dt>
                  <dd>{selectedNotice.publicationDate || MISSING_FIELD_LABEL}</dd>
                  <dt>Objection Deadline</dt>
                  <dd>{selectedNotice.deadlineDate || MISSING_FIELD_LABEL}</dd>
                  <dt>Summary</dt>
                  <dd>{selectedNotice.summary}</dd>
                  <dt>Stage Distinction</dt>
                  <dd>{selectedNotice.distinctionNote}</dd>
                </dl>
                {selectedNotice.safeSourceUrl && (
                  <a
                    href={selectedNotice.safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="crze-link-pill"
                  >
                    {selectedNotice.isIllustrativeDemo
                      ? 'Illustrative Demo URL (Example Domain)'
                      : 'Open Official Reference Document ↗'}
                  </a>
                )}
              </div>
            </div>
          </article>
        </section>
      )}

      {activeTab === 'checklist_brief' && (
        <section
          id="crze-panel-checklist_brief"
          role="tabpanel"
          aria-labelledby="crze-tab-checklist_brief"
          className="crze-panel"
        >
          <article className="crze-card">
            <h2>
              Public-Notice Response Checklist ({checklistProgress.completedCount}/
              {checklistProgress.totalCount} · {checklistProgress.percent}%)
            </h2>
            <p className="crze-muted">
              Tick items as you review a CRZ public notice or draft CZMP sheet. Progress stays on
              this device only and is never transmitted to any server.
            </p>
            {groupedChecklist.map(([groupName, items]) => (
              <div key={groupName} className="crze-checklist-group">
                <h3>{groupName}</h3>
                {items.map((item) => (
                  <label key={item.id} htmlFor={`crze-${item.id}`} className="crze-check-label">
                    <input
                      id={`crze-${item.id}`}
                      type="checkbox"
                      checked={checkedIds.includes(item.id)}
                      onChange={() => handleToggleChecklistItem(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <br />
                      <span className="crze-muted">{item.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </article>

          <article className="crze-card">
            <h2>Privacy-Safe Public-Notice Response &amp; Clarification Brief Builder</h2>
            <p className="crze-muted">
              Prepare factual observations and authority clarification questions without entering
              phone numbers, emails, Aadhaar/PAN IDs, exact 5-decimal GPS points, or unconfirmed
              parcel-level legal claims.
            </p>
            <form onSubmit={handleGenerateBrief}>
              <div className="crze-filters">
                <label htmlFor="crze-draft-notice-ref" className="crze-field">
                  Notice / Docket / CZMP Sheet Reference *
                  <input
                    id="crze-draft-notice-ref"
                    type="text"
                    className="crze-input"
                    value={noticeReference}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setNoticeReference(e.target.value);
                    }}
                    placeholder="e.g. MCZMA/CZMP-2019/Sheet MH-41"
                  />
                </label>

                <label htmlFor="crze-draft-stage" className="crze-field">
                  Identified Document Stage
                  <select
                    id="crze-draft-stage"
                    className="crze-select"
                    value={documentStage}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setDocumentStage(e.target.value);
                    }}
                  >
                    {DOCUMENT_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label htmlFor="crze-draft-parcel-ref" className="crze-field">
                  Non-Identifying Locality / Survey Reference
                  <input
                    id="crze-draft-parcel-ref"
                    type="text"
                    className="crze-input"
                    value={parcelReference}
                    onChange={(e) => {
                      setHasUserMutated(true);
                      setParcelReference(e.target.value);
                    }}
                    placeholder="e.g. Coastal Ward 4, Survey 112/B (no personal IDs)"
                  />
                </label>
              </div>

              <label
                htmlFor="crze-draft-observations"
                className="crze-field"
                style={{ marginTop: '0.85rem' }}
              >
                Factual Map, Access, Livelihood, or Ecological Observations *
                <textarea
                  id="crze-draft-observations"
                  rows={4}
                  className="crze-textarea"
                  value={factualObservations}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setFactualObservations(e.target.value);
                  }}
                  placeholder="Describe observed CZMP scale discrepancies, mangrove buffer omission, or traditional landing-site access blockage."
                />
              </label>

              <label
                htmlFor="crze-draft-questions"
                className="crze-field"
                style={{ marginTop: '0.85rem' }}
              >
                Clarification / Verification Requests for the Authority
                <textarea
                  id="crze-draft-questions"
                  rows={3}
                  className="crze-textarea"
                  value={questionsForAuthority}
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setQuestionsForAuthority(e.target.value);
                  }}
                  placeholder="Request 1:4,000 cadastral overlay verification, confirmed submission deadline, or copies of clearance conditions."
                />
              </label>

              {draftErrors.length > 0 && (
                <div className="crze-alert-error" role="alert">
                  <strong>Please fix before generating:</strong>
                  <ul>
                    {draftErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {briefSuccess && (
                <div className="crze-alert-ok" role="status">
                  {briefSuccess}
                </div>
              )}

              <div className="crze-actions">
                <button type="submit" className="crze-btn">
                  Generate Response Brief
                </button>
                <button
                  type="button"
                  className="crze-btn crze-btn-secondary"
                  onClick={() => {
                    const csv = exportChecklistAndSourcesCsv({
                      checkedIds,
                      locationResult,
                      draft: { noticeReference, parcelReference, documentStage },
                    });
                    downloadTextFile(
                      'crz-checklist-and-sources.csv',
                      csv,
                      'text/csv;charset=utf-8',
                    );
                  }}
                >
                  Export Checklist &amp; Sources (CSV)
                </button>
                {generatedBrief && (
                  <button
                    type="button"
                    className="crze-btn crze-btn-secondary"
                    onClick={() =>
                      downloadTextFile('crz-public-notice-brief.txt', generatedBrief)
                    }
                  >
                    Download Brief (TXT)
                  </button>
                )}
                <button
                  type="button"
                  className="crze-btn crze-btn-secondary"
                  onClick={handleClearLocalDraft}
                >
                  Clear Local Draft
                </button>
              </div>
            </form>

            {generatedBrief && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Generated Draft Brief (Local Preview Only)</h3>
                <pre className="crze-pre">{generatedBrief}</pre>
              </div>
            )}
          </article>
        </section>
      )}

      {activeTab === 'authority_directory' && (
        <section
          id="crze-panel-authority_directory"
          role="tabpanel"
          aria-labelledby="crze-tab-authority_directory"
          className="crze-panel"
        >
          <article className="crze-card">
            <h2>CRZ Authority Directory (Permitted Activity vs Objection Review)</h2>
            <p className="crze-muted">
              Identify which authority handles CRZ clearances and building permits versus public
              hearings, CZMP boundary objections, coastal violations, or appeals.
            </p>
            <div className="crze-filters" style={{ marginBottom: '1rem' }}>
              <label htmlFor="crze-authority-tier" className="crze-field">
                Authority Tier
                <select
                  id="crze-authority-tier"
                  className="crze-select"
                  value={authorityTierFilter}
                  onChange={(e) => setAuthorityTierFilter(e.target.value)}
                >
                  <option value="all">All Tiers</option>
                  {authorityTierOptions.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="crze-authority-search" className="crze-field">
                Search by Activity, Role, or Authority (e.g. hearing, mangrove, appeal, SCZMA)
                <input
                  id="crze-authority-search"
                  type="text"
                  className="crze-input"
                  value={authoritySearch}
                  onChange={(e) => setAuthoritySearch(e.target.value)}
                  placeholder="Search SCZMA, SPCB, Collector, NGT, building permit..."
                />
              </label>
            </div>

            <div className="crze-record-list">
              {filteredAuthorities.map((auth) => (
                <article key={auth.id} className="crze-checklist-group">
                  <div className="crze-meta-row">
                    <span className="crze-badge crze-badge-approved">{auth.tier}</span>
                    <span className="crze-badge crze-badge-official">
                      {auth.responsibilityCategory}
                    </span>
                  </div>
                  <h3>{auth.name}</h3>
                  <dl className="crze-dl">
                    <dt>Jurisdiction Scope</dt>
                    <dd>{auth.jurisdictionScope}</dd>
                    <dt>Permitted Activity Role</dt>
                    <dd>{auth.handlesActivities}</dd>
                    <dt>Objection / Review Role</dt>
                    <dd>{auth.handlesObjections}</dd>
                  </dl>
                  <div className="crze-link-list">
                    {auth.safePortalUrl && (
                      <a
                        href={auth.safePortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crze-link-pill"
                      >
                        Primary Portal ↗
                      </a>
                    )}
                    {auth.safeSecondaryUrl && (
                      <a
                        href={auth.safeSecondaryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crze-link-pill"
                      >
                        Related Authority Portal ↗
                      </a>
                    )}
                  </div>
                </article>
              ))}
              {filteredAuthorities.length === 0 && (
                <p className="crze-muted">No authorities match that search filter.</p>
              )}
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
