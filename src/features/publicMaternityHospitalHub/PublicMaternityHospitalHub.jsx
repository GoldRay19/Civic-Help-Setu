import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACCESSIBLE_CONTACTS,
  APPOINTMENT_CHECKLIST,
  CARE_STAGE_OPTIONS,
  CHANNEL_TYPE_OPTIONS,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_DISCLAIMER,
  FACILITY_DIRECTORY,
  FALLBACK_STEPS,
  FRESHNESS_FILTER_OPTIONS,
  HUB_META,
  JURISDICTION_OPTIONS,
  SOURCE_STATUS_MODES,
} from './catalog.js';
import {
  buildPlainLanguageSummary,
  calculateChecklistProgress,
  filterDirectoryEntries,
  resolveReferralPathway,
  validateFacilityCheckDraft,
} from './engine.js';
import { sanitizeTelHref } from './privacy.js';
import {
  clearHubPreferences,
  loadHubPreferences,
  saveHubPreferences,
} from './storage.js';
import './hub.css';

const TABS = [
  { id: 'directory', label: '1. Find Appointment Sources' },
  { id: 'referral', label: '2. Referral Pathways' },
  { id: 'fallback', label: '3. Unavailable Info Fallback' },
  { id: 'checklist', label: '4. Checklist & Contacts' },
];

const CHECKLIST_IDS = APPOINTMENT_CHECKLIST.map((item) => item.id);

function getFreshnessSymbol(status) {
  if (status === 'fresh') return '✓';
  if (status === 'aging' || status === 'future_dated' || status === 'unverified') return '⚠';
  if (status === 'stale' || status === 'superseded') return '✕';
  return '○';
}

function getFreshnessBadgeClass(status) {
  return `pmh-badge pmh-badge-${status || 'unverified'}`;
}

