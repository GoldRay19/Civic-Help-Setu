import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACCOMMODATION_NEED_OPTIONS,
  CORRECTION_REASONS,
  EVIDENCE_BASIS_OPTIONS,
  FACILITY_FEATURE_CATALOG,
  LEGAL_BASELINE_SOURCES,
  OBLIGATION_TIERS,
  OBLIGATION_TIER_META,
} from './catalog.js';
import {
  buildNeutralAdvanceRequestMessage,
  buildRedactedVisitPack,
  filterOfficeRecords,
  generateVisitChecklist,
  getCatalogOffices,
  submitFacilityCorrection,
  todayIsoDate,
  transitionCorrectionWorkflow,
} from './coordinatorEngine.js';
import { inspectPrivacyAndDiagnosisRisks } from './privacy.js';
import {
  clearWorkspaceState,
  createEmptyWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import './coordinator.css';

const TABS = [
  {
    id: 'catalogue',
    label: '1. Office Access Catalogue',
    plainLabel: '1. Check Office Access',
  },
  {
    id: 'needs',
    label: '2. Needs & Visit Checklist',
    plainLabel: '2. Needs & Checklist',
  },
  {
    id: 'request',
    label: '3. Neutral Advance Request',
    plainLabel: '3. Write Office Request',
  },
  {
    id: 'feedback',
    label: '4. Feedback & Corrections',
    plainLabel: '4. Report Wrong Info',
  },
];

const SPOKEN_LANGUAGES = [
  'English',
  'Hindi',
  'Kannada',
  'Marathi',
  'Tamil',
  'Telugu',
  'Bengali',
];

const REPLY_FORMATS = [
  'Written email or large-print reply',
  'Plain-text SMS or written counter memo',
  'Accessible PDF / screen-reader digital document',
  'Relay / assisted phone call',
];

function triggerDownload(filename, content) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
  return true;
}

