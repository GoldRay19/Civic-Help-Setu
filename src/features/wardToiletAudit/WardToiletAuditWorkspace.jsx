import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  ACCESSIBILITY_ATTRIBUTE_LABELS,
  CATALOG_VERSION,
  CHECKLIST_STEPS,
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_LABELS,
  JURISDICTION_LEVELS,
  PLAIN_LANGUAGE_GLOSSARY,
  REVIEW_ACTIONS,
  SEED_USER_REPORTS,
  WARD_FACILITY_RECORDS,
  WATER_STATES,
} from './catalog.js';
import {
  applyReviewDecision,
  buildChecklistForScope,
  buildUserObservationRecord,
  calculateChecklistProgress,
  deriveDisplayStatus,
  filterCatalogRecords,
  formatReportsCsv,
  formatSummaryText,
  isNoticeExpired,
  validateUserReport,
} from './auditEngine.js';
import { clearAuditState, loadAuditState, saveAuditState } from './storage.js';
import { getTranslator, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['directory', 'checklist', 'report', 'review', 'summary'];

const EMPTY_FORM = {
  recordId: 'WTW-MH-BMC-GS-005',
  reportCategory: 'water_availability',
  waterState: WATER_STATES.AVAILABLE,
  maintenanceIssue: 'none',
  observedAt: DEFAULT_REFERENCE_DATE,
  summary: '',
  evidenceNote: '',
};

const STATUS_BADGE_CLASS = {
  official_verified: 'wta-badge-verified',
  stale: 'wta-badge-stale',
  incomplete: 'wta-badge-incomplete',
  unverified: 'wta-badge-unverified',
  conflicting: 'wta-badge-conflicting',
  unavailable: 'wta-badge-unavailable',
  superseded: 'wta-badge-superseded',
};

const STATUS_LABELS = {
  official_verified: 'Verified & fresh',
  stale: 'Stale — re-verify',
  incomplete: 'Incomplete provenance',
  unverified: 'Unverified',
  conflicting: 'Conflicting sources',
  unavailable: 'Source unavailable',
  superseded: 'Superseded',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WardToiletAuditWorkspace({
  initialTab = 'directory',
  initialLang = 'en',
  referenceDate = DEFAULT_REFERENCE_DATE,
  simulateLoading = false,
  simulateError = '',
  storageScope = 'default',
  defaultActorRole = 'citizen',
}) {
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'directory'
  );
  const [lang, setLang] = useState(initialLang);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [isLoading, setIsLoading] = useState(Boolean(simulateLoading));
  const [loadError, setLoadError] = useState(simulateError || '');
  const [statusMessage, setStatusMessage] = useState('');

  // Load persisted draft/state safely once on mount (SSR-safe fallback)
  const initialPersisted = useMemo(() => loadAuditState(storageScope).state, [storageScope]);

  // Directory filters
  const [query, setQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [wardFilter, setWardFilter] = useState('');
  const [waterFilter, setWaterFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [verifiedFreshOnly, setVerifiedFreshOnly] = useState(false);
  const [accessibilityFilters, setAccessibilityFilters] = useState([]);

  // Checklist boundary & completion
  const [checklistScope, setChecklistScope] = useState(
    initialPersisted?.checklistScope || 'municipal'
  );
  const [completedStepIds, setCompletedStepIds] = useState(
    Array.isArray(initialPersisted?.completedStepIds)
      ? initialPersisted.completedStepIds
      : []
  );

  // User observation draft & submitted local reports
  const [reportForm, setReportForm] = useState(
    initialPersisted?.reportForm || EMPTY_FORM
  );
  const [formErrors, setFormErrors] = useState({});
  const [formWarnings, setFormWarnings] = useState([]);
  const [userReports, setUserReports] = useState(() =>
    Array.isArray(initialPersisted?.userReports)
      ? initialPersisted.userReports
      : [...SEED_USER_REPORTS]
  );

  // Review queue & audit history (role-gated)
  const [actorRole, setActorRole] = useState(defaultActorRole);
  const [auditHistory, setAuditHistory] = useState(() =>
    Array.isArray(initialPersisted?.auditHistory)
      ? initialPersisted.auditHistory
      : []
  );
  const [reviewNotesDraft, setReviewNotesDraft] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState('');

  // Summary confirmation gate
  const [exportConfirmed, setExportConfirmed] = useState(false);

  const tabRefs = useRef([]);
  const t = useMemo(() => getTranslator(lang), [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    saveAuditState(storageScope, {
      checklistScope,
      completedStepIds,
      reportForm,
      userReports,
      auditHistory,
    });
  }, [storageScope, checklistScope, completedStepIds, reportForm, userReports, auditHistory]);

  const filteredRecords = useMemo(
    () =>
      filterCatalogRecords(
        WARD_FACILITY_RECORDS,
        {
          query,
          jurisdictionLevel: jurisdictionFilter,
          ward: wardFilter,
          waterState: waterFilter,
          status: statusFilter,
          verifiedFreshOnly,
          accessibility: accessibilityFilters,
        },
        referenceDate
      ),
    [
      query,
      jurisdictionFilter,
      wardFilter,
      waterFilter,
      statusFilter,
      verifiedFreshOnly,
      accessibilityFilters,
      referenceDate,
    ]
  );

  const scopedChecklist = useMemo(
    () => buildChecklistForScope(CHECKLIST_STEPS, checklistScope),
    [checklistScope]
  );

  const progress = useMemo(
    () => calculateChecklistProgress(scopedChecklist.items, completedStepIds),
    [scopedChecklist.items, completedStepIds]
  );

  const summaryText = useMemo(() => {
    const completedTitles = scopedChecklist.items
      .filter((s) => completedStepIds.includes(s.id))
      .map((s) => `[${s.jurisdictionLevel}] ${s.title}`);
    return formatSummaryText({
      scopeLabel:
        checklistScope === 'all'
          ? 'All levels (separated by authority)'
          : JURISDICTION_LABELS[checklistScope] || checklistScope,
      progress,
      completedStepTitles: completedTitles,
      reports: userReports,
      referenceDate,
    });
  }, [scopedChecklist.items, completedStepIds, checklistScope, progress, userReports, referenceDate]);

  const duplicateCounts = useMemo(() => {
    const counts = {};
    userReports.forEach((r) => {
      counts[r.duplicateSignature] = (counts[r.duplicateSignature] || 0) + 1;
    });
    return counts;
  }, [userReports]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const resetFilters = () => {
    setQuery('');
    setJurisdictionFilter('all');
    setWardFilter('');
    setWaterFilter('all');
    setStatusFilter('all');
    setVerifiedFreshOnly(false);
    setAccessibilityFilters([]);
    setStatusMessage('Directory filters reset.');
  };

  const handleRetry = () => {
    setLoadError('');
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setStatusMessage('Reference directory reloaded from bundled records.');
    }, 50);
  };

  const toggleAccessibilityFilter = (attr) => {
    setAccessibilityFilters((prev) =>
      prev.includes(attr) ? prev.filter((k) => k !== attr) : [...prev, attr]
    );
  };

  const toggleStep = (stepId) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
    setExportConfirmed(false);
  };

  const handleReportSubmit = (event) => {
    event.preventDefault();
    const result = validateUserReport(
      reportForm,
      userReports,
      WARD_FACILITY_RECORDS,
      referenceDate
    );
    setFormWarnings(result.warnings);
    if (!result.valid) {
      setFormErrors(result.errors);
      setStatusMessage('Please fix the highlighted validation or privacy issues.');
      return;
    }

    const newRecord = buildUserObservationRecord(
      reportForm,
      result.matchedRecord,
      userReports.length,
      referenceDate
    );
    setUserReports((prev) => [newRecord, ...prev]);
    setFormErrors({});
    setReportForm({ ...EMPTY_FORM, recordId: reportForm.recordId });
    setExportConfirmed(false);
    setStatusMessage(
      `Saved local observation ${newRecord.id}. Tagged as user-entered note (NOT official status).`
    );
  };

  const handleDiscardDraft = () => {
    setReportForm(EMPTY_FORM);
    setFormErrors({});
    setFormWarnings([]);
    clearAuditState(storageScope);
    setStatusMessage('Local draft cleared from this browser.');
  };

  const handleReviewAction = (report, action) => {
    const note = reviewNotesDraft[report.id] || '';
    const outcome = applyReviewDecision({
      report,
      action,
      reviewerNote: note,
      reviewerRole: actorRole,
      reviewerKey: `${actorRole}-session`,
      referenceDate,
      existingHistory: auditHistory,
    });
    if (!outcome.ok) {
      setReviewFeedback(outcome.error);
      return;
    }
    setUserReports((prev) =>
      prev.map((item) => (item.id === report.id ? outcome.updatedReport : item))
    );
    setAuditHistory(outcome.history);
    setReviewNotesDraft((prev) => ({ ...prev, [report.id]: '' }));
    setReviewFeedback(
      `Recorded ${action} for ${report.id} (${outcome.auditEntry.auditId}). Remains a user observation, not official authority status.`
    );
    setExportConfirmed(false);
  };

  return (
    <main className="wta-page" aria-label={t.title}>
      <header className="wta-hero">
        <div className="wta-hero-top">
          <span className="wta-eyebrow">{t.eyebrow}</span>
          <label className="wta-lang-control" htmlFor="wta-language-select">
            <span>Language</span>
            <select
              id="wta-language-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <h1>{t.title}</h1>
        <p className="wta-subtitle">{t.subtitle}</p>

        <div className="wta-disclaimer" role="note">
          <span>{t.disclaimer}</span>
          <small>Catalog v{CATALOG_VERSION}</small>
        </div>

        {t.untranslatedNotice && (
          <div className="wta-banner wta-banner-info" role="note">
            <span>{t.untranslatedNotice}</span>
          </div>
        )}

        {!isOnline && (
          <div className="wta-banner wta-banner-warning" role="status">
            <span>{t.offlineBanner}</span>
          </div>
        )}

        <nav className="wta-crosslinks" aria-label="Related sanitation tools">
          <Link to="/public-toilets">Public Toilet Status Board</Link>
          <Link to="/public-toilet-audit-network">Multi-State Audit Network</Link>
          <Link to="/public-toilet-reporter">Quick Issue Reporter</Link>
        </nav>
      </header>

      <div className="wta-tablist" role="tablist" aria-label="Audit workspace sections">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`wta-tab-${key}`}
            type="button"
            role="tab"
            className="wta-tab"
            aria-selected={activeTab === key}
            aria-controls={`wta-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      <p role="status" aria-live="polite" className="wta-no-print" style={{ minHeight: '1.2rem', fontSize: '0.88rem' }}>
        {statusMessage}
      </p>

      {/* TAB 1: WARD DIRECTORY */}
      {activeTab === 'directory' && (
        <section
          id="wta-panel-directory"
          role="tabpanel"
          aria-labelledby="wta-tab-directory"
          className="wta-panel"
        >
          <h2>Ward-Scoped Directory, Water Availability &amp; Notices</h2>

          {loadError ? (
            <div className="wta-banner wta-banner-error" role="alert">
              <span>{loadError}</span>
              <button type="button" className="wta-btn" onClick={handleRetry}>
                {t.retryBtn}
              </button>
            </div>
          ) : isLoading ? (
            <div aria-busy="true" aria-label="Loading ward records">
              <div className="wta-skeleton" />
              <div className="wta-skeleton" />
            </div>
          ) : (
            <>
              <div className="wta-controls-grid">
                <label className="wta-field" htmlFor="wta-search">
                  <span>Search records</span>
                  <input
                    id="wta-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                  />
                </label>

                <label className="wta-field" htmlFor="wta-jurisdiction-filter">
                  <span>Jurisdiction boundary</span>
                  <select
                    id="wta-jurisdiction-filter"
                    value={jurisdictionFilter}
                    onChange={(e) => setJurisdictionFilter(e.target.value)}
                  >
                    <option value="all">All boundaries (labelled separately)</option>
                    {JURISDICTION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {JURISDICTION_LABELS[lvl]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="wta-field" htmlFor="wta-ward-filter">
                  <span>Ward / circle filter</span>
                  <input
                    id="wta-ward-filter"
                    type="text"
                    value={wardFilter}
                    onChange={(e) => setWardFilter(e.target.value)}
                    placeholder="e.g. G/South, Ward 110"
                  />
                </label>

                <label className="wta-field" htmlFor="wta-water-filter">
                  <span>Official water status</span>
                  <select
                    id="wta-water-filter"
                    value={waterFilter}
                    onChange={(e) => setWaterFilter(e.target.value)}
                  >
                    <option value="all">Any status</option>
                    {Object.values(WATER_STATES).map((ws) => (
                      <option key={ws} value={ws}>
                        {ws.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="wta-field" htmlFor="wta-status-filter">
                  <span>Verification status</span>
                  <select
                    id="wta-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(STATUS_LABELS).map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="wta-checkbox-row">
                <label className="wta-checkbox-label" htmlFor="wta-fresh-only">
                  <input
                    id="wta-fresh-only"
                    type="checkbox"
                    checked={verifiedFreshOnly}
                    onChange={(e) => setVerifiedFreshOnly(e.target.checked)}
                  />
                  <span>{t.verifiedFreshOnly}</span>
                </label>
                {['stepFreeApproach', 'rampAvailable', 'accessibleCubicle', 'adequateLighting'].map((attr) => (
                  <label key={attr} className="wta-checkbox-label" htmlFor={`wta-acc-${attr}`}>
                    <input
                      id={`wta-acc-${attr}`}
                      type="checkbox"
                      checked={accessibilityFilters.includes(attr)}
                      onChange={() => toggleAccessibilityFilter(attr)}
                    />
                    <span>{ACCESSIBILITY_ATTRIBUTE_LABELS[attr]}</span>
                  </label>
                ))}
                <button type="button" className="wta-btn wta-btn-secondary" onClick={resetFilters}>
                  {t.resetBtn}
                </button>
              </div>

              {filteredRecords.length === 0 ? (
                <div className="wta-empty">
                  <h3>{t.emptyTitle}</h3>
                  <p>{t.emptyBody}</p>
                  <button type="button" className="wta-btn" onClick={resetFilters}>
                    {t.resetBtn}
                  </button>
                </div>
              ) : (
                <div className="wta-record-list">
                  {filteredRecords.map((record) => {
                    const display = deriveDisplayStatus(record, referenceDate);
                    const safeSourceUrl = safeHttpUrl(record.sourceUrl);
                    const safePortalUrl = safeHttpUrl(record.officialContactPathway?.portalUrl);

                    return (
                      <article
                        key={record.id}
                        className={`wta-record-card ${record.dataKind === 'illustrative_demo' ? 'is-demo' : ''}`}
                        data-source-record="true"
                      >
                        <div className="wta-record-head">
                          <div>
                            <h3>{record.facilityName}</h3>
                            <small>
                              ID: <code>{record.id}</code> · Version {record.recordVersion} ·{' '}
                              {record.dataKind === 'illustrative_demo'
                                ? 'Illustrative demo record'
                                : 'Official policy reference'}
                            </small>
                          </div>
                          <span className={`wta-badge ${STATUS_BADGE_CLASS[display.status] || 'wta-badge-unverified'}`}>
                            {STATUS_LABELS[display.status] || display.status}
                          </span>
                        </div>

                        <div className="wta-badges">
                          <span className="wta-badge wta-badge-scope">
                            {JURISDICTION_LABELS[record.jurisdiction.level]}
                          </span>
                          <span className="wta-badge wta-badge-scope">
                            Ward: {record.jurisdiction.ward}
                          </span>
                          <span className="wta-badge wta-badge-unverified">
                            Water (source): {record.waterAvailability.officialStatus.replace(/_/g, ' ')}
                          </span>
                        </div>

                        {display.reasons.length > 0 && (
                          <div className="wta-banner wta-banner-warning" role="note">
                            <span>
                              <strong>Review flag:</strong> {display.reasons.join(' • ')}
                            </span>
                          </div>
                        )}

                        <div className="wta-meta-grid">
                          <div>
                            <strong>Issuing Authority:</strong> {record.issuingAuthority}
                          </div>
                          <div>
                            <strong>Jurisdiction Code:</strong> {record.jurisdiction.code}
                          </div>
                          <div>
                            <strong>Publication Date:</strong>{' '}
                            {record.publicationDate || 'Not published / uninspected'}
                          </div>
                          <div>
                            <strong>Effective Date:</strong>{' '}
                            {record.effectiveDate || 'Not specified'}
                          </div>
                          <div>
                            <strong>Last Verified:</strong>{' '}
                            {record.lastVerifiedAt || 'Missing'} ({display.freshness.freshnessState})
                          </div>
                          <div>
                            <strong>Source Link:</strong>{' '}
                            {safeSourceUrl ? (
                              <a href={safeSourceUrl} target="_blank" rel="noopener noreferrer">
                                {record.sourceTitle} (leaves Civic Help Setu)
                              </a>
                            ) : (
                              'Unavailable'
                            )}
                          </div>
                        </div>

                        <p style={{ margin: '0.45rem 0', fontSize: '0.9rem' }}>
                          <strong>Water availability note:</strong>{' '}
                          {record.waterAvailability.supplyWindowNote}
                        </p>

                        <details className="wta-details">
                          <summary>Accessibility attributes ({Object.keys(record.accessibilityAttributes).length})</summary>
                          <ul className="wta-attr-list">
                            {Object.entries(record.accessibilityAttributes).map(([attrKey, attrState]) => (
                              <li key={attrKey} className="wta-attr-item">
                                <strong>{ACCESSIBILITY_ATTRIBUTE_LABELS[attrKey] || attrKey}:</strong>{' '}
                                {attrState.replace(/_/g, ' ')}
                              </li>
                            ))}
                          </ul>
                        </details>

                        <details className="wta-details">
                          <summary>
                            Maintenance notices ({record.maintenanceNotices.length}) &amp; amendment history ({record.revisionHistory.length})
                          </summary>
                          {record.maintenanceNotices.length === 0 ? (
                            <p>No active maintenance notice published in this record.</p>
                          ) : (
                            <ul>
                              {record.maintenanceNotices.map((ntc) => {
                                const expired = isNoticeExpired(ntc, referenceDate);
                                return (
                                  <li key={ntc.id}>
                                    <strong>[{ntc.status}{expired ? ' / EXPIRED' : ''}] v{ntc.version}:</strong>{' '}
                                    {ntc.summary}{' '}
                                    {ntc.supersededById && `(Superseded by ${ntc.supersededById})`}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                          <h4>Revision History</h4>
                          <ul>
                            {record.revisionHistory.map((rev) => (
                              <li key={`${record.id}-${rev.version}-${rev.date}`}>
                                v{rev.version} ({rev.date}, {rev.status}): {rev.changeSummary}
                              </li>
                            ))}
                          </ul>
                          <p>
                            <small>
                              Checksum (SHA-256): <code>{record.sourceChecksum.slice(0, 16)}…</code>
                            </small>
                          </p>
                          {safePortalUrl && (
                            <p>
                              <strong>Official next step:</strong>{' '}
                              <a href={safePortalUrl} target="_blank" rel="noopener noreferrer">
                                {record.officialContactPathway.label} (leaves Civic Help Setu)
                              </a>
                              {record.officialContactPathway.helpline
                                ? ` · Public helpline: ${record.officialContactPathway.helpline}`
                                : ''}
                            </p>
                          )}
                        </details>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 2: GUIDED AUDIT CHECKLIST */}
      {activeTab === 'checklist' && (
        <section
          id="wta-panel-checklist"
          role="tabpanel"
          aria-labelledby="wta-tab-checklist"
          className="wta-panel"
        >
          <h2>Guided Audit Checklist (Separated by Jurisdiction)</h2>
          <label className="wta-field" htmlFor="wta-checklist-scope" style={{ maxWidth: '380px' }}>
            <span>Select authority boundary</span>
            <select
              id="wta-checklist-scope"
              value={checklistScope}
              onChange={(e) => setChecklistScope(e.target.value)}
            >
              {JURISDICTION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {JURISDICTION_LABELS[lvl]}
                </option>
              ))}
              <option value="all">View all boundaries separately</option>
            </select>
          </label>

          {scopedChecklist.boundary.warnings.map((w, i) => (
            <div key={i} className="wta-banner wta-banner-info" role="note">
              <span>{w}</span>
            </div>
          ))}

          <div style={{ margin: '1rem 0' }}>
            <strong>
              Progress: {progress.completed}/{progress.total} ({progress.percent}%) · Required evidence:{' '}
              {progress.requiredCompleted}/{progress.requiredTotal}
            </strong>
            <div
              className="wta-progress-track"
              role="progressbar"
              aria-valuenow={progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="wta-progress-fill" style={{ width: `${progress.percent}%` }} />
            </div>
          </div>

          {Object.entries(scopedChecklist.groups).map(([level, steps]) => (
            <div key={level} style={{ marginBottom: '1.25rem' }}>
              <h3>{JURISDICTION_LABELS[level] || level}</h3>
              {steps.map((step) => {
                const done = completedStepIds.includes(step.id);
                return (
                  <label
                    key={step.id}
                    htmlFor={`wta-step-${step.id}`}
                    className={`wta-step-card ${done ? 'is-done' : ''}`}
                  >
                    <input
                      id={`wta-step-${step.id}`}
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleStep(step.id)}
                    />
                    <div>
                      <strong>{step.title}</strong>
                      <div className="wta-badges">
                        <span className="wta-badge wta-badge-scope">{step.issuingAuthority}</span>
                        <span className={`wta-badge ${step.requiredEvidence ? 'wta-badge-stale' : 'wta-badge-unverified'}`}>
                          {step.requiredEvidence ? 'Required evidence' : 'Optional evidence'}
                        </span>
                        <span className="wta-badge wta-badge-user">
                          {step.ruleType === 'official_standard' ? 'Official standard' : 'General guidance'}
                        </span>
                      </div>
                      <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>{step.detail}</p>
                      <small>
                        <strong>Evidence prompt:</strong> {step.evidencePrompt} · <em>{step.plainLanguageTip}</em>
                      </small>
                    </div>
                  </label>
                );
              })}
            </div>
          ))}
        </section>
      )}

      {/* TAB 3: LOG LOCAL OBSERVATION */}
      {activeTab === 'report' && (
        <section
          id="wta-panel-report"
          role="tabpanel"
          aria-labelledby="wta-tab-report"
          className="wta-panel"
        >
          <h2>Log Water Availability or Maintenance Observation (Local Draft Only)</h2>
          <div className="wta-banner wta-banner-info" role="note">
            <span>
              <strong>{t.userNoteBadge}.</strong> Notes remain in this browser only and are never
              sent to a government office. Do not enter passwords, OTPs, Aadhaar/PAN, bank details,
              phone numbers, emails, or home addresses.
            </span>
          </div>

          <form onSubmit={handleReportSubmit} noValidate style={{ marginTop: '1rem' }}>
            <div className="wta-controls-grid">
              <label className="wta-field" htmlFor="wta-rpt-record">
                <span>Facility / reference record</span>
                <select
                  id="wta-rpt-record"
                  value={reportForm.recordId}
                  onChange={(e) => setReportForm((p) => ({ ...p, recordId: e.target.value }))}
                >
                  {WARD_FACILITY_RECORDS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.facilityName}
                    </option>
                  ))}
                </select>
                {formErrors.recordId && <span className="wta-error-text" role="alert">{formErrors.recordId}</span>}
              </label>

              <label className="wta-field" htmlFor="wta-rpt-category">
                <span>Report category</span>
                <select
                  id="wta-rpt-category"
                  value={reportForm.reportCategory}
                  onChange={(e) => setReportForm((p) => ({ ...p, reportCategory: e.target.value }))}
                >
                  <option value="water_availability">Water availability</option>
                  <option value="accessibility">Accessibility barrier</option>
                  <option value="maintenance_notice">Maintenance notice mismatch</option>
                  <option value="cleanliness_safety">Cleanliness / lighting / lock</option>
                </select>
              </label>

              <label className="wta-field" htmlFor="wta-rpt-water">
                <span>Observed water availability</span>
                <select
                  id="wta-rpt-water"
                  value={reportForm.waterState}
                  onChange={(e) => setReportForm((p) => ({ ...p, waterState: e.target.value }))}
                >
                  {Object.values(WATER_STATES).map((ws) => (
                    <option key={ws} value={ws}>
                      {ws.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wta-field" htmlFor="wta-rpt-date">
                <span>Observation date</span>
                <input
                  id="wta-rpt-date"
                  type="date"
                  value={reportForm.observedAt}
                  onChange={(e) => setReportForm((p) => ({ ...p, observedAt: e.target.value }))}
                />
                {formErrors.observedAt && <span className="wta-error-text" role="alert">{formErrors.observedAt}</span>}
              </label>
            </div>

            <label className="wta-field" htmlFor="wta-rpt-summary" style={{ marginBottom: '0.75rem' }}>
              <span>Neutral observation summary (min 12 chars, no PII)</span>
              <textarea
                id="wta-rpt-summary"
                value={reportForm.summary}
                onChange={(e) => setReportForm((p) => ({ ...p, summary: e.target.value }))}
                placeholder="Describe water supply, accessible door, lighting, or posted notice date."
              />
              {formErrors.summary && <span className="wta-error-text" role="alert">{formErrors.summary}</span>}
            </label>

            <label className="wta-field" htmlFor="wta-rpt-evidence">
              <span>Optional non-personal evidence note</span>
              <textarea
                id="wta-rpt-evidence"
                value={reportForm.evidenceNote}
                onChange={(e) => setReportForm((p) => ({ ...p, evidenceNote: e.target.value }))}
                placeholder="Optional: public landmark or posted notice version."
              />
            </label>

            {formErrors.privacy && (
              <div className="wta-banner wta-banner-error" role="alert">
                <span>
                  <strong>{t.privacyWarningTitle}:</strong> {formErrors.privacy}
                </span>
              </div>
            )}

            {formWarnings.map((w, i) => (
              <div key={i} className="wta-banner wta-banner-warning" role="status">
                <span>{w}</span>
              </div>
            ))}

            <div className="wta-btn-row">
              <button type="submit" className="wta-btn">
                Save local observation
              </button>
              <button type="button" className="wta-btn wta-btn-secondary" onClick={handleDiscardDraft}>
                Clear local draft
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 4: REVIEW CONTROLS & AUDIT HISTORY */}
      {activeTab === 'review' && (
        <section
          id="wta-panel-review"
          role="tabpanel"
          aria-labelledby="wta-tab-review"
          className="wta-panel"
        >
          <h2>Local Review Queue &amp; Auditable Change History</h2>
          <div className="wta-controls-grid">
            <label className="wta-field" htmlFor="wta-role-select">
              <span>Simulated role (permission check demo)</span>
              <select
                id="wta-role-select"
                value={actorRole}
                onChange={(e) => setActorRole(e.target.value)}
              >
                <option value="citizen">Citizen (read-only on review decisions)</option>
                <option value="reviewer">Reviewer (can record local review notes)</option>
                <option value="admin">Maintainer / Admin (local simulation)</option>
              </select>
            </label>
          </div>

          {reviewFeedback && (
            <div className="wta-banner wta-banner-info" role="alert">
              <span>{reviewFeedback}</span>
            </div>
          )}

          <div className="wta-record-list" style={{ marginTop: '0.75rem' }}>
            {userReports.map((report) => {
              const dupCount = duplicateCounts[report.duplicateSignature] || 1;
              return (
                <article key={report.id} className="wta-record-card">
                  <div className="wta-record-head">
                    <div>
                      <h3>
                        <code>{report.id}</code> — {report.recordId}
                      </h3>
                      <div className="wta-badges">
                        <span className="wta-badge wta-badge-user">{t.userNoteBadge}</span>
                        <span className="wta-badge wta-badge-scope">{report.jurisdictionLevel}</span>
                        <span className="wta-badge wta-badge-stale">{report.reviewStatus}</span>
                        {dupCount > 1 && (
                          <span className="wta-badge wta-badge-conflicting">
                            Possible duplicate ({dupCount} matching)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: '0.35rem 0' }}>{report.summary}</p>
                  <small>
                    Observed: {report.observedAt} · Water: {report.waterState} · Category: {report.reportCategory}
                  </small>

                  <div style={{ marginTop: '0.6rem' }}>
                    <label className="wta-field" htmlFor={`wta-note-${report.id}`}>
                      <span>Reviewer note (required for flags/rejections, min 5 chars)</span>
                      <input
                        id={`wta-note-${report.id}`}
                        type="text"
                        value={reviewNotesDraft[report.id] || ''}
                        onChange={(e) =>
                          setReviewNotesDraft((prev) => ({
                            ...prev,
                            [report.id]: e.target.value,
                          }))
                        }
                        placeholder="Add neutral verification note (no PII)"
                      />
                    </label>
                    <div className="wta-btn-row">
                      <button
                        type="button"
                        className="wta-btn"
                        onClick={() => handleReviewAction(report, REVIEW_ACTIONS.APPROVE_FOR_LOG)}
                      >
                        Approve for log
                      </button>
                      <button
                        type="button"
                        className="wta-btn wta-btn-secondary"
                        onClick={() => handleReviewAction(report, REVIEW_ACTIONS.FLAG_NEEDS_VERIFICATION)}
                      >
                        Needs verification
                      </button>
                      <button
                        type="button"
                        className="wta-btn wta-btn-secondary"
                        onClick={() => handleReviewAction(report, REVIEW_ACTIONS.FLAG_CONFLICTING)}
                      >
                        Mark conflicting
                      </button>
                      <button
                        type="button"
                        className="wta-btn wta-btn-secondary"
                        onClick={() => handleReviewAction(report, REVIEW_ACTIONS.REJECT_DUPLICATE)}
                      >
                        Reject duplicate
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <h3 style={{ marginTop: '1.25rem' }}>Audit History ({auditHistory.length})</h3>
          {auditHistory.length === 0 ? (
            <p>No local review transitions recorded yet.</p>
          ) : (
            <ul>
              {auditHistory.map((entry) => (
                <li key={entry.auditId}>
                  <code>{entry.auditId}</code> · {entry.reportId}: {entry.previousStatus} →{' '}
                  <strong>{entry.newStatus}</strong> by <code>{entry.reviewerId}</code> on {entry.at} —{' '}
                  {entry.noteSummary}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* TAB 5: SUMMARY, EXPORT & GLOSSARY */}
      {activeTab === 'summary' && (
        <section
          id="wta-panel-summary"
          role="tabpanel"
          aria-labelledby="wta-tab-summary"
          className="wta-panel"
        >
          <h2>Printable Summary, Export &amp; Plain-Language Glossary</h2>
          <pre className="wta-pre">{summaryText}</pre>

          <label className="wta-checkbox-label wta-no-print" htmlFor="wta-export-confirm">
            <input
              id="wta-export-confirm"
              type="checkbox"
              checked={exportConfirmed}
              onChange={(e) => setExportConfirmed(e.target.checked)}
            />
            <span>{t.confirmExportLabel}</span>
          </label>

          <div className="wta-btn-row">
            <button
              type="button"
              className="wta-btn"
              disabled={!exportConfirmed}
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              {t.printBtn}
            </button>
            <button
              type="button"
              className="wta-btn wta-btn-secondary"
              disabled={!exportConfirmed}
              onClick={() =>
                triggerDownload(
                  'ward-toilet-audit-summary.txt',
                  summaryText,
                  'text/plain;charset=utf-8'
                )
              }
            >
              {t.exportTxtBtn}
            </button>
            <button
              type="button"
              className="wta-btn wta-btn-secondary"
              disabled={!exportConfirmed}
              onClick={() =>
                triggerDownload(
                  'ward-toilet-observations.csv',
                  formatReportsCsv(userReports),
                  'text/csv;charset=utf-8'
                )
              }
            >
              {t.exportCsvBtn}
            </button>
          </div>

          <div style={{ marginTop: '1.5rem' }} data-editorial-note="true">
            <h3>Plain-Language Glossary (General Guidance — Not Official Rules)</h3>
            <div className="wta-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                <div key={entry.term} className="wta-glossary-item">
                  <strong>{entry.term}</strong>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>
                    {entry.plainMeaning}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
