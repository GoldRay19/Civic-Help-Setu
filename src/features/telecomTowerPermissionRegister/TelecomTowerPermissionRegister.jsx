import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';
import {
  ACTOR_ROLES,
  AUTHORITATIVE_REFERENCES,
  CITIZEN_JOURNEY_STEPS,
  CONTENT_KINDS,
  I18N_MESSAGES,
  JURISDICTION_LEVELS,
  NON_AUTHORITY_DISCLAIMER,
  OFFICIAL_GLOSSARY,
  REGISTER_REFERENCE_DATE,
  SAMPLE_NOTICES,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { sanitizeForRegisterLog, sanitizeSourceUrl, scanSensitiveText } from './privacy.js';
import {
  applyReviewerAction,
  buildEvidenceChronology,
  buildPrintableSummary,
  computeChecklistProgress,
  createUserNote,
  detectDuplicateNotices,
  detectSiteConflicts,
  evaluateRecordFreshness,
  getRolePermissions,
  isFormDirty,
  isOfficialGovDomain,
  normalizeNoticeRecord,
  publishAmendmentVersion,
  validateNoticeRecord,
} from './registerEngine.js';
import { clearRegisterDraft, loadRegisterDraft, saveRegisterDraft } from './storage.js';
import './register.css';

const EMPTY_DRAFT = {
  noticeRef: '',
  siteRef: '',
  title: '',
  issuingAuthority: '',
  jurisdictionLevel: 'municipal',
  jurisdictionName: '',
  sourceUrl: '',
  sourceVersion: 'v1',
  publicationDate: '',
  effectiveDate: '',
  lastVerifiedAt: '',
  summary: '',
  allowIncomplete: false,
};

const EMPTY_AMENDMENT = {
  previousRecordId: '',
  noticeRef: '',
  title: '',
  issuingAuthority: '',
  jurisdictionLevel: 'municipal',
  jurisdictionName: '',
  sourceUrl: '',
  sourceVersion: 'v2-amended',
  publicationDate: REGISTER_REFERENCE_DATE,
  effectiveDate: REGISTER_REFERENCE_DATE,
  lastVerifiedAt: REGISTER_REFERENCE_DATE,
  summary: '',
};

function jurisdictionPillClass(level) {
  return `ttpr-pill ttpr-pill--${JURISDICTION_LEVELS.some((j) => j.id === level) ? level : 'municipal'}`;
}

function statusPillClass(status) {
  if (status === 'verified') return 'ttpr-pill ttpr-pill--ok';
  if (status === 'conflicting' || status === 'unavailable') return 'ttpr-pill ttpr-pill--danger';
  return 'ttpr-pill ttpr-pill--warn';
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function TelecomTowerPermissionRegister({
  initialRecords = null,
  initialStatus = 'ready',
  initialError = '',
  onRetryLoad = null,
  referenceDate = REGISTER_REFERENCE_DATE,
}) {
  const [savedEnvelope] = useState(() => (initialRecords ? null : loadRegisterDraft()));
  const [viewStatus, setViewStatus] = useState(initialStatus);
  const [loadError, setLoadError] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);

  const [language, setLanguage] = useState(savedEnvelope?.state?.language === 'hi' ? 'hi' : 'en');
  const [compactMode, setCompactMode] = useState(Boolean(savedEnvelope?.state?.compactMode));
  const [actorRole, setActorRole] = useState('resident');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  const [records, setRecords] = useState(() => {
    if (Array.isArray(initialRecords)) {
      return initialRecords.map((r) => normalizeNoticeRecord(r));
    }
    if (Array.isArray(savedEnvelope?.state?.records) && savedEnvelope.state.records.length > 0) {
      return savedEnvelope.state.records.map((r) => normalizeNoticeRecord(r));
    }
    return SAMPLE_NOTICES.map((r) => normalizeNoticeRecord(r));
  });
  const [userNotes, setUserNotes] = useState(() =>
    Array.isArray(savedEnvelope?.state?.userNotes) ? savedEnvelope.state.userNotes : [],
  );
  const [checkedEvidence, setCheckedEvidence] = useState(() =>
    savedEnvelope?.state?.checkedEvidence && typeof savedEnvelope.state.checkedEvidence === 'object'
      ? savedEnvelope.state.checkedEvidence
      : {},
  );
  const [draftSavedAt, setDraftSavedAt] = useState(savedEnvelope?.savedAt || '');

  const [activeTab, setActiveTab] = useState('register');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [chronologyNoticeId, setChronologyNoticeId] = useState('');

  // Form states
  const [noticeDraft, setNoticeDraft] = useState(() =>
    savedEnvelope?.state?.noticeDraft ? { ...EMPTY_DRAFT, ...savedEnvelope.state.noticeDraft } : EMPTY_DRAFT,
  );
  const [draftFeedback, setDraftFeedback] = useState({ errors: [], warnings: [], duplicates: [], message: '' });
  const [noteInput, setNoteInput] = useState({ noticeId: '', text: '', noteDate: referenceDate });
  const [noteFeedback, setNoteFeedback] = useState({ error: '', message: '' });
  const [reviewForm, setReviewForm] = useState({ recordId: '', nextStatus: 'verified', noteText: '' });
  const [reviewFeedback, setReviewFeedback] = useState({ error: '', message: '' });
  const [amendmentForm, setAmendmentForm] = useState(EMPTY_AMENDMENT);
  const [amendmentFeedback, setAmendmentFeedback] = useState({ error: '', message: '' });
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const tabRefs = useRef([]);
  const t = I18N_MESSAGES[language] || I18N_MESSAGES.en;
  const rolePermissions = getRolePermissions(actorRole);

  const tabs = useMemo(
    () => [
      { id: 'register', label: t.tabRegister },
      { id: 'journey', label: t.tabJourney },
      { id: 'manage', label: t.tabManage },
      { id: 'summary', label: t.tabSummary },
    ],
    [t],
  );

  useEffect(() => {
    setViewStatus(initialStatus);
    setLoadError(initialError);
  }, [initialStatus, initialError]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (initialRecords) return;
    const result = saveRegisterDraft({
      language,
      compactMode,
      records,
      userNotes,
      checkedEvidence,
      noticeDraft,
    });
    if (result.ok) setDraftSavedAt(result.savedAt);
  }, [initialRecords, language, compactMode, records, userNotes, checkedEvidence, noticeDraft]);

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (levelFilter !== 'all' && rec.jurisdiction?.level !== levelFilter) return false;
      if (statusFilter !== 'all' && rec.verificationStatus !== statusFilter) return false;
      if (!query) return true;
      return [
        rec.title,
        rec.noticeRef,
        rec.siteRef,
        rec.issuingAuthority,
        rec.jurisdiction?.name,
        rec.summary,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });
  }, [records, searchQuery, levelFilter, statusFilter]);

  const siteConflicts = useMemo(() => detectSiteConflicts(records), [records]);
  const checklistProgress = useMemo(
    () => computeChecklistProgress(CITIZEN_JOURNEY_STEPS, checkedEvidence),
    [checkedEvidence],
  );
  const chronologyEvents = useMemo(
    () => buildEvidenceChronology(records, userNotes, chronologyNoticeId),
    [records, userNotes, chronologyNoticeId],
  );
  const auditFeed = useMemo(() => {
    const entries = [];
    for (const rec of records) {
      for (const item of rec.changeHistory || []) {
        entries.push({ ...item, recordTitle: rec.title, noticeRef: rec.noticeRef || rec.id });
      }
    }
    return entries.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }, [records]);
  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        records,
        userNotes,
        journeySteps: CITIZEN_JOURNEY_STEPS,
        checkedEvidence,
        referenceDate,
      }),
    [records, userNotes, checkedEvidence, referenceDate],
  );

  const isNoticeDraftDirty = useMemo(() => isFormDirty(noticeDraft, EMPTY_DRAFT), [noticeDraft]);

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    if (typeof onRetryLoad === 'function') {
      onRetryLoad();
      return;
    }
    setLoadError('');
    setViewStatus(records.length === 0 ? 'empty' : 'ready');
    setStatusAnnouncement('Register view refreshed.');
  }

  function handleAddNotice(event) {
    event.preventDefault();
    const candidate = {
      id: `notice-${Date.now()}`,
      noticeRef: noticeDraft.noticeRef,
      siteRef: noticeDraft.siteRef,
      title: noticeDraft.title,
      issuingAuthority: noticeDraft.issuingAuthority,
      jurisdiction: {
        level: noticeDraft.jurisdictionLevel,
        name: noticeDraft.jurisdictionName,
        code: '',
      },
      sourceUrl: noticeDraft.sourceUrl,
      sourceVersion: noticeDraft.sourceVersion || 'v1',
      publicationDate: noticeDraft.publicationDate,
      effectiveDate: noticeDraft.effectiveDate,
      lastVerifiedAt: noticeDraft.lastVerifiedAt,
      summary: noticeDraft.summary,
      allowIncomplete: noticeDraft.allowIncomplete,
    };

    const validation = validateNoticeRecord(candidate);
    const dupCheck = detectDuplicateNotices(candidate, records);

    if (!validation.valid) {
      setDraftFeedback({
        errors: validation.errors,
        warnings: validation.warnings,
        duplicates: dupCheck.matches,
        message: '',
      });
      setStatusAnnouncement('Cannot add notice: fix the validation errors shown in the form.');
      return;
    }

    const status =
      noticeDraft.allowIncomplete && (!validation.normalizedUrl || !candidate.publicationDate)
        ? 'incomplete'
        : 'unverified';

    const newRecord = normalizeNoticeRecord({
      ...candidate,
      sourceUrl: validation.normalizedUrl,
      verificationStatus: status,
      contentKind: CONTENT_KINDS.GENERAL_GUIDANCE,
      isSyntheticExample: false,
      changeHistory: [
        {
          id: `ch-${Date.now()}`,
          at: new Date().toISOString(),
          actorRole,
          action: dupCheck.isDuplicate ? 'draft_submitted_possible_duplicate' : 'draft_submitted',
          summary: sanitizeForRegisterLog(
            `Submitted unverified notice draft (${status})${dupCheck.isDuplicate ? ' with duplicate warning flagged.' : '.'}`,
          ),
        },
      ],
    });

    setRecords((prev) => [newRecord, ...prev]);
    setNoticeDraft(EMPTY_DRAFT);
    setDraftFeedback({
      errors: [],
      warnings: validation.warnings,
      duplicates: dupCheck.matches,
      message: dupCheck.isDuplicate
        ? 'Draft added and flagged unverified. Possible duplicate match found — reviewer verification required.'
        : 'Notice draft added as unverified for review.',
    });
    setStatusAnnouncement('New unverified notice draft added to the register.');
  }

  function handleAddUserNote(event) {
    event.preventDefault();
    const res = createUserNote(noteInput);
    if (!res.ok) {
      setNoteFeedback({ error: res.error, message: '' });
      return;
    }
    setUserNotes((prev) => [res.note, ...prev]);
    setNoteInput((prev) => ({ ...prev, text: '' }));
    const redactedNotice =
      res.sensitiveFindings.length > 0
        ? ` Redacted sensitive items: ${res.sensitiveFindings.map((f) => f.label).join(', ')}.`
        : '';
    setNoteFeedback({
      error: '',
      message: `Personal note saved (NOT official case status).${redactedNotice}`,
    });
    setStatusAnnouncement('User-entered note added. It is not official status.');
  }

  function handleReviewSubmit(event) {
    event.preventDefault();
    const targetId = reviewForm.recordId || records[0]?.id || '';
    const res = applyReviewerAction({
      existingRecords: records,
      recordId: targetId,
      noteText: reviewForm.noteText,
      nextStatus: reviewForm.nextStatus,
      actorRole,
    });
    if (!res.ok) {
      setReviewFeedback({ error: res.error, message: '' });
      setStatusAnnouncement(res.error);
      return;
    }
    setRecords(res.records);
    setReviewForm((prev) => ({ ...prev, noteText: '' }));
    setReviewFeedback({ error: '', message: 'Reviewer action recorded in the auditable change log.' });
    setStatusAnnouncement('Reviewer action saved to audit log.');
  }

  function handlePublishAmendment(event) {
    event.preventDefault();
    const prevId = amendmentForm.previousRecordId || records[0]?.id || '';
    const res = publishAmendmentVersion({
      existingRecords: records,
      previousRecordId: prevId,
      actorRole,
      amendment: {
        noticeRef: amendmentForm.noticeRef,
        title: amendmentForm.title,
        issuingAuthority: amendmentForm.issuingAuthority,
        jurisdiction: {
          level: amendmentForm.jurisdictionLevel,
          name: amendmentForm.jurisdictionName,
        },
        sourceUrl: amendmentForm.sourceUrl,
        sourceVersion: amendmentForm.sourceVersion,
        publicationDate: amendmentForm.publicationDate,
        effectiveDate: amendmentForm.effectiveDate,
        lastVerifiedAt: amendmentForm.lastVerifiedAt,
        summary: amendmentForm.summary,
        verificationStatus: 'unverified',
      },
    });
    if (!res.ok) {
      setAmendmentFeedback({ error: res.error, message: '' });
      return;
    }
    setRecords(res.records);
    setAmendmentForm(EMPTY_AMENDMENT);
    setAmendmentFeedback({
      error: '',
      message: 'Amendment published; previous version preserved in history and marked superseded.',
    });
    setStatusAnnouncement('Amendment published and prior version marked superseded.');
  }

  function handleResetDraft() {
    clearRegisterDraft();
    setRecords(SAMPLE_NOTICES.map((r) => normalizeNoticeRecord(r)));
    setUserNotes([]);
    setCheckedEvidence({});
    setNoticeDraft(EMPTY_DRAFT);
    setDraftSavedAt('');
    setDraftFeedback({ errors: [], warnings: [], duplicates: [], message: 'Local draft cleared and defaults restored.' });
    setStatusAnnouncement('Local draft cleared.');
  }

  function handleOpenPrintWindow() {
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      window.print();
      return;
    }
    fillTextPrintWindow(
      win,
      'Public Telecom Tower Permission Register Summary',
      printableSummary,
      PETITION_PRINT_BODY_STYLE,
    );
    win.focus();
    win.print();
  }

  const effectiveStatus =
    viewStatus === 'ready' && records.length === 0 ? 'empty' : viewStatus;

  const liveDraftScan = scanSensitiveText(
    `${noticeDraft.title} ${noticeDraft.issuingAuthority} ${noticeDraft.summary} ${noticeDraft.noticeRef}`,
  );

  return (
    <div className={`ttpr-root${compactMode ? ' ttpr-root--compact' : ''}`}>
      <Link to="/learn" className="ttpr-back-link">
        &larr; Back to Learning &amp; Civic Workspaces
      </Link>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText="Independent Guide"
        badgeType="neutral"
        title={t.title}
        subtitle={t.subtitle}
        align="left"
        maxWidth="64rem"
      />

      <div className="ttpr-sr-only" aria-live="polite" role="status">
        {statusAnnouncement}
      </div>

      <section className="ttpr-callout ttpr-callout--civic" role="note" aria-label={t.disclaimerHeading}>
        <h2>{t.disclaimerHeading}</h2>
        <p>{NON_AUTHORITY_DISCLAIMER}</p>
      </section>

      {!isOnline && (
        <section className="ttpr-callout ttpr-callout--warn" role="status" aria-live="polite">
          <h2>Offline Mode</h2>
          <p>{t.offlineBanner}</p>
        </section>
      )}

      <div className="ttpr-toolbar ttpr-no-print" aria-label="Display and workflow controls">
        <div className="ttpr-toolbar-group">
          <label className="ttpr-inline-label" htmlFor="ttpr-lang">
            Language:
            <select
              id="ttpr-lang"
              className="ttpr-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi starter)</option>
            </select>
          </label>

          <label className="ttpr-inline-label" htmlFor="ttpr-compact">
            <input
              id="ttpr-compact"
              type="checkbox"
              checked={compactMode}
              onChange={(e) => setCompactMode(e.target.checked)}
            />
            {t.lowBandwidthLabel}
          </label>
        </div>

        <div className="ttpr-toolbar-group">
          <label className="ttpr-inline-label" htmlFor="ttpr-role">
            Workspace role (local guard):
            <select
              id="ttpr-role"
              className="ttpr-select"
              value={actorRole}
              onChange={(e) => setActorRole(e.target.value)}
            >
              {ACTOR_ROLES.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <AsyncStateContainer
        status={effectiveStatus}
        loadingProps={{
          title: 'Loading notice register',
          message: 'Fetching indexed telecom tower notices and authority links...',
        }}
        emptyProps={{
          title: 'No telecom tower notices indexed',
          message: 'Add a public notice draft or reload the illustrative sample register.',
          actionLabel: 'Restore Sample Notices',
          onAction: handleResetDraft,
          provenanceNote: 'Empty registers never imply that no permissions exist for your locality.',
        }}
        errorProps={{
          title: 'Unable to load notice register',
          message: loadError || 'A temporary error prevented loading the register. Your saved drafts remain intact.',
          onRetry: handleRetry,
          retryCount,
          fallbackContent: (
            <p className="ttpr-muted">
              You can still consult the official portals directly at dot.gov.in, gatishaktisanchar.gov.in, and
              tarangsanchar.gov.in.
            </p>
          ),
        }}
      >
        <div className="ttpr-tabs ttpr-no-print" role="tablist" aria-label="Register sections">
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[index] = el; }}
              id={`ttpr-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`ttpr-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="ttpr-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: NOTICE REGISTER & SOURCES */}
        <section
          id="ttpr-panel-register"
          role="tabpanel"
          aria-labelledby="ttpr-tab-register"
          hidden={activeTab !== 'register'}
        >
          <h2>Authoritative National Portals (Official .gov.in Links)</h2>
          <p className="ttpr-muted">
            National references are kept strictly separate from state, district, municipal, and agency notices. Fees,
            deadlines, and eligibility are never assumed here — check the official portal directly.
          </p>

          <div className="ttpr-grid">
            {AUTHORITATIVE_REFERENCES.map((ref) => (
              <article key={ref.id} className="ttpr-card ttpr-card--official">
                <div className="ttpr-pills">
                  <span className="ttpr-pill ttpr-pill--national">National</span>
                  <span className="ttpr-pill ttpr-pill--ok">Official .gov.in portal</span>
                </div>
                <h3>{ref.title}</h3>
                <p>{ref.summary}</p>
                <p className="ttpr-muted">
                  <strong>Authority:</strong> {ref.issuingAuthority}
                  <br />
                  <strong>Last verified:</strong> {ref.lastVerifiedAt}
                  {ref.effectiveDate ? ` | Effective: ${ref.effectiveDate}` : ''}
                </p>
                <p>
                  <a href={ref.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Open {ref.sourceUrl}
                  </a>
                </p>
                <p className="ttpr-muted">{ref.reviewNote}</p>
              </article>
            ))}
          </div>

          {siteConflicts.length > 0 && (
            <section className="ttpr-callout ttpr-callout--danger" role="alert">
              <h2>Conflicting Active Records Detected ({siteConflicts.length})</h2>
              <ul className="ttpr-list">
                {siteConflicts.map((c) => (
                  <li key={c.siteRef}>
                    <strong>{c.siteRef}:</strong> {c.summary}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <h2>Public Notice &amp; Jurisdiction Register</h2>
          <div className="ttpr-filters ttpr-no-print">
            <div className="ttpr-field">
              <label htmlFor="ttpr-search">Search notices, authority, or ward</label>
              <input
                id="ttpr-search"
                type="search"
                className="ttpr-input"
                placeholder="e.g. Ward 12, Right of Way, heritage..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="ttpr-field">
              <label htmlFor="ttpr-level-filter">Jurisdiction layer</label>
              <select
                id="ttpr-level-filter"
                className="ttpr-select"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
              >
                <option value="all">All jurisdiction layers</option>
                {JURISDICTION_LEVELS.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ttpr-field">
              <label htmlFor="ttpr-status-filter">Verification status</label>
              <select
                id="ttpr-status-filter"
                className="ttpr-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                {VERIFICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="ttpr-muted" aria-live="polite">
            Showing {filteredRecords.length} of {records.length} indexed record{records.length === 1 ? '' : 's'}.
          </p>

          {filteredRecords.length === 0 ? (
            <div className="ttpr-card" role="status">
              <p>No records match your current search or filter criteria.</p>
              <button
                type="button"
                className="ttpr-btn ttpr-btn--secondary"
                onClick={() => {
                  setSearchQuery('');
                  setLevelFilter('all');
                  setStatusFilter('all');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            filteredRecords.map((rec) => {
              const freshness = evaluateRecordFreshness(rec, referenceDate);
              const urlInfo = sanitizeSourceUrl(rec.sourceUrl);
              const govVerified = urlInfo.valid && isOfficialGovDomain(urlInfo.url);
              const levelMeta = JURISDICTION_LEVELS.find((j) => j.id === rec.jurisdiction?.level);

              return (
                <article
                  key={rec.id}
                  className={`ttpr-card ${rec.isSyntheticExample ? 'ttpr-card--synthetic' : 'ttpr-card--official'}`}
                >
                  <div className="ttpr-pills">
                    <span className={jurisdictionPillClass(rec.jurisdiction?.level)}>
                      {levelMeta ? levelMeta.label : rec.jurisdiction?.level}
                    </span>
                    <span className={statusPillClass(rec.verificationStatus)}>
                      Status: {rec.verificationStatus}
                    </span>
                    <span className={`ttpr-pill ${freshness.freshness === 'fresh' ? 'ttpr-pill--ok' : 'ttpr-pill--warn'}`}>
                      Freshness: {freshness.freshness}
                      {freshness.ageDays !== null ? ` (${freshness.ageDays}d)` : ''}
                    </span>
                    {rec.isSyntheticExample && (
                      <span className="ttpr-pill ttpr-pill--warn">Synthetic illustrative example</span>
                    )}
                    {!govVerified && (
                      <span className="ttpr-pill ttpr-pill--danger">Unverified / missing .gov.in source</span>
                    )}
                  </div>

                  <h3>{rec.title}</h3>
                  <p>{rec.summary || 'No summary provided.'}</p>

                  <div className="ttpr-meta">
                    <div>
                      <strong>Issuing authority:</strong> {rec.issuingAuthority}
                    </div>
                    <div>
                      <strong>Jurisdiction:</strong> {rec.jurisdiction?.name}
                    </div>
                    <div>
                      <strong>Notice ref / version:</strong> {rec.noticeRef || 'Not listed'} ({rec.sourceVersion})
                    </div>
                    <div>
                      <strong>Published:</strong> {rec.publicationDate || 'Missing'}
                    </div>
                    <div>
                      <strong>Effective:</strong> {rec.effectiveDate || 'Not specified'}
                    </div>
                    <div>
                      <strong>Last verified:</strong> {rec.lastVerifiedAt || 'Not verified'}
                    </div>
                  </div>

                  <p>
                    <strong>Source:</strong>{' '}
                    {urlInfo.valid ? (
                      <a href={urlInfo.url} target="_blank" rel="noopener noreferrer">
                        {urlInfo.url}
                      </a>
                    ) : (
                      <span className="ttpr-error-text">Unavailable or missing valid HTTPS URL</span>
                    )}
                  </p>

                  {freshness.reasons.length > 0 && (
                    <div className="ttpr-callout ttpr-callout--warn">
                      <strong>Review flags: {freshness.flags.join(', ')}</strong>
                      <ul className="ttpr-list">
                        {freshness.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {rec.reviewerNotes?.length > 0 && (
                    <details>
                      <summary>Reviewer notes ({rec.reviewerNotes.length})</summary>
                      <ul className="ttpr-list">
                        {rec.reviewerNotes.map((rn) => (
                          <li key={rn.id}>
                            <strong>{rn.createdAt?.slice(0, 10) || 'undated'} ({rn.actorRole}):</strong> {rn.text}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {rec.versionHistory?.length > 0 && (
                    <details>
                      <summary>Amendment &amp; source version history ({rec.versionHistory.length})</summary>
                      <ul className="ttpr-list">
                        {rec.versionHistory.map((vh, idx) => (
                          <li key={`${rec.id}-vh-${idx}`}>
                            <strong>{vh.version}</strong> ({vh.status}) — published {vh.publicationDate || 'unknown'}:{' '}
                            {vh.note}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              );
            })
          )}

          <h2>Plain-Language Glossary (General Guidance)</h2>
          <p className="ttpr-muted">
            Glossary explanations are general civic guidance to explain official terminology — not legal advice.
          </p>
          <div className="ttpr-grid">
            {OFFICIAL_GLOSSARY.map((item) => (
              <article key={item.term} className="ttpr-card">
                <h3>{item.term}</h3>
                <p>{item.plainMeaning}</p>
                <p className="ttpr-muted">{item.sourceBasis}</p>
              </article>
            ))}
          </div>
        </section>

        {/* TAB 2: GUIDED JOURNEY & CHECKLIST */}
        <section
          id="ttpr-panel-journey"
          role="tabpanel"
          aria-labelledby="ttpr-tab-journey"
          hidden={activeTab !== 'journey'}
        >
          <h2>Guided Citizen Journey &amp; Evidence Checklist</h2>
          <p className="ttpr-muted">
            Track required versus optional items to organize a factual query or record check. Do not collect or attach
            Aadhaar numbers, PANs, OTPs, passwords, or bank credentials.
          </p>

          <div className="ttpr-card">
            <p>
              <strong>
                Required evidence progress: {checklistProgress.requiredDone} of {checklistProgress.requiredTotal} (
                {checklistProgress.percent}%)
              </strong>{' '}
              | Optional items checked: {checklistProgress.optionalDone} of {checklistProgress.optionalTotal}
            </p>
            <div
              className="ttpr-progress-track"
              role="progressbar"
              aria-label="Required evidence completion"
              aria-valuenow={checklistProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="ttpr-progress-fill" style={{ width: `${checklistProgress.percent}%` }} />
            </div>
          </div>

          {CITIZEN_JOURNEY_STEPS.map((step, index) => (
            <article key={step.id} className="ttpr-card">
              <h3>
                Step {index + 1}: {step.title}
              </h3>
              <p>{step.plainLanguage}</p>
              <p className="ttpr-callout ttpr-callout--info">
                <strong>Official next step:</strong> {step.officialNextStep}
              </p>

              <h4>Required evidence</h4>
              <ul className="ttpr-checklist">
                {step.requiredEvidence.map((item) => (
                  <li key={item.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={Boolean(checkedEvidence[item.id])}
                        onChange={(e) =>
                          setCheckedEvidence((prev) => ({ ...prev, [item.id]: e.target.checked }))
                        }
                      />
                      <span>{item.label}</span>
                    </label>
                  </li>
                ))}
              </ul>

              <h4>Optional evidence</h4>
              <ul className="ttpr-checklist">
                {step.optionalEvidence.map((item) => (
                  <li key={item.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={Boolean(checkedEvidence[item.id])}
                        onChange={(e) =>
                          setCheckedEvidence((prev) => ({ ...prev, [item.id]: e.target.checked }))
                        }
                      />
                      <span>{item.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </article>
          ))}

          <article className="ttpr-card ttpr-card--user-note">
            <div className="ttpr-pills">
              <span className="ttpr-pill ttpr-pill--user">User-entered notes — NOT official status</span>
            </div>
            <h3>Add a Personal Community Note</h3>
            <p className="ttpr-muted">{t.userNoteWarning}</p>
            <form onSubmit={handleAddUserNote}>
              <div className="ttpr-filters">
                <div className="ttpr-field">
                  <label htmlFor="ttpr-note-notice">Related notice (optional)</label>
                  <select
                    id="ttpr-note-notice"
                    className="ttpr-select"
                    value={noteInput.noticeId}
                    onChange={(e) => setNoteInput((prev) => ({ ...prev, noticeId: e.target.value }))}
                  >
                    <option value="">General community note</option>
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-note-date">Observation date</label>
                  <input
                    id="ttpr-note-date"
                    type="date"
                    className="ttpr-input"
                    value={noteInput.noteDate}
                    onChange={(e) => setNoteInput((prev) => ({ ...prev, noteDate: e.target.value }))}
                  />
                </div>
              </div>
              <div className="ttpr-field">
                <label htmlFor="ttpr-note-text">Note text (sensitive data is automatically redacted)</label>
                <textarea
                  id="ttpr-note-text"
                  className="ttpr-textarea"
                  placeholder="Example: Checked municipal notice board; no updated amendment date posted yet."
                  value={noteInput.text}
                  onChange={(e) => setNoteInput((prev) => ({ ...prev, text: e.target.value }))}
                />
              </div>
              <button type="submit" className="ttpr-btn">
                Save Personal Note (Not Official)
              </button>
              {noteFeedback.error && <p className="ttpr-error-text">{noteFeedback.error}</p>}
              {noteFeedback.message && <p className="ttpr-success-text">{noteFeedback.message}</p>}
            </form>
          </article>

          <h2>Evidence Chronology</h2>
          <div className="ttpr-field" style={{ maxWidth: '28rem' }}>
            <label htmlFor="ttpr-chronology-filter">Filter chronology by notice</label>
            <select
              id="ttpr-chronology-filter"
              className="ttpr-select"
              value={chronologyNoticeId}
              onChange={(e) => setChronologyNoticeId(e.target.value)}
            >
              <option value="">All notices &amp; personal notes</option>
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>

          {chronologyEvents.length === 0 ? (
            <p className="ttpr-muted">No dated events available for this selection.</p>
          ) : (
            chronologyEvents.map((ev) => (
              <article
                key={ev.id}
                className={`ttpr-card ${ev.sourceType === CONTENT_KINDS.USER_NOTE ? 'ttpr-card--user-note' : ''}`}
              >
                <div className="ttpr-pills">
                  <span
                    className={`ttpr-pill ${
                      ev.sourceType === CONTENT_KINDS.USER_NOTE
                        ? 'ttpr-pill--user'
                        : ev.isOfficialStatus
                          ? 'ttpr-pill--ok'
                          : 'ttpr-pill--warn'
                    }`}
                  >
                    {ev.badge}
                  </span>
                  <span className="ttpr-pill">{ev.date}</span>
                </div>
                <h3>{ev.title}</h3>
                <p className="ttpr-muted">{ev.detail}</p>
              </article>
            ))
          )}
        </section>

        {/* TAB 3: ADD RECORD, REVIEW & AUDIT LOG */}
        <section
          id="ttpr-panel-manage"
          role="tabpanel"
          aria-labelledby="ttpr-tab-manage"
          hidden={activeTab !== 'manage'}
        >
          <article className="ttpr-card">
            <h2>Submit Public Notice Draft (Validated &amp; Duplicate-Checked)</h2>
            <p className="ttpr-muted">
              New entries are always saved as <strong>unverified</strong> (or <strong>incomplete</strong> if allowed
              with missing source URL/date) until independently checked. Never enter passwords, OTPs, full ID numbers,
              or bank details.
            </p>
            {isNoticeDraftDirty && (
              <p className="ttpr-muted">Draft changes auto-save locally in your browser.</p>
            )}
            {liveDraftScan.hasSensitiveData && (
              <div className="ttpr-callout ttpr-callout--danger" role="alert">
                <strong>Privacy Warning:</strong> Possible sensitive data detected (
                {liveDraftScan.findings.map((f) => f.label).join(', ')}). Values will be redacted before saving.
              </div>
            )}

            <form onSubmit={handleAddNotice}>
              <div className="ttpr-filters">
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-title">Notice title *</label>
                  <input
                    id="ttpr-d-title"
                    className="ttpr-input"
                    value={noticeDraft.title}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-authority">Issuing authority *</label>
                  <input
                    id="ttpr-d-authority"
                    className="ttpr-input"
                    value={noticeDraft.issuingAuthority}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, issuingAuthority: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-level">Jurisdiction level *</label>
                  <select
                    id="ttpr-d-level"
                    className="ttpr-select"
                    value={noticeDraft.jurisdictionLevel}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, jurisdictionLevel: e.target.value }))}
                  >
                    {JURISDICTION_LEVELS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-jname">Jurisdiction name *</label>
                  <input
                    id="ttpr-d-jname"
                    className="ttpr-input"
                    placeholder="e.g. Sample City — Ward 9"
                    value={noticeDraft.jurisdictionName}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, jurisdictionName: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-ref">Notice reference number</label>
                  <input
                    id="ttpr-d-ref"
                    className="ttpr-input"
                    value={noticeDraft.noticeRef}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, noticeRef: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-site">Site / corridor group key</label>
                  <input
                    id="ttpr-d-site"
                    className="ttpr-input"
                    placeholder="Used for conflict checks"
                    value={noticeDraft.siteRef}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, siteRef: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-url">Official HTTPS source URL *</label>
                  <input
                    id="ttpr-d-url"
                    type="url"
                    className="ttpr-input"
                    placeholder="https://example.gov.in/notice"
                    value={noticeDraft.sourceUrl}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-version">Source version</label>
                  <input
                    id="ttpr-d-version"
                    className="ttpr-input"
                    value={noticeDraft.sourceVersion}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, sourceVersion: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-pub">Publication date</label>
                  <input
                    id="ttpr-d-pub"
                    type="date"
                    className="ttpr-input"
                    value={noticeDraft.publicationDate}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, publicationDate: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-eff">Effective date</label>
                  <input
                    id="ttpr-d-eff"
                    type="date"
                    className="ttpr-input"
                    value={noticeDraft.effectiveDate}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, effectiveDate: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-d-ver">Last-verified date</label>
                  <input
                    id="ttpr-d-ver"
                    type="date"
                    className="ttpr-input"
                    value={noticeDraft.lastVerifiedAt}
                    onChange={(e) => setNoticeDraft((p) => ({ ...p, lastVerifiedAt: e.target.value }))}
                  />
                </div>
              </div>

              <div className="ttpr-field">
                <label htmlFor="ttpr-d-summary">Plain-language summary</label>
                <textarea
                  id="ttpr-d-summary"
                  className="ttpr-textarea"
                  value={noticeDraft.summary}
                  onChange={(e) => setNoticeDraft((p) => ({ ...p, summary: e.target.value }))}
                />
              </div>

              <label className="ttpr-inline-label" htmlFor="ttpr-d-incomplete">
                <input
                  id="ttpr-d-incomplete"
                  type="checkbox"
                  checked={noticeDraft.allowIncomplete}
                  onChange={(e) => setNoticeDraft((p) => ({ ...p, allowIncomplete: e.target.checked }))}
                />
                Allow saving as flagged &quot;incomplete&quot; if official URL is temporarily unavailable
              </label>

              <div className="ttpr-btn-row">
                <button type="submit" className="ttpr-btn">
                  Validate &amp; Add Draft Notice
                </button>
              </div>
            </form>

            {draftFeedback.errors.length > 0 && (
              <div className="ttpr-callout ttpr-callout--danger" role="alert">
                <strong>Validation errors:</strong>
                <ul className="ttpr-list">
                  {draftFeedback.errors.map((err, i) => (
                    <li key={`${err.field}-${i}`}>{err.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {draftFeedback.duplicates.length > 0 && (
              <div className="ttpr-callout ttpr-callout--warn" role="status">
                <strong>Possible duplicate(s) detected:</strong>
                <ul className="ttpr-list">
                  {draftFeedback.duplicates.map((dup) => (
                    <li key={dup.recordId}>
                      {dup.title} ({dup.noticeRef || dup.recordId}) — {dup.reasons.join(' ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {draftFeedback.warnings.length > 0 && (
              <div className="ttpr-callout ttpr-callout--warn" role="status">
                <strong>Warnings:</strong>
                <ul className="ttpr-list">
                  {draftFeedback.warnings.map((w, i) => (
                    <li key={`${w.field}-${i}`}>{w.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {draftFeedback.message && <p className="ttpr-success-text">{draftFeedback.message}</p>}
          </article>

          <article className="ttpr-card">
            <h2>Reviewer Notes &amp; Verification Status</h2>
            {!rolePermissions.canReviewRecords && (
              <p className="ttpr-callout ttpr-callout--info">
                Switch workspace role to <strong>Community Reviewer</strong> in the toolbar above to record review notes
                or change verification status. Residents cannot alter official verification flags.
              </p>
            )}
            <form onSubmit={handleReviewSubmit}>
              <div className="ttpr-filters">
                <div className="ttpr-field">
                  <label htmlFor="ttpr-rev-record">Target record</label>
                  <select
                    id="ttpr-rev-record"
                    className="ttpr-select"
                    value={reviewForm.recordId || records[0]?.id || ''}
                    onChange={(e) => setReviewForm((p) => ({ ...p, recordId: e.target.value }))}
                  >
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-rev-status">Verification status</label>
                  <select
                    id="ttpr-rev-status"
                    className="ttpr-select"
                    value={reviewForm.nextStatus}
                    onChange={(e) => setReviewForm((p) => ({ ...p, nextStatus: e.target.value }))}
                  >
                    {VERIFICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="ttpr-field">
                <label htmlFor="ttpr-rev-note">Reviewer note</label>
                <textarea
                  id="ttpr-rev-note"
                  className="ttpr-textarea"
                  value={reviewForm.noteText}
                  onChange={(e) => setReviewForm((p) => ({ ...p, noteText: e.target.value }))}
                />
              </div>
              <button type="submit" className="ttpr-btn" disabled={!rolePermissions.canReviewRecords}>
                Save Reviewer Action
              </button>
              {reviewFeedback.error && <p className="ttpr-error-text">{reviewFeedback.error}</p>}
              {reviewFeedback.message && <p className="ttpr-success-text">{reviewFeedback.message}</p>}
            </form>
          </article>

          <article className="ttpr-card">
            <h2>Publish Amendment (Preserves Prior Version)</h2>
            <form onSubmit={handlePublishAmendment}>
              <div className="ttpr-filters">
                <div className="ttpr-field">
                  <label htmlFor="ttpr-am-prev">Supersedes record</label>
                  <select
                    id="ttpr-am-prev"
                    className="ttpr-select"
                    value={amendmentForm.previousRecordId || records[0]?.id || ''}
                    onChange={(e) => setAmendmentForm((p) => ({ ...p, previousRecordId: e.target.value }))}
                  >
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.sourceVersion})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-am-title">Amendment title *</label>
                  <input
                    id="ttpr-am-title"
                    className="ttpr-input"
                    value={amendmentForm.title}
                    onChange={(e) => setAmendmentForm((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-am-auth">Issuing authority *</label>
                  <input
                    id="ttpr-am-auth"
                    className="ttpr-input"
                    value={amendmentForm.issuingAuthority}
                    onChange={(e) => setAmendmentForm((p) => ({ ...p, issuingAuthority: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-am-jname">Jurisdiction name *</label>
                  <input
                    id="ttpr-am-jname"
                    className="ttpr-input"
                    value={amendmentForm.jurisdictionName}
                    onChange={(e) => setAmendmentForm((p) => ({ ...p, jurisdictionName: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-am-url">Official HTTPS source URL *</label>
                  <input
                    id="ttpr-am-url"
                    type="url"
                    className="ttpr-input"
                    value={amendmentForm.sourceUrl}
                    onChange={(e) => setAmendmentForm((p) => ({ ...p, sourceUrl: e.target.value }))}
                  />
                </div>
                <div className="ttpr-field">
                  <label htmlFor="ttpr-am-ver">New version label</label>
                  <input
                    id="ttpr-am-ver"
                    className="ttpr-input"
                    value={amendmentForm.sourceVersion}
                    onChange={(e) => setAmendmentForm((p) => ({ ...p, sourceVersion: e.target.value }))}
                  />
                </div>
              </div>
              <button type="submit" className="ttpr-btn" disabled={!rolePermissions.canUpdateStatus}>
                Publish Amendment &amp; Mark Prior Superseded
              </button>
              {amendmentFeedback.error && <p className="ttpr-error-text">{amendmentFeedback.error}</p>}
              {amendmentFeedback.message && <p className="ttpr-success-text">{amendmentFeedback.message}</p>}
            </form>
          </article>

          <article className="ttpr-card">
            <h2>Auditable Change History ({auditFeed.length})</h2>
            {auditFeed.length === 0 ? (
              <p className="ttpr-muted">No recorded changes yet.</p>
            ) : (
              <ul className="ttpr-list">
                {auditFeed.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.at?.slice(0, 10) || 'undated'}</strong> [{entry.actorRole}] —{' '}
                    <strong>{entry.noticeRef}:</strong> {entry.summary}
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>

        {/* TAB 4: PRINTABLE SUMMARY & DRAFT RECOVERY */}
        <section
          id="ttpr-panel-summary"
          role="tabpanel"
          aria-labelledby="ttpr-tab-summary"
          hidden={activeTab !== 'summary'}
        >
          <h2>Printable Summary &amp; Local Draft Recovery</h2>
          <p className="ttpr-muted">
            Exports strictly separate authoritative references, illustrative records, general guidance, and personal
            notes, and redact personal data, OTPs, bank numbers, and credentials.
          </p>

          <div className="ttpr-card ttpr-no-print">
            <p className="ttpr-muted">
              Draft status:{' '}
              {draftSavedAt
                ? `Auto-saved locally at ${draftSavedAt}`
                : 'Not yet persisted to browser storage (in-memory session).'}
            </p>
            <div className="ttpr-btn-row">
              <button type="button" className="ttpr-btn" onClick={() => window.print()}>
                Print This Summary
              </button>
              <button type="button" className="ttpr-btn ttpr-btn--secondary" onClick={handleOpenPrintWindow}>
                Open Text Print Window
              </button>
              <button
                type="button"
                className="ttpr-btn ttpr-btn--secondary"
                onClick={() => downloadTextFile('telecom-tower-register-summary.txt', printableSummary)}
              >
                Download .txt Summary
              </button>
              <button type="button" className="ttpr-btn ttpr-btn--secondary" onClick={handleResetDraft}>
                Clear Local Draft &amp; Restore Defaults
              </button>
            </div>
          </div>

          <pre className="ttpr-summary-pre" aria-label="Printable summary text">
            {printableSummary}
          </pre>
        </section>
      </AsyncStateContainer>
    </div>
  );
}