export default function OfficeAccessibilityCoordinator({
  referenceDate: refDateProp,
  initialOfficeId,
} = {}) {
  const referenceDate = refDateProp || todayIsoDate();
  const [state, setState] = useState(() => {
    const loaded = loadWorkspaceState();
    if (initialOfficeId) {
      return { ...loaded, selectedOfficeId: initialOfficeId };
    }
    return loaded;
  });

  const [activeTab, setActiveTab] = useState('catalogue');
  const [searchQuery, setSearchQuery] = useState('');
  const [requiredFeatureKey, setRequiredFeatureKey] = useState('all');
  const [scenarioFilter, setScenarioFilter] = useState('all');
  const [hideUnverified, setHideUnverified] = useState(false);

  const [correctionForm, setCorrectionForm] = useState({
    featureKey: 'lifts',
    reasonId: 'temporary_lift_outage',
    evidenceBasis: 'direct_visit_observation',
    observationNote: '',
    officialNoticeUrl: '',
  });
  const [correctionError, setCorrectionError] = useState('');
  const [liveStatus, setLiveStatus] = useState(
    'Office accessibility coordinator ready. No medical diagnosis is required.',
  );

  const tabRefs = useRef([]);

  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  const offices = useMemo(() => getCatalogOffices(referenceDate), [referenceDate]);

  const filteredOffices = useMemo(
    () =>
      filterOfficeRecords(offices, {
        query: searchQuery,
        requiredFeatureKey,
        scenarioFilter,
        hideUnverified,
      }),
    [offices, searchQuery, requiredFeatureKey, scenarioFilter, hideUnverified],
  );

  const selectedOffice = useMemo(
    () => offices.find((o) => o.id === state.selectedOfficeId) || offices[0] || null,
    [offices, state.selectedOfficeId],
  );

  const checklist = useMemo(
    () =>
      generateVisitChecklist({
        office: selectedOffice,
        selectedNeedIds: state.selectedNeedIds,
        preferredLanguage: state.preferredLanguage,
        visitDate: state.visitDate,
        checkedIds: state.checkedChecklistIds,
        plainLanguage: state.plainLanguage,
      }),
    [
      selectedOffice,
      state.selectedNeedIds,
      state.preferredLanguage,
      state.visitDate,
      state.checkedChecklistIds,
      state.plainLanguage,
    ],
  );

  const requestDraft = useMemo(
    () =>
      buildNeutralAdvanceRequestMessage({
        office: selectedOffice,
        selectedNeedIds: state.selectedNeedIds,
        preferredLanguage: state.preferredLanguage,
        preferredReplyFormat: state.preferredReplyFormat,
        visitDate: state.visitDate,
        appointmentWindow: state.appointmentWindow,
        practicalNote: state.practicalNote,
        plainLanguage: state.plainLanguage,
      }),
    [
      selectedOffice,
      state.selectedNeedIds,
      state.preferredLanguage,
      state.preferredReplyFormat,
      state.visitDate,
      state.appointmentWindow,
      state.practicalNote,
      state.plainLanguage,
    ],
  );

  const practicalNoteRisks = useMemo(
    () => inspectPrivacyAndDiagnosisRisks(state.practicalNote),
    [state.practicalNote],
  );

  const officeCorrections = useMemo(
    () =>
      state.correctionSubmissions.filter(
        (item) => !selectedOffice || item.officeId === selectedOffice.id,
      ),
    [state.correctionSubmissions, selectedOffice],
  );

  const plain = state.plainLanguage;
  const rootClassName = [
    'oac-root',
    state.highContrast ? 'oac-root--high-contrast' : '',
    plain ? 'oac-root--plain' : '',
  ]
    .filter(Boolean)
    .join(' ');

  function handleTabKeyDown(event, index) {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIdx];
      setActiveTab(targetTab.id);
      setLiveStatus(`Switched to ${plain ? targetTab.plainLabel : targetTab.label}.`);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  function selectOffice(officeId) {
    const found = offices.find((o) => o.id === officeId);
    setState((prev) => ({
      ...prev,
      selectedOfficeId: officeId,
      checkedChecklistIds: [],
    }));
    setLiveStatus(`Selected ${found?.name || officeId}.`);
  }

  function toggleNeed(needId) {
    setState((prev) => {
      const exists = prev.selectedNeedIds.includes(needId);
      const next = exists
        ? prev.selectedNeedIds.filter((id) => id !== needId)
        : [...prev.selectedNeedIds, needId];
      return { ...prev, selectedNeedIds: next };
    });
  }

  function toggleChecklistItem(itemId) {
    setState((prev) => {
      const exists = prev.checkedChecklistIds.includes(itemId);
      const next = exists
        ? prev.checkedChecklistIds.filter((id) => id !== itemId)
        : [...prev.checkedChecklistIds, itemId];
      return { ...prev, checkedChecklistIds: next };
    });
  }

  function handleTogglePlainLanguage() {
    setState((prev) => {
      const nextPlain = !prev.plainLanguage;
      setLiveStatus(
        nextPlain
          ? 'Plain language mode turned on.'
          : 'Standard detailed language mode turned on.',
      );
      return { ...prev, plainLanguage: nextPlain };
    });
  }

  function handleToggleHighContrast() {
    setState((prev) => {
      const nextContrast = !prev.highContrast;
      setLiveStatus(
        nextContrast ? 'High contrast display turned on.' : 'Default contrast display restored.',
      );
      return { ...prev, highContrast: nextContrast };
    });
  }

  async function handleCopyRequest() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(requestDraft.message);
        setLiveStatus('Neutral advance request message copied to clipboard.');
        return;
      }
      setLiveStatus('Clipboard unavailable; use Download summary or select the text below.');
    } catch {
      setLiveStatus('Could not copy automatically; select the text below or download it.');
    }
  }

  function handleDownloadPack() {
    const content = buildRedactedVisitPack({
      office: selectedOffice,
      checklist,
      requestDraft,
      corrections: officeCorrections,
    });
    const ok = triggerDownload('office-visit-accessibility-plan.txt', content);
    setLiveStatus(
      ok
        ? 'Redacted visit readiness summary downloaded.'
        : 'Download unavailable in this environment.',
    );
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    setCorrectionError('');
    const result = submitFacilityCorrection({
      office: selectedOffice,
      featureKey: correctionForm.featureKey,
      reasonId: correctionForm.reasonId,
      evidenceBasis: correctionForm.evidenceBasis,
      observationNote: correctionForm.observationNote,
      officialNoticeUrl: correctionForm.officialNoticeUrl,
      submittedDate: referenceDate,
    });

    if (!result.ok) {
      setCorrectionError(result.error);
      setLiveStatus(`Correction not saved: ${result.error}`);
      return;
    }

    setState((prev) => ({
      ...prev,
      correctionSubmissions: [result.correction, ...prev.correctionSubmissions],
    }));
    setCorrectionForm((prev) => ({
      ...prev,
      observationNote: '',
      officialNoticeUrl: '',
    }));
    setLiveStatus(
      result.correction.photoInferenceBlocked
        ? 'Photo-only report logged as unverified. Accessibility will not be inferred from photos.'
        : 'Facility correction logged for official source verification.',
    );
  }

  function handleAdvanceCorrection(correctionId, nextStatus) {
    const target = state.correctionSubmissions.find((c) => c.id === correctionId);
    if (!target) return;
    const verifiedSourceUrl =
      nextStatus === 'verified_source_updated'
        ? target.officialNoticeUrl || selectedOffice?.source?.url || ''
        : '';
    const res = transitionCorrectionWorkflow(target, {
      nextStatus,
      verifiedSourceUrl,
      updatedDate: referenceDate,
      reviewerNote:
        nextStatus === 'temporary_outage_posted'
          ? 'Temporary outage flag posted pending restoration notice.'
          : 'Reviewed against facility record without personal details.',
    });
    if (!res.ok) {
      setCorrectionError(res.error);
      return;
    }
    setState((prev) => ({
      ...prev,
      correctionSubmissions: prev.correctionSubmissions.map((c) =>
        c.id === correctionId ? res.correction : c,
      ),
    }));
    setLiveStatus(`Correction status moved to ${nextStatus}.`);
  }

  function handleClearSaved() {
    clearWorkspaceState();
    setState((prev) => ({
      ...createEmptyWorkspaceState(),
      plainLanguage: prev.plainLanguage,
      highContrast: prev.highContrast,
    }));
    setLiveStatus('Local visit preferences and feedback drafts cleared from this device.');
  }

  return (
    <div className={rootClassName} data-testid="office-accessibility-coordinator">
      <a className="oac-skip-link" href="#oac-main-content">
        {plain ? 'Skip to main content' : 'Skip to accessibility coordinator workspace'}
      </a>

      <Link className="oac-back-link" to="/learn">
        ← All Civic Learning Tools
      </Link>

      <header className="oac-panel oac-hero">
        <p className="oac-kicker">
          {plain
            ? 'Government office visits · Access planning'
            : 'Public-Service Access · Visit Readiness & Accommodation Coordinator'}
        </p>
        <h1>
          {plain
            ? 'Plan an Accessible Government Office Visit'
            : 'Government Office Accessibility Accommodation Request and Visit Readiness Coordinator'}
        </h1>
        <p className="oac-lead">
          {plain
            ? 'Check ramps, lifts, toilets, counters, language help, seating, and booking rules. Ask for help without sharing any medical diagnosis.'
            : 'Review verified public information on ramps, lifts, accessible toilets, counters, interpreters, seating, and appointment procedures; build a visit checklist and neutral advance request without a diagnosis; and report outdated facility details.'}
        </p>

        <div className="oac-callout oac-callout--privacy" role="note">
          <strong>{plain ? 'No diagnosis needed:' : 'Privacy & non-inference notice:'}</strong>{' '}
          {plain
            ? 'You never need to share a medical diagnosis, disability certificate, or staff names. Photos alone do not prove an office is accessible.'
            : 'No medical diagnosis is required. Unknown features stay clearly labelled "Unknown / not verified", accessibility is never inferred from photographs, and individual staff or visitor details are never published.'}
        </div>

        <div className="oac-toolbar" role="group" aria-label="Display and reading controls">
          <button
            type="button"
            className="oac-btn"
            aria-pressed={state.highContrast}
            onClick={handleToggleHighContrast}
            data-testid="toggle-high-contrast"
          >
            {state.highContrast ? 'High Contrast: On' : 'High Contrast: Off'}
          </button>
          <button
            type="button"
            className="oac-btn"
            aria-pressed={plain}
            onClick={handleTogglePlainLanguage}
            data-testid="toggle-plain-language"
          >
            {plain ? 'Plain Language: On' : 'Plain Language: Off'}
          </button>
          <label className="oac-check-row" style={{ margin: 0, padding: '0.45rem 0.75rem' }}>
            <input
              type="checkbox"
              checked={state.consentToPersist}
              onChange={(e) =>
                setState((prev) => ({ ...prev, consentToPersist: e.target.checked }))
              }
            />
            <span>
              {plain
                ? 'Save my choices on this device only'
                : 'Consent to save preferences locally on this device'}
            </span>
          </label>
          <button type="button" className="oac-btn" onClick={handleClearSaved}>
            {plain ? 'Clear my choices' : 'Clear local draft'}
          </button>
        </div>

        <div className="oac-status-bar" role="status" aria-live="polite" data-testid="live-status">
          {liveStatus}
        </div>
      </header>

      <nav aria-label="Coordinator sections">
        <div className="oac-tablist" role="tablist" aria-label="Office accessibility workflow steps">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`oac-tab-${tab.id}`}
                type="button"
                role="tab"
                className="oac-tab"
                aria-selected={isSelected}
                aria-controls={`oac-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab.id);
                  setLiveStatus(`Opened ${plain ? tab.plainLabel : tab.label}.`);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {plain ? tab.plainLabel : tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="oac-main-content">
        {/* TAB 1: CATALOGUE */}
        <section
          id="oac-panel-catalogue"
          role="tabpanel"
          aria-labelledby="oac-tab-catalogue"
          hidden={activeTab !== 'catalogue'}
        >
          <div className="oac-panel">
            <h2>{plain ? 'Find a government office' : 'Search & Filter Government Offices'}</h2>
            <p className="oac-muted">
              {plain
                ? 'Only checked features appear when you filter by a need. Unchecked features stay marked "Not checked yet".'
                : 'Filtering by a required access feature returns only offices where that feature is verified available. Unknown features and temporary lift outages are never treated as accessible.'}
            </p>
            <div className="oac-grid-3">
              <div className="oac-field">
                <label htmlFor="oac-search">
                  {plain ? 'Search office or city' : 'Search by office, city, or department'}
                </label>
                <input
                  id="oac-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Pune, Bengaluru, Saket, Passport..."
                />
              </div>
              <div className="oac-field">
                <label htmlFor="oac-filter-feature">
                  {plain ? 'Must have checked feature' : 'Filter by verified feature'}
                </label>
                <select
                  id="oac-filter-feature"
                  value={requiredFeatureKey}
                  onChange={(e) => setRequiredFeatureKey(e.target.value)}
                >
                  <option value="all">All offices</option>
                  {FACILITY_FEATURE_CATALOG.map((f) => (
                    <option key={f.key} value={f.key}>
                      {plain ? f.plainLabel : f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="oac-field">
                <label htmlFor="oac-filter-scenario">
                  {plain ? 'Filter by office situation' : 'Filter by building / service scenario'}
                </label>
                <select
                  id="oac-filter-scenario"
                  value={scenarioFilter}
                  onChange={(e) => setScenarioFilter(e.target.value)}
                >
                  <option value="all">All scenarios</option>
                  <option value="partially_accessible">Partially accessible building</option>
                  <option value="temporary_lift_outage">Temporary lift outage</option>
                  <option value="appointment_only_counters">Appointment-only counters</option>
                  <option value="language_assistance">Language &amp; ISL assistance</option>
                  <option value="unverified_report">Unverified / photo-only report</option>
                  <option value="stale_verification">Stale verification (&gt; 180 days)</option>
                </select>
              </div>
            </div>

            <label className="oac-check-row" style={{ marginTop: '0.35rem' }}>
              <input
                type="checkbox"
                checked={hideUnverified}
                onChange={(e) => setHideUnverified(e.target.checked)}
              />
              <span>
                {plain
                  ? 'Hide offices with no verified check date'
                  : 'Hide unverified office records without a verification date'}
              </span>
            </label>
          </div>

          <div className="oac-panel">
            <h2>
              {plain ? 'Choose an office' : `Office Directory (${filteredOffices.length} matching)`}
            </h2>
            {filteredOffices.length === 0 ? (
              <p className="oac-muted">
                No office record matches those filters. Unknown features are never assumed available.
              </p>
            ) : (
              <div className="oac-grid-2">
                {filteredOffices.map((office) => {
                  const isSelected = selectedOffice?.id === office.id;
                  return (
                    <article
                      key={office.id}
                      className={`oac-office-card ${isSelected ? 'oac-office-card--selected' : ''}`}
                      data-testid={`office-card-${office.id}`}
                    >
                      <div className="oac-badge-row">
                        <span
                          className={`oac-badge ${
                            office.freshness.state === 'current'
                              ? 'oac-badge--ok'
                              : office.freshness.state === 'stale'
                                ? 'oac-badge--warn'
                                : 'oac-badge--unknown'
                          }`}
                        >
                          {plain ? office.freshness.plainLabel : office.freshness.label}
                        </span>
                        {office.hasTemporaryLiftOutage && (
                          <span className="oac-badge oac-badge--outage">
                            {plain ? 'Lift out of service' : 'Temporary lift outage'}
                          </span>
                        )}
                        {office.isAppointmentOnly && (
                          <span className="oac-badge oac-badge--legal">
                            {plain ? 'Slot booking required' : 'Appointment-only counters'}
                          </span>
                        )}
                        {office.hasPhotoOnlyFeature && (
                          <span className="oac-badge oac-badge--unknown">
                            {plain ? 'Photo only — unverified' : 'Photo not inferred'}
                          </span>
                        )}
                      </div>

                      <h3>{office.name}</h3>
                      <p className="oac-muted">
                        {office.jurisdiction} · {office.department}
                      </p>
                      <p>
                        <strong>{plain ? 'Hours:' : 'Public Hours:'}</strong> {office.officeHours}
                        <br />
                        <strong>{plain ? 'Booking:' : 'Appointment Rule:'}</strong>{' '}
                        {office.appointmentSummary}
                      </p>
                      <p className="oac-muted">
                        Verified: {office.counts.verifiedAvailable} · Unavailable:{' '}
                        {office.counts.verifiedUnavailable} · Outage: {office.counts.temporaryOutage} ·
                        Unknown: {office.counts.unknown}
                      </p>

                      <button
                        type="button"
                        className={`oac-btn ${isSelected ? 'oac-btn--primary' : ''}`}
                        onClick={() => selectOffice(office.id)}
                      >
                        {isSelected
                          ? plain
                            ? 'Selected office'
                            : 'Selected for Visit Planning'
                          : plain
                            ? 'Select this office'
                            : 'Inspect & Plan Visit'}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {selectedOffice && (
            <div className="oac-panel" data-testid="selected-office-details">
              <h2>{selectedOffice.name} — Facility Details</h2>

              <div className="oac-grid-2" style={{ marginBottom: '0.9rem' }}>
                <div className="oac-callout">
                  <strong>{OBLIGATION_TIER_META[OBLIGATION_TIERS.LEGALLY_REQUIRED].label}:</strong>{' '}
                  {OBLIGATION_TIER_META[OBLIGATION_TIERS.LEGALLY_REQUIRED].description}
                </div>
                <div className="oac-callout">
                  <strong>
                    {OBLIGATION_TIER_META[OBLIGATION_TIERS.VOLUNTARILY_REPORTED].label}:
                  </strong>{' '}
                  {OBLIGATION_TIER_META[OBLIGATION_TIERS.VOLUNTARILY_REPORTED].description}
                </div>
              </div>

              {selectedOffice.hasTemporaryLiftOutage && (
                <div className="oac-callout oac-callout--outage" role="alert">
                  <strong>
                    {plain ? 'Lift out of service:' : 'Active Temporary Lift Outage:'}
                  </strong>{' '}
                  {selectedOffice.featuresByKey.lifts.detail}{' '}
                  {selectedOffice.featuresByKey.lifts.fallbackPlan}
                </div>
              )}

              {(selectedOffice.hasPhotoOnlyFeature || selectedOffice.photoSubmissionNotice) && (
                <div className="oac-callout oac-callout--unknown" role="note">
                  <strong>
                    {plain ? 'Photo warning:' : 'Photograph Non-Inference Policy:'}
                  </strong>{' '}
                  {selectedOffice.photoSubmissionNotice ||
                    'Photograph-only submissions never mark a feature accessible. Unverified features remain labelled Unknown.'}
                </div>
              )}

              <div className="oac-callout">
                <p style={{ margin: 0 }}>
                  <strong>{plain ? 'Source:' : 'Source & Provenance:'}</strong>{' '}
                  {selectedOffice.source.authority} — {selectedOffice.source.label}{' '}
                  {safeHttpUrl(selectedOffice.source.url) ? (
                    <a
                      href={safeHttpUrl(selectedOffice.source.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open official source
                    </a>
                  ) : (
                    <span>(No verified official link)</span>
                  )}
                  <br />
                  <strong>{plain ? 'Last checked:' : 'Verification Date:'}</strong>{' '}
                  {selectedOffice.verificationDate || 'Unverified / undated'} (
                  {plain
                    ? selectedOffice.freshness.plainLabel
                    : selectedOffice.freshness.label}
                  )
                  <br />
                  <strong>{plain ? 'Correction route:' : 'Correction Workflow:'}</strong>{' '}
                  Status: <code>{selectedOffice.correctionWorkflow.status}</code> · Channel:{' '}
                  {selectedOffice.correctionWorkflow.channel}
                  <br />
                  <strong>{plain ? 'Office helpdesk:' : 'Official Helpdesk:'}</strong>{' '}
                  {selectedOffice.officialChannel.deskTitle}
                  {selectedOffice.officialChannel.helpline
                    ? ` · Helpline ${selectedOffice.officialChannel.helpline}`
                    : ''}
                </p>
              </div>

              <ul className="oac-feature-list">
                {selectedOffice.featuresList.map((feature) => (
                  <li
                    key={feature.key}
                    className="oac-feature-item"
                    data-testid={`feature-card-${feature.key}`}
                  >
                    <div className="oac-badge-row" style={{ marginBottom: '0.45rem' }}>
                      <span className={`oac-badge oac-badge--${feature.badgeTone}`}>
                        {plain ? feature.statusPlainLabel : feature.statusLabel}
                      </span>
                      <span
                        className={`oac-badge ${
                          feature.obligationTier === OBLIGATION_TIERS.LEGALLY_REQUIRED
                            ? 'oac-badge--legal'
                            : 'oac-badge--voluntary'
                        }`}
                      >
                        {plain ? feature.obligationPlainLabel : feature.obligationLabel}
                      </span>
                    </div>
                    <h3>{plain ? feature.plainLabel : feature.label}</h3>
                    <p>{feature.detail}</p>
                    {feature.spokenLanguages.length > 0 && (
                      <p className="oac-muted">
                        <strong>{plain ? 'Languages:' : 'Verified Spoken Languages:'}</strong>{' '}
                        {feature.spokenLanguages.join(', ')}
                      </p>
                    )}
                    <p className="oac-muted">
                      {plain ? 'Checked on:' : 'Verification date:'}{' '}
                      {feature.verificationDate || 'Unknown / not verified'}
                      {feature.sourceUrl && safeHttpUrl(feature.sourceUrl) ? (
                        <>
                          {' · '}
                          <a
                            href={safeHttpUrl(feature.sourceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Source link
                          </a>
                        </>
                      ) : (
                        ' · No verified source link'
                      )}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="oac-toolbar">
                <button
                  type="button"
                  className="oac-btn oac-btn--primary"
                  onClick={() => setActiveTab('needs')}
                >
                  {plain ? 'Next: Pick your needs →' : 'Continue to Needs & Checklist →'}
                </button>
                <button
                  type="button"
                  className="oac-btn"
                  onClick={() => setActiveTab('feedback')}
                >
                  {plain ? 'Report wrong info' : 'Submit Facility Correction'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* TAB 2: ACCOMMODATION NEEDS & CHECKLIST */}
        <section
          id="oac-panel-needs"
          role="tabpanel"
          aria-labelledby="oac-tab-needs"
          hidden={activeTab !== 'needs'}
        >
          <div className="oac-panel">
            <h2>
              {plain
                ? `Your needs for ${selectedOffice?.name || 'this office'}`
                : `Record Accommodation Needs (No Diagnosis Required)`}
            </h2>
            <p className="oac-muted">
              {plain
                ? 'Choose the help you need for this visit. We never ask for medical names or health papers.'
                : 'Select the practical barriers or supports relevant to your visit. You do not need to enter any medical diagnosis, disability category, or certificate number.'}
            </p>

            <fieldset style={{ border: 'none', padding: 0, margin: '0.75rem 0' }}>
              <legend style={{ fontWeight: 700, marginBottom: '0.6rem' }}>
                {plain ? 'Practical visit needs' : 'Select practical visit accommodation needs'}
              </legend>
              <div className="oac-grid-2">
                {ACCOMMODATION_NEED_OPTIONS.map((need) => {
                  const checked = state.selectedNeedIds.includes(need.id);
                  const tierMeta = OBLIGATION_TIER_META[need.obligationTier];
                  return (
                    <label key={need.id} className="oac-check-row">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleNeed(need.id)}
                      />
                      <span>
                        <strong>{plain ? need.plainLabel : need.label}</strong>
                        <br />
                        <small className="oac-muted">
                          {plain ? tierMeta.plainLabel : tierMeta.label}
                        </small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="oac-grid-3">
              <div className="oac-field">
                <label htmlFor="oac-visit-date">
                  {plain ? 'Planned visit date' : 'Planned visit date (optional)'}
                </label>
                <input
                  id="oac-visit-date"
                  type="date"
                  value={state.visitDate}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, visitDate: e.target.value }))
                  }
                />
              </div>
              <div className="oac-field">
                <label htmlFor="oac-preferred-language">
                  {plain ? 'Preferred language' : 'Preferred spoken helpdesk language'}
                </label>
                <select
                  id="oac-preferred-language"
                  value={state.preferredLanguage}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, preferredLanguage: e.target.value }))
                  }
                >
                  {SPOKEN_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <div className="oac-field">
                <label htmlFor="oac-slot-window">
                  {plain
                    ? 'Appointment slot or time (no ID numbers)'
                    : 'Appointment / time window (no personal IDs)'}
                </label>
                <input
                  id="oac-slot-window"
                  type="text"
                  maxLength={80}
                  value={state.appointmentWindow}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, appointmentWindow: e.target.value }))
                  }
                  placeholder="e.g. 10:30 AM slot"
                />
              </div>
            </div>

            <div className="oac-field">
              <label htmlFor="oac-practical-note">
                {plain
                  ? 'Practical access note (do NOT write medical conditions, staff names, or phone numbers)'
                  : 'Optional practical visit note (no diagnosis, staff names, or personal contact details)'}
              </label>
              <textarea
                id="oac-practical-note"
                maxLength={400}
                value={state.practicalNote}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, practicalNote: e.target.value }))
                }
                placeholder="e.g. Travelling with a folding mobility aid; need ground-floor counter turn."
              />
            </div>

            {practicalNoteRisks.warnings.length > 0 && (
              <div className="oac-callout oac-callout--warn" role="alert">
                <strong>{plain ? 'Privacy reminder:' : 'Automatic privacy guard:'}</strong>{' '}
                {practicalNoteRisks.warnings.join(' ')} Sensitive details are automatically omitted
                from the advance request message.
              </div>
            )}
          </div>

          <div className="oac-panel" data-testid="visit-checklist-panel">
            <h2>
              {plain
                ? `Your Visit Checklist (${checklist.stats.completed}/${checklist.stats.total})`
                : `Visit Readiness Checklist (${checklist.stats.completed}/${checklist.stats.total} completed · ${checklist.stats.percent}%)`}
            </h2>

            {checklist.readinessAlerts.map((alert) => (
              <div key={alert.id} className={`oac-callout oac-callout--${alert.tone}`} role="note">
                <strong>{alert.title}:</strong> {alert.detail}
              </div>
            ))}

            {checklist.items.length === 0 ? (
              <p className="oac-muted">
                Select one or more accommodation needs above to generate your tailored visit checklist.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {checklist.items.map((item) => (
                  <label key={item.id} className="oac-check-row">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <strong>{item.title}</strong> ({item.priority.toUpperCase()})
                      <br />
                      <span>{item.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="oac-toolbar">
              <button
                type="button"
                className="oac-btn oac-btn--primary"
                onClick={() => setActiveTab('request')}
              >
                {plain ? 'Next: View office request message →' : 'Review Advance Request Message →'}
              </button>
            </div>
          </div>
        </section>

        {/* TAB 3: NEUTRAL ADVANCE REQUEST */}
        <section
          id="oac-panel-request"
          role="tabpanel"
          aria-labelledby="oac-tab-request"
          hidden={activeTab !== 'request'}
        >
          <div className="oac-panel">
            <h2>
              {plain
                ? 'Ready-to-send message to the office'
                : 'Neutral Advance Accommodation Request Message'}
            </h2>
            <p className="oac-muted">
              {plain
                ? 'This message goes to the office helpdesk — not to an individual staff member — and does not share any diagnosis.'
                : 'Generated in neutral language for the generic official helpdesk or grievance desk. No individual staff names, visitor names, or medical diagnoses are published or included.'}
            </p>

            <div className="oac-field">
              <label htmlFor="oac-reply-format">
                {plain ? 'How should the office reply?' : 'Preferred accessible reply format'}
              </label>
              <select
                id="oac-reply-format"
                value={state.preferredReplyFormat}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, preferredReplyFormat: e.target.value }))
                }
              >
                {REPLY_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>

            <pre className="oac-pre" data-testid="advance-request-preview">
              {requestDraft.message}
            </pre>

            <div className="oac-toolbar">
              <button type="button" className="oac-btn oac-btn--primary" onClick={handleCopyRequest}>
                {plain ? 'Copy message' : 'Copy Neutral Request'}
              </button>
              <button type="button" className="oac-btn" onClick={handleDownloadPack}>
                {plain ? 'Download visit note (.txt)' : 'Download Redacted Visit Pack (.txt)'}
              </button>
              <button
                type="button"
                className="oac-btn"
                onClick={() => typeof window !== 'undefined' && window.print?.()}
              >
                {plain ? 'Print summary' : 'Print Visit Summary'}
              </button>
            </div>
          </div>

          <div className="oac-panel">
            <h2>{plain ? 'Official channels & rights links' : 'Official Channels & Baseline References'}</h2>
            <ul>
              {selectedOffice?.officialChannel?.portalUrl &&
                safeHttpUrl(selectedOffice.officialChannel.portalUrl) && (
                  <li>
                    <strong>Office portal:</strong>{' '}
                    <a
                      href={safeHttpUrl(selectedOffice.officialChannel.portalUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {selectedOffice.officialChannel.portalUrl}
                    </a>
                  </li>
                )}
              {selectedOffice?.officialChannel?.grievanceUrl &&
                safeHttpUrl(selectedOffice.officialChannel.grievanceUrl) && (
                  <li>
                    <strong>Official grievance channel:</strong>{' '}
                    <a
                      href={safeHttpUrl(selectedOffice.officialChannel.grievanceUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {selectedOffice.officialChannel.grievanceUrl}
                    </a>
                  </li>
                )}
              {LEGAL_BASELINE_SOURCES.map((src) => (
                <li key={src.id}>
                  <strong>{src.authority}:</strong>{' '}
                  <a href={src.url} target="_blank" rel="noopener noreferrer">
                    {src.label}
                  </a>{' '}
                  (Checked {src.verifiedDate}) — {src.scopeNote}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* TAB 4: FEEDBACK & CORRECTION WORKFLOW */}
        <section
          id="oac-panel-feedback"
          role="tabpanel"
          aria-labelledby="oac-tab-feedback"
          hidden={activeTab !== 'feedback'}
        >
          <div className="oac-panel">
            <h2>
              {plain
                ? `Report wrong or old info for ${selectedOffice?.name || 'this office'}`
                : `Facility Feedback & Correction Workflow — ${selectedOffice?.name || ''}`}
            </h2>
            <p className="oac-muted">
              {plain
                ? 'Tell us if a lift is broken, a ramp is blocked, or booking rules changed. Do not include names, phone numbers, or photos alone as proof.'
                : 'Report outdated verification dates, temporary lift outages, changed appointment-only rules, or missing assistance. Photograph-only notes are queued as unverified and never infer accessibility.'}
            </p>

            <form onSubmit={handleCorrectionSubmit} noValidate>
              <div className="oac-grid-3">
                <div className="oac-field">
                  <label htmlFor="oac-corr-feature">
                    {plain ? 'Which facility part?' : 'Facility feature'}
                  </label>
                  <select
                    id="oac-corr-feature"
                    value={correctionForm.featureKey}
                    onChange={(e) =>
                      setCorrectionForm((prev) => ({ ...prev, featureKey: e.target.value }))
                    }
                  >
                    {FACILITY_FEATURE_CATALOG.map((f) => (
                      <option key={f.key} value={f.key}>
                        {plain ? f.plainLabel : f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="oac-field">
                  <label htmlFor="oac-corr-reason">
                    {plain ? 'What changed or looks wrong?' : 'Correction reason'}
                  </label>
                  <select
                    id="oac-corr-reason"
                    value={correctionForm.reasonId}
                    onChange={(e) =>
                      setCorrectionForm((prev) => ({ ...prev, reasonId: e.target.value }))
                    }
                  >
                    {CORRECTION_REASONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="oac-field">
                  <label htmlFor="oac-corr-basis">
                    {plain ? 'How do you know?' : 'Evidence basis'}
                  </label>
                  <select
                    id="oac-corr-basis"
                    value={correctionForm.evidenceBasis}
                    onChange={(e) =>
                      setCorrectionForm((prev) => ({ ...prev, evidenceBasis: e.target.value }))
                    }
                  >
                    {EVIDENCE_BASIS_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="oac-field">
                <label htmlFor="oac-corr-url">
                  {plain
                    ? 'Official notice link (HTTPS, if you have one)'
                    : 'Official notice / portal URL (required if citing an official notice)'}
                </label>
                <input
                  id="oac-corr-url"
                  type="url"
                  value={correctionForm.officialNoticeUrl}
                  onChange={(e) =>
                    setCorrectionForm((prev) => ({ ...prev, officialNoticeUrl: e.target.value }))
                  }
                  placeholder="https://..."
                />
              </div>

              <div className="oac-field">
                <label htmlFor="oac-corr-note">
                  {plain
                    ? 'Describe the building or rule change (no names, diagnoses, or ID numbers)'
                    : 'Factual facility observation (do not include individual staff/visitor names or PII)'}
                </label>
                <textarea
                  id="oac-corr-note"
                  maxLength={500}
                  value={correctionForm.observationNote}
                  onChange={(e) =>
                    setCorrectionForm((prev) => ({ ...prev, observationNote: e.target.value }))
                  }
                  placeholder="e.g. Ground-floor lift notice says out of service for repair; temporary helpdesk placed at entrance."
                />
              </div>

              {correctionError && (
                <div className="oac-callout oac-callout--outage" role="alert">
                  {correctionError}
                </div>
              )}

              <button type="submit" className="oac-btn oac-btn--primary">
                {plain ? 'Submit facility update' : 'Log Facility Correction for Review'}
              </button>
            </form>
          </div>

          <div className="oac-panel" data-testid="correction-workflow-log">
            <h2>
              {plain ? 'Correction status log' : 'Correction Workflow & Verification Trail'}
            </h2>
            {selectedOffice?.correctionWorkflow?.history?.length > 0 && (
              <div className="oac-callout">
                <strong>Published Record Workflow ({selectedOffice.correctionWorkflow.status}):</strong>
                <ul style={{ marginBottom: 0 }}>
                  {selectedOffice.correctionWorkflow.history.map((entry, idx) => (
                    <li key={`${entry.date || 'undated'}-${idx}`}>
                      {entry.date || 'Undated'} — <code>{entry.status}</code>: {entry.note}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {officeCorrections.length === 0 ? (
              <p className="oac-muted">
                No new corrections submitted for this office in the current session.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {officeCorrections.map((item) => (
                  <article key={item.id} className="oac-office-card">
                    <div className="oac-badge-row">
                      <span className="oac-badge oac-badge--warn">{item.workflowStatus}</span>
                      {item.photoInferenceBlocked && (
                        <span className="oac-badge oac-badge--unknown">
                          Photo-only: accessibility not inferred
                        </span>
                      )}
                    </div>
                    <p style={{ margin: 0 }}>
                      <strong>{item.featureLabel}</strong> — {item.reasonLabel} ({item.submittedDate})
                      <br />
                      {item.observationNote}
                    </p>
                    <p className="oac-muted" style={{ margin: 0 }}>
                      Evidence: {item.evidenceBasisLabel} · Applied public status:{' '}
                      <code>{item.appliedFeatureStatus}</code>
                    </p>
                    <div className="oac-toolbar">
                      {(item.workflowStatus === 'submitted' ||
                        item.workflowStatus === 'pending_official_verification') && (
                        <button
                          type="button"
                          className="oac-btn"
                          onClick={() =>
                            handleAdvanceCorrection(item.id, 'triaged_pending_verification')
                          }
                        >
                          Mark Triaged for Verification
                        </button>
                      )}
                      {item.workflowStatus === 'triaged_pending_verification' && (
                        <button
                          type="button"
                          className="oac-btn"
                          onClick={() => handleAdvanceCorrection(item.id, 'temporary_outage_posted')}
                        >
                          Post Temporary Outage Notice
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
