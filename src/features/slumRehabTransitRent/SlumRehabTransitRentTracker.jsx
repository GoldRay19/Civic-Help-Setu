import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  EVIDENCE_CHECKLIST,
  GRIEVANCE_OWNERSHIP_MATRIX,
  GUIDED_JOURNEY_STEPS,
  JURISDICTION_LEVELS,
  MILESTONE_STAGES,
  NON_AUTHORITY_DISCLAIMER,
  OFFICIAL_GLOSSARY,
  PRIVACY_MINIMIZATION_NOTICE,
  RECORD_ORIGIN_META,
  RELATED_REFERENCE_GUIDE,
  SAMPLE_NOTICE_RECORDS,
  UI_MESSAGES,
  VERIFICATION_STATUS_META,
  getUiText,
} from './catalog.js';
import {
  maskNoticeReference,
  maskUnitReference,
  validateOfficialUrl,
} from './privacy.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import {
  addReviewerNote,
  addTransitRentEntry,
  appendAuditEntry,
  buildRedactedExportPayload,
  buildRedactedSummaryText,
  checkJurisdictionBoundary,
  computeChecklistProgress,
  detectDuplicateNotice,
  evaluateRecordProvenance,
  normalizeNoticeRecord,
  recordSourceAmendment,
  summarizeTransitRentLedger,
  validateNoticeRecord,
} from './trackerEngine.js';
import './workspace.css';

const TAB_KEYS = [
  { id: 'journey', labelKey: 'tabJourney' },
  { id: 'notices', labelKey: 'tabNotices' },
  { id: 'rent', labelKey: 'tabRent' },
  { id: 'grievance', labelKey: 'tabGrievance' },
  { id: 'audit', labelKey: 'tabAudit' },
  { id: 'export', labelKey: 'tabExport' },
];