export default function PublicMaternityHospitalHub({
  directoryEntries = FACILITY_DIRECTORY,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [announcement, setAnnouncement] = useState('');

  // Directory filters
  const [jurisdictionId, setJurisdictionId] = useState('all');
  const [careStage, setCareStage] = useState('all');
  const [channelType, setChannelType] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Referral pathway state
  const [referralStage, setReferralStage] = useState('routine_anc');
  const [referralJurisdiction, setReferralJurisdiction] = useState('all');
  const [currentFacilityLevel, setCurrentFacilityLevel] = useState('phc');

  // Fallback & optional local-only verification note
  const [sourceStatusId, setSourceStatusId] = useState('not_checked');
  const [facilityLabel, setFacilityLabel] = useState('');
  const [dateChecked, setDateChecked] = useState('');
  const [notes, setNotes] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  // Checklist (persists ONLY non-sensitive checklist IDs after explicit user action)
  const [checkedIds, setCheckedIds] = useState(() => {
    const loaded = loadHubPreferences(CHECKLIST_IDS);
    return loaded.state.checkedIds;
  });
  const [storageNotice, setStorageNotice] = useState('');

  const tabRefs = useRef([]);

  const directoryResult = useMemo(
    () =>
      filterDirectoryEntries(
        directoryEntries,
        { jurisdictionId, careStage, channelType, freshnessFilter, query },
        referenceDate,
      ),
    [directoryEntries, jurisdictionId, careStage, channelType, freshnessFilter, query, referenceDate],
  );

  const referralPlan = useMemo(
    () =>
      resolveReferralPathway({
        careStage: referralStage,
        jurisdictionId: referralJurisdiction,
        currentFacilityLevel,
      }),
    [referralStage, referralJurisdiction, currentFacilityLevel],
  );

  const selectedSourceStatus = useMemo(
    () => SOURCE_STATUS_MODES.find((m) => m.id === sourceStatusId) || SOURCE_STATUS_MODES[0],
    [sourceStatusId],
  );

  const checklistProgress = useMemo(
    () => calculateChecklistProgress(checkedIds, APPOINTMENT_CHECKLIST),
    [checkedIds],
  );

  const selectedJurisdictionLabel = useMemo(
    () =>
      JURISDICTION_OPTIONS.find((j) => j.id === jurisdictionId)?.label || 'All jurisdictions',
    [jurisdictionId],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      setAnnouncement(`Switched to ${nextTab.label}`);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleResetFilters = () => {
    setJurisdictionId('all');
    setCareStage('all');
    setChannelType('all');
    setFreshnessFilter('all');
    setQuery('');
    setAnnouncement('Directory filters cleared. Showing all verified entries and coverage gaps.');
  };

  const handleToggleChecklist = (id) => {
    const next = checkedIds.includes(id)
      ? checkedIds.filter((item) => item !== id)
      : [...checkedIds, id];
    setCheckedIds(next);
    const saved = saveHubPreferences(next, CHECKLIST_IDS);
    if (!saved.ok) {
      setStorageNotice(
        'Checklist updated for this session, but browser storage is unavailable so it may not persist after reload.',
      );
    } else {
      setStorageNotice('Checklist preference saved locally on this device (IDs only).');
    }
    const nextProgress = calculateChecklistProgress(next, APPOINTMENT_CHECKLIST);
    setAnnouncement(`Checklist ${nextProgress.completed} of ${nextProgress.total} completed.`);
  };

  const handleClearChecklist = () => {
    setCheckedIds([]);
    const cleared = clearHubPreferences();
    setStorageNotice(
      cleared.ok
        ? 'Saved local checklist cleared.'
        : 'Checklist cleared for this session (browser storage was unavailable).',
    );
    setAnnouncement('Checklist cleared.');
  };

  const handleValidateAndBuildBrief = (event) => {
    event.preventDefault();
    const validation = validateFacilityCheckDraft(
      { facilityLabel, dateChecked, notes },
      referenceDate,
    );
    setDraftResult(validation);
    setCopyStatus('');

    if (!validation.valid) {
      setGeneratedBrief('');
      setAnnouncement(`Validation found ${validation.errors.length} issue(s) to fix.`);
      return;
    }

    const summary = buildPlainLanguageSummary({
      jurisdictionLabel: selectedJurisdictionLabel,
      sourceStatusLabel: selectedSourceStatus.label,
      facilityLabel: validation.sanitized.facilityLabel,
      dateChecked: validation.sanitized.dateChecked,
      notes: validation.sanitized.notes,
      directoryItems: directoryResult.items,
      referenceDate,
    });
    setGeneratedBrief(summary);
    setAnnouncement('Plain-language verification brief generated locally.');
  };

  const handleCopyBrief = async () => {
    if (!generatedBrief) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setCopyStatus(
        'Clipboard copy is unavailable in this browser. Select and copy the brief text shown below.',
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedBrief);
      setCopyStatus('Brief copied to clipboard.');
      setAnnouncement('Brief copied to clipboard.');
    } catch {
      setCopyStatus(
        'Could not copy automatically. Select and copy the brief text shown below.',
      );
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="pmh-page">
      <a className="pmh-skip-link" href="#pmh-main-content">
        Skip to main content
      </a>

      <nav aria-label="Breadcrumb">
        <Link className="pmh-breadcrumb" to="/learn">
          ← Back to Learn Hub
        </Link>
      </nav>

      <header className="pmh-header">
        <p className="pmh-kicker">Public Maternity Care • Verified Directory &amp; Referral Guide</p>
        <h1>Public Maternity Hospital Appointment and Referral Information Hub</h1>
        <p className="pmh-lead">{HUB_META.disclaimerShort}</p>
        <p className="pmh-lead">{HUB_META.noLiveDataNote}</p>
        <div className="pmh-meta-row">
          <span>Catalog reviewed: <strong>{referenceDate}</strong></span>
          <span>Live slot API: <strong>Not connected</strong></span>
          <span>Personal data collected: <strong>None required</strong></span>
        </div>
      </header>

      <div className="pmh-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <section
        className="pmh-alert pmh-alert-danger"
        role="region"
        aria-labelledby="pmh-emergency-heading"
      >
        <h2 id="pmh-emergency-heading">⚠ {EMERGENCY_DISCLAIMER.heading}</h2>
        <p>{EMERGENCY_DISCLAIMER.body}</p>
        <p><strong>{EMERGENCY_DISCLAIMER.rightsNote}</strong></p>

        <ul className="pmh-quick-contacts" aria-label="Quick emergency and maternity helplines">
          {ACCESSIBLE_CONTACTS.map((contact) => {
            const telHref = sanitizeTelHref(contact.number);
            return (
              <li key={contact.id} className="pmh-quick-contact-card">
                {telHref ? (
                  <a
                    className="pmh-tel-link"
                    href={telHref}
                    aria-label={`Call ${contact.number}: ${contact.name}`}
                  >
                    Call {contact.number}
                  </a>
                ) : (
                  <strong>{contact.number}</strong>
                )}
                <div>{contact.name}</div>
                <small>{contact.scope}</small>
              </li>
            );
          })}
        </ul>
      </section>

      <main id="pmh-main-content" tabIndex={-1}>
        <div className="pmh-tablist" role="tablist" aria-label="Maternity hub sections">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`pmh-tab-${tab.id}`}
                type="button"
                role="tab"
                className="pmh-tab"
                aria-selected={isSelected}
                aria-controls={`pmh-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab.id);
                  setAnnouncement(`Switched to ${tab.label}`);
                }}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Directory */}
        <section
          id="pmh-panel-directory"
          role="tabpanel"
          aria-labelledby="pmh-tab-directory"
          hidden={activeTab !== 'directory'}
          className="pmh-panel"
        >
          <h2>Official Appointment Portals, Schemes &amp; Coverage Status</h2>
          <p>
            Filter by jurisdiction, care stage, entry type, or verification status. Every link
            must pass an official-domain allowlist check before rendering. Missing states and
            live hospital slot feeds are shown openly as unavailable instead of guessing.
          </p>

          <div className="pmh-filter-grid">
            <div className="pmh-field">
              <label htmlFor="pmh-filter-jurisdiction">Jurisdiction</label>
              <select
                id="pmh-filter-jurisdiction"
                value={jurisdictionId}
                onChange={(e) => setJurisdictionId(e.target.value)}
              >
                {JURISDICTION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-filter-stage">Care stage</label>
              <select
                id="pmh-filter-stage"
                value={careStage}
                onChange={(e) => setCareStage(e.target.value)}
              >
                {CARE_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-filter-channel">Entry type</label>
              <select
                id="pmh-filter-channel"
                value={channelType}
                onChange={(e) => setChannelType(e.target.value)}
              >
                {CHANNEL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-filter-freshness">Verification status</label>
              <select
                id="pmh-filter-freshness"
                value={freshnessFilter}
                onChange={(e) => setFreshnessFilter(e.target.value)}
              >
                {FRESHNESS_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-filter-query">Search keywords</label>
              <input
                id="pmh-filter-query"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. ORS, PMSMA, Kerala, telemedicine"
              />
            </div>
          </div>

          <div className="pmh-actions-row">
            <button type="button" className="pmh-btn" onClick={handleResetFilters}>
              Reset filters
            </button>
            <span aria-live="polite">
              Showing <strong>{directoryResult.totalMatched}</strong>{' '}
              {directoryResult.totalMatched === 1 ? 'entry' : 'entries'} for{' '}
              <strong>{selectedJurisdictionLabel}</strong>
            </span>
          </div>

          {directoryResult.notice && (
            <div
              className={`pmh-alert ${directoryResult.totalMatched === 0 ? 'pmh-alert-warn' : ''}`}
              role="status"
            >
              <p>{directoryResult.notice}</p>
            </div>
          )}

          {directoryResult.totalMatched === 0 ? (
            <div className="pmh-alert pmh-alert-warn">
              <h3>No matching verified directory entries</h3>
              <p>
                An empty result does not mean public maternity services are unavailable. Reset
                your filters or use the Fallback tab to verify directly via official channels,
                your ASHA/ANM worker, or 104 (where active).
              </p>
              <div className="pmh-actions-row">
                <button
                  type="button"
                  className="pmh-btn pmh-btn-primary"
                  onClick={() => {
                    setActiveTab('fallback');
                    setAnnouncement('Switched to 3. Unavailable Info Fallback');
                  }}
                >
                  Open fallback instructions
                </button>
              </div>
            </div>
          ) : (
            <ul className="pmh-card-grid" aria-label="Public maternity directory entries">
              {directoryResult.items.map((item) => {
                const isGap = item.channelType === 'unavailable_placeholder';
                return (
                  <li
                    key={item.id}
                    className={`pmh-card ${isGap ? 'pmh-card-gap' : ''}`}
                  >
                    <div className="pmh-badges">
                      <span className="pmh-badge pmh-badge-info">
                        Jurisdiction: {item.jurisdictionLabel}
                      </span>
                      <span className={getFreshnessBadgeClass(item.freshness.status)}>
                        <span aria-hidden="true">{getFreshnessSymbol(item.freshness.status)}</span>
                        <span>{item.freshness.label}</span>
                      </span>
                      <span className="pmh-badge">{item.hostTypeLabel}</span>
                    </div>

                    <h3>{item.title}</h3>
                    <p>{item.plainSummary}</p>

                    <dl className="pmh-dl">
                      <dt>Authority</dt>
                      <dd>{item.authority}</dd>

                      <dt>Official source URL</dt>
                      <dd>
                        {item.safeSourceUrl ? (
                          <a
                            className="pmh-official-link"
                            href={item.safeSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {item.safeSourceUrl}
                            <span className="pmh-sr-only"> (opens in a new tab)</span>
                          </a>
                        ) : (
                          <span>
                            {item.hasBlockedUnsafeUrl
                              ? 'Blocked: source URL did not pass official HTTPS allowlist check.'
                              : 'Unavailable — no verified facility URL stored here.'}
                          </span>
                        )}
                      </dd>

                      <dt>Last verified date</dt>
                      <dd>
                        {item.lastVerifiedDate ? (
                          <>
                            <strong>{item.lastVerifiedDate}</strong>
                            {typeof item.freshness.ageDays === 'number' && item.freshness.ageDays >= 0
                              ? ` (${item.freshness.ageDays} day${item.freshness.ageDays === 1 ? '' : 's'} before ${referenceDate})`
                              : ''}
                          </>
                        ) : (
                          <span>Not yet verified</span>
                        )}
                      </dd>

                      <dt>How to access / book</dt>
                      <dd>{item.appointmentMethod}</dd>

                      <dt>Accessibility &amp; contact note</dt>
                      <dd>{item.accessibilityAndContactNote}</dd>

                      <dt>Limitations</dt>
                      <dd>{item.limitations}</dd>

                      <dt>If unavailable or outdated</dt>
                      <dd>{item.fallbackAdvice}</dd>
                    </dl>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Tab 2: Referral Pathways */}
        <section
          id="pmh-panel-referral"
          role="tabpanel"
          aria-labelledby="pmh-tab-referral"
          hidden={activeTab !== 'referral'}
          className="pmh-panel"
        >
          <h2>Understanding Public Maternity Referral Pathways</h2>
          <p>
            Public maternity care under the National Health Mission (NHM) links community
            clinics with higher-level emergency obstetric hospitals. This tool explains the
            administrative referral structure only — follow a qualified clinician’s advice for
            medical decisions.
          </p>

          <div className="pmh-filter-grid">
            <div className="pmh-field">
              <label htmlFor="pmh-ref-stage">Care stage</label>
              <select
                id="pmh-ref-stage"
                value={referralStage}
                onChange={(e) => setReferralStage(e.target.value)}
              >
                {CARE_STAGE_OPTIONS.filter((opt) => opt.id !== 'all').map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-ref-jurisdiction">Hospital ownership / jurisdiction</label>
              <select
                id="pmh-ref-jurisdiction"
                value={referralJurisdiction}
                onChange={(e) => setReferralJurisdiction(e.target.value)}
              >
                {JURISDICTION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-ref-tier">Starting facility tier</label>
              <select
                id="pmh-ref-tier"
                value={currentFacilityLevel}
                onChange={(e) => setCurrentFacilityLevel(e.target.value)}
              >
                <option value="phc">Level 1 — Sub-Centre / Ayushman Arogya Mandir / PHC</option>
                <option value="chc_fru">Level 2 — CHC / Sub-District Hospital / FRU</option>
                <option value="district_tertiary">Level 3 — District / Medical College Hospital</option>
              </select>
            </div>
          </div>

          <div
            className={`pmh-alert ${referralPlan.isEmergency ? 'pmh-alert-danger' : ''}`}
            role={referralPlan.isEmergency ? 'alert' : 'status'}
          >
            <h3>{referralPlan.isEmergency ? 'Urgent action required' : 'Pathway summary'}</h3>
            <p>{referralPlan.pathwaySummary}</p>
            <p><strong>Jurisdiction &amp; ownership note:</strong> {referralPlan.ownershipCaveat}</p>
          </div>

          <ol className="pmh-tier-list" aria-label="Three-tier public maternal referral pathway">
            {referralPlan.tiers.map((tier) => (
              <li
                key={tier.level}
                className={`pmh-tier-card ${tier.isCurrentStart ? 'pmh-tier-card-active' : ''}`}
              >
                <div className="pmh-badges">
                  <span className="pmh-badge pmh-badge-info">{tier.level}</span>
                  {tier.isCurrentStart && (
                    <span className="pmh-badge pmh-badge-fresh">Selected starting point</span>
                  )}
                </div>
                <h3>{tier.name}</h3>
                <p>{tier.role}</p>
                <p><strong>When referral moves upward:</strong> {tier.whenReferredUp}</p>
                <ul>
                  {tier.askBeforeLeaving.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>

          <details className="pmh-tier-card">
            <summary>
              <strong>Reference: MoHFW’s 9 Signal Functions of a Functional FRU (verify locally)</strong>
            </summary>
            <p>
              Under MoHFW guidelines, a Community Health Centre or Sub-District Hospital is
              designated a First Referral Unit (FRU) when equipped to deliver these services
              24/7. Always confirm current staffing, operation-theatre readiness, and blood
              availability directly before planned travel:
            </p>
            <ol>
              {referralPlan.fruSignalFunctions.map((fn) => (
                <li key={fn}>{fn}</li>
              ))}
            </ol>
          </details>
        </section>

        {/* Tab 3: Unavailable Info Fallback & Verification Note */}
        <section
          id="pmh-panel-fallback"
          role="tabpanel"
          aria-labelledby="pmh-tab-fallback"
          hidden={activeTab !== 'fallback'}
          className="pmh-panel"
        >
          <h2>Fallback Steps &amp; Local Verification Brief</h2>
          <p>
            When a government portal is down, lists an old circular, or omits your facility,
            use these plain-language steps instead of relying on unverified third-party sites.
          </p>

          <ol className="pmh-ordered-steps">
            {FALLBACK_STEPS.map((item) => (
              <li key={item.step}>
                <strong>{item.title}:</strong> {item.detail}
              </li>
            ))}
          </ol>

          <hr />

          <h3>Check an official source status (user note — not a live check)</h3>
          <div className="pmh-field">
            <label htmlFor="pmh-source-status">What happened when you opened the official source?</label>
            <select
              id="pmh-source-status"
              value={sourceStatusId}
              onChange={(e) => setSourceStatusId(e.target.value)}
            >
              {SOURCE_STATUS_MODES.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.label}
                </option>
              ))}
            </select>
          </div>
          <div
            className={`pmh-alert ${
              selectedSourceStatus.tone === 'bad'
                ? 'pmh-alert-danger'
                : selectedSourceStatus.tone === 'warn'
                  ? 'pmh-alert-warn'
                  : selectedSourceStatus.tone === 'ok'
                    ? 'pmh-alert-ok'
                    : ''
            }`}
            role={selectedSourceStatus.tone === 'bad' ? 'alert' : 'status'}
          >
            <p>{selectedSourceStatus.message}</p>
          </div>

          <h3>Optional local verification brief (not saved or transmitted)</h3>
          <p>
            Do <strong>not</strong> enter patient names, phone numbers, Aadhaar, ABHA/RCH/PICME
            IDs, emails, OTPs, diagnoses, or due dates. Notes stay in memory on this page only.
          </p>

          <form onSubmit={handleValidateAndBuildBrief} noValidate>
            <div className="pmh-filter-grid">
              <div className="pmh-field">
                <label htmlFor="pmh-draft-facility">Facility label (optional, max 100 chars)</label>
                <input
                  id="pmh-draft-facility"
                  type="text"
                  value={facilityLabel}
                  onChange={(e) => setFacilityLabel(e.target.value)}
                  placeholder="e.g. District Hospital Obs & Gynae Desk"
                  maxLength={120}
                />
              </div>

              <div className="pmh-field">
                <label htmlFor="pmh-draft-date">
                  Notice date / date checked (optional, YYYY-MM-DD)
                </label>
                <input
                  id="pmh-draft-date"
                  type="text"
                  inputMode="numeric"
                  value={dateChecked}
                  onChange={(e) => setDateChecked(e.target.value)}
                  placeholder="e.g. 2026-11-15"
                />
              </div>
            </div>

            <div className="pmh-field">
              <label htmlFor="pmh-draft-notes">
                Non-sensitive verification notes (optional, max 400 chars)
              </label>
              <textarea
                id="pmh-draft-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Confirm whether referral slip from PHC is required on Tuesdays."
                maxLength={450}
              />
              <small>{notes.length}/400 characters. Do not enter personal or health IDs.</small>
            </div>

            <div className="pmh-actions-row">
              <button type="submit" className="pmh-btn pmh-btn-primary">
                Validate &amp; generate brief
              </button>
              <button
                type="button"
                className="pmh-btn"
                onClick={() => {
                  setFacilityLabel('');
                  setDateChecked('');
                  setNotes('');
                  setDraftResult(null);
                  setGeneratedBrief('');
                  setCopyStatus('');
                  setAnnouncement('Verification note cleared.');
                }}
              >
                Clear note
              </button>
            </div>
          </form>

          {draftResult?.errors?.length > 0 && (
            <div className="pmh-alert pmh-alert-danger" role="alert">
              <h4>Please fix before generating the brief</h4>
              <ul>
                {draftResult.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {draftResult?.warnings?.length > 0 && (
            <div className="pmh-alert pmh-alert-warn" role="status">
              <h4>Verification cautions</h4>
              <ul>
                {draftResult.warnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          {generatedBrief && (
            <div>
              <div className="pmh-actions-row">
                <button type="button" className="pmh-btn" onClick={handleCopyBrief}>
                  Copy brief text
                </button>
                <button type="button" className="pmh-btn" onClick={handlePrint}>
                  Print this guide
                </button>
              </div>
              {copyStatus && (
                <p role="status" aria-live="polite">
                  {copyStatus}
                </p>
              )}
              <pre className="pmh-summary-pre" aria-label="Generated verification brief">
                {generatedBrief}
              </pre>
            </div>
          )}
        </section>

        {/* Tab 4: Checklist & Accessible Contacts */}
        <section
          id="pmh-panel-checklist"
          role="tabpanel"
          aria-labelledby="pmh-tab-checklist"
          hidden={activeTab !== 'checklist'}
          className="pmh-panel"
        >
          <h2>Non-Sensitive Preparation Checklist</h2>
          <p>
            Use this checklist before a planned antenatal visit or referral enquiry. Only
            checked item IDs are saved in your browser’s local storage after you click a box.
          </p>

          <div className="pmh-actions-row">
            <span aria-live="polite">
              Progress: <strong>{checklistProgress.completed}/{checklistProgress.total}</strong>{' '}
              ({checklistProgress.percent}%)
            </span>
            <button type="button" className="pmh-btn" onClick={handleClearChecklist}>
              Clear saved checklist
            </button>
          </div>
          <progress
            className="pmh-progress"
            value={checklistProgress.completed}
            max={checklistProgress.total}
            aria-label="Maternity appointment preparation progress"
          />
          {storageNotice && (
            <p role="status" aria-live="polite">
              {storageNotice}
            </p>
          )}

          <ul className="pmh-checklist">
            {APPOINTMENT_CHECKLIST.map((item) => (
              <li key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={checkedIds.includes(item.id)}
                    onChange={() => handleToggleChecklist(item.id)}
                  />
                  <span>
                    <strong>{item.category}:</strong> {item.label}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          <h3>Accessible National &amp; Maternity Support Contacts</h3>
          <ul className="pmh-card-grid" aria-label="Accessible helpline details">
            {ACCESSIBLE_CONTACTS.map((contact) => {
              const telHref = sanitizeTelHref(contact.number);
              return (
                <li key={contact.id} className="pmh-card">
                  <div className="pmh-badges">
                    <span className="pmh-badge pmh-badge-info">{contact.scope}</span>
                    <span className="pmh-badge pmh-badge-fresh">
                      ✓ Verified {contact.lastVerifiedDate}
                    </span>
                  </div>
                  <h3>{contact.name}</h3>
                  {telHref && (
                    <a
                      className="pmh-tel-link"
                      href={telHref}
                      aria-label={`Dial ${contact.number} for ${contact.name}`}
                    >
                      Dial {contact.number}
                    </a>
                  )}
                  <dl className="pmh-dl">
                    <dt>Availability</dt>
                    <dd>{contact.availability}</dd>
                    <dt>Accessibility &amp; fallback note</dt>
                    <dd>{contact.accessibilityNote}</dd>
                    <dt>Source basis</dt>
                    <dd>{contact.verificationSource}</dd>
                  </dl>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <footer className="pmh-footer-note">
        <p>
          Civic Help Setu provides informational guidance only and makes no guarantees about
          appointments, beds, transport arrival times, or scheme payouts. Always verify current
          rules with official <code>.gov.in</code> / <code>.nic.in</code> authorities or the
          receiving public hospital.
        </p>
      </footer>
    </div>
  );
}
