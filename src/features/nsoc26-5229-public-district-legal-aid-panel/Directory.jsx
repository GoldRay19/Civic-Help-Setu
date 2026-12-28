import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACCESSIBILITY_LABELS,
  CAMP_STATUS,
  DEFAULT_REFERENCE_DATE,
  DISTRICT_BOUNDARY_CHANGES,
  ELIGIBILITY_RULES,
  ENQUIRY_CHECKLIST_ITEMS,
  EXCLUDED_PRIVATE_AD_EXAMPLES,
  FACILITY_RECORDS,
  MEDIATION_CAMPS,
  NON_FABRICATION_NOTICE,
  OFFICIAL_CHANNELS,
  PLAIN_LANGUAGE_GLOSSARY,
  PRIVACY_NOTICE,
  PRIVATE_AD_SEPARATION_POLICY,
  SERVICE_CATEGORY_LABELS,
} from './data.js';
import {
  buildAppointmentSheetText,
  buildPrintableContactCardText,
  diffRosterVersions,
  evaluateFreshness,
  evaluateLinkHealth,
  evaluateRosterStatus,
  filterFacilities,
  filterMediationCamps,
  hasCampChange,
  loadDirectorySnapshot,
  safeHttpUrl,
  scanSensitiveInput,
} from './engine.js';
import './directory.css';

const TABS = [
  { id: 'facilities', label: 'Facilities & Lookup' },
  { id: 'panels', label: 'Panel Rosters & Referral Info' },
  { id: 'camps', label: 'Mediation Camps & Changes' },
  { id: 'eligibility', label: 'Eligibility, Channels & Terms' },
  { id: 'checklist', label: 'Checklist & Print Sheets' },
];

const CAMP_STATUS_LABELS = {
  [CAMP_STATUS.SCHEDULED]: 'Scheduled',
  [CAMP_STATUS.VENUE_CHANGED]: 'Venue Changed',
  [CAMP_STATUS.RESCHEDULED]: 'Rescheduled',
  [CAMP_STATUS.POSTPONED]: 'Postponed',
  [CAMP_STATUS.CANCELLED]: 'Cancelled',
  [CAMP_STATUS.COMPLETED]: 'Completed',
};

