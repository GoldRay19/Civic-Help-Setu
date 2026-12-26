import { useMemo, useRef, useState } from 'react';
import {
  JURISDICTIONS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  SUPPORTED_LANGUAGES,
  WORKER_ROLES,
  DATA_TRUST_STATUS,
} from '../data/heatwaveActionDashboardData';
import {
  getJurisdictionDashboardSnapshot,
  submitFacilityCorrectionReport,
  getAllUserObservations,
  addCaseMilestone,
  getCaseMilestones,
  removeCaseMilestone,
  exportChronology,
  getDashboardCopy,
  getPlainLanguageSteps,
  searchGlossary,
  getRoleChecklist,
  setHeatwaveStorageConsent,
} from '../services/heatwaveActionDashboardService';
import './HeatwaveActionDashboardPage.css';

const TAB_KEYS = ['overview', 'workers', 'guidance', 'report', 'chronology'];

const todayForDateInput = () => new Date().toISOString().slice(0, 10);

export default function HeatwaveActionDashboardPage() {
  const [jurisdictionCode, setJurisdictionCode] = useState('UP-LUCKNOW');
  const [language, setLanguage] = useState('en');
  const [lowBandwidthMode, setLowBandwidthMode] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [onlyWheelchair, setOnlyWheelchair] = useState(false);
  const [onlyOrs, setOnlyOrs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [storageConsent, setStorageConsent] = useState(false);

  // Guidance / Role Checklist / Glossary state
  const [selectedRole, setSelectedRole] = useState('outdoor_worker');
  const [checkedChecklistIds, setCheckedChecklistIds] = useState({});
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Facility correction form state
  const [reportTargetId, setReportTargetId] = useState('');
  const [reportIssueType, setReportIssueType] = useState('facility_closed');
  const [reportNote, setReportNote] = useState('');
  const [reportFeedback, setReportFeedback] = useState(null);

  // Private case milestone form state
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneNotes, setMilestoneNotes] = useState('');
  const [milestoneDate, setMilestoneDate] = useState(todayForDateInput);
  const [milestoneFeedback, setMilestoneFeedback] = useState(null);
  const [exportedPreview, setExportedPreview] = useState(null);

  // Revision counter to refresh service-backed snapshots deterministically
  const [revision, setRevision] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);

  const copy = useMemo(() => getDashboardCopy(language), [language]);

  const snapshot = useMemo(() => {
    void revision;
    return getJurisdictionDashboardSnapshot({
      jurisdictionCode,
      serviceCategory: categoryFilter,
      searchQuery,
      onlyWheelchairAccessible: onlyWheelchair,
      onlyOrsAvailable: onlyOrs,
      lowBandwidthMode,
      asOfDate: new Date(),
    });
  }, [
    jurisdictionCode,
    categoryFilter,
    searchQuery,
    onlyWheelchair,
    onlyOrs,
    lowBandwidthMode,
    revision,
  ]);

  const milestones = useMemo(() => {
    void revision;
    return getCaseMilestones(jurisdictionCode);
  }, [jurisdictionCode, revision]);

  const userObservations = useMemo(() => {
    void revision;
    return getAllUserObservations();
  }, [revision]);

  const steps = useMemo(() => getPlainLanguageSteps(), []);
  const glossaryEntries = useMemo(() => searchGlossary(glossaryQuery), [glossaryQuery]);
  const roleChecklist = useMemo(() => getRoleChecklist(selectedRole), [selectedRole]);

  const handleJurisdictionChange = (nextCode) => {
    setJurisdictionCode(nextCode);
    const nextSnap = getJurisdictionDashboardSnapshot({
      jurisdictionCode: nextCode,
      asOfDate: new Date(),
    });
    if (nextSnap.ok && nextSnap.officialRecords.length > 0) {
      setReportTargetId(nextSnap.officialRecords[0].id);
    } else {
      setReportTargetId('');
    }
    setAnnouncement(
      nextSnap.ok
        ? `Switched jurisdiction to ${nextSnap.jurisdiction.label}. ${nextSnap.totalOfficialRecordsInJurisdiction} official records loaded.`
        : `Jurisdiction error: ${nextSnap.errorMessage}`
    );
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleToggleConsent = (checked) => {
    setStorageConsent(checked);
    setHeatwaveStorageConsent(checked);
    setRevision((r) => r + 1);
    setAnnouncement(
      checked
        ? 'Local browser persistence enabled for private milestones and drafts.'
        : 'Local browser persistence disabled and cleared.'
    );
  };

  const handleSubmitCorrection = (e) => {
    e.preventDefault();
    const res = submitFacilityCorrectionReport(
      {
        jurisdictionCode,
        targetRecordId: reportTargetId,
        issueType: reportIssueType,
        observationNote: reportNote,
        explicitShareConsent: false,
      },
      new Date()
    );
    if (!res.ok) {
      setReportFeedback({ type: 'error', message: res.errors.join(' ') });
      setAnnouncement(`Report rejected: ${res.errors.join(' ')}`);
      return;
    }
    setReportNote('');
    setReportFeedback({
      type: res.isDuplicate ? 'warn' : 'success',
      message: res.isDuplicate
        ? `Saved in this browser and flagged as a possible duplicate of ${res.duplicateOfId}. It was not sent to an authority.`
        : 'Saved in this browser only. It was not sent to an authority or moderator.',
    });
    setRevision((r) => r + 1);
    setAnnouncement('Facility correction report recorded privately.');
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    const res = addCaseMilestone(
      {
        jurisdictionCode,
        role: selectedRole,
        title: milestoneTitle,
        notes: milestoneNotes,
        occurredAt: milestoneDate,
      },
      new Date()
    );
    if (!res.ok) {
      setMilestoneFeedback({ type: 'error', message: res.errors.join(' ') });
      return;
    }
    setMilestoneTitle('');
    setMilestoneNotes('');
    setMilestoneFeedback({ type: 'success', message: 'Private case milestone added.' });
    setRevision((r) => r + 1);
  };

  const handleExportChronology = (format) => {
    const bundle = exportChronology({
      jurisdictionCode,
      format,
      asOfDate: new Date(),
    });
    setExportedPreview(bundle);
    if (typeof window !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      try {
        const blob = new Blob([bundle.content], { type: bundle.mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = bundle.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch {
        // Preview still displays in DOM if Blob download is unavailable in test JSDOM
      }
    }
    setAnnouncement(`Prepared ${format.toUpperCase()} chronology (${bundle.entryCount} entries).`);
  };

  const workerAdvisories = snapshot.ok
    ? snapshot.officialRecords.filter((r) => r.serviceCategory === SERVICE_CATEGORIES.WORKER_ADVISORY)
    : [];

  return (
    <main
      className={`heatwave-dashboard ${lowBandwidthMode ? 'heatwave-dashboard--low-bw' : ''}`}
      aria-label={copy.title}
    >
      <a href="#heatwave-main-panel" className="heatwave-skip-link">
        Skip to dashboard content
      </a>

      <div aria-live="polite" className="sr-only" data-testid="heatwave-live-region">
        {announcement}
      </div>

      <header className="heatwave-header">
        <div className="heatwave-eyebrow">{copy.eyebrow}</div>
        <h1 className="heatwave-title">{copy.title}</h1>
        <p className="heatwave-subtitle">{copy.subtitle}</p>

        <div className="heatwave-controls">
          <div className="heatwave-field">
            <label htmlFor="hw-jurisdiction-select">{copy.jurisdictionLabel}</label>
            <select
              id="hw-jurisdiction-select"
              value={jurisdictionCode}
              onChange={(e) => handleJurisdictionChange(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.label}
                </option>
              ))}
              <option value="INVALID-JURISDICTION">Simulate Unknown Jurisdiction Error</option>
            </select>
          </div>

          <div className="heatwave-field">
            <label htmlFor="hw-language-select">{copy.languageLabel}</label>
            <select
              id="hw-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((langCode) => (
                <option key={langCode} value={langCode}>
                  {getDashboardCopy(langCode).languageName}
                </option>
              ))}
            </select>
          </div>

          <div className="heatwave-field">
            <label htmlFor="hw-search-input">Search facilities or wards</label>
            <input
              id="hw-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. Charbagh, ORS, Labour"
            />
          </div>
        </div>

        <div className="heatwave-toggle-row">
          <label>
            <input
              type="checkbox"
              checked={lowBandwidthMode}
              onChange={(e) => setLowBandwidthMode(e.target.checked)}
            />{' '}
            {copy.lowBandwidthLabel}
          </label>
          <label>
            <input
              type="checkbox"
              checked={onlyWheelchair}
              onChange={(e) => setOnlyWheelchair(e.target.checked)}
            />{' '}
            Wheelchair Accessible Only
          </label>
          <label>
            <input
              type="checkbox"
              checked={onlyOrs}
              onChange={(e) => setOnlyOrs(e.target.checked)}
            />{' '}
            ORS Packets Available
          </label>
          <label>
            <input
              type="checkbox"
              checked={storageConsent}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />{' '}
            Save private milestones locally (consent-gated)
          </label>
        </div>
      </header>

      {/* No-inference & privacy guard banner */}
      <section className="heatwave-banner heatwave-banner--info" aria-label="Source integrity notice">
        <strong>Authoritative Source Policy:</strong> {copy.noInferenceNotice}
        <p>{copy.staticAlertNotice}</p>
        <p>This is not a diagnostic tool and does not contact emergency services. For urgent help, contact local emergency services or a medical professional.</p>
      </section>

      {/* Explicit error state for unknown jurisdiction */}
      {!snapshot.ok && (
        <section
          role="alert"
          className="heatwave-banner heatwave-banner--danger"
          data-testid="jurisdiction-error-banner"
        >
          <strong>Error ({snapshot.errorCode}):</strong> {snapshot.errorMessage}
        </section>
      )}

      {/* Stale data & conflicting bulletin alerts */}
      {snapshot.ok && snapshot.conflicts.length > 0 && (
        <section
          role="alert"
          className="heatwave-banner heatwave-banner--danger"
          aria-label={copy.conflictAlertHeading}
        >
          <strong>{copy.conflictAlertHeading}:</strong>
          <ul>
            {snapshot.conflicts.map((c) => (
              <li key={c.conflictGroupId}>{c.summary}</li>
            ))}
          </ul>
        </section>
      )}

      {snapshot.ok && snapshot.staleAlerts.length > 0 && (
        <section
          role="region"
          className="heatwave-banner heatwave-banner--warn"
          aria-label={copy.staleAlertHeading}
        >
          <strong>
            {copy.staleAlertHeading} ({snapshot.staleAlerts.length}):
          </strong>
          <ul>
            {snapshot.staleAlerts.map((alert) => (
              <li key={alert.recordId}>
                <strong>{alert.title}</strong> [{alert.trustStatus.toUpperCase()}] —{' '}
                {alert.reasons.join(' ')}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Accessible Keyboard Tablist */}
      <div
        role="tablist"
        aria-label="Heatwave Action Dashboard sections"
        className="heatwave-tablist"
      >
        {TAB_KEYS.map((tabKey, idx) => (
          <button
            key={tabKey}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${tabKey}`}
            aria-selected={activeTab === tabKey}
            aria-controls={`panel-${tabKey}`}
            tabIndex={activeTab === tabKey ? 0 : -1}
            className="heatwave-tab"
            onClick={() => setActiveTab(tabKey)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[tabKey]}
          </button>
        ))}
      </div>

      <section
        id="heatwave-main-panel"
        tabIndex={-1}
        aria-live="off"
      >
        {/* TAB 1: OVERVIEW (Alerts, Cooling Centres, Water Points) */}
        {activeTab === 'overview' && snapshot.ok && (
          <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview">
            <div className="heatwave-field" style={{ maxWidth: '280px', marginBottom: '1rem' }}>
              <label htmlFor="hw-category-filter">Filter by Service Category</label>
              <select
                id="hw-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All Service Categories</option>
                {Object.entries(SERVICE_CATEGORY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {lowBandwidthMode && snapshot.compactPayload ? (
              <div className="heatwave-card" data-testid="low-bandwidth-summary">
                <h2>Low-Bandwidth Text Summary ({snapshot.compactPayload.jurisdictionLabel})</h2>
                <p className="heatwave-meta">
                  DDMA Helpline: {snapshot.compactPayload.helpline || copy.unknownValue} | Ambulance:{' '}
                  {snapshot.compactPayload.ambulance || copy.unknownValue} | Stale Alerts:{' '}
                  {snapshot.compactPayload.staleAlertCount} | Conflicts:{' '}
                  {snapshot.compactPayload.conflictCount}
                </p>
                {(!snapshot.compactPayload.helpline || !snapshot.compactPayload.ambulance) && <p>{copy.contactUnavailableNotice}</p>}
                {snapshot.compactPayload.records.length === 0 ? (
                  <p>{copy.unavailableNotice}</p>
                ) : (
                  <ul>
                    {snapshot.compactPayload.records.map((rec) => (
                      <li key={rec.id}>
                        <strong>{rec.title}</strong> [{rec.status}] — {rec.hrs} (Verified:{' '}
                        {rec.verified})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : snapshot.officialRecords.length === 0 ? (
              <div className="heatwave-card" data-testid="unavailable-records-card">
                <h2>{copy.unknownValue}</h2>
                <p>{copy.unavailableNotice}</p>
                <p className="heatwave-meta">
                  Jurisdiction Authority:{' '}
                  {snapshot.jurisdiction.authorityName || copy.unavailableNotice}
                </p>
                {snapshot.jurisdiction.officialPortalUrl && <p><a href={snapshot.jurisdiction.officialPortalUrl} target="_blank" rel="noreferrer">Open this authority portal; current heat information may not be listed</a></p>}
                <p>Only maintainer-verified records are shown here. No current facility or alert record is confirmed for this jurisdiction in this dashboard.</p>
              </div>
            ) : (
              <div className="heatwave-grid">
                {snapshot.officialRecords.map((rec) => (
                  <article key={rec.id} className="heatwave-card">
                    <div className="heatwave-badges">
                      <span className="heatwave-badge heatwave-badge--official">
                        {copy.officialBadge}
                      </span>
                      <span className={`heatwave-badge heatwave-badge--${rec.trustStatus}`}>
                        {rec.trustStatus}
                      </span>
                    </div>
                    <h3 style={{ margin: '0.2rem 0' }}>{rec.title}</h3>
                    <p className="heatwave-meta">
                      <strong>Category:</strong>{' '}
                      {SERVICE_CATEGORY_LABELS[rec.serviceCategory] || rec.serviceCategory}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Authority:</strong> {rec.authority?.name || copy.unknownValue}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Geography:</strong> {rec.geography?.wardOrZone},{' '}
                      {rec.geography?.district}, {rec.geography?.state}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Published:</strong>{' '}
                      {rec.effectivePeriod?.publicationDate || copy.unknownValue} |{' '}
                      <strong>Effective:</strong>{' '}
                      {rec.effectivePeriod?.effectiveFrom || copy.unknownValue} to{' '}
                      {rec.effectivePeriod?.effectiveUntil || copy.unknownValue} |{' '}
                      <strong>Verified:</strong>{' '}
                      {rec.effectivePeriod?.verificationDate || copy.unknownValue}
                    </p>
                    <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>{rec.summary}</p>
                    {rec.unknownFields.length > 0 && (
                      <p className="heatwave-meta">
                        <strong>Unknown / Unspecified fields:</strong>{' '}
                        {rec.unknownFields.join(', ')}
                      </p>
                    )}
                    <p className="heatwave-meta">
                      <strong>Source URL:</strong>{' '}
                      {rec.officialSourceUrl ? (
                        <a href={rec.officialSourceUrl} target="_blank" rel="noreferrer">
                          {rec.officialSourceUrl}
                        </a>
                      ) : (
                        copy.unavailableNotice
                      )}
                    </p>
                  </article>
                ))}
              </div>
            )}

            <p className="heatwave-meta">
              Browser-local observation drafts for this jurisdiction: {snapshot.privateObservationsCount}.
              Drafts are not published, reviewed, or sent by this dashboard.
            </p>
          </div>
        )}

        {/* TAB 2: WORKER ADVISORIES */}
        {activeTab === 'workers' && snapshot.ok && (
          <div role="tabpanel" id="panel-workers" aria-labelledby="tab-workers">
            <h2>Outdoor & Gig Worker Protection Advisories</h2>
            {workerAdvisories.length === 0 ? (
              <div className="heatwave-card" data-testid="worker-advisory-unavailable">
                <span className="heatwave-badge heatwave-badge--unavailable">
                  {DATA_TRUST_STATUS.UNAVAILABLE}
                </span>
                <p>{copy.unavailableNotice}</p>
                <p className="heatwave-meta">
                  Labour Helpline: {snapshot.jurisdiction.labourHelpline || copy.unknownValue}
                </p>
                {snapshot.jurisdiction.officialPortalUrl && <p><a href={snapshot.jurisdiction.officialPortalUrl} target="_blank" rel="noreferrer">Open the authority portal; a worker advisory may not be listed</a></p>}
              </div>
            ) : (
              <div className="heatwave-grid">
                {workerAdvisories.map((adv) => (
                  <article key={adv.id} className="heatwave-card">
                    <div className="heatwave-badges">
                      <span className="heatwave-badge heatwave-badge--official">
                        {copy.officialBadge}
                      </span>
                      <span className={`heatwave-badge heatwave-badge--${adv.trustStatus}`}>
                        {adv.trustStatus}
                      </span>
                    </div>
                    <h3>{adv.title}</h3>
                    <p className="heatwave-meta">
                      <strong>Recommended Rest Window:</strong>{' '}
                      {adv.recommendedRestWindow || copy.unknownValue}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Eligibility:</strong>{' '}
                      {adv.claimEvaluations.eligibility.value ||
                        adv.claimEvaluations.eligibility.reason}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Deadlines:</strong>{' '}
                      {adv.claimEvaluations.deadline.value || adv.claimEvaluations.deadline.reason}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Compensation / Penalty Amount:</strong>{' '}
                      {adv.claimEvaluations.amount.value || adv.claimEvaluations.amount.reason}
                    </p>
                    <p className="heatwave-meta">
                      <strong>Legal Outcome:</strong>{' '}
                      {adv.claimEvaluations.legalOutcome.value ||
                        adv.claimEvaluations.legalOutcome.reason}
                    </p>
                    {Array.isArray(adv.mandatoryEmployerProvisions) && (
                      <ul>
                        {adv.mandatoryEmployerProvisions.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PLAIN-LANGUAGE STEPS, CHECKLISTS & GLOSSARY */}
        {activeTab === 'guidance' && (
          <div role="tabpanel" id="panel-guidance" aria-labelledby="tab-guidance">
            <div className="heatwave-grid">
              <div className="heatwave-card">
                <h2>Plain-Language Action Steps</h2>
                <ol>
                  {steps.map((s) => (
                    <li key={s.id} style={{ marginBottom: '0.65rem' }}>
                      <strong>{s.title}</strong>
                      <div>{s.description}</div>
                      <small className="heatwave-meta">{s.caution}</small>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="heatwave-card">
                <h2>Role-Specific Checklist</h2>
                <div className="heatwave-field">
                  <label htmlFor="hw-role-select">Select Your Role</label>
                  <select
                    id="hw-role-select"
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                  >
                    {WORKER_ROLES.map((roleId) => (
                      <option key={roleId} value={roleId}>
                        {getRoleChecklist(roleId).roleTitle}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="heatwave-meta">{roleChecklist.summary}</p>
                {roleChecklist.items.map((item) => (
                  <label key={item.id} className="heatwave-checklist-item">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedChecklistIds[item.id])}
                      onChange={(e) =>
                        setCheckedChecklistIds((prev) => ({
                          ...prev,
                          [item.id]: e.target.checked,
                        }))
                      }
                    />
                    <span>{item.text}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="heatwave-card" style={{ marginTop: '1rem' }}>
              <h2>Plain-Language Glossary</h2>
              <div className="heatwave-field" style={{ maxWidth: '320px' }}>
                <label htmlFor="hw-glossary-search">Filter glossary terms</label>
                <input
                  id="hw-glossary-search"
                  type="search"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                  placeholder="e.g. ORS, Stale, HAP"
                />
              </div>
              <ul>
                {glossaryEntries.map((entry) => (
                  <li key={entry.id} style={{ marginTop: '0.5rem' }}>
                    <strong>{entry.term}</strong> ({entry.category}): {entry.plainLanguage}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* TAB 4: FACILITY CORRECTION REPORT */}
        {activeTab === 'report' && (
          <div role="tabpanel" id="panel-report" aria-labelledby="tab-report">
            <div className="heatwave-card">
            <h2>Prepare a report about a closed or inaccessible facility</h2>
              <p className="heatwave-meta">{copy.privacyNotice}</p>
              <p>This creates a private draft in this browser only. It is not sent to an authority or moderator and does not change a listing. Use the authority portal to find a current reporting route.</p>
              {snapshot.jurisdiction.officialPortalUrl && <p><a href={snapshot.jurisdiction.officialPortalUrl} target="_blank" rel="noreferrer">Open the jurisdiction authority portal</a></p>}

              <form onSubmit={handleSubmitCorrection}>
                <div className="heatwave-controls" style={{ borderTop: 'none', marginTop: 0 }}>
                  <div className="heatwave-field">
                    <label htmlFor="hw-report-target">Facility name or public record ID</label>
                    <input
                      id="hw-report-target"
                      type="text"
                      value={reportTargetId}
                      placeholder="Enter the public facility name or record ID"
                      onChange={(e) => setReportTargetId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="heatwave-field">
                    <label htmlFor="hw-report-issue">Observed Condition</label>
                    <select
                      id="hw-report-issue"
                      value={reportIssueType}
                      onChange={(e) => setReportIssueType(e.target.value)}
                    >
                      <option value="no_water">Drinking Water Unavailable</option>
                      <option value="no_ors">ORS Packets Out of Stock</option>
                      <option value="closed_early">Shelter Closed During Listed Hours</option>
                      <option value="accessibility_barrier">Facility is inaccessible or has an access barrier</option>
                      <option value="shade_missing">Worksite Shade Missing</option>
                      <option value="hours_changed">Operating Hours Changed</option>
                    </select>
                  </div>
                </div>

                <div className="heatwave-field" style={{ marginTop: '0.75rem' }}>
                  <label htmlFor="hw-report-note">Observation Details (no PII or credentials)</label>
                  <textarea
                    id="hw-report-note"
                    rows={3}
                    value={reportNote}
                    onChange={(e) => setReportNote(e.target.value)}
                    placeholder="Describe facility condition observed on site..."
                  />
                </div>

                <div style={{ marginTop: '0.85rem' }}>
                  <button type="submit" className="heatwave-btn">
                    Save private observation
                  </button>
                </div>
              </form>

              {reportFeedback && (
                <p role="status" className="heatwave-meta" style={{ marginTop: '0.75rem' }}>
                  <strong>{reportFeedback.type.toUpperCase()}:</strong> {reportFeedback.message}
                </p>
              )}

              <h3>Your Private & Pending Observations ({userObservations.length})</h3>
              <ul>
                {userObservations.map((obs) => (
                  <li key={obs.id}>
                    <span className="heatwave-badge heatwave-badge--unknown">
                      {obs.visibility} / {obs.moderationStatus}
                    </span>{' '}
                    <strong>{obs.targetRecordId}</strong> ({obs.issueType}): {obs.observationNote}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* TAB 5: PRIVATE CASE MILESTONES & CHRONOLOGY */}
        {activeTab === 'chronology' && (
          <div role="tabpanel" id="panel-chronology" aria-labelledby="tab-chronology">
            <div className="heatwave-card">
              <h2>Private Case Milestones & Downloadable Chronology</h2>
              <p className="heatwave-meta">{copy.privacyNotice}</p>

              <form onSubmit={handleAddMilestone}>
                <div className="heatwave-controls" style={{ borderTop: 'none', marginTop: 0 }}>
                  <div className="heatwave-field">
                    <label htmlFor="hw-ms-title">Milestone Title</label>
                    <input
                      id="hw-ms-title"
                      type="text"
                      value={milestoneTitle}
                      onChange={(e) => setMilestoneTitle(e.target.value)}
                      placeholder="e.g. Requested afternoon shade break"
                    />
                  </div>
                  <div className="heatwave-field">
                    <label htmlFor="hw-ms-date">Date</label>
                    <input
                      id="hw-ms-date"
                      type="date"
                      value={milestoneDate}
                      onChange={(e) => setMilestoneDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="heatwave-field" style={{ marginTop: '0.65rem' }}>
                  <label htmlFor="hw-ms-notes">Private Notes (no PII)</label>
                  <textarea
                    id="hw-ms-notes"
                    rows={2}
                    value={milestoneNotes}
                    onChange={(e) => setMilestoneNotes(e.target.value)}
                  />
                </div>
                <div className="heatwave-toggle-row">
                  <button type="submit" className="heatwave-btn">
                    Add Private Milestone
                  </button>
                  <button
                    type="button"
                    className="heatwave-btn heatwave-btn--secondary"
                    onClick={() => handleExportChronology('json')}
                  >
                    Download JSON Chronology
                  </button>
                  <button
                    type="button"
                    className="heatwave-btn heatwave-btn--secondary"
                    onClick={() => handleExportChronology('text')}
                  >
                    Download Text Chronology
                  </button>
                </div>
              </form>

              {milestoneFeedback && (
                <p role="status" className="heatwave-meta">
                  {milestoneFeedback.message}
                </p>
              )}

              <ul>
                {milestones.map((m) => (
                  <li key={m.id} style={{ marginTop: '0.45rem' }}>
                    <strong>[{m.occurredAt}]</strong> {m.title} — {m.notes || 'No notes'}{' '}
                    <button
                      type="button"
                      className="heatwave-btn heatwave-btn--secondary"
                      onClick={() => {
                        removeCaseMilestone(m.id);
                        setRevision((r) => r + 1);
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>

              {exportedPreview && (
                <pre
                  data-testid="chronology-export-preview"
                  style={{
                    marginTop: '1rem',
                    padding: '0.75rem',
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    overflowX: 'auto',
                    fontSize: '0.78rem',
                  }}
                >
                  {exportedPreview.content}
                </pre>
              )}
            </div>
          </div>
        )}

      </section>
    </main>
  );
}
