import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  GLOSSARY_TERMS,
  INITIAL_AUDIT_LOG,
  PROCESS_COMPARISON_ROWS,
  SEEDED_AUTHORITY_RECORDS,
} from './catalog.js';
import {
  amendExistingRecord,
  buildChecklistCsv,
  buildScopedChecklist,
  buildSummaryPayload,
  describeFeePaymentState,
  evaluateUserDeadlineNote,
  filterAuthorityRecords,
  submitNewRecord,
} from './engine.js';
import { getMessages, SUPPORTED_LANGUAGES } from './i18n.js';
import {
  detectSensitiveData,
  evaluateRecordHealth,
  JURISDICTION_TIERS,
  PROCESS_TYPES,
  redactSensitiveText,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from './schemas.js';
import { clearDraft, createEmptyDraft, loadDraft, saveDraft } from './storage.js';
import { loadLanguage, saveLanguage } from '../../utils/languagePreference.js';
import './planner.css';

const TAB_IDS = ['overview', 'records', 'checklist', 'review', 'glossary'];

function downloadBlobFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

function SafeInternalLink({ to, children }) {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <Link to={to}>{children}</Link>;
  }
  return <a href={to}>{children}</a>;
}

function statusPillClass(status) {
  if (status === 'verified') return 'erp-pill erp-pill--verified';
  if (status === 'superseded' || status === 'unavailable' || status === 'expired') {
    return 'erp-pill erp-pill--superseded';
  }
  return 'erp-pill erp-pill--stale';
}

function formatStatusLabel(status) {
  const map = {
    verified: 'Verified starting point',
    unverified: 'Unverified (user-submitted)',
    stale: 'Stale — needs re-verification',
    superseded: 'Superseded version',
    conflicting: 'Conflicting — review required',
    unavailable: 'Directory unavailable',
    incomplete: 'Incomplete metadata',
    expired: 'Past review date',
    expiring_soon: 'Review due soon',
  };
  return map[status] || status;
}