function triggerTextDownload(filename, content) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function LegalAidPanelDirectoryPage({
  initialFacilities = FACILITY_RECORDS,
  initialStatus = null,
  initialCamps = MEDIATION_CAMPS,
  boundaryChanges = DISTRICT_BOUNDARY_CHANGES,
  referenceDate = DEFAULT_REFERENCE_DATE,
  sourceLoader = null,
}) {
  const [activeTab, setActiveTab] = useState('facilities');
  const [facilities, setFacilities] = useState(() => initialFacilities);
  const [sourceStatus, setSourceStatus] = useState(() => {
    if (initialStatus) return initialStatus;
    if (!Array.isArray(initialFacilities) || initialFacilities.length === 0) return 'empty';
    const hasStale = initialFacilities.some((f) => evaluateFreshness(f, referenceDate).isOutdated);
    return hasStale ? 'stale' : 'ready';
  });
  const [sourceMessage, setSourceMessage] = useState('');
  const [rejectedCount, setRejectedCount] = useState(0);

  // Filters
  const [stateCode, setStateCode] = useState('ALL');
  const [districtQuery, setDistrictQuery] = useState('');
  const [serviceCategory, setServiceCategory] = useState('ALL');
  const [language, setLanguage] = useState('ALL');
  const [accessibilityFeature, setAccessibilityFeature] = useState('ALL');
  const [outdatedOnly, setOutdatedOnly] = useState(false);
  const [flaggedLinksOnly, setFlaggedLinksOnly] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Camp & glossary filters
  const [campStatusFilter, setCampStatusFilter] = useState('ALL');
  const [changedCampsOnly, setChangedCampsOnly] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Checklist & printable sheet
  const [selectedFacilityId, setSelectedFacilityId] = useState(
    () => initialFacilities[0]?.id || '',
  );
  const [matterFocus, setMatterFocus] = useState('all');
  const [checkedIds, setCheckedIds] = useState([]);
  const [printMode, setPrintMode] = useState('contact'); // 'contact' | 'appointment'
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);

  const refreshFromSource = useCallback(async () => {
    if (typeof sourceLoader !== 'function') {
      const hasStale = initialFacilities.some((f) => evaluateFreshness(f, referenceDate).isOutdated);
      setFacilities(initialFacilities);
      setSourceStatus(initialFacilities.length === 0 ? 'empty' : hasStale ? 'stale' : 'ready');
      setSourceMessage('Refreshed from local verified directory snapshot.');
      setAnnouncement('Refreshed directory snapshot.');
      return;
    }

    setSourceStatus('loading');
    setSourceMessage('Loading official directory snapshot...');
    const result = await loadDirectorySnapshot(sourceLoader, {
      fallbackFacilities: initialFacilities,
      referenceDate,
    });
    setFacilities(result.facilities);
    setSourceStatus(result.status);
    setSourceMessage(result.message);
    setRejectedCount(result.rejectedCount);
    setAnnouncement(result.message);
  }, [initialFacilities, referenceDate, sourceLoader]);

  useEffect(() => {
    if (typeof sourceLoader === 'function' && initialStatus === null) {
      refreshFromSource();
    }
    // Run only on mount when a loader is injected without an explicit initial status.
  }, []);

  const sensitiveScan = useMemo(() => {
    const combined = `${districtQuery} ${searchText} ${glossaryQuery}`;
    return scanSensitiveInput(combined);
  }, [districtQuery, searchText, glossaryQuery]);

  const availableStates = useMemo(() => {
    const map = new Map();
    facilities.forEach((f) => {
      if (f.stateCode && f.stateCode !== 'IN') {
        map.set(f.stateCode, f.state);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [facilities]);

  const availableLanguages = useMemo(() => {
    const set = new Set();
    facilities.forEach((f) => {
      if (f.languageSupport?.published) {
        (f.languageSupport.languages || []).forEach((l) => {
          if (!l.toLowerCase().includes('regional languages')) set.add(l);
        });
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [facilities]);

  const { facilities: filteredFacilities, boundaryResolution } = useMemo(
    () =>
      filterFacilities(
        facilities,
        {
          stateCode,
          districtQuery,
          serviceCategory,
          language,
          accessibilityFeature,
          outdatedOnly,
          flaggedLinksOnly,
          searchText,
        },
        boundaryChanges,
        referenceDate,
      ),
    [
      facilities,
      stateCode,
      districtQuery,
      serviceCategory,
      language,
      accessibilityFeature,
      outdatedOnly,
      flaggedLinksOnly,
      searchText,
      boundaryChanges,
      referenceDate,
    ],
  );

  const filteredCamps = useMemo(
    () =>
      filterMediationCamps(initialCamps, {
        stateCode,
        status: campStatusFilter,
        changedOnly: changedCampsOnly,
      }),
    [initialCamps, stateCode, campStatusFilter, changedCampsOnly],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return PLAIN_LANGUAGE_GLOSSARY;
    return PLAIN_LANGUAGE_GLOSSARY.filter(
      (item) => item.term.toLowerCase().includes(q) || item.plain.toLowerCase().includes(q),
    );
  }, [glossaryQuery]);

  const selectedFacility = useMemo(
    () =>
      facilities.find((f) => f.id === selectedFacilityId) ||
      filteredFacilities[0] ||
      facilities[0] ||
      null,
    [facilities, filteredFacilities, selectedFacilityId],
  );

  const relevantChecklist = useMemo(
    () =>
      ENQUIRY_CHECKLIST_ITEMS.filter(
        (item) => item.category === 'all' || matterFocus === 'all' || item.category === matterFocus,
      ),
    [matterFocus],
  );

  const printableText = useMemo(() => {
    if (printMode === 'contact' && selectedFacility) {
      return buildPrintableContactCardText(selectedFacility, referenceDate);
    }
    return buildAppointmentSheetText(
      selectedFacility,
      ENQUIRY_CHECKLIST_ITEMS,
      checkedIds,
      matterFocus,
      referenceDate,
    );
  }, [printMode, selectedFacility, checkedIds, matterFocus, referenceDate]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
      setAnnouncement(`Switched to ${targetTab.label}`);
    }
  };

  const toggleChecklistItem = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const resetFilters = () => {
    setStateCode('ALL');
    setDistrictQuery('');
    setServiceCategory('ALL');
    setLanguage('ALL');
    setAccessibilityFeature('ALL');
    setOutdatedOnly(false);
    setFlaggedLinksOnly(false);
    setSearchText('');
    setAnnouncement('Filters reset.');
  };

  const openPrintPreviewForFacility = (facility, mode) => {
    setSelectedFacilityId(facility.id);
    setPrintMode(mode);
    setActiveTab('checklist');
    setAnnouncement(`Opened printable ${mode === 'contact' ? 'contact card' : 'appointment sheet'} for ${facility.name}`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const statusLabelMap = {
    loading: { badge: 'dlsa-dir-badge--neutral', text: 'Loading source' },
    ready: { badge: 'dlsa-dir-badge--ok', text: 'Verified snapshot ready' },
    stale: { badge: 'dlsa-dir-badge--warn', text: 'Stale / outdated records flagged' },
    empty: { badge: 'dlsa-dir-badge--warn', text: 'No records returned' },
    error: { badge: 'dlsa-dir-badge--danger', text: 'Source retrieval error' },
    unavailable: { badge: 'dlsa-dir-badge--danger', text: 'Live source unavailable' },
  };
  const currentStatusBadge = statusLabelMap[sourceStatus] || statusLabelMap.ready;

  return (
    <main className="dlsa-dir" aria-labelledby="dlsa-dir-title">
      <div className="dlsa-dir-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <header className="dlsa-dir-header">
        <span className="dlsa-dir-kicker">NSOC26 · Public Legal Aid Panel Directory</span>
        <h1 id="dlsa-dir-title">
          Public District Legal Aid Panel Lawyer Availability & Referral Feedback Directory
        </h1>
        <p className="dlsa-dir-subtitle">
          Index of district legal aid panel lawyer availability, referral procedures, appointment
          contacts, and feedback routes. Protects applicant privacy; does not rank individual lawyers.
          All official claims trace to dated primary government or statutory sources.
        </p>
      </header>

      <section className="dlsa-dir-banner dlsa-dir-banner--info no-print" aria-label="Source provenance notice">
        <strong>Authoritative Source & Non-Fabrication Notice</strong>
        <p>{NON_FABRICATION_NOTICE}</p>
      </section>

      <section className="dlsa-dir-banner dlsa-dir-banner--warn no-print" aria-label="Privacy notice">
        <strong>No Case Documents or Sensitive Facts Collected</strong>
        <p>{PRIVACY_NOTICE}</p>
      </section>

      {sensitiveScan.hasSensitiveData && (
        <div className="dlsa-dir-banner dlsa-dir-banner--error no-print" role="alert">
          <strong>Privacy Warning:</strong> Possible sensitive identifier detected in your search text
          ({sensitiveScan.findings.map((f) => f.label).join(', ')}). Clear it immediately — only
          search by state, district, or service category.
        </div>
      )}

      <div className="dlsa-dir-status-bar no-print" role="region" aria-label="Directory source status">
        <div>
          <span className={`dlsa-dir-badge ${currentStatusBadge.badge}`}>{currentStatusBadge.text}</span>{' '}
          <span>
            Reference date: <strong>{referenceDate}</strong>
            {sourceMessage ? ` · ${sourceMessage}` : ''}
            {rejectedCount > 0 ? ` · ${rejectedCount} invalid/non-official record(s) rejected` : ''}
          </span>
        </div>
        <button
          type="button"
          className="dlsa-dir-btn dlsa-dir-btn--secondary"
          onClick={refreshFromSource}
        >
          Retry / Refresh Source
        </button>
      </div>

      {sourceStatus === 'loading' && (
        <div className="dlsa-dir-empty" role="status" aria-busy="true">
          <p><strong>Loading official directory records…</strong></p>
        </div>
      )}

      {sourceStatus === 'error' && (
        <div className="dlsa-dir-banner dlsa-dir-banner--error no-print" role="alert">
          <strong>Could not retrieve live directory source.</strong>
          <p>
            {sourceMessage || 'An unexpected source error occurred.'} Showing fallback snapshot
            records where available. Verify live schedules directly via NALSA helpline 15100.
          </p>
        </div>
      )}

      {sourceStatus === 'unavailable' && (
        <div className="dlsa-dir-banner dlsa-dir-banner--warn no-print" role="alert">
          <strong>Official live source temporarily unavailable.</strong>
          <p>
            {sourceMessage || 'Using last verified offline snapshot.'} Always confirm active panel
            appointments and feedback routes on the linked .gov.in / .nic.in portal before travelling.
          </p>
        </div>
      )}

      <div className="dlsa-dir-tabs no-print" role="tablist" aria-label="Legal aid directory sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`dlsa-tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            aria-controls={`dlsa-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="dlsa-dir-tab"
            onClick={() => {
              setActiveTab(tab.id);
              setAnnouncement(`Showing ${tab.label}`);
            }}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: FACILITIES & BOUNDARY LOOKUP */}
      {activeTab === 'facilities' && (
        <section
          id="dlsa-panel-facilities"
          role="tabpanel"
          aria-labelledby="dlsa-tab-facilities"
        >
          <h2>Facilities Indexed by State & District</h2>

          <div className="dlsa-dir-filters no-print" role="search" aria-label="Filter legal aid facilities">
            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-filter-state">State / UT</label>
              <select
                id="dlsa-filter-state"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
              >
                <option value="ALL">All States / UTs</option>
                {availableStates.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-filter-district">District (supports boundary aliases)</label>
              <input
                id="dlsa-filter-district"
                type="search"
                value={districtQuery}
                onChange={(e) => setDistrictQuery(e.target.value)}
                placeholder="e.g., Pune, Palghar, Lucknow, Bengaluru Urban"
              />
            </div>

            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-filter-service">Service Category</label>
              <select
                id="dlsa-filter-service"
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
              >
                <option value="ALL">All Services</option>
                {Object.entries(SERVICE_CATEGORY_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-filter-language">Published Language Support</label>
              <select
                id="dlsa-filter-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="ALL">Any Language</option>
                {availableLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-filter-access">Published Accessibility</label>
              <select
                id="dlsa-filter-access"
                value={accessibilityFeature}
                onChange={(e) => setAccessibilityFeature(e.target.value)}
              >
                <option value="ALL">Any Accessibility Feature</option>
                {Object.entries(ACCESSIBILITY_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-filter-search">Keyword Search</label>
              <input
                id="dlsa-filter-search"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="e.g., mediation, panel lawyer, feedback"
              />
            </div>

            <div className="dlsa-dir-toggles">
              <label className="dlsa-dir-checkbox">
                <input
                  type="checkbox"
                  checked={outdatedOnly}
                  onChange={(e) => setOutdatedOnly(e.target.checked)}
                />
                Show outdated / stale panel records only
              </label>
              <label className="dlsa-dir-checkbox">
                <input
                  type="checkbox"
                  checked={flaggedLinksOnly}
                  onChange={(e) => setFlaggedLinksOnly(e.target.checked)}
                />
                Show broken / flagged official links only
              </label>
              <button
                type="button"
                className="dlsa-dir-btn dlsa-dir-btn--secondary"
                onClick={resetFilters}
              >
                Reset Filters
              </button>
            </div>
          </div>

          {boundaryResolution && (
            <div className="dlsa-dir-banner dlsa-dir-banner--boundary" role="status">
              <strong>District Boundary / Name Update ({boundaryResolution.notice.effectiveDate})</strong>
              <p>{boundaryResolution.notice.summary}</p>
              <p>
                Resolved district lookup: <strong>{boundaryResolution.resolvedDistrict}</strong> ·{' '}
                <a
                  href={safeHttpUrl(boundaryResolution.notice.sourceUrl) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {boundaryResolution.notice.sourceLabel}
                </a>
              </p>
            </div>
          )}

          {sourceStatus === 'empty' || filteredFacilities.length === 0 ? (
            <div className="dlsa-dir-empty">
              <h3>No matching official facilities found</h3>
              <p>
                Try clearing a filter, checking district boundary aliases (e.g., Thane → Palghar),
                or calling the 24x7 toll-free NALSA helpline <strong>15100</strong>.
              </p>
              <button
                type="button"
                className="dlsa-dir-btn dlsa-dir-btn--secondary"
                onClick={resetFilters}
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="dlsa-dir-grid">
              {filteredFacilities.map((facility) => {
                const freshness = evaluateFreshness(facility, referenceDate);
                const roster = evaluateRosterStatus(facility, referenceDate);
                const link = evaluateLinkHealth(facility.linkHealth);
                const flagged = freshness.isOutdated || roster.isOutdated || link.flagged;
                const safeSource = safeHttpUrl(facility.sourceUrl);
                const safeApply = safeHttpUrl(facility.applicationUrl);
                const safeComplaint = safeHttpUrl(facility.complaintUrl);

                return (
                  <article
                    key={facility.id}
                    className={`dlsa-dir-card ${flagged ? 'dlsa-dir-card--flagged' : ''}`}
                    aria-label={facility.name}
                  >
                    <div className="dlsa-dir-badges">
                      <span className="dlsa-dir-badge dlsa-dir-badge--official">
                        Official {facility.authorityLevel}
                      </span>
                      <span
                        className={`dlsa-dir-badge ${
                          freshness.isOutdated ? 'dlsa-dir-badge--warn' : 'dlsa-dir-badge--ok'
                        }`}
                      >
                        {freshness.label}
                      </span>
                      <span
                        className={`dlsa-dir-badge ${
                          roster.isOutdated ? 'dlsa-dir-badge--warn' : 'dlsa-dir-badge--neutral'
                        }`}
                      >
                        Roster {roster.version?.version || 'N/A'}: {roster.isOutdated ? 'Outdated' : 'Active'}
                      </span>
                      {link.flagged && (
                        <span
                          className={`dlsa-dir-badge ${
                            link.status === 'broken' ? 'dlsa-dir-badge--danger' : 'dlsa-dir-badge--warn'
                          }`}
                        >
                          {link.label}
                        </span>
                      )}
                    </div>

                    <h3>{facility.name}</h3>

                    <dl className="dlsa-dir-dl">
                      <dt>Jurisdiction</dt>
                      <dd>
                        {facility.state} — {facility.district} ({facility.jurisdictionLabel})
                      </dd>
                      <dt>Helpline</dt>
                      <dd>{facility.contact?.helpline || '15100 (NALSA Toll-Free)'}</dd>
                      <dt>Office Phone</dt>
                      <dd>{facility.contact?.officePhone || 'Not published — verify on official portal'}</dd>
                      <dt>Address</dt>
                      <dd>{facility.contact?.address || 'Not published in verified snapshot'}</dd>
                      <dt>Office Hours</dt>
                      <dd>{facility.officeHours?.summary || 'Not published — verify before visiting'}</dd>
                      <dt>Services</dt>
                      <dd>
                        {facility.serviceCategories
                          .map((c) => SERVICE_CATEGORY_LABELS[c] || c)
                          .join(', ')}
                      </dd>
                      <dt>Languages</dt>
                      <dd>
                        {facility.languageSupport?.published
                          ? facility.languageSupport.languages.join(', ')
                          : 'Not officially published in this snapshot'}
                      </dd>
                      <dt>Accessibility</dt>
                      <dd>
                        {facility.accessibilitySupport?.published &&
                        facility.accessibilitySupport.features.length > 0
                          ? facility.accessibilitySupport.features
                              .map((a) => ACCESSIBILITY_LABELS[a] || a)
                              .join(', ')
                          : 'Not officially published in this snapshot'}
                      </dd>
                    </dl>

                    <div className="dlsa-dir-meta">
                      <div>
                        Published: <strong>{facility.publicationDate}</strong> · Effective:{' '}
                        <strong>{facility.effectiveDate}</strong> · Last verified:{' '}
                        <strong>{facility.lastVerifiedDate}</strong>
                      </div>
                      <div>
                        Source:{' '}
                        {safeSource ? (
                          <a href={safeSource} target="_blank" rel="noopener noreferrer">
                            {safeSource}
                          </a>
                        ) : (
                          <span>Unavailable</span>
                        )}
                        {link.flagged && link.note ? ` — ${link.note}` : ''}
                      </div>
                      <div>
                        {safeApply && (
                          <a href={safeApply} target="_blank" rel="noopener noreferrer">
                            Official Application (LSAMS)
                          </a>
                        )}
                        {safeApply && safeComplaint ? ' · ' : ''}
                        {safeComplaint && (
                          <a href={safeComplaint} target="_blank" rel="noopener noreferrer">
                            Complaint / Authority Channel
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="dlsa-dir-actions no-print">
                      <button
                        type="button"
                        className="dlsa-dir-btn"
                        onClick={() => openPrintPreviewForFacility(facility, 'contact')}
                      >
                        Printable Contact Card
                      </button>
                      <button
                        type="button"
                        className="dlsa-dir-btn dlsa-dir-btn--secondary"
                        onClick={() => openPrintPreviewForFacility(facility, 'appointment')}
                      >
                        Prepare Enquiry Sheet
                      </button>
                      {/* Referral & feedback info buttons */}
                      <button
                        type="button"
                        className="dlsa-dir-btn dlsa-dir-btn--tertiary"
                        onClick={() => {
                          setAnnouncement(
                            `Referral: ${facility.referralProcedure ||
                              'Contact DLSA front office or helpline 15100 to request panel lawyer representation.'}`
                          );
                        }}
                      >
                        Referral Procedure
                      </button>
                      <button
                        type="button"
                        className="dlsa-dir-btn dlsa-dir-btn--tertiary"
                        onClick={() => {
                          setAnnouncement(
                            `Feedback: ${facility.feedbackRoute ||
                              'Submit written feedback to DLSA Member Secretary; recorded privately.'}`
                          );
                        }}
                      >
                        Feedback Route
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PANEL ROSTERS & REFERRAL INFORMATION & SEPARATION */}
      {activeTab === 'panels' && (
        <section id="dlsa-panel-panels" role="tabpanel" aria-labelledby="dlsa-tab-panels">
          <h2>Official Panel Lawyer Roster Version History & Referral Information</h2>

          <div className="dlsa-dir-banner dlsa-dir-banner--info">
            <strong>{PRIVATE_AD_SEPARATION_POLICY}</strong>
            <p>
              To protect privacy and prevent stale personal listings, this directory tracks
              anonymized panel category allocations and revision history rather than publishing
              unverified personal phone numbers or private advocate ads. Referral procedures are
              explained without promising or guaranteeing an appointment slot.
            </p>
          </div>

          <div className="dlsa-dir-grid">
            {facilities.map((facility) => {
              const versions = facility.rosterVersions || [];
              const prev = versions.length > 1 ? versions[versions.length - 2] : null;
              const latest = versions.length > 0 ? versions[versions.length - 1] : null;
              const diff = prev && latest ? diffRosterVersions(prev, latest) : null;
              const rosterStatus = evaluateRosterStatus(facility, referenceDate);

              return (
                <article key={facility.id} className="dlsa-dir-card">
                  <div className="dlsa-dir-badges">
                    <span className="dlsa-dir-badge dlsa-dir-badge--official">
                      Official Roster History
                    </span>
                    <span
                      className={`dlsa-dir-badge ${
                        rosterStatus.isOutdated ? 'dlsa-dir-badge--warn' : 'dlsa-dir-badge--ok'
                      }`}
                    >
                      {rosterStatus.label}
                    </span>
                  </div>
                  <h3>{facility.name}</h3>

                  <div className="dlsa-dir-table-wrap">
                    <table className="dlsa-dir-table">
                      <caption className="dlsa-dir-sr-only">
                        Roster version history for {facility.name}
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Version</th>
                          <th scope="col">Status</th>
                          <th scope="col">Effective Period</th>
                          <th scope="col">Verified</th>
                          <th scope="col">Revision Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {versions.map((ver) => {
                          const vf = evaluateFreshness(ver, referenceDate, 180);
                          return (
                            <tr key={`${facility.id}-${ver.version}`}>
                              <td><strong>{ver.version}</strong></td>
                              <td>
                                {ver.status === 'superseded' ? 'Superseded' : vf.isOutdated ? `Flagged (${vf.state})` : 'Active'}
                              </td>
                              <td>{ver.effectiveDate} to {ver.effectiveTo || 'Open'}</td>
                              <td>{ver.lastVerifiedDate}</td>
                              <td>{ver.changeSummary}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {diff && diff.hasChanges && (
                    <div className="dlsa-dir-meta">
                      <strong>
                        Revised Appointment Diff ({diff.fromVersion} → {diff.toVersion}):
                      </strong>{' '}
                      Total category seats {diff.totalPrevious} → {diff.totalNext} (
                      {diff.totalDelta >= 0 ? `+${diff.totalDelta}` : diff.totalDelta}).{' '}
                      {diff.changes
                        .map(
                          (c) =>
                            `${c.category}: ${c.before}→${c.after} (${c.delta >= 0 ? `+${c.delta}` : c.delta})`,
                        )
                        .join(', ')}
                    </div>
                  )}

                  {latest && (
                    <div className="dlsa-dir-meta">
                      {latest.note}{' '}
                      {safeHttpUrl(latest.sourceUrl) && (
                        <a href={safeHttpUrl(latest.sourceUrl)} target="_blank" rel="noopener noreferrer">
                          Verify official source
                        </a>
                      )}
                    </div>
                  )}

                  {/* Referral procedure summary panel */}
                  <details className="dlsa-dir-details">
                    <summary>
                      <strong>Referral Procedure</strong>
                    </summary>
                    <p>
                      {facility.referralProcedure ||
                        'Eligible applicants may visit the DLSA front office or call the NALSA helpline 15100 to request panel lawyer representation. Assignment is based on workload and expertise — no guaranteed slot is promised.'}
                    </p>
                    <p>
                      <strong>Important:</strong> No appointment slot is guaranteed. Walk-in requests are accepted; prior appointment is recommended.
                    </p>
                  </details>

                  {/* Feedback route summary panel */}
                  <details className="dlsa-dir-details">
                    <summary>
                      <strong>Feedback Route</strong>
                    </summary>
                    <p>
                      {facility.feedbackRoute ||
                        'Applicants may submit written feedback or a complaint about panel lawyer service to the DLSA Member Secretary. Complaints are logged reference-numbered and escalated to the SLSA or NALSA helpline 15100. Feedback is recorded privately; only moderated summaries (redacted of personal identifiers) may appear in future directory updates.'}
                    </p>
                    <p>
                      <strong>Privacy:</strong> Feedback submissions are recorded privately. Only moderated summaries may appear in future directory updates.
                    </p>
                  </details>
                </article>
              );
            })}
          </div>

          <section className="dlsa-dir-section" aria-labelledby="dlsa-quarantine-heading">
            <h2 id="dlsa-quarantine-heading">
              Quarantined / Excluded Private Advertising (Never Mixed With Official Panels)
            </h2>
            <div className="dlsa-dir-grid">
              {EXCLUDED_PRIVATE_AD_EXAMPLES.map((ad) => (
                <article key={ad.id} className="dlsa-dir-card dlsa-dir-card--quarantined">
                  <div className="dlsa-dir-badges">
                    <span className="dlsa-dir-badge dlsa-dir-badge--danger">
                      EXCLUDED — Private Advertising
                    </span>
                  </div>
                  <h3>{ad.title}</h3>
                  <p>{ad.reasonExcluded}</p>
                </article>
              ))}
            </div>
          </section>
        </section>
      )}

      {/* TAB 3: MEDIATION CAMPS & VENUE CHANGES */}
      {activeTab === 'camps' && (
        <section id="dlsa-panel-camps" role="tabpanel" aria-labelledby="dlsa-tab-camps">
          <h2>Published Mediation Camp Dates & Venue Changes</h2>
          <p className="dlsa-dir-subtitle">
            Tracks original vs. amended camp dates and venue updates. Entries marked &ldquo;Snapshot
            Fixture&rdquo; illustrate notice tracking — always verify live circulars on the linked
            official portal before travelling.
          </p>

          <div className="dlsa-dir-filters no-print">
            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-camp-status">Camp Status</label>
              <select
                id="dlsa-camp-status"
                value={campStatusFilter}
                onChange={(e) => setCampStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                {Object.entries(CAMP_STATUS_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="dlsa-dir-toggles">
              <label className="dlsa-dir-checkbox">
                <input
                  type="checkbox"
                  checked={changedCampsOnly}
                  onChange={(e) => setChangedCampsOnly(e.target.checked)}
                />
                Show date / venue changes & postponements only
              </label>
            </div>
          </div>

          {filteredCamps.length === 0 ? (
            <div className="dlsa-dir-empty">
              <p>No mediation camps match the selected filters.</p>
            </div>
          ) : (
            <div className="dlsa-dir-grid">
              {filteredCamps.map((camp) => {
                const changed = hasCampChange(camp);
                const fresh = evaluateFreshness(camp, referenceDate);
                return (
                  <article
                    key={camp.id}
                    className={`dlsa-dir-card ${changed || fresh.isOutdated ? 'dlsa-dir-card--flagged' : ''}`}
                  >
                    <div className="dlsa-dir-badges">
                      <span
                        className={`dlsa-dir-badge ${
                          changed ? 'dlsa-dir-badge--warn' : 'dlsa-dir-badge--ok'
                        }`}
                      >
                        {CAMP_STATUS_LABELS[camp.status] || camp.status}
                      </span>
                      <span className="dlsa-dir-badge dlsa-dir-badge--neutral">
                        Notice {camp.noticeVersion}
                      </span>
                      {fresh.isOutdated && (
                        <span className="dlsa-dir-badge dlsa-dir-badge--danger">{fresh.label}</span>
                      )}
                    </div>
                    <h3>{camp.title}</h3>
                    <dl className="dlsa-dir-dl">
                      <dt>Jurisdiction</dt>
                      <dd>{camp.state} — {camp.district}</dd>
                      <dt>Programme</dt>
                      <dd>{camp.programmeType}</dd>
                      <dt>Original Date</dt>
                      <dd>{camp.originalDate || 'Not published'}</dd>
                      <dt>Current Date</dt>
                      <dd>{camp.scheduledDate || 'Not yet published — verify with authority'}</dd>
                      <dt>Original Venue</dt>
                      <dd>{camp.originalVenue}</dd>
                      <dt>Current Venue</dt>
                      <dd>{camp.currentVenue}</dd>
                      {camp.amendmentReason && (
                        <>
                          <dt>Change Note</dt>
                          <dd>{camp.amendmentReason}</dd>
                        </>
                      )}
                    </dl>
                    <div className="dlsa-dir-meta">
                      Published: {camp.publicationDate} · Effective: {camp.effectiveDate} · Last
                      verified: {camp.lastVerifiedDate} ·{' '}
                      <a href={safeHttpUrl(camp.sourceUrl) || '#'} target="_blank" rel="noopener noreferrer">
                        Official Portal
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: ELIGIBILITY, CHANNELS & PLAIN-LANGUAGE GLOSSARY */}
      {activeTab === 'eligibility' && (
        <section id="dlsa-panel-eligibility" role="tabpanel" aria-labelledby="dlsa-tab-eligibility">
          <h2>Authoritative Legal Aid Eligibility Rules</h2>
          <div className="dlsa-dir-grid">
            {ELIGIBILITY_RULES.map((rule) => (
              <article key={rule.id} className="dlsa-dir-card">
                <div className="dlsa-dir-badges">
                  <span className="dlsa-dir-badge dlsa-dir-badge--official">{rule.jurisdiction}</span>
                  <span className="dlsa-dir-badge dlsa-dir-badge--neutral">
                    {rule.meansTestRequired ? 'Income Limit Applies' : 'No Income Limit'}
                  </span>
                </div>
                <h3>{rule.title}</h3>
                <p><strong>{rule.section}</strong></p>
                <p>{rule.plainSummary}</p>
                <div className="dlsa-dir-meta">
                  Published: {rule.publicationDate} · Effective: {rule.effectiveDate} · Last verified:{' '}
                  {rule.lastVerifiedDate} ·{' '}
                  <a href={safeHttpUrl(rule.sourceUrl) || '#'} target="_blank" rel="noopener noreferrer">
                    {rule.sourceLabel}
                  </a>
                </div>
              </article>
            ))}
          </div>

          <section className="dlsa-dir-section" aria-labelledby="dlsa-channels-heading">
            <h2 id="dlsa-channels-heading">Official Application, Complaint & Urgent Channels</h2>
            <div className="dlsa-dir-grid">
              {OFFICIAL_CHANNELS.map((ch) => (
                <article key={ch.id} className="dlsa-dir-card">
                  <div className="dlsa-dir-badges">
                    <span
                      className={`dlsa-dir-badge ${
                        ch.kind === 'urgent_safety'
                          ? 'dlsa-dir-badge--danger'
                          : ch.kind === 'complaint'
                            ? 'dlsa-dir-badge--warn'
                            : 'dlsa-dir-badge--ok'
                      }`}
                    >
                      {ch.kind === 'urgent_safety'
                        ? 'Urgent Safety'
                        : ch.kind === 'complaint'
                          ? 'Complaint / Escalation'
                          : 'Official Application'}
                    </span>
                  </div>
                  <h3>{ch.label}</h3>
                  <p>{ch.detail}</p>
                  <div className="dlsa-dir-meta">
                    Contact: <strong>{ch.contact}</strong> · Verified: {ch.lastVerifiedDate} ·{' '}
                    <a href={safeHttpUrl(ch.url) || '#'} target="_blank" rel="noopener noreferrer">
                      Open Official Channel
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="dlsa-dir-section" aria-labelledby="dlsa-glossary-heading">
            <h2 id="dlsa-glossary-heading">Plain-Language Explanations of Common Terms</h2>
            <div className="dlsa-dir-field no-print" style={{ maxWidth: 360, marginBottom: '0.75rem' }}>
              <label htmlFor="dlsa-glossary-search">Filter glossary terms</label>
              <input
                id="dlsa-glossary-search"
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="e.g., LADC, Lok Adalat, PLV"
              />
            </div>
            <div className="dlsa-dir-grid">
              {filteredGlossary.map((entry) => (
                <article key={entry.term} className="dlsa-dir-card">
                  <h3>{entry.term}</h3>
                  <p>{entry.plain}</p>
                </article>
              ))}
            </div>
          </section>
        </section>
      )}

      {/* TAB 5: PREPARATION CHECKLIST & PRINTABLE SHEETS */}
      {activeTab === 'checklist' && (
        <section id="dlsa-panel-checklist" role="tabpanel" aria-labelledby="dlsa-tab-checklist">
          <h2>Enquiry Preparation Checklist & Printable Sheets</h2>

          <div className="dlsa-dir-filters no-print">
            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-sheet-facility">Target DLSA / Mediation Facility</label>
              <select
                id="dlsa-sheet-facility"
                value={selectedFacility?.id || ''}
                onChange={(e) => setSelectedFacilityId(e.target.value)}
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.state})
                  </option>
                ))}
              </select>
            </div>
            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-matter-focus">Enquiry Focus</label>
              <select
                id="dlsa-matter-focus"
                value={matterFocus}
                onChange={(e) => setMatterFocus(e.target.value)}
              >
                <option value="all">General Legal Aid & Mediation</option>
                <option value="court_representation">Court Representation / Panel Lawyer</option>
                <option value="mediation">Mediation / Lok Adalat Camp</option>
              </select>
            </div>
            <div className="dlsa-dir-field">
              <label htmlFor="dlsa-print-mode">Printable Sheet Type</label>
              <select
                id="dlsa-print-mode"
                value={printMode}
                onChange={(e) => setPrintMode(e.target.value)}
              >
                <option value="contact">Printable Contact Card</option>
                <option value="appointment">Appointment Preparation Sheet</option>
              </select>
            </div>
          </div>

          <p className="no-print">
            Prepared: {relevantChecklist.filter((i) => checkedIds.includes(i.id)).length}{' '}
            / <strong>{relevantChecklist.length}</strong> items (stored only in memory — cleared on page refresh).
          </p>

          <ul className="dlsa-dir-checklist no-print">
            {relevantChecklist.map((item) => (
              <li key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={checkedIds.includes(item.id)}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span>{item.label}</span>
                  <p>{item.why}</p>
                </label>
              </li>
            ))}
          </ul>

          <div className="dlsa-dir-actions no-print">
            <button type="button" className="dlsa-dir-btn" onClick={handlePrint}>
              Print {printMode === 'contact' ? 'Contact Card' : 'Preparation Sheet'}
            </button>
            <button
              type="button"
              className="dlsa-dir-btn dlsa-dir-btn--secondary"
              onClick={() =>
                triggerTextDownload(
                  printMode === 'contact'
                    ? `dlsa-contact-card-${selectedFacility?.stateCode || 'in'}.txt`
                    : `dlsa-appointment-sheet-${selectedFacility?.stateCode || 'in'}.txt`,
                  printableText,
                )
              }
            >
              Download as Text (.txt)
            </button>
            <button
              type="button"
              className="dlsa-dir-btn dlsa-dir-btn--secondary"
              onClick={() => {
                setCheckedIds([]);
                setAnnouncement('Checklist cleared.');
              }}
            >
              Reset Checklist
            </button>
          </div>

          <div className="dlsa-dir-print-sheet" aria-label="Printable sheet preview">
            <pre>{printableText}</pre>
          </div>
        </section>
      )}
    </main>
  );
}