function downloadBlob(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createInitialRecords(initialRecords) {
  const source = Array.isArray(initialRecords) ? initialRecords : SAMPLE_NOTICE_RECORDS;
  return source.map((item) => normalizeNoticeRecord(item));
}

function getJurisdictionMeta(id) {
  return JURISDICTION_LEVELS.find((item) => item.id === id) || JURISDICTION_LEVELS[0];
}

function renderStatusPill(status) {
  const meta = VERIFICATION_STATUS_META[status] || VERIFICATION_STATUS_META.unverified;
  return <span className={`srtr-pill srtr-pill--${meta.tone}`}>{meta.label}</span>;
}

export default function SlumRehabTransitRentTracker({
  initialRecords = null,
  initialLoading = false,
  initialError = '',
  referenceDate = CATALOG_REFERENCE_DATE,
  forceOffline = false,
}) {
  const loadedDraft = useMemo(
    () => (initialRecords ? { state: null, recovered: false, error: null, storageMode: 'memory' } : loadTrackerState()),
    [initialRecords],
  );

  const [records, setRecords] = useState(() => {
    if (!initialRecords && Array.isArray(loadedDraft.state?.records)) {
      return loadedDraft.state.records.map((item) => normalizeNoticeRecord(item));
    }
    return createInitialRecords(initialRecords);
  });
  const [selectedRecordId, setSelectedRecordId] = useState(() => {
    if (!initialRecords && loadedDraft.state?.selectedRecordId) {
      return loadedDraft.state.selectedRecordId;
    }
    return records[0]?.id || '';
  });
  const [checkedIds, setCheckedIds] = useState(() => loadedDraft.state?.checkedIds || {});
  const [activeTab, setActiveTab] = useState('journey');
  const [locale, setLocale] = useState(() => loadedDraft.state?.locale || 'en');
  const [role, setRole] = useState('resident');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [compareRecordId, setCompareRecordId] = useState('');
  const [exposeFullRefs, setExposeFullRefs] = useState(false);

  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [workspaceError, setWorkspaceError] = useState(initialError || '');
  const [storageNotice, setStorageNotice] = useState(loadedDraft.recovered ? loadedDraft.error || '' : '');
  const [isOffline, setIsOffline] = useState(() => {
    if (forceOffline) return true;
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  });
  const [announcement, setAnnouncement] = useState('');

  // Add notice form state
  const [newNoticeTitle, setNewNoticeTitle] = useState('');
  const [newNoticeRef, setNewNoticeRef] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');
  const [newUnitRef, setNewUnitRef] = useState('');
  const [newAuthority, setNewAuthority] = useState('');
  const [newJurisdiction, setNewJurisdiction] = useState('agency');
  const [newOrigin, setNewOrigin] = useState('user_entered');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newPubDate, setNewPubDate] = useState('');
  const [newEffDate, setNewEffDate] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [noticeFormErrors, setNoticeFormErrors] = useState([]);
  const [noticeFormWarnings, setNoticeFormWarnings] = useState([]);
  const [duplicateAlert, setDuplicateAlert] = useState(null);

  // Add transit-rent log form state
  const [rentPeriod, setRentPeriod] = useState('2027-01');
  const [rentStatus, setRentStatus] = useState('pending_verification');
  const [rentReceiptRef, setRentReceiptRef] = useState('');
  const [rentNote, setRentNote] = useState('');
  const [rentFeedback, setRentFeedback] = useState('');

  // Reviewer note & amendment form state
  const [reviewerNoteText, setReviewerNoteText] = useState('');
  const [reviewerFeedback, setReviewerFeedback] = useState('');
  const [amendVersion, setAmendVersion] = useState('');
  const [amendDate, setAmendDate] = useState(referenceDate);
  const [amendUrl, setAmendUrl] = useState('');
  const [amendSummary, setAmendSummary] = useState('');

  const tabRefs = useRef({});

  useEffect(() => {
    if (forceOffline) {
      setIsOffline(true);
      return undefined;
    }
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [forceOffline]);

  useEffect(() => {
    if (initialRecords) return;
    const result = saveTrackerState({
      records,
      selectedRecordId,
      checkedIds,
      locale,
    });
    if (!result.ok && result.error) {
      setStorageNotice(result.error);
    }
  }, [records, selectedRecordId, checkedIds, locale, initialRecords]);

  const filteredRecords = useMemo(() => {
    if (jurisdictionFilter === 'all') return records;
    return records.filter((item) => item.jurisdiction === jurisdictionFilter);
  }, [records, jurisdictionFilter]);

  const selectedRecord = useMemo(() => {
    return (
      records.find((item) => item.id === selectedRecordId) ||
      filteredRecords[0] ||
      records[0] ||
      null
    );
  }, [records, selectedRecordId, filteredRecords]);

  const compareRecord = useMemo(
    () => records.find((item) => item.id === compareRecordId) || null,
    [records, compareRecordId],
  );

  const selectedProvenance = useMemo(
    () => (selectedRecord ? evaluateRecordProvenance(selectedRecord, { referenceDate }) : null),
    [selectedRecord, referenceDate],
  );

  const boundaryCheck = useMemo(
    () => checkJurisdictionBoundary(selectedRecord, compareRecord),
    [selectedRecord, compareRecord],
  );

  const checklistProgress = useMemo(() => computeChecklistProgress(checkedIds), [checkedIds]);

  const rentSummary = useMemo(
    () => summarizeTransitRentLedger(selectedRecord?.transitRentEntries || []),
    [selectedRecord],
  );

  const summaryText = useMemo(() => {
    if (!selectedRecord) return '';
    return buildRedactedSummaryText({
      record: selectedRecord,
      checkedIds,
      exposeFullRefs,
      referenceDate,
    });
  }, [selectedRecord, checkedIds, exposeFullRefs, referenceDate]);

  function announce(message) {
    setAnnouncement(message);
  }

  function handleTabKeyDown(event, index) {
    const count = TAB_KEYS.length;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const targetTab = TAB_KEYS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  }

  function handleToggleEvidence(id) {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      announce(next[id] ? 'Evidence item marked ready.' : 'Evidence item unchecked.');
      return next;
    });
  }

  function handleAddNotice(event) {
    event.preventDefault();
    setNoticeFormErrors([]);
    setNoticeFormWarnings([]);
    setDuplicateAlert(null);

    const candidate = {
      id: `ntc-user-${Date.now()}`,
      title: newNoticeTitle,
      noticeRef: newNoticeRef,
      projectCode: newProjectCode,
      unitRef: newUnitRef,
      issuingAuthority: newAuthority,
      jurisdiction: newJurisdiction,
      recordOrigin: newOrigin,
      sourceUrl: newSourceUrl,
      publicationDate: newPubDate,
      effectiveDate: newEffDate,
      lastVerifiedAt: '',
      verificationStatus: newOrigin === 'user_entered' ? 'unverified' : 'unverified',
      summary: newSummary,
      grievanceOwner: getJurisdictionMeta(newJurisdiction).label,
    };

    const validation = validateNoticeRecord(candidate);
    if (!validation.valid) {
      setNoticeFormErrors(validation.errors);
      setNoticeFormWarnings(validation.warnings);
      announce(`Cannot save notice: ${validation.errors[0]}`);
      return;
    }

    const dup = detectDuplicateNotice(candidate, records);
    if (dup.isDuplicate) {
      setDuplicateAlert(dup);
      if (dup.confidence === 'exact') {
        setNoticeFormErrors([`Duplicate blocked: ${dup.reason}`]);
        announce('Duplicate notice detected and blocked.');
        return;
      }
      setNoticeFormWarnings([...validation.warnings, dup.reason]);
    } else {
      setNoticeFormWarnings(validation.warnings);
    }

    const normalized = appendAuditEntry(normalizeNoticeRecord(candidate), {
      actorRole: role,
      action: 'notice_created',
      summary: `Logged ${newOrigin === 'user_entered' ? 'user-entered' : 'unverified source'} notice record.`,
    });

    setRecords((prev) => [normalized, ...prev]);
    setSelectedRecordId(normalized.id);
    setNewNoticeTitle('');
    setNewNoticeRef('');
    setNewProjectCode('');
    setNewUnitRef('');
    setNewAuthority('');
    setNewSourceUrl('');
    setNewPubDate('');
    setNewEffDate('');
    setNewSummary('');
    announce('Notice record added locally as unverified. Verify against the official portal.');
  }

  function handleAddRentEntry(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setRentFeedback('');

    const result = addTransitRentEntry(selectedRecord, {
      period: rentPeriod,
      status: rentStatus,
      receiptRef: rentReceiptRef,
      note: rentNote,
      loggedDate: referenceDate,
      actorRole: role,
    });

    if (!result.ok) {
      setRentFeedback(result.error);
      announce(result.error);
      return;
    }

    setRecords((prev) => prev.map((item) => (item.id === selectedRecord.id ? result.record : item)));
    setRentReceiptRef('');
    setRentNote('');
    setRentFeedback('Saved as a user-entered record (NOT official confirmation).');
    announce('User-entered transit-rent log saved.');
  }

  function handleAddReviewerNote(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    const result = addReviewerNote(selectedRecord, {
      actorRole: role,
      note: reviewerNoteText,
    });
    if (!result.ok) {
      setReviewerFeedback(result.error);
      announce(result.error);
      return;
    }
    setRecords((prev) => prev.map((item) => (item.id === selectedRecord.id ? result.record : item)));
    setReviewerNoteText('');
    setReviewerFeedback('Reviewer note recorded in the auditable change history.');
    announce('Reviewer note added.');
  }

  function handleRecordAmendment(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    const result = recordSourceAmendment(selectedRecord, {
      actorRole: role,
      newVersion: amendVersion,
      date: amendDate,
      summary: amendSummary,
      sourceUrl: amendUrl,
    });
    if (!result.ok) {
      setReviewerFeedback(result.error);
      announce(result.error);
      return;
    }
    setRecords((prev) => prev.map((item) => (item.id === selectedRecord.id ? result.record : item)));
    setAmendVersion('');
    setAmendSummary('');
    setAmendUrl('');
    setReviewerFeedback('Amendment recorded; prior versions remain preserved.');
    announce('Source amendment recorded.');
  }

  function handleResetDraft() {
    clearTrackerState();
    const fresh = createInitialRecords(initialRecords);
    setRecords(fresh);
    setSelectedRecordId(fresh[0]?.id || '');
    setCheckedIds({});
    setJurisdictionFilter('all');
    setStorageNotice('');
    setWorkspaceError('');
    announce('Local demo workspace reset.');
  }

  function handleRetryState() {
    setIsLoading(true);
    setWorkspaceError('');
    window.setTimeout(() => {
      setIsLoading(false);
      announce('Workspace state refreshed.');
    }, 50);
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleDownloadText() {
    downloadBlob('slum-rehab-redacted-summary.txt', summaryText, 'text/plain;charset=utf-8');
    announce('Downloaded redacted text summary.');
  }

  function handleDownloadJson() {
    if (!selectedRecord) return;
    const payload = buildRedactedExportPayload({
      record: selectedRecord,
      checkedIds,
      exposeFullRefs,
      referenceDate,
    });
    downloadBlob(
      'slum-rehab-redacted-summary.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    announce('Downloaded redacted JSON export.');
  }

  const formattedNoticeRef = selectedRecord
    ? exposeFullRefs
      ? selectedRecord.noticeRef
      : maskNoticeReference(selectedRecord.noticeRef)
    : '';
  const formattedUnitRef = selectedRecord?.unitRef
    ? exposeFullRefs
      ? selectedRecord.unitRef
      : maskUnitReference(selectedRecord.unitRef)
    : 'Not specified';

  return (
    <main className="section srtr-workspace">
      <div className="container">
        <nav aria-label="Related guides and navigation" className="srtr-skip-links">
          <Link to="/learn">← All learning &amp; preparation tools</Link>
          <Link to={RELATED_REFERENCE_GUIDE.to}>{RELATED_REFERENCE_GUIDE.label}</Link>
        </nav>

        <header className="srtr-header">
          <p className="srtr-kicker">{getUiText(locale, 'kicker')}</p>
          <h1>{getUiText(locale, 'pageTitle')}</h1>
          <p className="srtr-lead">{getUiText(locale, 'pageLead')}</p>
        </header>

        <div className="srtr-sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        <section className="srtr-callout srtr-callout--disclaimer" aria-label="Independent platform disclaimer">
          <strong>Independent Civic-Information Platform:</strong> {NON_AUTHORITY_DISCLAIMER}
        </section>

        <section className="srtr-callout srtr-callout--privacy" aria-label="Privacy minimization notice">
          <strong>Privacy &amp; Data Minimization:</strong> {PRIVACY_MINIMIZATION_NOTICE}
        </section>

        {isOffline && (
          <div className="srtr-callout srtr-callout--warn" role="alert">
            <strong>Offline mode:</strong> {getUiText(locale, 'offlineBanner')}
          </div>
        )}

        {storageNotice && (
          <div className="srtr-callout srtr-callout--warn" role="alert">
            <strong>Draft recovery notice:</strong> {storageNotice}
          </div>
        )}

        {workspaceError && (
          <div className="srtr-callout srtr-callout--error" role="alert">
            <strong>Unable to load latest records:</strong> {workspaceError}{' '}
            <button type="button" className="srtr-btn" onClick={handleRetryState}>
              {getUiText(locale, 'retryLabel')}
            </button>
          </div>
        )}

        {isLoading && (
          <div className="srtr-card" role="status" aria-busy="true">
            <p>{getUiText(locale, 'loadingLabel')}</p>
          </div>
        )}

        {!isLoading && (
          <>
            <div className="srtr-toolbar srtr-no-print" aria-label="Workspace controls">
              <div className="srtr-field">
                <label htmlFor="srtr-locale">Language (multilingual-ready)</label>
                <select
                  id="srtr-locale"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                >
                  {Object.entries(UI_MESSAGES).map(([code, bundle]) => (
                    <option key={code} value={code}>
                      {bundle.langName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="srtr-field">
                <label htmlFor="srtr-role">Role view (local simulation only)</label>
                <select
                  id="srtr-role"
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    announce(`Switched local preview role to ${e.target.value}.`);
                  }}
                >
                  <option value="resident">Resident (read &amp; personal log)</option>
                  <option value="reviewer">Reviewer (local audit preview)</option>
                </select>
              </div>

              <div className="srtr-field">
                <label htmlFor="srtr-mask-toggle">Reference privacy</label>
                <button
                  id="srtr-mask-toggle"
                  type="button"
                  className="srtr-btn"
                  aria-pressed={exposeFullRefs}
                  onClick={() => setExposeFullRefs((prev) => !prev)}
                >
                  {exposeFullRefs ? 'Mask references (recommended)' : 'Show sample references'}
                </button>
              </div>

              <div className="srtr-field">
                <label htmlFor="srtr-reset-btn">Local draft data</label>
                <button
                  id="srtr-reset-btn"
                  type="button"
                  className="srtr-btn"
                  onClick={handleResetDraft}
                >
                  {getUiText(locale, 'resetDraftButton')}
                </button>
              </div>
            </div>

            <div className="srtr-chip-row srtr-no-print" role="group" aria-label="Filter by jurisdiction layer">
              <button
                type="button"
                className="srtr-chip"
                aria-pressed={jurisdictionFilter === 'all'}
                onClick={() => setJurisdictionFilter('all')}
              >
                All Layers ({records.length})
              </button>
              {JURISDICTION_LEVELS.map((level) => {
                const count = records.filter((item) => item.jurisdiction === level.id).length;
                return (
                  <button
                    key={level.id}
                    type="button"
                    className="srtr-chip"
                    aria-pressed={jurisdictionFilter === level.id}
                    onClick={() => setJurisdictionFilter(level.id)}
                  >
                    {level.shortLabel} ({count})
                  </button>
                );
              })}
            </div>

            <div role="tablist" aria-label="Tracker sections" className="srtr-tablist">
              {TAB_KEYS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`srtr-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  className="srtr-tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`srtr-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {getUiText(locale, tab.labelKey)}
                </button>
              ))}
            </div>

            {activeTab === 'journey' && (
              <section
                id="srtr-panel-journey"
                role="tabpanel"
                aria-labelledby="srtr-tab-journey"
                className="srtr-panel"
              >
                <h2>Guided Citizen Journey &amp; Evidence Checklist</h2>
                <p>
                  Follow these plain-language steps to organize records before contacting the
                  responsible authority. Steps marked <strong>Guidance only</strong> orient you;
                  always confirm legal deadlines on official notices.
                </p>

                <div className="srtr-progress-wrap">
                  <p>
                    <strong>Evidence readiness:</strong> {checklistProgress.completed} of{' '}
                    {checklistProgress.total} ({checklistProgress.percent}%) — Required:{' '}
                    {checklistProgress.requiredCompleted}/{checklistProgress.requiredTotal}, Optional:{' '}
                    {checklistProgress.optionalCompleted}/{checklistProgress.optionalTotal}
                  </p>
                  <div
                    className="srtr-progress-bar"
                    role="progressbar"
                    aria-valuenow={checklistProgress.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Evidence checklist progress"
                  >
                    <div
                      className="srtr-progress-fill"
                      style={{ width: `${checklistProgress.percent}%` }}
                    />
                  </div>
                </div>

                <div className="srtr-grid">
                  {GUIDED_JOURNEY_STEPS.map((step) => (
                    <article key={step.id} className="srtr-card">
                      <div className="srtr-pill-row">
                        <span className="srtr-pill">Step {step.order}</span>
                        <span
                          className={`srtr-pill ${
                            step.sourceType === 'official_published'
                              ? 'srtr-pill--official'
                              : step.sourceType === 'user_entered'
                                ? 'srtr-pill--user'
                                : 'srtr-pill--muted'
                          }`}
                        >
                          {RECORD_ORIGIN_META[step.sourceType]?.shortLabel}
                        </span>
                      </div>
                      <h3>{step.title}</h3>
                      <p>{step.plainLanguage}</p>
                      <p>
                        <strong>Evidence tip:</strong> {step.evidenceHint}
                      </p>
                    </article>
                  ))}
                </div>

                <h3>Required vs. Optional Evidence Checklist</h3>
                <ul className="srtr-checklist">
                  {EVIDENCE_CHECKLIST.map((item) => (
                    <li key={item.id}>
                      <label htmlFor={`ev-${item.id}`}>
                        <input
                          id={`ev-${item.id}`}
                          type="checkbox"
                          checked={Boolean(checkedIds[item.id])}
                          onChange={() => handleToggleEvidence(item.id)}
                        />
                        <span>
                          <strong>{item.label}</strong>{' '}
                          <span
                            className={`srtr-pill ${
                              item.required ? 'srtr-pill--error' : 'srtr-pill--muted'
                            }`}
                          >
                            {item.required ? 'Required' : 'Optional'}
                          </span>
                          <br />
                          <small>
                            {item.stage} — {item.plainTip}
                          </small>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {activeTab === 'notices' && (
              <section
                id="srtr-panel-notices"
                role="tabpanel"
                aria-labelledby="srtr-tab-notices"
                className="srtr-panel"
              >
                <h2>Official Notices, Source Provenance &amp; Amendments</h2>
                <p>
                  National, state, district, municipal, and agency-specific records are kept strictly
                  separate. Superseded, conflicting, stale (&gt;90 days), incomplete, and unavailable
                  sources are flagged for review.
                </p>

                {filteredRecords.length === 0 ? (
                  <div className="srtr-card" role="status">
                    <p>{getUiText(locale, 'emptyNoticeState')}</p>
                    <button
                      type="button"
                      className="srtr-btn"
                      onClick={() => setJurisdictionFilter('all')}
                    >
                      Show all jurisdictions
                    </button>
                  </div>
                ) : (
                  <div className="srtr-grid">
                    {filteredRecords.map((item) => {
                      const prov = evaluateRecordProvenance(item, { referenceDate });
                      const urlMeta = validateOfficialUrl(item.sourceUrl);
                      const jMeta = getJurisdictionMeta(item.jurisdiction);
                      const isSelected = selectedRecord?.id === item.id;
                      return (
                        <article
                          key={item.id}
                          className="srtr-card"
                          style={
                            isSelected
                              ? { borderColor: 'var(--accent-main, #0369a1)', borderWidth: '2px' }
                              : undefined
                          }
                        >
                          <div className="srtr-pill-row">
                            <span className="srtr-pill">{jMeta.shortLabel}</span>
                            {renderStatusPill(prov.effectiveStatus)}
                            <span
                              className={`srtr-pill ${
                                item.recordOrigin === 'official_published'
                                  ? 'srtr-pill--official'
                                  : 'srtr-pill--user'
                              }`}
                            >
                              {RECORD_ORIGIN_META[item.recordOrigin]?.shortLabel}
                            </span>
                          </div>
                          <h3>{item.title}</h3>
                          <p>
                            <strong>Authority:</strong> {item.issuingAuthority}
                            <br />
                            <strong>Reference:</strong>{' '}
                            {exposeFullRefs ? item.noticeRef : maskNoticeReference(item.noticeRef)}
                            <br />
                            <strong>Published:</strong> {item.publicationDate || 'Not published'} |{' '}
                            <strong>Effective:</strong> {item.effectiveDate || 'Not published'}
                            <br />
                            <strong>Last Verified:</strong> {item.lastVerifiedAt || 'Never verified'}{' '}
                            {prov.ageDays !== null ? `(${prov.ageDays}d ago)` : ''}
                            <br />
                            <strong>Version:</strong> v{item.version}
                          </p>
                          {prov.flags.length > 0 && (
                            <p>
                              <strong>Review flags:</strong> {prov.flags.join(', ')}
                            </p>
                          )}
                          {item.conflictDetails && (
                            <p className="srtr-callout srtr-callout--error">{item.conflictDetails}</p>
                          )}
                          <p>
                            {urlMeta.valid ? (
                              <a
                                href={urlMeta.normalizedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Official Source ({urlMeta.normalizedUrl})
                              </a>
                            ) : (
                              <span>Source link unavailable or unverified — do not assume live status.</span>
                            )}
                          </p>
                          <button
                            type="button"
                            className={`srtr-btn ${isSelected ? 'srtr-btn--primary' : ''}`}
                            onClick={() => {
                              setSelectedRecordId(item.id);
                              announce(`Selected notice ${item.title}.`);
                            }}
                          >
                            {isSelected ? 'Selected for Ledger & Export' : 'Inspect Notice'}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}

                {selectedRecord && (
                  <article className="srtr-card">
                    <h3>Cross-Jurisdiction Boundary Check &amp; Version History</h3>
                    <div className="srtr-field">
                      <label htmlFor="srtr-compare-select">
                        Compare selected notice ({getJurisdictionMeta(selectedRecord.jurisdiction).shortLabel}) against:
                      </label>
                      <select
                        id="srtr-compare-select"
                        value={compareRecordId}
                        onChange={(e) => setCompareRecordId(e.target.value)}
                      >
                        <option value="">— Choose another record to check boundary —</option>
                        {records
                          .filter((r) => r.id !== selectedRecord.id)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              [{getJurisdictionMeta(r.jurisdiction).shortLabel}] {r.title}
                            </option>
                          ))}
                      </select>
                    </div>
                    {!boundaryCheck.sameJurisdiction && (
                      <div className="srtr-callout srtr-callout--warn" role="alert">
                        {boundaryCheck.warning}
                      </div>
                    )}

                    <h4>Preserved Amendment History (v{selectedRecord.version})</h4>
                    {selectedRecord.amendmentHistory.length === 0 ? (
                      <p>No prior amendment entries recorded.</p>
                    ) : (
                      <ul className="srtr-list">
                        {selectedRecord.amendmentHistory.map((ver, idx) => (
                          <li key={`${ver.version}-${idx}`}>
                            <strong>v{ver.version}</strong> ({ver.date}) [{ver.status}]: {ver.summary}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                )}

                <article className="srtr-card" style={{ marginTop: '1rem' }}>
                  <h3>Log a Notice Record (with Validation, PII Scan &amp; Duplicate Detection)</h3>
                  <form onSubmit={handleAddNotice} noValidate>
                    <div className="srtr-form-grid">
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-title">Notice title *</label>
                        <input
                          id="srtr-new-title"
                          value={newNoticeTitle}
                          onChange={(e) => setNewNoticeTitle(e.target.value)}
                          placeholder="e.g., Ward transit-rent schedule circular"
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-authority">Issuing authority *</label>
                        <input
                          id="srtr-new-authority"
                          value={newAuthority}
                          onChange={(e) => setNewAuthority(e.target.value)}
                          placeholder="e.g., Slum Rehabilitation Authority"
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-ref">Notice reference (masked on export)</label>
                        <input
                          id="srtr-new-ref"
                          value={newNoticeRef}
                          onChange={(e) => setNewNoticeRef(e.target.value)}
                          placeholder="e.g., DEMO-SRA/2026/205"
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-project">Project code</label>
                        <input
                          id="srtr-new-project"
                          value={newProjectCode}
                          onChange={(e) => setNewProjectCode(e.target.value)}
                          placeholder="e.g., DEMO-WARD-E14"
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-unit">Unit reference (optional, masked)</label>
                        <input
                          id="srtr-new-unit"
                          value={newUnitRef}
                          onChange={(e) => setNewUnitRef(e.target.value)}
                          placeholder="e.g., TENEMENT-B12-04"
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-jurisdiction">Jurisdiction layer *</label>
                        <select
                          id="srtr-new-jurisdiction"
                          value={newJurisdiction}
                          onChange={(e) => setNewJurisdiction(e.target.value)}
                        >
                          {JURISDICTION_LEVELS.map((level) => (
                            <option key={level.id} value={level.id}>
                              {level.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-origin">Record origin</label>
                        <select
                          id="srtr-new-origin"
                          value={newOrigin}
                          onChange={(e) => setNewOrigin(e.target.value)}
                        >
                          <option value="user_entered">User-entered note (not official)</option>
                          <option value="official_published">Published notice (starts unverified)</option>
                        </select>
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-url">Official HTTPS URL (.gov.in / .nic.in)</label>
                        <input
                          id="srtr-new-url"
                          type="url"
                          value={newSourceUrl}
                          onChange={(e) => setNewSourceUrl(e.target.value)}
                          placeholder="https://sra.gov.in/"
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-pub">Publication date (YYYY-MM-DD)</label>
                        <input
                          id="srtr-new-pub"
                          type="date"
                          value={newPubDate}
                          onChange={(e) => setNewPubDate(e.target.value)}
                        />
                      </div>
                      <div className="srtr-field">
                        <label htmlFor="srtr-new-eff">Effective date (YYYY-MM-DD)</label>
                        <input
                          id="srtr-new-eff"
                          type="date"
                          value={newEffDate}
                          onChange={(e) => setNewEffDate(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="srtr-field">
                      <label htmlFor="srtr-new-summary">Plain-language summary (no personal IDs)</label>
                      <textarea
                        id="srtr-new-summary"
                        rows={2}
                        value={newSummary}
                        onChange={(e) => setNewSummary(e.target.value)}
                        placeholder="Summarize what the notice states without entering phone numbers, Aadhaar, PAN, or bank details."
                      />
                    </div>
                    {noticeFormErrors.length > 0 && (
                      <div className="srtr-callout srtr-callout--error" role="alert">
                        <ul>
                          {noticeFormErrors.map((err) => (
                            <li key={err}>{err}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {noticeFormWarnings.length > 0 && (
                      <div className="srtr-callout srtr-callout--warn" role="alert">
                        <ul>
                          {noticeFormWarnings.map((warn) => (
                            <li key={warn}>{warn}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {duplicateAlert?.isDuplicate && (
                      <p>
                        <strong>Duplicate check:</strong> {duplicateAlert.confidence} match with{' '}
                        <code>{duplicateAlert.matchedRecordId}</code>.
                      </p>
                    )}
                    <div className="srtr-btn-row">
                      <button type="submit" className="srtr-btn srtr-btn--primary">
                        Validate &amp; Add Notice Locally
                      </button>
                    </div>
                  </form>
                </article>
              </section>
            )}

            {activeTab === 'rent' && (
              <section
                id="srtr-panel-rent"
                role="tabpanel"
                aria-labelledby="srtr-tab-rent"
                className="srtr-panel"
              >
                <h2>Transit-Rent Payment Ledger &amp; Rehabilitation Milestones</h2>
                {selectedRecord ? (
                  <>
                    <p>
                      Selected notice: <strong>{selectedRecord.title}</strong> ({formattedNoticeRef} |
                      Unit: {formattedUnitRef})
                    </p>
                    <div className="srtr-grid">
                      <div className="srtr-card">
                        <h3>Officially Confirmed (Published/Sample)</h3>
                        <p>{rentSummary.officialConfirmedCount} period(s)</p>
                      </div>
                      <div className="srtr-card">
                        <h3>User-Entered (Not Official Status)</h3>
                        <p>{rentSummary.userEnteredCount} period(s)</p>
                      </div>
                      <div className="srtr-card">
                        <h3>User-Reported Delayed / Partial</h3>
                        <p>{rentSummary.delayedUserReports} period(s)</p>
                      </div>
                    </div>

                    <div className="srtr-table-wrap">
                      <table className="srtr-table">
                        <caption>
                          Transit-rent ledger comparing published confirmations against user-entered notes
                        </caption>
                        <thead>
                          <tr>
                            <th>Period</th>
                            <th>Origin</th>
                            <th>Status</th>
                            <th>Receipt Ref</th>
                            <th>Note</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.transitRentEntries.length === 0 ? (
                            <tr>
                              <td colSpan={5}>
                                No payment entries logged yet for this notice. Add a user-entered note below.
                              </td>
                            </tr>
                          ) : (
                            selectedRecord.transitRentEntries.map((entry) => (
                              <tr key={entry.id}>
                                <td>{entry.period}</td>
                                <td>
                                  <span
                                    className={`srtr-pill ${
                                      entry.origin === 'official_published'
                                        ? 'srtr-pill--official'
                                        : 'srtr-pill--user'
                                    }`}
                                  >
                                    {entry.origin === 'official_published'
                                      ? 'Official source'
                                      : 'User-entered (not official)'}
                                  </span>
                                </td>
                                <td>{entry.status.replace(/_/g, ' ')}</td>
                                <td>{entry.receiptRef || 'None'}</td>
                                <td>{entry.note || '—'}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <article className="srtr-card">
                      <h3>Log a User-Entered Transit-Rent Entry</h3>
                      <p>
                        Entries saved here are always labelled <strong>User-entered (not official status)</strong>.
                        Do not enter bank account numbers, IFSC codes, or UPI IDs.
                      </p>
                      <form onSubmit={handleAddRentEntry} noValidate>
                        <div className="srtr-form-grid">
                          <div className="srtr-field">
                            <label htmlFor="srtr-rent-period">Payment month (YYYY-MM)</label>
                            <input
                              id="srtr-rent-period"
                              value={rentPeriod}
                              onChange={(e) => setRentPeriod(e.target.value)}
                              placeholder="2027-01"
                            />
                          </div>
                          <div className="srtr-field">
                            <label htmlFor="srtr-rent-status">Reported status</label>
                            <select
                              id="srtr-rent-status"
                              value={rentStatus}
                              onChange={(e) => setRentStatus(e.target.value)}
                            >
                              <option value="pending_verification">Pending verification</option>
                              <option value="user_reported_delayed">User reported delayed</option>
                              <option value="user_reported_partial">User reported partial</option>
                              <option value="user_reported_received">User reported received</option>
                            </select>
                          </div>
                          <div className="srtr-field">
                            <label htmlFor="srtr-rent-receipt">Masked receipt ref (optional)</label>
                            <input
                              id="srtr-rent-receipt"
                              value={rentReceiptRef}
                              onChange={(e) => setRentReceiptRef(e.target.value)}
                              placeholder="e.g., RCPT-2701-XX"
                            />
                          </div>
                        </div>
                        <div className="srtr-field">
                          <label htmlFor="srtr-rent-note">Personal note</label>
                          <input
                            id="srtr-rent-note"
                            value={rentNote}
                            onChange={(e) => setRentNote(e.target.value)}
                            placeholder="e.g., Asked project desk for written schedule update"
                          />
                        </div>
                        {rentFeedback && (
                          <p role="status" className="srtr-callout srtr-callout--warn">
                            {rentFeedback}
                          </p>
                        )}
                        <div className="srtr-btn-row">
                          <button type="submit" className="srtr-btn srtr-btn--primary">
                            Save User-Entered Log
                          </button>
                        </div>
                      </form>
                    </article>

                    <h3 style={{ marginTop: '1.25rem' }}>Rehabilitation Milestones</h3>
                    <div className="srtr-table-wrap">
                      <table className="srtr-table">
                        <thead>
                          <tr>
                            <th>Stage</th>
                            <th>Status</th>
                            <th>Recorded Date</th>
                            <th>Origin</th>
                            <th>Note</th>
                          </tr>
                        </thead>
                        <tbody>
                          {MILESTONE_STAGES.map((stage) => {
                            const match = selectedRecord.milestones.find((m) => m.stageId === stage.id);
                            const origin = match?.origin || 'general_guidance';
                            return (
                              <tr key={stage.id}>
                                <td>
                                  {stage.order}. {stage.label}
                                </td>
                                <td>{match ? match.status.replace(/_/g, ' ') : 'Not published'}</td>
                                <td>{match?.date || '—'}</td>
                                <td>{RECORD_ORIGIN_META[origin]?.shortLabel}</td>
                                <td>{match?.note || 'Verify with the issuing project authority.'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p>Select a notice first in the Notices tab.</p>
                )}
              </section>
            )}

            {activeTab === 'grievance' && (
              <section
                id="srtr-panel-grievance"
                role="tabpanel"
                aria-labelledby="srtr-tab-grievance"
                className="srtr-panel"
              >
                <h2>Grievance Ownership Matrix &amp; Plain-Language Glossary</h2>
                <div className="srtr-table-wrap">
                  <table className="srtr-table">
                    <thead>
                      <tr>
                        <th>Issue Stage</th>
                        <th>Jurisdiction</th>
                        <th>Primary Owner</th>
                        <th>Escalation Owner</th>
                        <th>Expected Evidence</th>
                        <th>Official Portal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {GRIEVANCE_OWNERSHIP_MATRIX.map((row) => (
                        <tr key={row.stage}>
                          <td>{row.stage}</td>
                          <td>{getJurisdictionMeta(row.jurisdiction).shortLabel}</td>
                          <td>{row.primaryOwner}</td>
                          <td>{row.escalationOwner}</td>
                          <td>
                            {row.expectedEvidence}
                            <br />
                            <small>{row.statusNote}</small>
                          </td>
                          <td>
                            <a href={row.officialPortal} target="_blank" rel="noopener noreferrer">
                              {row.officialPortal}
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h3>Official Terminology Explained in Plain Language</h3>
                <div className="srtr-grid">
                  {OFFICIAL_GLOSSARY.map((item) => (
                    <article key={item.term} className="srtr-card">
                      <h3>{item.term}</h3>
                      <p>{item.plainMeaning}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'audit' && (
              <section
                id="srtr-panel-audit"
                role="tabpanel"
                aria-labelledby="srtr-tab-audit"
                className="srtr-panel"
              >
                <h2>Reviewer Notes, Source Amendments &amp; Auditable Change History</h2>
                <p>
                  Current preview role: <strong>{role}</strong>. Residents can view history and log
                  personal notes; only the <code>reviewer</code> role can append reviewer notes or
                  record source amendments. (Local client-side simulation — not real authority auth.)
                </p>

                {selectedRecord ? (
                  <>
                    <div className="srtr-grid">
                      <article className="srtr-card">
                        <h3>Add Reviewer Note (Role-Gated)</h3>
                        <form onSubmit={handleAddReviewerNote}>
                          <div className="srtr-field">
                            <label htmlFor="srtr-rev-note">Reviewer note</label>
                            <textarea
                              id="srtr-rev-note"
                              rows={3}
                              value={reviewerNoteText}
                              onChange={(e) => setReviewerNoteText(e.target.value)}
                              placeholder="Document freshness verification or conflict reasoning (no PII)."
                            />
                          </div>
                          <div className="srtr-btn-row">
                            <button type="submit" className="srtr-btn srtr-btn--primary">
                              Append Reviewer Note
                            </button>
                          </div>
                        </form>
                      </article>

                      <article className="srtr-card">
                        <h3>Record Source Amendment (Preserves Prior Versions)</h3>
                        <form onSubmit={handleRecordAmendment}>
                          <div className="srtr-form-grid">
                            <div className="srtr-field">
                              <label htmlFor="srtr-amend-ver">New version</label>
                              <input
                                id="srtr-amend-ver"
                                value={amendVersion}
                                onChange={(e) => setAmendVersion(e.target.value)}
                                placeholder="e.g., 2.1"
                              />
                            </div>
                            <div className="srtr-field">
                              <label htmlFor="srtr-amend-date">Amendment date</label>
                              <input
                                id="srtr-amend-date"
                                type="date"
                                value={amendDate}
                                onChange={(e) => setAmendDate(e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="srtr-field">
                            <label htmlFor="srtr-amend-url">HTTPS official URL</label>
                            <input
                              id="srtr-amend-url"
                              type="url"
                              value={amendUrl}
                              onChange={(e) => setAmendUrl(e.target.value)}
                              placeholder="https://sra.gov.in/"
                            />
                          </div>
                          <div className="srtr-field">
                            <label htmlFor="srtr-amend-summary">Change summary</label>
                            <input
                              id="srtr-amend-summary"
                              value={amendSummary}
                              onChange={(e) => setAmendSummary(e.target.value)}
                              placeholder="Describe what changed from the prior circular."
                            />
                          </div>
                          <div className="srtr-btn-row">
                            <button type="submit" className="srtr-btn srtr-btn--primary">
                              Record Amendment
                            </button>
                          </div>
                        </form>
                      </article>
                    </div>

                    {reviewerFeedback && (
                      <div className="srtr-callout srtr-callout--warn" role="status">
                        {reviewerFeedback}
                      </div>
                    )}

                    <h3>Recorded Reviewer Notes</h3>
                    {selectedRecord.reviewerNotes.length === 0 ? (
                      <p>No reviewer notes recorded for this notice yet.</p>
                    ) : (
                      <ul className="srtr-list">
                        {selectedRecord.reviewerNotes.map((note) => (
                          <li key={note.id}>
                            <strong>[{note.timestamp}]</strong> {note.note}
                          </li>
                        ))}
                      </ul>
                    )}

                    <h3>Auditable Change History (Append-Only, Redacted)</h3>
                    {selectedRecord.changeHistory.length === 0 ? (
                      <p>No change history entries recorded yet.</p>
                    ) : (
                      <div className="srtr-table-wrap">
                        <table className="srtr-table">
                          <thead>
                            <tr>
                              <th>Timestamp</th>
                              <th>Actor Role</th>
                              <th>Action</th>
                              <th>Summary</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedRecord.changeHistory.map((chg) => (
                              <tr key={chg.id}>
                                <td>{chg.timestamp}</td>
                                <td>{chg.actorRole}</td>
                                <td>{chg.action}</td>
                                <td>{chg.summary}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                ) : (
                  <p>Select a notice first to inspect its audit history.</p>
                )}
              </section>
            )}

            {activeTab === 'export' && (
              <section
                id="srtr-panel-export"
                role="tabpanel"
                aria-labelledby="srtr-tab-export"
                className="srtr-panel"
              >
                <h2>Printable Summary &amp; Redacted Evidence Export</h2>
                <p>
                  This neutral summary separates official source metadata from user-entered notes
                  and automatically redacts sensitive patterns. Review it before printing or sharing.
                </p>
                {selectedProvenance?.needsReview && (
                  <div className="srtr-callout srtr-callout--warn">
                    <strong>Review warning:</strong> This notice currently carries provenance flags (
                    {selectedProvenance.flags.join(', ')}). Confirm current rules on the official
                    portal before acting on it.
                  </div>
                )}
                <div className="srtr-btn-row srtr-no-print">
                  <button type="button" className="srtr-btn srtr-btn--primary" onClick={handlePrint}>
                    {getUiText(locale, 'printButton')}
                  </button>
                  <button type="button" className="srtr-btn" onClick={handleDownloadText}>
                    Download Redacted .txt
                  </button>
                  <button type="button" className="srtr-btn" onClick={handleDownloadJson}>
                    Download Redacted .json
                  </button>
                </div>
                <pre className="srtr-pre" aria-label="Redacted printable summary preview">
                  {summaryText}
                </pre>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
