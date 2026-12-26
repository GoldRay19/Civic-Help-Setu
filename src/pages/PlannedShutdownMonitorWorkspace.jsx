import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  AUTHORITY_LEVEL_OPTIONS,
  CITIZEN_JOURNEY_STEPS,
  DATA_CATALOG_VERSION,
  EVIDENCE_CHECKLIST_ITEMS,
  ILLUSTRATIVE_SHUTDOWN_NOTICES,
  JURISDICTION_RULES_CATALOG,
  OFFICIAL_COMPLAINT_ROUTES,
  SHUTDOWN_GLOSSARY_TERMS,
  SHUTDOWN_UTILITY_TYPES,
  VERIFICATION_STATUS_META,
} from '../data/plannedShutdownMonitorData';
import {
  buildJsonExport,
  buildMarkdownSummary,
  compareNoticeWithRestoration,
  computeChecklistProgress,
  createPlannedShutdownGovernanceEngine,
  detectConflictingNotices,
  detectDuplicateNotices,
  filterShutdownRecords,
  getJurisdictionSeparatedRules,
  getOfficialComplaintRoutes,
  hasForbiddenShutdownPII,
  redactShutdownText,
} from '../services/plannedShutdownMonitorService';
import {
  clearPlannedShutdownDraft,
  loadPlannedShutdownDraft,
  savePlannedShutdownDraft,
} from '../services/plannedShutdownMonitorStorage';
import { safeHttpUrl } from '../utils/safeContent';
import './PlannedShutdownMonitorWorkspace.css';

const TABS = [
  { id: 'notices', label: 'Notices & Flags' },
  { id: 'timeline', label: 'Timeline Comparison' },
  { id: 'rules', label: 'Rules by Level' },
  { id: 'checklist', label: 'Checklist & Notes' },
  { id: 'routing', label: 'Complaint Routing & Help' },
];

const REFERENCE_NOW = '2026-12-26T09:00:00Z';