export default function ExamRevaluationPlannerSection({ initialLanguage, initialRole = USER_ROLES.CONTRIBUTOR }) {
  const initialDraftLoad = useMemo(() => loadDraft(), []);
  const [language, setLanguage] = useState(() => initialLanguage || loadLanguage());
  const { t, isFallbackLocale } = useMemo(() => getMessages(language), [language]);

  const [activeTab, setActiveTab] = useState('overview');
  const [draft, setDraft] = useState(initialDraftLoad.draft);
  const [draftRecovered, setDraftRecovered] = useState(initialDraftLoad.recovered);
  const [storageMessage, setStorageMessage] = useState(initialDraftLoad.warning || '');

  // Authority records combine seeded records with non-destructively amended/added local records.
  const [recordOverrides, setRecordOverrides] = useState({});
  const [auditLog, setAuditLog] = useState(() => [
    ...INITIAL_AUDIT_LOG,
    ...(initialDraftLoad.draft.auditEvents || []),
  ]);

  // Filters
  const [tierFilter, setTierFilter] = useState('all');
  const [processFilter, setProcessFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Resilience / network state
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const [syncState, setSyncState] = useState('ready'); // ready | loading | error

  // Review workflow sandbox state
  const [actorRole, setActorRole] = useState(initialRole);
  const [newRecord, setNewRecord] = useState({
    title: '',
    issuingAuthority: '',
    jurisdictionTier: 'state',
    jurisdictionCode: '',
    jurisdictionLabel: '',
    sourceUrl: '',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'unverified',
    processTypes: ['scrutiny'],
    summary: '',
    reviewerNotes: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [formWarnings, setFormWarnings] = useState([]);
  const [formSuccess, setFormSuccess] = useState('');

  const [amendTargetId, setAmendTargetId] = useState(SEEDED_AUTHORITY_RECORDS[0].id);
  const [amendStatus, setAmendStatus] = useState('verified');
  const [amendReason, setAmendReason] = useState('');
  const [amendReviewerNotes, setAmendReviewerNotes] = useState('');
  const [amendUrl, setAmendUrl] = useState('');
  const [amendMessage, setAmendMessage] = useState('');
  const [amendErrors, setAmendErrors] = useState([]);

  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const allRecords = useMemo(() => {
    const seeded = SEEDED_AUTHORITY_RECORDS.map((rec) => recordOverrides[rec.id] || rec);
    const userAdded = (draft.userRecords || []).map((rec) => recordOverrides[rec.id] || rec);
    return [...seeded, ...userAdded];
  }, [recordOverrides, draft.userRecords]);

  const filteredRecords = useMemo(
    () =>
      filterAuthorityRecords(allRecords, {
        jurisdictionTier: tierFilter,
        processType: processFilter,
        status: statusFilter,
        query: searchQuery,
      }),
    [allRecords, tierFilter, processFilter, statusFilter, searchQuery]
  );

  const selectedRecord = useMemo(
    () => allRecords.find((rec) => rec.id === draft.selectedRecordId) || null,
    [allRecords, draft.selectedRecordId]
  );

  const scopedChecklist = useMemo(
    () => buildScopedChecklist(selectedRecord, draft.selectedProcess, draft.checkedEvidenceIds),
    [selectedRecord, draft.selectedProcess, draft.checkedEvidenceIds]
  );

  const deadlineEval = useMemo(
    () => evaluateUserDeadlineNote(draft.userEnteredDeadline),
    [draft.userEnteredDeadline]
  );

  const feeStateInfo = useMemo(
    () => describeFeePaymentState(draft.feePaymentState),
    [draft.feePaymentState]
  );

  const piiFindings = useMemo(() => {
    const combined = [
      draft.examSessionLabel,
      draft.receiptRefNote,
      draft.applicationAckNote,
      draft.userNotes,
      draft.userEnteredFeeAmount,
    ].join(' ');
    return detectSensitiveData(combined);
  }, [
    draft.examSessionLabel,
    draft.receiptRefNote,
    draft.applicationAckNote,
    draft.userNotes,
    draft.userEnteredFeeAmount,
  ]);

  const amendTarget = useMemo(
    () => allRecords.find((rec) => rec.id === amendTargetId) || allRecords[0],
    [allRecords, amendTargetId]
  );

  const updateDraft = (patch, announceText) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      const result = saveDraft(next);
      setStorageMessage(result.message);
      return result.draft;
    });
    if (announceText) setAnnouncement(announceText);
  };

  const handleLanguageChange = (nextCode) => {
    const saved = saveLanguage(nextCode);
    setLanguage(saved);
    setAnnouncement(`Language changed to ${saved}.`);
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_IDS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const handleRetrySync = () => {
    setSyncState('loading');
    setAnnouncement(t.loadingLabel);
    setTimeout(() => {
      if (isOffline) {
        setSyncState('error');
        setAnnouncement(t.errorLabel);
      } else {
        setSyncState('ready');
        setAnnouncement('Local reference snapshot verified.');
      }
    }, 120);
  };

  const clearRecordFilters = () => {
    setTierFilter('all');
    setProcessFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setAnnouncement('Record filters cleared.');
  };

  const toggleEvidenceItem = (id) => {
    const nextIds = draft.checkedEvidenceIds.includes(id)
      ? draft.checkedEvidenceIds.filter((item) => item !== id)
      : [...draft.checkedEvidenceIds, id];
    updateDraft({ checkedEvidenceIds: nextIds }, 'Evidence checklist updated.');
  };

  const handleSelectAuthority = (recordId) => {
    const match = allRecords.find((rec) => rec.id === recordId);
    const nextProcess =
      match && match.processTypes.includes(draft.selectedProcess)
        ? draft.selectedProcess
        : match?.processTypes[0] || 'scrutiny';
    updateDraft(
      { selectedRecordId: recordId, selectedProcess: nextProcess },
      match ? `Selected boundary: ${match.jurisdictionLabel}` : 'Authority boundary cleared.'
    );
  };

  const handleExportJson = () => {
    const payload = buildSummaryPayload({ selectedRecord, checklist: scopedChecklist, draft });
    downloadBlobFile(
      'exam-revaluation-planner-summary.json',
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setAnnouncement('Exported redacted JSON summary.');
  };

  const handleExportCsv = () => {
    const payload = buildSummaryPayload({ selectedRecord, checklist: scopedChecklist, draft });
    downloadBlobFile(
      'exam-revaluation-checklist.csv',
      buildChecklistCsv(payload),
      'text/csv;charset=utf-8'
    );
    setAnnouncement('Exported checklist CSV.');
  };

  const handleResetDraft = () => {
    if (typeof window !== 'undefined' && !window.confirm('Clear your saved revaluation planner draft and local records?')) {
      return;
    }
    clearDraft();
    setDraft(createEmptyDraft());
    setRecordOverrides({});
    setAuditLog([...INITIAL_AUDIT_LOG]);
    setDraftRecovered(false);
    setStorageMessage('Local draft cleared.');
    setAnnouncement('Local draft cleared.');
  };

  const handleToggleNewProcess = (typeId) => {
    setNewRecord((prev) => {
      const exists = prev.processTypes.includes(typeId);
      const next = exists
        ? prev.processTypes.filter((item) => item !== typeId)
        : [...prev.processTypes, typeId];
      return { ...prev, processTypes: next };
    });
  };

  const handleSubmitNewRecord = (event) => {
    event.preventDefault();
    setFormSuccess('');
    const result = submitNewRecord({
      candidate: {
        ...newRecord,
        jurisdictionLabel: newRecord.jurisdictionLabel || `${newRecord.jurisdictionTier} · ${newRecord.jurisdictionCode}`,
      },
      existingRecords: allRecords,
      actorRole,
    });
    setFormErrors(result.errors || []);
    setFormWarnings(result.warnings || []);

    if (!result.ok) {
      setAnnouncement(result.errors?.[0] || 'Record validation failed.');
      return;
    }

    const nextUserRecords = [...(draft.userRecords || []), result.record];
    const nextAuditEvents = [result.auditEntry, ...(draft.auditEvents || [])];
    setAuditLog((prev) => [result.auditEntry, ...prev]);
    updateDraft({ userRecords: nextUserRecords, auditEvents: nextAuditEvents });
    setFormSuccess(`Saved "${result.record.title}" as ${result.record.verificationStatus}.`);
    setAnnouncement(`Added reference record ${result.record.title}.`);
    setNewRecord({
      title: '',
      issuingAuthority: '',
      jurisdictionTier: 'state',
      jurisdictionCode: '',
      jurisdictionLabel: '',
      sourceUrl: '',
      publicationDate: '',
      effectiveDate: '',
      lastVerifiedAt: '',
      verificationStatus: 'unverified',
      processTypes: ['scrutiny'],
      summary: '',
      reviewerNotes: '',
    });
  };

  const handleAmendSubmit = (event) => {
    event.preventDefault();
    setAmendMessage('');
    const updates = {};
    if (amendUrl.trim()) updates.sourceUrl = amendUrl.trim();
    if (amendStatus !== amendTarget.verificationStatus) updates.verificationStatus = amendStatus;
    if (amendReviewerNotes.trim()) updates.reviewerNotes = amendReviewerNotes.trim();
    if (amendStatus === 'verified') {
      updates.lastVerifiedAt = new Date().toISOString().slice(0, 10);
    }

    const result = amendExistingRecord({
      existingRecord: amendTarget,
      updates,
      actorRole,
      reason: amendReason.trim() || 'Routine metadata review',
    });

    if (!result.ok) {
      setAmendErrors(result.errors || ['Could not amend record.']);
      setAnnouncement(result.errors?.[0] || 'Amendment rejected.');
      return;
    }

    setAmendErrors([]);
    setRecordOverrides((prev) => ({ ...prev, [result.record.id]: result.record }));
    setAuditLog((prev) => [result.auditEntry, ...prev]);
    const nextAuditEvents = [result.auditEntry, ...(draft.auditEvents || [])];
    updateDraft({ auditEvents: nextAuditEvents });
    setAmendMessage(
      `Saved version v${result.record.version} of "${result.record.title}". Previous snapshot preserved in amendment history.`
    );
    setAmendReason('');
    setAmendUrl('');
    setAmendReviewerNotes('');
  };

  const tabLabels = {
    overview: t.tabOverview,
    records: t.tabRecords,
    checklist: t.tabChecklist,
    review: t.tabReview,
    glossary: t.tabGlossary,
  };

  return (
    <section
      id="board-revaluation-planner"
      className="erp-root"
      aria-labelledby="erp-heading"
    >
      <div className="erp-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="erp-header">
        <div className="erp-header-top">
          <span className="erp-badge">{t.badge}</span>
          <label className="erp-inline-control erp-no-print">
            <span>{t.languageLabel}</span>
            <select
              className="erp-select erp-select--compact"
              aria-label={t.languageLabel}
              value={language}
              onChange={(event) => handleLanguageChange(event.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} ({lang.label})
                </option>
              ))}
            </select>
          </label>
        </div>
        <h2 id="erp-heading" className="erp-title">
          {t.heading}
        </h2>
        <p className="erp-subtitle">{t.subtitle}</p>
        {isFallbackLocale && (
          <p className="erp-meta" role="note">{t.fallbackNotice}</p>
        )}
      </header>

      <div className="erp-callout erp-callout--warning" role="note">
        <strong>{t.disclaimerTitle}.</strong> {t.disclaimerBody}
      </div>

      {isOffline && (
        <div className="erp-callout erp-callout--danger" role="status">
          <strong>Offline mode:</strong> {t.offlineNotice}{' '}
          <button type="button" className="erp-btn erp-no-print" onClick={handleRetrySync}>
            {t.retryLabel}
          </button>
        </div>
      )}

      {syncState === 'loading' && (
        <div className="erp-callout erp-callout--info" role="status">
          {t.loadingLabel}
        </div>
      )}

      {syncState === 'error' && !isOffline && (
        <div className="erp-callout erp-callout--danger" role="alert">
          {t.errorLabel}{' '}
          <button type="button" className="erp-btn erp-no-print" onClick={handleRetrySync}>
            {t.retryLabel}
          </button>
        </div>
      )}

      {draftRecovered && (
        <div className="erp-callout erp-callout--ok erp-no-print" role="status">
          Recovered your saved local draft
          {draft.savedAt ? ` (last saved ${draft.savedAt.slice(0, 10)})` : ''}. Notes remain on this device only.
        </div>
      )}

      <div className="erp-legend" aria-label={t.statusLegendTitle}>
        <span className="erp-pill erp-pill--verified">{t.statusOfficial}</span>
        <span className="erp-pill erp-pill--optional">{t.statusGuidance}</span>
        <span className="erp-pill erp-pill--user">{t.statusUser}</span>
      </div>

      <div className="erp-toolbar erp-no-print">
        <button type="button" className="erp-btn" onClick={() => window.print()}>
          {t.printSummary}
        </button>
        <button type="button" className="erp-btn" onClick={handleExportJson}>
          {t.exportJson}
        </button>
        <button type="button" className="erp-btn" onClick={handleExportCsv}>
          {t.exportCsv}
        </button>
        <button type="button" className="erp-btn" onClick={handleRetrySync}>
          {t.retryLabel}
        </button>
        <button type="button" className="erp-btn" onClick={handleResetDraft}>
          {t.resetDraft}
        </button>
        {storageMessage && (
          <span className="erp-meta" aria-live="polite">{storageMessage}</span>
        )}
      </div>

      <nav
        className="erp-tabs erp-no-print"
        role="tablist"
        aria-label="Revaluation planner sections"
      >
        {TAB_IDS.map((tabId, index) => (
          <button
            key={tabId}
            ref={(node) => {
              tabRefs.current[tabId] = node;
            }}
            id={`erp-tab-${tabId}`}
            type="button"
            role="tab"
            className="erp-tab"
            aria-selected={activeTab === tabId}
            aria-controls={`erp-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {tabLabels[tabId]}
          </button>
        ))}
      </nav>

      {/* TAB 1: PROCESS DISTINCTIONS */}
      {activeTab === 'overview' && (
        <section
          id="erp-panel-overview"
          role="tabpanel"
          aria-labelledby="erp-tab-overview"
        >
          <p className="erp-meta" style={{ marginBottom: '0.85rem' }}>
            General civic guidance — exact definitions, prerequisites, fees, and windows are set only by your board or university circular.
          </p>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th scope="col">Request type</th>
                  <th scope="col">What it checks</th>
                  <th scope="col">What it does NOT do</th>
                  <th scope="col">Typical sequence &amp; outcome note</th>
                </tr>
              </thead>
              <tbody>
                {PROCESS_COMPARISON_ROWS.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.term}</th>
                    <td>{row.whatItChecks}</td>
                    <td>{row.whatItDoesNotDo}</td>
                    <td>
                      <div>{row.typicalSequence}</div>
                      <div className="erp-meta">{row.outcomeNote}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="erp-callout erp-callout--info" style={{ marginTop: '1rem' }}>
            <strong>Next step:</strong> Open <em>Authority records</em> to inspect source provenance and freshness flags, then open <em>Checklist &amp; fee receipts</em> to select one single board/university boundary before planning your steps.
          </div>
        </section>
      )}

      {/* TAB 2: AUTHORITY RECORDS */}
      {activeTab === 'records' && (
        <section
          id="erp-panel-records"
          role="tabpanel"
          aria-labelledby="erp-tab-records"
        >
          <div className="erp-grid erp-no-print" style={{ marginBottom: '1rem' }}>
            <label className="erp-field">
              Jurisdiction tier
              <select
                className="erp-select"
                value={tierFilter}
                onChange={(event) => setTierFilter(event.target.value)}
              >
                <option value="all">All tiers</option>
                {JURISDICTION_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.id}>{tier.label}</option>
                ))}
              </select>
            </label>
            <label className="erp-field">
              Process type
              <select
                className="erp-select"
                value={processFilter}
                onChange={(event) => setProcessFilter(event.target.value)}
              >
                <option value="all">All processes</option>
                {PROCESS_TYPES.map((proc) => (
                  <option key={proc.id} value={proc.id}>{proc.shortLabel}</option>
                ))}
              </select>
            </label>
            <label className="erp-field">
              Verification / review status
              <select
                className="erp-select"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="needs_review">Needs review (stale / conflicting / incomplete)</option>
                {VERIFICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>{formatStatusLabel(status)}</option>
                ))}
              </select>
            </label>
            <label className="erp-field">
              Search board or code
              <input
                className="erp-input"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="CBSE, MSBSHSE, DU, PPS…"
              />
            </label>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="erp-callout erp-callout--info" role="status">
              <p>{t.emptyFilterLabel}</p>
              <button type="button" className="erp-btn" onClick={clearRecordFilters}>
                {t.clearFilters}
              </button>
            </div>
          ) : (
            <div className="erp-grid">
              {filteredRecords.map(({ record, health }) => (
                <article key={record.id} className="erp-card">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span className={statusPillClass(health.effectiveStatus)}>
                      {formatStatusLabel(health.effectiveStatus)}
                    </span>
                    <span className="erp-pill">
                      {record.origin === 'official_source'
                        ? 'Official source'
                        : record.origin === 'general_guidance'
                        ? 'General guidance'
                        : 'User-entered'}
                    </span>
                    <span className="erp-pill">v{record.version || 1}</span>
                  </div>
                  <h3>{record.title}</h3>
                  <p className="erp-meta">
                    <strong>Authority:</strong> {record.issuingAuthority}<br />
                    <strong>Boundary:</strong> {record.jurisdictionCode} ({record.jurisdictionTier})<br />
                    <strong>Published:</strong> {record.publicationDate || 'Not recorded'} ·{' '}
                    <strong>Last verified:</strong> {record.lastVerifiedAt || 'Not recorded'}
                    {health.daysSinceVerified !== null ? ` (${health.daysSinceVerified}d ago)` : ''}
                  </p>
                  <p>{record.summary}</p>
                  <p className="erp-meta">
                    <strong>Fee policy:</strong> {record.feePolicyNote || 'Not preloaded — check official notice.'}<br />
                    <strong>Deadline policy:</strong> {record.deadlinePolicyNote || 'Not preloaded — check official notice.'}
                  </p>
                  {health.flags.length > 0 && (
                    <p className="erp-meta" role="note">
                      <strong>Review flags:</strong> {health.flags.join(', ')}
                    </p>
                  )}
                  <p className="erp-meta">
                    <strong>Source:</strong>{' '}
                    <a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {record.sourceUrl}
                    </a>
                  </p>
                  <div style={{ marginTop: 'auto', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="erp-btn erp-btn--primary erp-no-print"
                      onClick={() => {
                        handleSelectAuthority(record.id);
                        setActiveTab('checklist');
                      }}
                    >
                      Plan with this boundary
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CHECKLIST & FEE RECEIPTS */}
      {activeTab === 'checklist' && (
        <section
          id="erp-panel-checklist"
          role="tabpanel"
          aria-labelledby="erp-tab-checklist"
        >
          <div className="erp-callout erp-callout--info">
            <label className="erp-field">
              {t.jurisdictionPrompt}
              <select
                className="erp-select"
                value={draft.selectedRecordId}
                onChange={(event) => handleSelectAuthority(event.target.value)}
              >
                <option value="">-- Choose one authority boundary --</option>
                {allRecords.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.jurisdictionLabel} [{rec.jurisdictionCode}]
                  </option>
                ))}
              </select>
              <span className="erp-field-hint">{t.jurisdictionHelp}</span>
            </label>
          </div>

          {!scopedChecklist.ready ? (
            <div className="erp-callout erp-callout--warning" role="status">
              {scopedChecklist.reason} Rules from different authorities are intentionally kept separate.
            </div>
          ) : (
            <>
              <div className="erp-grid--2" style={{ marginBottom: '1rem' }}>
                <div className="erp-card">
                  <h3>Selected boundary</h3>
                  <p>
                    <strong>{selectedRecord.issuingAuthority}</strong><br />
                    <span className="erp-meta">
                      Code: {selectedRecord.jurisdictionCode} · Source status:{' '}
                      {formatStatusLabel(evaluateRecordHealth(selectedRecord).effectiveStatus)}
                    </span>
                  </p>
                  <p className="erp-meta">
                    <a href={selectedRecord.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Open official portal starting point
                    </a>
                  </p>
                  <label className="erp-field">
                    Review process type
                    <select
                      className="erp-select"
                      value={scopedChecklist.processType}
                      onChange={(event) => updateDraft({ selectedProcess: event.target.value })}
                    >
                      {selectedRecord.processTypes.map((typeId) => {
                        const meta = PROCESS_TYPES.find((p) => p.id === typeId);
                        return (
                          <option key={typeId} value={typeId}>
                            {meta ? meta.label : typeId}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>

                <div className="erp-card">
                  <h3>Preparation progress (user notes)</h3>
                  <p aria-live="polite">
                    <strong>{scopedChecklist.totalDone} of {scopedChecklist.totalItems}</strong> items checked ({scopedChecklist.progressPercent}%) · Required: {scopedChecklist.requiredDone}/{scopedChecklist.requiredTotal}
                  </p>
                  <div
                    className="erp-progress-track"
                    role="progressbar"
                    aria-label="Evidence checklist progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={scopedChecklist.progressPercent}
                  >
                    <div
                      className="erp-progress-fill"
                      style={{ width: `${scopedChecklist.progressPercent}%` }}
                    />
                  </div>
                  <p className="erp-meta">{scopedChecklist.disclaimer}</p>
                </div>
              </div>

              <h3>Evidence &amp; receipt checklist</h3>
              <ul className="erp-checklist" style={{ marginTop: '0.65rem', marginBottom: '1.25rem' }}>
                {scopedChecklist.items.map((item) => (
                  <li key={item.id} className="erp-checklist-item">
                    <input
                      id={`chk-${item.id}`}
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => toggleEvidenceItem(item.id)}
                    />
                    <label htmlFor={`chk-${item.id}`} style={{ cursor: 'pointer', flex: 1 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                        <strong>{item.label}</strong>
                        <span className={`erp-pill erp-pill--${item.tier}`}>
                          {item.tier}
                        </span>
                        <span className="erp-pill">{item.stage}</span>
                      </div>
                      <p className="erp-meta" style={{ marginTop: '0.25rem' }}>{item.detail}</p>
                    </label>
                  </li>
                ))}
              </ul>

              <div className="erp-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <h3>Deadline &amp; fee-receipt tracker</h3>
                  <span className="erp-pill erp-pill--user">User-entered — NOT official status</span>
                </div>
                <p className="erp-meta">{t.privacyNotice}</p>

                {piiFindings.length > 0 && (
                  <div className="erp-callout erp-callout--danger" role="alert">
                    <strong>Sensitive data detected:</strong> {piiFindings.map((f) => f.label).join(', ')}. Values are automatically redacted when saved or exported. Please remove them now.
                  </div>
                )}

                <div className="erp-grid--2">
                  <label className="erp-field">
                    Exam session label (non-sensitive)
                    <input
                      className="erp-input"
                      value={draft.examSessionLabel}
                      onChange={(event) => updateDraft({ examSessionLabel: event.target.value })}
                      placeholder="Example: May 2026 Class XII"
                    />
                  </label>
                  <label className="erp-field">
                    Closing date copied from official notice
                    <input
                      className="erp-input"
                      type="date"
                      value={draft.userEnteredDeadline}
                      onChange={(event) => updateDraft({ userEnteredDeadline: event.target.value })}
                    />
                    <span className="erp-field-hint">{deadlineEval.label}</span>
                  </label>
                  <label className="erp-field">
                    Fee amount copied from notice (optional note)
                    <input
                      className="erp-input"
                      value={draft.userEnteredFeeAmount}
                      onChange={(event) => updateDraft({ userEnteredFeeAmount: event.target.value })}
                      placeholder="Copy from official circular only"
                    />
                  </label>
                  <label className="erp-field">
                    Fee payment status (user note)
                    <select
                      className="erp-select"
                      value={draft.feePaymentState}
                      onChange={(event) => updateDraft({ feePaymentState: event.target.value })}
                    >
                      <option value="not_paid">Not paid yet</option>
                      <option value="paid_confirmed">Receipt saved (user note)</option>
                      <option value="debited_pending_reconciliation">Debited, no receipt — reconcile first</option>
                      <option value="exempt_or_na">Exempt / not applicable</option>
                    </select>
                    <span className="erp-field-hint">{feeStateInfo.nextStep}</span>
                  </label>
                  <label className="erp-field">
                    Redacted fee receipt note (no bank/UPI details)
                    <input
                      className="erp-input"
                      value={draft.receiptRefNote}
                      onChange={(event) => updateDraft({ receiptRefNote: event.target.value })}
                      placeholder="Example: Paid on official portal, receipt PDF saved"
                    />
                  </label>
                  <label className="erp-field">
                    Application acknowledgement note
                    <input
                      className="erp-input"
                      value={draft.applicationAckNote}
                      onChange={(event) => updateDraft({ applicationAckNote: event.target.value })}
                      placeholder="Example: Submitted slip archived locally"
                    />
                  </label>
                </div>

                <label className="erp-field">
                  Personal preparation notes (redacted on save)
                  <textarea
                    className="erp-textarea"
                    value={draft.userNotes}
                    maxLength={1500}
                    onChange={(event) => updateDraft({ userNotes: event.target.value })}
                    placeholder="Record questions to check in the notice. Do not enter OTPs, passwords, Aadhaar/PAN, roll numbers, or bank info."
                  />
                </label>

                {draft.userNotes && (
                  <p className="erp-meta">
                    Stored preview: {redactSensitiveText(draft.userNotes)}
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 4: AMENDMENTS, REVIEW CONTROLS & AUDIT LOG */}
      {activeTab === 'review' && (
        <section
          id="erp-panel-review"
          role="tabpanel"
          aria-labelledby="erp-tab-review"
        >
          <div className="erp-callout erp-callout--info erp-no-print">
            <label className="erp-inline-control">
              <strong>Local review-role sandbox:</strong>
              <select
                className="erp-select erp-select--compact"
                aria-label="Review workflow role"
                value={actorRole}
                onChange={(event) => setActorRole(event.target.value)}
              >
                <option value={USER_ROLES.VIEWER}>Viewer (read-only)</option>
                <option value={USER_ROLES.CONTRIBUTOR}>Contributor (add unverified)</option>
                <option value={USER_ROLES.REVIEWER}>Reviewer (status &amp; notes)</option>
              </select>
            </label>
            <p className="erp-meta" style={{ marginTop: '0.4rem' }}>
              Demonstrates least-privilege review checks locally in this browser. Does not grant live publishing access.
            </p>
          </div>

          <div className="erp-grid--2">
            <form className="erp-card" onSubmit={handleSubmitNewRecord} noValidate>
              <h3>Propose new authority reference record</h3>
              <p className="erp-meta">
                Validates required provenance fields, blocks duplicates and sensitive data, and forces contributor submissions to <em>unverified</em>.
              </p>

              {formErrors.length > 0 && (
                <div className="erp-callout erp-callout--danger" role="alert">
                  <ul>{formErrors.map((err) => <li key={err}>{err}</li>)}</ul>
                </div>
              )}
              {formWarnings.length > 0 && (
                <div className="erp-callout erp-callout--warning" role="status">
                  <ul>{formWarnings.map((warn) => <li key={warn}>{warn}</li>)}</ul>
                </div>
              )}
              {formSuccess && (
                <div className="erp-callout erp-callout--ok" role="status">{formSuccess}</div>
              )}

              <label className="erp-field">
                Notice / portal title
                <input
                  className="erp-input"
                  value={newRecord.title}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Example: State Board 2026 Recheck Circular"
                />
              </label>
              <label className="erp-field">
                Issuing authority
                <input
                  className="erp-input"
                  value={newRecord.issuingAuthority}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, issuingAuthority: e.target.value }))}
                  placeholder="Exact board or university name"
                />
              </label>
              <label className="erp-field">
                Jurisdiction tier
                <select
                  className="erp-select"
                  value={newRecord.jurisdictionTier}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, jurisdictionTier: e.target.value }))}
                >
                  {JURISDICTION_TIERS.map((tier) => (
                    <option key={tier.id} value={tier.id}>{tier.label}</option>
                  ))}
                </select>
              </label>
              <label className="erp-field">
                Jurisdiction boundary code
                <input
                  className="erp-input"
                  value={newRecord.jurisdictionCode}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, jurisdictionCode: e.target.value }))}
                  placeholder="Example: IN-KA-DPUE"
                />
              </label>
              <label className="erp-field">
                Official HTTPS URL
                <input
                  className="erp-input"
                  type="url"
                  value={newRecord.sourceUrl}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                  placeholder="https://example.gov.in/notice"
                />
              </label>
              <label className="erp-field">
                Publication date
                <input
                  className="erp-input"
                  type="date"
                  value={newRecord.publicationDate}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, publicationDate: e.target.value }))}
                />
              </label>
              <fieldset className="erp-field" style={{ border: 'none', padding: 0, margin: 0 }}>
                <legend>Process types covered</legend>
                <div className="erp-checkbox-group">
                  {PROCESS_TYPES.map((proc) => (
                    <label key={proc.id} className="erp-checkbox-label">
                      <input
                        type="checkbox"
                        checked={newRecord.processTypes.includes(proc.id)}
                        onChange={() => handleToggleNewProcess(proc.id)}
                      />
                      {proc.shortLabel}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="erp-field">
                Plain-language summary
                <textarea
                  className="erp-textarea"
                  value={newRecord.summary}
                  onChange={(e) => setNewRecord((prev) => ({ ...prev, summary: e.target.value }))}
                  placeholder="Summarize what the official notice covers without predicting outcomes or inventing fees."
                />
              </label>
              <button type="submit" className="erp-btn erp-btn--primary">
                Validate &amp; add record
              </button>
            </form>

            <form className="erp-card" onSubmit={handleAmendSubmit} noValidate>
              <h3>Amend existing record (preserves history)</h3>
              <p className="erp-meta">
                Previous snapshots are archived in <em>amendmentHistory</em> rather than silently overwritten.
              </p>

              {amendErrors.length > 0 && (
                <div className="erp-callout erp-callout--danger" role="alert">
                  <ul>{amendErrors.map((err) => <li key={err}>{err}</li>)}</ul>
                </div>
              )}
              {amendMessage && (
                <div className="erp-callout erp-callout--ok" role="status">{amendMessage}</div>
              )}

              <label className="erp-field">
                Select record to amend
                <select
                  className="erp-select"
                  value={amendTargetId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAmendTargetId(nextId);
                    const rec = allRecords.find((item) => item.id === nextId);
                    if (rec) setAmendStatus(rec.verificationStatus);
                  }}
                >
                  {allRecords.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.title} (v{rec.version || 1} · {rec.verificationStatus})
                    </option>
                  ))}
                </select>
              </label>
              <label className="erp-field">
                New verification status (reviewer role only)
                <select
                  className="erp-select"
                  value={amendStatus}
                  onChange={(e) => setAmendStatus(e.target.value)}
                >
                  {VERIFICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>{formatStatusLabel(status)}</option>
                  ))}
                </select>
              </label>
              <label className="erp-field">
                Updated HTTPS URL (optional)
                <input
                  className="erp-input"
                  type="url"
                  value={amendUrl}
                  onChange={(e) => setAmendUrl(e.target.value)}
                  placeholder={amendTarget?.sourceUrl || 'https://'}
                />
              </label>
              <label className="erp-field">
                Amendment reason
                <input
                  className="erp-input"
                  value={amendReason}
                  onChange={(e) => setAmendReason(e.target.value)}
                  placeholder="Example: Re-verified against 2026 annual notification"
                />
              </label>
              <label className="erp-field">
                Reviewer note (reviewer role only)
                <textarea
                  className="erp-textarea"
                  value={amendReviewerNotes}
                  onChange={(e) => setAmendReviewerNotes(e.target.value)}
                  placeholder="Document source checks or conflicts found."
                />
              </label>
              <button type="submit" className="erp-btn erp-btn--primary">
                Save amendment snapshot
              </button>

              {amendTarget && (amendTarget.amendmentHistory || []).length > 0 && (
                <div style={{ marginTop: '0.75rem' }}>
                  <h4>Version history for {amendTarget.jurisdictionCode}</h4>
                  <ul className="erp-audit-list" style={{ marginTop: '0.4rem' }}>
                    {amendTarget.amendmentHistory.map((snap, idx) => (
                      <li key={`${snap.archivedAt}-${idx}`} className="erp-audit-item">
                        <strong>v{snap.version} ({snap.verificationStatus})</strong> · Archived {snap.archivedAt.slice(0, 10)}<br />
                        {snap.summary}<br />
                        <span className="erp-meta">Reason: {snap.changeReason} ({snap.changedByRole})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </form>
          </div>

          <div style={{ marginTop: '1.25rem' }}>
            <h3>Auditable change history ({auditLog.length})</h3>
            <ul className="erp-audit-list" style={{ marginTop: '0.5rem' }}>
              {auditLog.map((entry) => (
                <li key={entry.id} className="erp-audit-item">
                  <strong>{entry.action}</strong> · {entry.actorRole} · {entry.timestamp.slice(0, 19).replace('T', ' ')} UTC
                  {entry.previousStatus && entry.nextStatus
                    ? ` · ${entry.previousStatus} → ${entry.nextStatus}`
                    : ''}<br />
                  {entry.summary}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* TAB 5: GLOSSARY & SAFEGUARDS */}
      {activeTab === 'glossary' && (
        <section
          id="erp-panel-glossary"
          role="tabpanel"
          aria-labelledby="erp-tab-glossary"
        >
          <div className="erp-grid">
            {GLOSSARY_TERMS.map((item) => (
              <article key={item.term} className="erp-card">
                <h3>{item.term}</h3>
                <p>{item.definition}</p>
              </article>
            ))}
          </div>
          <div className="erp-callout erp-callout--warning" style={{ marginTop: '1rem' }}>
            <strong>Privacy &amp; safety reminders:</strong> {t.privacyNotice} Do not share screenshots containing roll numbers, passwords, OTPs, or payment credentials when asking for civic help.
          </div>
        </section>
      )}

      <footer className="erp-crosslinks erp-no-print">
        <strong>Related guides:</strong>
        <SafeInternalLink to="/student-support/exam-revaluation-inspection">
          Exam Revaluation &amp; Inspection Quick Guide
        </SafeInternalLink>
        <SafeInternalLink to="/guides/student-exam-fee-refund">
          Exam Fee Refund Guide
        </SafeInternalLink>
        <SafeInternalLink to="/exam-accommodation-planner">
          Exam Accommodation Planner
        </SafeInternalLink>
      </footer>
    </section>
  );
}