function formatTimestamp(iso) {
  if (!iso) return 'Not provided';
  return iso.replace('T', ' ').replace(':00Z', ' UTC').replace('Z', ' UTC');
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function StatusBadge({ status }) {
  const meta = VERIFICATION_STATUS_META[status] || VERIFICATION_STATUS_META.unverified;
  const toneClass = `psm-badge psm-badge-${meta.tone}`;
  return <span className={toneClass}>{meta.label}</span>;
}

export default function PlannedShutdownMonitorWorkspace({
  storage,
  loadInitialData,
  initialOffline = false,
  initialNotices = ILLUSTRATIVE_SHUTDOWN_NOTICES,
  referenceNow = REFERENCE_NOW,
} = {}) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const tabRefs = useRef([]);

  const initialDraft = useMemo(() => loadPlannedShutdownDraft(storage), [storage]);

  const [activeTab, setActiveTab] = useState('notices');
  const [notices, setNotices] = useState(initialNotices);
  const [loading, setLoading] = useState(Boolean(loadInitialData));
  const [loadError, setLoadError] = useState('');
  const [isOffline, setIsOffline] = useState(
    initialOffline || (typeof navigator !== 'undefined' ? !navigator.onLine : false)
  );

  // Filters
  const [utilityType, setUtilityType] = useState(initialDraft.utilityType || 'electricity');
  const [selectedState, setSelectedState] = useState(initialDraft.selectedState || 'all');
  const [authorityLevel, setAuthorityLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  // Selection & draft state
  const [consentGranted, setConsentGranted] = useState(Boolean(initialDraft.consentGranted));
  const [draftRecovered, setDraftRecovered] = useState(Boolean(initialDraft.recovered));
  const [corruptedDraftNotice, setCorruptedDraftNotice] = useState(Boolean(initialDraft.corrupted));
  const [selectedNoticeId, setSelectedNoticeId] = useState(
    initialDraft.selectedNoticeId || initialNotices[1]?.id || initialNotices[0]?.id || ''
  );
  const [checkedChecklist, setCheckedChecklist] = useState(initialDraft.checkedChecklist || {});
  const [userObservations, setUserObservations] = useState(initialDraft.userObservations || []);
  const [privateNotes, setPrivateNotes] = useState(initialDraft.privateNotes || '');
  const [statusMessage, setStatusMessage] = useState('');

  // User observation form
  const [obsCorridor, setObsCorridor] = useState('');
  const [obsTime, setObsTime] = useState('');
  const [obsNote, setObsNote] = useState('');
  const [obsError, setObsError] = useState('');

  // Private notes validation
  const [notesError, setNotesError] = useState('');

  // Reviewer governance (in-memory demo bound to verified accessControl)
  const governanceRef = useRef(null);
  if (!governanceRef.current) {
    governanceRef.current = createPlannedShutdownGovernanceEngine({
      initialRecords: initialNotices,
      enforceClientPermission: true,
    });
  }
  const [reviewAuditLog, setReviewAuditLog] = useState([]);
  const [reviewError, setReviewError] = useState('');
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [reviewReasonInput, setReviewReasonInput] = useState('');

  const runLoader = useCallback(async () => {
    if (!loadInitialData) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const result = await loadInitialData();
      if (Array.isArray(result?.notices)) {
        setNotices(result.notices);
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to refresh shutdown notice records. Showing local fallback data.');
    } finally {
      setLoading(false);
    }
  }, [loadInitialData]);

  useEffect(() => {
    if (loadInitialData) runLoader();
  }, [loadInitialData, runLoader]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Consent-gated draft save
  useEffect(() => {
    if (!consentGranted) return;
    if (hasForbiddenShutdownPII(privateNotes)) return;
    savePlannedShutdownDraft(
      {
        consentGranted: true,
        utilityType,
        selectedState,
        selectedNoticeId,
        checkedChecklist,
        userObservations,
        privateNotes,
      },
      storage
    );
  }, [
    consentGranted,
    utilityType,
    selectedState,
    selectedNoticeId,
    checkedChecklist,
    userObservations,
    privateNotes,
    storage,
  ]);

  const availableStates = useMemo(() => {
    const stateSet = new Set();
    notices.forEach((n) => (n.jurisdiction?.states || []).forEach((s) => stateSet.add(s)));
    JURISDICTION_RULES_CATALOG.forEach((r) => (r.jurisdiction?.states || []).forEach((s) => stateSet.add(s)));
    return [...stateSet].sort();
  }, [notices]);

  const activeUtilityMeta = useMemo(
    () => SHUTDOWN_UTILITY_TYPES.find((u) => u.id === utilityType) || SHUTDOWN_UTILITY_TYPES[0],
    [utilityType]
  );

  const duplicateAlerts = useMemo(() => detectDuplicateNotices(notices), [notices]);
  const conflictAlerts = useMemo(() => detectConflictingNotices(notices), [notices]);

  const filteredNotices = useMemo(
    () =>
      filterShutdownRecords(notices, {
        utilityType,
        state: selectedState,
        authorityLevel,
        status: statusFilter,
        search: searchQuery,
        includeSuperseded,
        now: referenceNow,
      }),
    [notices, utilityType, selectedState, authorityLevel, statusFilter, searchQuery, includeSuperseded, referenceNow]
  );

  const selectedNotice = useMemo(
    () => notices.find((n) => n.id === selectedNoticeId) || filteredNotices[0]?.record || notices[0] || null,
    [notices, selectedNoticeId, filteredNotices]
  );

  const comparison = useMemo(
    () => (selectedNotice ? compareNoticeWithRestoration(selectedNotice, userObservations) : null),
    [selectedNotice, userObservations]
  );

  const separatedRules = useMemo(
    () => getJurisdictionSeparatedRules(JURISDICTION_RULES_CATALOG, { utilityType, state: selectedState }),
    [utilityType, selectedState]
  );

  const complaintRouting = useMemo(
    () => getOfficialComplaintRoutes(OFFICIAL_COMPLAINT_ROUTES, { utilityType, state: selectedState, now: referenceNow }),
    [utilityType, selectedState, referenceNow]
  );

  const checklistProgress = useMemo(
    () => computeChecklistProgress(EVIDENCE_CHECKLIST_ITEMS, checkedChecklist),
    [checkedChecklist]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleConsentToggle = (checked) => {
    setConsentGranted(checked);
    if (!checked) {
      clearPlannedShutdownDraft(storage);
      setDraftRecovered(false);
      setStatusMessage('Local draft saving turned off and saved draft removed.');
    } else {
      setStatusMessage('Consent granted: your non-sensitive draft will save locally in this browser.');
    }
  };

  const handleClearDraft = () => {
    clearPlannedShutdownDraft(storage);
    setCheckedChecklist({});
    setUserObservations([]);
    setPrivateNotes('');
    setDraftRecovered(false);
    setCorruptedDraftNotice(false);
    setNotesError('');
    setObsError('');
    setStatusMessage('Local checklist, user-entered observations, and private notes cleared.');
  };

  const handleToggleChecklistItem = (id) => {
    setCheckedChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handlePrivateNotesChange = (value) => {
    setPrivateNotes(value);
    if (hasForbiddenShutdownPII(value)) {
      setNotesError(
        'Do not enter passwords, OTPs, bank/IFSC details, phone numbers, emails, Aadhaar, or PAN. Sensitive values are excluded from draft saving and exports.'
      );
    } else {
      setNotesError('');
    }
  };

  const handleAddObservation = (event) => {
    event.preventDefault();
    setObsError('');
    if (!obsNote.trim()) {
      setObsError('Enter a brief observation before adding it to your personal timeline.');
      return;
    }
    if (hasForbiddenShutdownPII({ obsCorridor, obsNote })) {
      setObsError(
        'Rejected: remove Aadhaar, PAN, phone number, email, OTP, password, or bank/IFSC details before saving.'
      );
      return;
    }
    const newEntry = {
      id: `obs-${Date.now()}`,
      noticeId: selectedNotice?.id || '',
      observedAt: obsTime || new Date().toISOString().slice(0, 16),
      areaCorridor: redactShutdownText(obsCorridor, 120) || 'General corridor (no house number)',
      note: redactShutdownText(obsNote, 300),
      recordOrigin: 'user_entered',
      isOfficialStatus: false,
    };
    setUserObservations((prev) => [...prev, newEntry]);
    setObsCorridor('');
    setObsTime('');
    setObsNote('');
    setStatusMessage('Personal observation added. Marked as user-entered (not official status).');
  };

  const buildExportPayload = () => ({
    generatedAt: new Date().toISOString(),
    utilityType,
    selectedState,
    selectedNotice,
    comparison,
    checklistItems: EVIDENCE_CHECKLIST_ITEMS,
    checkedMap: checkedChecklist,
    userObservations: comparison?.userEnteredObservations || [],
    privateNotes,
    routes: [...complaintRouting.jurisdictionRoutes, ...complaintRouting.nationalReferenceRoutes],
  });

  const handleExportMarkdown = () => {
    const md = buildMarkdownSummary(buildExportPayload());
    triggerDownload('planned-shutdown-summary.md', md, 'text/markdown;charset=utf-8');
    setStatusMessage('Prepared redacted Markdown summary (.md).');
  };

  const handleExportJson = () => {
    const json = buildJsonExport(buildExportPayload());
    triggerDownload('planned-shutdown-summary.json', json, 'application/json;charset=utf-8');
    setStatusMessage('Prepared redacted JSON summary (.json).');
  };

  const handleModerate = (targetId, decision) => {
    setReviewError('');
    try {
      const result = governanceRef.current.moderateItem(user, {
        targetKind: 'notice',
        targetId,
        decision,
        reason: reviewReasonInput || `Reviewer marked notice as ${decision}`,
        reviewerNotes: reviewNoteInput,
      });
      setNotices((prev) => prev.map((n) => (n.id === targetId ? result.record : n)));
      setReviewAuditLog(governanceRef.current.getAuditLog(user));
      setReviewReasonInput('');
      setReviewNoteInput('');
      setStatusMessage(`Recorded auditable moderation decision (${decision}) for ${targetId}.`);
    } catch (err) {
      setReviewError(err?.message || 'Permission denied: admin reviewer access is required.');
    }
  };

  return (
    <div className="psm-workspace">
      <a href="#psm-main-content" className="psm-skip-link">
        Skip to planned shutdown monitor workspace
      </a>

      <main id="psm-main-content" aria-labelledby="psm-title">
        <header className="psm-header">
          <p className="psm-eyebrow">
            {t('plannedShutdown.eyebrow', 'Independent Civic Utility Information')}
          </p>
          <h1 id="psm-title">
            {t('plannedShutdown.title', 'Public Utility Planned Shutdown Notice & Restoration Monitor')}
          </h1>
          <p className="psm-subtitle">
            {t(
              'plannedShutdown.subtitle',
              'Compare published planned shutdown notices against official restoration updates, spot stale or conflicting notices, keep your own observations separate, and find the right official complaint route.'
            )}
          </p>
        </header>

        <div className="psm-banner psm-banner-info" role="note" data-testid="psm-disclaimer">
          <div>
            <strong>Independent Platform Notice:</strong> Civic Help Setu is not a government authority,
            electricity Discom, water board, or gas operator. We do not confirm live supply status,
            submit official complaints, determine eligibility/compensation, or guarantee outcomes.
            Sample notices below are clearly labelled <strong>illustrative fixtures</strong> (data catalog v{DATA_CATALOG_VERSION}).
          </div>
          <Link to="/utility-outage-assistance" className="psm-link">
            Emergency outage helplines
          </Link>
        </div>

        <div className="psm-banner psm-banner-warning" role="region" aria-label="Emergency safety notice">
          <div>
            <strong>Safety First ({activeUtilityMeta.label}):</strong> Helpline{' '}
            <strong>{activeUtilityMeta.emergencyHelpline}</strong>. {activeUtilityMeta.emergencyNote}
          </div>
        </div>

        {isOffline && (
          <div className="psm-banner psm-banner-offline" role="status" data-testid="psm-offline-banner">
            Offline mode active: cached reference rules, glossary, checklist, and printable exports remain available.
          </div>
        )}

        {loading && (
          <div className="psm-banner psm-banner-info" role="status" aria-live="polite" data-testid="psm-loading-state">
            Loading planned shutdown notice records...
          </div>
        )}

        {loadError && (
          <div className="psm-banner psm-banner-danger" role="alert" data-testid="psm-error-state">
            <span>{loadError}</span>
            <button type="button" className="psm-btn" onClick={runLoader}>
              Retry
            </button>
          </div>
        )}

        {draftRecovered && (
          <div className="psm-banner psm-banner-success" role="status" data-testid="psm-draft-recovered">
            <span>Saved local draft recovered from this browser.</span>
            <button type="button" className="psm-btn" onClick={handleClearDraft}>
              Clear draft
            </button>
          </div>
        )}

        {corruptedDraftNotice && (
          <div className="psm-banner psm-banner-warning" role="status" data-testid="psm-draft-corrupted">
            <span>A previous saved draft could not be read and was safely skipped.</span>
            <button type="button" className="psm-btn" onClick={handleClearDraft}>
              Reset storage
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="psm-banner psm-banner-info" role="status" aria-live="polite" data-testid="psm-status-message">
            {statusMessage}
          </div>
        )}

        <div className="psm-toolbar" aria-label="Draft saving and summary export controls">
          <div className="psm-toolbar-group">
            <label className="psm-checkbox-inline">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => handleConsentToggle(e.target.checked)}
                data-testid="psm-consent-toggle"
              />
              Save draft locally (with consent)
            </label>
            <button type="button" className="psm-btn" onClick={handleClearDraft}>
              Clear draft
            </button>
          </div>
          <div className="psm-toolbar-group">
            <button type="button" className="psm-btn" onClick={handleExportMarkdown}>
              Export Checklist (.md)
            </button>
            <button type="button" className="psm-btn" onClick={handleExportJson}>
              Export Summary (.json)
            </button>
            <button
              type="button"
              className="psm-btn psm-btn-primary"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              Print Summary
            </button>
          </div>
        </div>

        <ol className="psm-steps" aria-label="Guided steps">
          {CITIZEN_JOURNEY_STEPS.map((step) => (
            <li key={step.id} className="psm-step">
              <h2>
                <span className="psm-step-num" aria-hidden="true">
                  {step.number}
                </span>
                {step.title}
              </h2>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>

        <div className="psm-tablist" role="tablist" aria-label="Planned shutdown monitor sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`psm-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`psm-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="psm-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Printable header only visible when printing */}
        <div className="psm-print-only">
          <strong>Civic Help Setu — Citizen Preparation Summary</strong> | Utility: {utilityType} | State:{' '}
          {selectedState === 'all' ? 'All (separated by jurisdiction)' : selectedState} | Not an official status or
          submission.
        </div>

        {/* TAB 1: Notices & Flags */}
        <section
          id="psm-panel-notices"
          role="tabpanel"
          aria-labelledby="psm-tab-notices"
          hidden={activeTab !== 'notices'}
          className="psm-panel"
        >
          {(conflictAlerts.length > 0 || duplicateAlerts.length > 0) && (
            <div className="psm-banner psm-banner-danger" role="status" data-testid="psm-quality-alerts">
              <div>
                <strong>Review Flags Detected:</strong>{' '}
                {conflictAlerts.length} conflicting notice pair(s) and {duplicateAlerts.length} overlapping/duplicate
                pair(s) require manual verification against the official authority portal.
              </div>
            </div>
          )}

          <div className="psm-filter-grid" aria-label="Filter shutdown notices">
            <div className="psm-field">
              <label htmlFor="psm-utility">Utility</label>
              <select
                id="psm-utility"
                value={utilityType}
                onChange={(e) => setUtilityType(e.target.value)}
              >
                {SHUTDOWN_UTILITY_TYPES.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="psm-field">
              <label htmlFor="psm-state">State / UT (no cross-state mixing)</label>
              <select
                id="psm-state"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
              >
                <option value="all">All listed states (labelled separately)</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="psm-field">
              <label htmlFor="psm-authority-level">Authority level</label>
              <select
                id="psm-authority-level"
                value={authorityLevel}
                onChange={(e) => setAuthorityLevel(e.target.value)}
              >
                <option value="all">All levels</option>
                {AUTHORITY_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="psm-field">
              <label htmlFor="psm-status">Verification status</label>
              <select
                id="psm-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                {Object.entries(VERIFICATION_STATUS_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="psm-field">
              <label htmlFor="psm-search">Search notice or corridor</label>
              <input
                id="psm-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Feeder, Ward, DJB"
              />
            </div>
          </div>

          <div className="psm-toolbar-group" style={{ marginBottom: '0.9rem' }}>
            <label className="psm-checkbox-inline">
              <input
                type="checkbox"
                checked={includeSuperseded}
                onChange={(e) => setIncludeSuperseded(e.target.checked)}
              />
              Show superseded amendment history
            </label>
          </div>

          {filteredNotices.length === 0 ? (
            <div className="psm-empty" data-testid="psm-empty-notices">
              No shutdown notices match your current filters. Try clearing the search or choosing another state.
            </div>
          ) : (
            <div className="psm-card-grid">
              {filteredNotices.map(({ record, meta }) => {
                const isSelected = selectedNotice?.id === record.id;
                const safeSource = safeHttpUrl(record.sourceUrl);
                return (
                  <article
                    key={record.id}
                    className={`psm-card ${isSelected ? 'psm-card-selected' : ''}`}
                    data-testid={`psm-notice-${record.id}`}
                  >
                    <div className="psm-card-header">
                      <h3>{record.title}</h3>
                      <StatusBadge status={meta.effectiveStatus} />
                    </div>
                    <div className="psm-badges">
                      {record.isIllustrativeFixture && (
                        <span className="psm-badge psm-badge-neutral">Illustrative Sample (Not Live)</span>
                      )}
                      <span className="psm-badge psm-badge-neutral">{record.authorityLevel}</span>
                      <span className="psm-badge psm-badge-neutral">v{record.version || 1}</span>
                      {meta.isStale && record.verificationStatus !== 'superseded' && (
                        <span className="psm-badge psm-badge-stale">
                          Freshness Expired{meta.ageDays !== null ? ` (${meta.ageDays}d)` : ''}
                        </span>
                      )}
                      {meta.flags.includes('external_utility_domain') && (
                        <span className="psm-badge psm-badge-warning">Non-.gov.in Portal</span>
                      )}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.86rem' }}>{record.reasonSummary}</p>
                    <ul className="psm-meta-list">
                      <li>
                        <strong>Authority:</strong> {record.issuingAuthority}
                      </li>
                      <li>
                        <strong>Jurisdiction:</strong>{' '}
                        {[...(record.jurisdiction?.states || []), ...(record.jurisdiction?.districts || []), record.jurisdiction?.localBody]
                          .filter(Boolean)
                          .join(' / ') || record.jurisdiction?.level || 'Unknown'}
                      </li>
                      <li>
                        <strong>Area corridor:</strong> {record.areaScope || 'Not specified'}
                      </li>
                      <li>
                        <strong>Published / Effective:</strong> {record.publicationDate || 'Missing'} /{' '}
                        {record.effectiveDate || 'Missing'}
                      </li>
                      <li>
                        <strong>Planned window:</strong> {formatTimestamp(record.plannedStart)} →{' '}
                        {formatTimestamp(record.plannedEnd)}
                      </li>
                      <li>
                        <strong>Last verified:</strong> {formatTimestamp(record.lastVerifiedAt)}
                      </li>
                      {record.supersededById && (
                        <li>
                          <strong>Replaced by:</strong> {record.supersededById}
                        </li>
                      )}
                      {Array.isArray(record.amendmentHistory) && record.amendmentHistory.length > 0 && (
                        <li>
                          <strong>Amendment history:</strong> {record.amendmentHistory.length} earlier version(s) preserved
                        </li>
                      )}
                    </ul>
                    <div className="psm-toolbar-group" style={{ marginTop: 'auto' }}>
                      <button
                        type="button"
                        className={`psm-btn ${isSelected ? 'psm-btn-primary' : ''}`}
                        onClick={() => {
                          setSelectedNoticeId(record.id);
                          setActiveTab('timeline');
                        }}
                      >
                        {isSelected ? 'Selected — Compare Timeline' : 'Compare Restoration'}
                      </button>
                      {safeSource ? (
                        <a href={safeSource} target="_blank" rel="noopener noreferrer" className="psm-link">
                          Source link
                        </a>
                      ) : (
                        <span className="psm-badge psm-badge-warning">Source URL missing</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* TAB 2: Timeline Comparison */}
        <section
          id="psm-panel-timeline"
          role="tabpanel"
          aria-labelledby="psm-tab-timeline"
          hidden={activeTab !== 'timeline'}
          className="psm-panel"
        >
          {!selectedNotice || !comparison ? (
            <div className="psm-empty">Select a notice from the Notices &amp; Flags tab to compare timelines.</div>
          ) : (
            <>
              <div className="psm-banner psm-banner-info">
                <div>
                  <strong>Comparing:</strong> {selectedNotice.title} ({selectedNotice.id}, v{selectedNotice.version || 1})
                  {selectedNotice.isIllustrativeFixture ? ' — Illustrative sample fixture, NOT live status.' : ''}
                  <br />
                  <strong>Official Comparison Result:</strong>{' '}
                  <span data-testid="psm-official-outcome">{comparison.officialOutcome}</span> —{' '}
                  {comparison.outcomeSummary}
                </div>
              </div>

              <div className="psm-split-grid">
                <div className="psm-section-box" data-testid="psm-official-column">
                  <div className="psm-card-header">
                    <h3>Official Published Timeline</h3>
                    <span className="psm-badge psm-badge-verified">Official Record Only</span>
                  </div>
                  <p className="psm-helper">
                    Planned duration:{' '}
                    {comparison.plannedDurationMinutes !== null
                      ? `${comparison.plannedDurationMinutes} minutes`
                      : 'Cannot compute (incomplete timestamps)'}
                    {comparison.varianceMinutes !== null
                      ? ` • Variance: ${comparison.varianceMinutes > 0 ? `+${comparison.varianceMinutes}` : comparison.varianceMinutes} min`
                      : ''}
                  </p>
                  <ul className="psm-timeline-list">
                    <li>
                      <strong>Planned start:</strong> {formatTimestamp(selectedNotice.plannedStart)}
                    </li>
                    <li>
                      <strong>Planned end:</strong> {formatTimestamp(selectedNotice.plannedEnd)}
                    </li>
                    {comparison.officialUpdates.length === 0 ? (
                      <li>No official restoration update recorded for this version.</li>
                    ) : (
                      comparison.officialUpdates.map((upd) => (
                        <li key={upd.id}>
                          <strong>{formatTimestamp(upd.timestamp)} ({upd.status}):</strong> {upd.summary}
                        </li>
                      ))
                    )}
                  </ul>
                  {Array.isArray(selectedNotice.amendmentHistory) && selectedNotice.amendmentHistory.length > 0 && (
                    <div style={{ marginTop: '0.85rem' }}>
                      <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>Preserved Amendment History</h4>
                      <ul className="psm-timeline-list">
                        {selectedNotice.amendmentHistory.map((item) => (
                          <li key={item.noticeId}>
                            <strong>v{item.version} ({formatTimestamp(item.changedAt)}):</strong> {item.summary}{' '}
                            <em>Reason: {item.reason}</em>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="psm-section-box" data-testid="psm-user-column">
                  <div className="psm-card-header">
                    <h3>Your Observations (User-Entered)</h3>
                    <span className="psm-badge psm-badge-user">NOT Official Status</span>
                  </div>
                  <p className="psm-helper">{comparison.separationNotice}</p>

                  <form onSubmit={handleAddObservation} style={{ display: 'grid', gap: '0.55rem', marginTop: '0.65rem' }}>
                    <div className="psm-field">
                      <label htmlFor="psm-obs-corridor">Locality / corridor (no house numbers)</label>
                      <input
                        id="psm-obs-corridor"
                        type="text"
                        value={obsCorridor}
                        onChange={(e) => setObsCorridor(e.target.value)}
                        placeholder="e.g. Feeder Corridor A"
                      />
                    </div>
                    <div className="psm-field">
                      <label htmlFor="psm-obs-time">Observed date &amp; time</label>
                      <input
                        id="psm-obs-time"
                        type="datetime-local"
                        value={obsTime}
                        onChange={(e) => setObsTime(e.target.value)}
                      />
                    </div>
                    <div className="psm-field">
                      <label htmlFor="psm-obs-note">Observation note (no personal data)</label>
                      <textarea
                        id="psm-obs-note"
                        rows={2}
                        value={obsNote}
                        onChange={(e) => setObsNote(e.target.value)}
                        placeholder="e.g. Power returned locally around 16:25"
                      />
                    </div>
                    {obsError && (
                      <p role="alert" style={{ margin: 0, color: '#991b1b', fontSize: '0.82rem', fontWeight: 600 }}>
                        {obsError}
                      </p>
                    )}
                    <button type="submit" className="psm-btn psm-btn-primary">
                      Add Personal Observation
                    </button>
                  </form>

                  <ul className="psm-timeline-list" style={{ marginTop: '0.85rem' }}>
                    {comparison.userEnteredObservations.length === 0 ? (
                      <li>No personal observations added yet.</li>
                    ) : (
                      comparison.userEnteredObservations.map((obs) => (
                        <li key={obs.id}>
                          <span className="psm-badge psm-badge-user">User-entered</span>{' '}
                          <strong>{obs.observedAt || 'No timestamp'}</strong> — {obs.areaCorridor}: {obs.note}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </>
          )}
        </section>

        {/* TAB 3: Rules by Jurisdiction Level */}
        <section
          id="psm-panel-rules"
          role="tabpanel"
          aria-labelledby="psm-tab-rules"
          hidden={activeTab !== 'rules'}
          className="psm-panel"
        >
          <p className="psm-helper" style={{ marginTop: 0, marginBottom: '0.9rem' }}>
            National frameworks, state/UT rules, district advisories, municipal notices, and licensed agency procedures
            are kept strictly separate for <strong>{activeUtilityMeta.label}</strong> (
            {selectedState === 'all' ? 'All listed states' : selectedState}). Never assume a rule from one jurisdiction
            applies in another.
          </p>

          <div className="psm-card-grid">
            {AUTHORITY_LEVEL_OPTIONS.map((level) => {
              const items = separatedRules[level.id] || [];
              return (
                <div key={level.id} className="psm-section-box" data-testid={`psm-rule-bucket-${level.id}`}>
                  <h3>{level.label}</h3>
                  {items.length === 0 ? (
                    <p className="psm-helper">No recorded {level.id} rule for this selection. Check the official portal directly.</p>
                  ) : (
                    items.map((rule) => {
                      const safeUrl = safeHttpUrl(rule.sourceUrl);
                      return (
                        <article key={rule.id} style={{ marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-main, #cbd5e1)' }}>
                          <div className="psm-card-header">
                            <strong style={{ fontSize: '0.9rem' }}>{rule.title}</strong>
                            <StatusBadge status={rule.verificationStatus} />
                          </div>
                          <p className="psm-helper">
                            {rule.issuingAuthority} &bull;{' '}
                            {rule.recordOrigin === 'general_guidance' ? 'General guidance' : 'Published official reference'}
                          </p>
                          <p style={{ margin: '0.35rem 0', fontSize: '0.84rem' }}>{rule.summary}</p>
                          <p className="psm-helper">
                            Effective: {rule.effectiveDate} &bull; Verified: {formatTimestamp(rule.lastVerifiedAt)}
                          </p>
                          {safeUrl && (
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="psm-link" style={{ fontSize: '0.82rem' }}>
                              Official source
                            </a>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* TAB 4: Evidence Checklist & Private Notes */}
        <section
          id="psm-panel-checklist"
          role="tabpanel"
          aria-labelledby="psm-tab-checklist"
          hidden={activeTab !== 'checklist'}
          className="psm-panel"
        >
          <div className="psm-progress-row">
            <div className="psm-section-box">
              <strong>
                Required Evidence: {checklistProgress.requiredDone} / {checklistProgress.requiredTotal} (
                {checklistProgress.requiredPercent}%)
              </strong>
              <div className="psm-progress-track" role="progressbar" aria-valuenow={checklistProgress.requiredPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Required evidence progress">
                <div className="psm-progress-fill" style={{ width: `${checklistProgress.requiredPercent}%` }} />
              </div>
            </div>
            <div className="psm-section-box">
              <strong>
                Optional Evidence: {checklistProgress.optionalDone} / {checklistProgress.optionalTotal} (Overall{' '}
                {checklistProgress.totalPercent}%)
              </strong>
              <div className="psm-progress-track" role="progressbar" aria-valuenow={checklistProgress.totalPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Overall checklist progress">
                <div className="psm-progress-fill" style={{ width: `${checklistProgress.totalPercent}%` }} />
              </div>
            </div>
          </div>

          <ul className="psm-checklist">
            {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
              <li key={item.id} className="psm-checklist-item">
                <input
                  id={item.id}
                  type="checkbox"
                  checked={Boolean(checkedChecklist[item.id])}
                  onChange={() => handleToggleChecklistItem(item.id)}
                  style={{ marginTop: '0.2rem' }}
                />
                <div>
                  <label htmlFor={item.id}>
                    {item.label}{' '}
                    <span className={`psm-badge ${item.required ? 'psm-badge-warning' : 'psm-badge-neutral'}`}>
                      {item.required ? 'Required' : 'Optional'}
                    </span>
                  </label>
                  <p className="psm-helper">{item.helper}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="psm-field" style={{ marginTop: '1rem' }}>
            <label htmlFor="psm-private-notes">
              Private preparation notes (user-entered; never official status; no passwords/OTPs/IDs)
            </label>
            <textarea
              id="psm-private-notes"
              rows={4}
              value={privateNotes}
              onChange={(e) => handlePrivateNotesChange(e.target.value)}
              placeholder="Write neutral reminders for your follow-up call or grievance packet..."
            />
            {notesError && (
              <p role="alert" style={{ margin: '0.25rem 0 0', color: '#991b1b', fontSize: '0.82rem', fontWeight: 600 }}>
                {notesError}
              </p>
            )}
          </div>
        </section>

        {/* TAB 5: Official Complaint Routing, Glossary & Admin Governance */}
        <section
          id="psm-panel-routing"
          role="tabpanel"
          aria-labelledby="psm-tab-routing"
          hidden={activeTab !== 'routing'}
          className="psm-panel"
        >
          <h3 style={{ marginTop: 0 }}>Official Complaint Routing Ladder</h3>
          <p className="psm-helper" style={{ marginBottom: '0.85rem' }}>
            Submit complaints directly on the responsible authority&apos;s official portal or helpline. Civic Help Setu
            never files complaints on your behalf or guarantees a timeline or award.
          </p>

          {complaintRouting.jurisdictionRoutes.length === 0 ? (
            <div className="psm-empty" style={{ marginBottom: '1rem' }}>
              No verified local route recorded for this utility/state selection. Do not guess contacts — check your
              utility bill or state regulator website directly.
            </div>
          ) : (
            <div className="psm-card-grid" style={{ marginBottom: '1rem' }}>
              {complaintRouting.jurisdictionRoutes.map((route) => (
                <article key={route.id} className="psm-card">
                  <div className="psm-card-header">
                    <h3>
                      Tier {route.tier}: {route.channelName}
                    </h3>
                    <StatusBadge status={route.freshness.effectiveStatus} />
                  </div>
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>{route.whenToUse}</p>
                  <ul className="psm-meta-list">
                    <li>
                      <strong>Authority:</strong> {route.issuingAuthority} ({route.authorityLevel})
                    </li>
                    <li>
                      <strong>Helpline:</strong> {route.helpline}
                    </li>
                    <li>
                      <strong>Last verified:</strong> {formatTimestamp(route.lastVerifiedAt)}
                    </li>
                  </ul>
                  {route.safeSourceUrl && (
                    <a href={route.safeSourceUrl} target="_blank" rel="noopener noreferrer" className="psm-link">
                      Open official portal
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}

          {complaintRouting.nationalReferenceRoutes.length > 0 && (
            <div className="psm-section-box" style={{ marginBottom: '1.1rem' }}>
              <h3>Separate National Escalation Reference (Tier 3)</h3>
              {complaintRouting.nationalReferenceRoutes.map((route) => (
                <p key={route.id} style={{ margin: '0.35rem 0', fontSize: '0.86rem' }}>
                  <strong>{route.channelName}:</strong> {route.whenToUse}{' '}
                  {route.safeSourceUrl && (
                    <a href={route.safeSourceUrl} target="_blank" rel="noopener noreferrer" className="psm-link">
                      Official link
                    </a>
                  )}
                </p>
              ))}
            </div>
          )}

          <h3>Plain-Language Glossary (Official Terms Explained)</h3>
          <dl className="psm-glossary-grid" style={{ marginBottom: '1.25rem' }}>
            {SHUTDOWN_GLOSSARY_TERMS.map((entry) => (
              <div key={entry.term} className="psm-glossary-item">
                <dt>{entry.term}</dt>
                <dd>{entry.plainMeaning}</dd>
              </div>
            ))}
          </dl>

          <div className="psm-section-box" data-testid="psm-governance-panel">
            <h3>Public Record Review &amp; Audit History (Admin Only)</h3>
            <p className="psm-helper">
              Reviewers can approve, request correction, or retire flagged notices with an auditable reason.
              Non-admin accounts cannot modify public verification records.
            </p>
            {user?.role !== 'admin' ? (
              <p className="psm-helper" style={{ fontWeight: 600 }}>
                Read-only view: sign in as an authorised reviewer to record moderation decisions.
              </p>
            ) : (
              <>
                <div className="psm-filter-grid" style={{ marginTop: '0.65rem' }}>
                  <div className="psm-field">
                    <label htmlFor="psm-rev-reason">Audit reason (required)</label>
                    <input
                      id="psm-rev-reason"
                      type="text"
                      value={reviewReasonInput}
                      onChange={(e) => setReviewReasonInput(e.target.value)}
                      placeholder="e.g. Rechecked against official circular"
                    />
                  </div>
                  <div className="psm-field">
                    <label htmlFor="psm-rev-note">Reviewer note (no PII)</label>
                    <input
                      id="psm-rev-note"
                      type="text"
                      value={reviewNoteInput}
                      onChange={(e) => setReviewNoteInput(e.target.value)}
                      placeholder="Optional neutral review note"
                    />
                  </div>
                </div>
                {reviewError && (
                  <p role="alert" style={{ color: '#991b1b', fontSize: '0.84rem', fontWeight: 600 }}>
                    {reviewError}
                  </p>
                )}
                {selectedNotice && (
                  <div className="psm-toolbar-group" style={{ marginTop: '0.5rem' }}>
                    <button type="button" className="psm-btn psm-btn-primary" onClick={() => handleModerate(selectedNotice.id, 'approved')}>
                      Approve {selectedNotice.id}
                    </button>
                    <button type="button" className="psm-btn" onClick={() => handleModerate(selectedNotice.id, 'needs_correction')}>
                      Mark Needs Correction
                    </button>
                    <button type="button" className="psm-btn psm-btn-danger" onClick={() => handleModerate(selectedNotice.id, 'retired')}>
                      Retire / Supersede
                    </button>
                  </div>
                )}
                {reviewAuditLog.length > 0 && (
                  <ul className="psm-timeline-list" style={{ marginTop: '0.75rem' }}>
                    {reviewAuditLog.map((entry) => (
                      <li key={entry.id}>
                        <strong>{formatTimestamp(entry.at)}</strong> — {entry.decision} on {entry.targetId} (
                        {entry.previousStatus} → {entry.nextStatus}): {entry.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
